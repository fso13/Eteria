import { describe, expect, it } from 'vitest';
import { makeDemoProject } from '../src/lib/seed';
import { validateQuest } from '../src/lib/validation';
import {
  advanceRun,
  availableEdges,
  createInitialRun,
  goBack,
} from '../src/lib/runtime';
import {
  buildProjectBundle,
  normalizeProject,
  parseProjectFile,
  projectToJson,
} from '../src/lib/export';
import { emptyLibraryState, libraryReducer } from '../src/lib/library';
import type { Project, Quest, QuestEdge } from '../src/types';
import { removeNode, removeVariable, removeWorldEntity } from '../src/lib/projectOps';

function firstQuest(project: Project): Quest {
  return project.chapters[0].quests[0];
}

function getEdge(quest: Quest, edgeId: string): QuestEdge {
  const edge = quest.edges.find((candidate) => candidate.id === edgeId);
  if (!edge) throw new Error(`Нет перехода ${edgeId}`);
  return edge;
}

describe('демо-проект «Этерия»', () => {
  it('содержит три квеста и проходит структурную проверку без замечаний', () => {
    const project = makeDemoProject();
    expect(project.chapters[0].quests).toHaveLength(3);
    for (const quest of project.chapters[0].quests) {
      expect(validateQuest(project, quest), quest.title).toEqual([]);
    }
  });

  it('находит тупики, отсутствие старта и недостижимые сцены', () => {
    const project = structuredClone(makeDemoProject());
    const quest = firstQuest(project);
    quest.startNodeId = undefined;
    const startIssue = validateQuest(project, quest).find((issue) => issue.id === 'missing-start');
    expect(startIssue?.severity).toBe('error');

    const project2 = structuredClone(makeDemoProject());
    const quest2 = firstQuest(project2);
    quest2.edges = quest2.edges.filter((edge) => edge.source !== 'q1-n16');
    const deadEnd = validateQuest(project2, quest2).find((issue) => issue.id === 'dead-end-q1-n16');
    expect(deadEnd?.severity).toBe('warning');

    const project3 = structuredClone(makeDemoProject());
    const quest3 = firstQuest(project3);
    quest3.edges = quest3.edges.filter((edge) => edge.source !== 'q1-n1');
    const unreachable = validateQuest(project3, quest3).filter((issue) => issue.id.startsWith('unreachable-'));
    expect(unreachable.length).toBeGreaterThan(5);
  });
});

describe('прохождение и логика', () => {
  it('выполняет последствия и уважает условия: путь со стражей', () => {
    let project = makeDemoProject();
    let quest = firstQuest(project);
    let run = createInitialRun(project, quest)!;

    const take = (edgeId: string) => {
      const edge = getEdge(quest, edgeId);
      run = advanceRun(project, quest, run, edge);
    };

    expect(availableEdges(project, quest, run.currentId, run).map((edge) => edge.id)).toEqual([
      'q1-e1',
      'q1-e2',
    ]);
    take('q1-e1');
    take('q1-e3');
    expect(run.variables['v-found-amulet']).toBe(true);
    expect(run.items).toContain('item-amulet');
    take('q1-e7');
    take('q1-e10');

    const atCrypt = availableEdges(project, quest, run.currentId, run).map((edge) => edge.id);
    expect(atCrypt).toContain('q1-e13');
    expect(atCrypt).toContain('q1-e14');

    take('q1-e13');
    expect(run.variables['q1-v-guard-ready']).toBe(true);
    take('q1-e15');
    expect(availableEdges(project, quest, run.currentId, run).map((edge) => edge.id)).toContain(
      'q1-e17',
    );
    take('q1-e17');
    expect(run.currentId).toBe('q1-n12');
    expect(run.variables['q1-v-ritual-stopped']).toBe(true);
    expect(run.items).toContain('item-ring');
  });

  it('открывает тайную ветку только при двух условиях', () => {
    const project = makeDemoProject();
    const quest = firstQuest(project);
    let run = createInitialRun(project, quest)!;
    for (const edgeId of ['q1-e2', 'q1-e5', 'q1-e9', 'q1-e10', 'q1-e14', 'q1-e16']) {
      run = advanceRun(project, quest, run, getEdge(quest, edgeId));
    }
    expect(run.variables['q1-v-knows-ritual']).toBe(true);
    expect(run.variables['q1-v-lisel-trust']).toBe(1);
    const choices = availableEdges(project, quest, run.currentId, run);
    expect(choices.map((edge) => edge.id)).toContain('q1-e22');
    run = advanceRun(project, quest, run, getEdge(quest, 'q1-e22'));
    expect(run.currentId).toBe('q1-n14');
    expect(run.variables['q1-v-ritual-stopped']).toBe(true);
  });

  it('не показывает переход, если условий не хватает', () => {
    const project = makeDemoProject();
    const quest = firstQuest(project);
    let run = createInitialRun(project, quest)!;
    for (const edgeId of ['q1-e2', 'q1-e6', 'q1-e8', 'q1-e10', 'q1-e14', 'q1-e16']) {
      run = advanceRun(project, quest, run, getEdge(quest, edgeId));
    }
    const choices = availableEdges(project, quest, run.currentId, run).map((edge) => edge.id);
    expect(choices).not.toContain('q1-e22');
    expect(choices).not.toContain('q1-e17');
    expect(run.currentId).toBe('q1-n11');
  });

  it('возвращает предыдущее состояние вместе с переменными и инвентарём', () => {
    const project = makeDemoProject();
    const quest = firstQuest(project);
    let run = createInitialRun(project, quest)!;
    run = advanceRun(project, quest, run, getEdge(quest, 'q1-e1'));
    run = advanceRun(project, quest, run, getEdge(quest, 'q1-e3'));
    expect(run.variables['v-found-amulet']).toBe(true);
    run = goBack(run);
    expect(run.currentId).toBe('q1-n2');
    expect(run.variables['v-found-amulet']).toBe(false);
    expect(run.items).not.toContain('item-amulet');
  });

  it('очищает ссылки при удалении сцены, переменной и предмета', () => {
    const base = makeDemoProject();
    const quest = firstQuest(base);
    const node = quest.nodes.find((candidate) => candidate.id === 'q1-n11')!;
    expect(node.npcIds).toContain('npc-walter');

    const withoutItem = removeWorldEntity(base, 'item-ring');
    const edges = firstQuest(withoutItem).edges;
    expect(edges.some((edge) => edge.effects.some((effect) => effect.itemId === 'item-ring'))).toBe(
      false,
    );

    const withoutVariable = removeVariable(base, 'q1-v-guard-ready');
    expect(
      firstQuest(withoutVariable).edges.some(
        (edge) =>
          edge.conditions.some((condition) => condition.variableId === 'q1-v-guard-ready') ||
          edge.effects.some((effect) => effect.variableId === 'q1-v-guard-ready'),
      ),
    ).toBe(false);

    const withoutNode = removeNode(base, quest.id, 'q1-n11');
    const after = firstQuest(withoutNode);
    expect(after.nodes.some((candidate) => candidate.id === 'q1-n11')).toBe(false);
    expect(
      after.edges.some((edge) => edge.source === 'q1-n11' || edge.target === 'q1-n11'),
    ).toBe(false);
  });
});

describe('экспорт и импорт', () => {
  it('.etrquest — это ZIP с project.json и manifest.json, данные переживают круг', () => {
    const project = makeDemoProject();
    const bundle = buildProjectBundle(project);
    expect(String.fromCharCode(bundle[0], bundle[1])).toBe('PK');

    const parsed = parseProjectFile(bundle, 'eteriya.etrquest');
    expect(parsed.source).toBe('bundle');
    expect(parsed.manifest?.format).toBe('etrquest');
    expect(parsed.manifest?.formatVersion).toBe(1);
    expect(parsed.project).toEqual(normalizeProject(project));
    expect(parsed.project.chapters[0].quests[0].edges).toHaveLength(22);
    expect(parsed.project.variables).toHaveLength(8);
    expect(parsed.project.world).toHaveLength(16);
  });

  it('JSON-копия импортируется без потерь', () => {
    const project = makeDemoProject();
    const parsed = parseProjectFile(new TextEncoder().encode(projectToJson(project)), 'project.json');
    expect(parsed.source).toBe('json');
    expect(parsed.project).toEqual(normalizeProject(project));
  });

  it('сообщает понятную ошибку для повреждённых файлов и будущей версии', () => {
    expect(() => parseProjectFile(new TextEncoder().encode('{"hello":true}'), 'bad.json')).toThrow(
      /chapters|массив/,
    );
    expect(() => parseProjectFile(new TextEncoder().encode('not json'), 'bad.json')).toThrow(
      /JSON/,
    );
  });
});

describe('история и библиотека проектов', () => {
  it('объединяет набор текста в один шаг отмены и умеет отменять/повторять', () => {
    const project = makeDemoProject();
    let state = libraryReducer(emptyLibraryState, {
      type: 'hydrate',
      projects: [project],
      activeId: project.id,
    });
    const titleOf = (p: Project) => p.chapters[0].quests[0].title;

    for (const [index, title] of ['Ш', 'Шё', 'Шёп'].entries()) {
      state = libraryReducer(state, {
        type: 'mutate',
        fn: (current) => ({
          ...current,
          chapters: current.chapters.map((chapter) => ({
            ...chapter,
            quests: chapter.quests.map((quest) => ({ ...quest, title })),
          })),
        }),
        key: 'quest-title',
        now: 1000 + index * 100,
      });
    }
    expect(state.past).toHaveLength(1);
    expect(titleOf(state.projects[0])).toBe('Шёп');

    state = libraryReducer(state, { type: 'undo', now: 2000 });
    expect(titleOf(state.projects[0])).toBe('Шёпот в архивах');
    state = libraryReducer(state, { type: 'redo', now: 2100 });
    expect(titleOf(state.projects[0])).toBe('Шёп');
  });

  it('добавляет проект, переключает и удаляет активный, выбирая следующий', () => {
    const first = makeDemoProject();
    const second = { ...makeDemoProject(), id: 'second', name: 'Второй' };
    let state = libraryReducer(emptyLibraryState, {
      type: 'hydrate',
      projects: [first],
      activeId: first.id,
    });
    state = libraryReducer(state, { type: 'addProject', project: second });
    expect(state.activeId).toBe('second');
    expect(state.projects).toHaveLength(2);
    state = libraryReducer(state, { type: 'deleteProject', id: 'second' });
    expect(state.activeId).toBe(first.id);
    expect(state.projects).toHaveLength(1);
    expect(libraryReducer(state, { type: 'deleteProject', id: first.id })).toBe(state);
  });
});
