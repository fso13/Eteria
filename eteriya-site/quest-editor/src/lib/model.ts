import type {
  Chapter,
  DialogueLine,
  EdgeCondition,
  EdgeEffect,
  EndingTone,
  NodeType,
  Project,
  Quest,
  QuestEdge,
  QuestNode,
  QuestStatus,
  VarValue,
  VariableDef,
  VariableType,
  WorldEntity,
  WorldEntityKind,
} from '../types';

export function uid(prefix = 'id'): string {
  const value =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${value}`;
}

export const NODE_TYPE_META: Record<
  NodeType,
  { label: string; plural: string; hint: string }
> = {
  scene: { label: 'Сцена', plural: 'Сцены', hint: 'Место, обстановка или событие без реплик' },
  dialogue: { label: 'Диалог', plural: 'Диалоги', hint: 'Реплики НПС и героя' },
  choice: { label: 'Выбор', plural: 'Выборы', hint: 'Момент, где игрок выбирает путь' },
  check: { label: 'Проверка', plural: 'Проверки', hint: 'Испытание навыка с исходами' },
  event: { label: 'Событие', plural: 'События', hint: 'Короткая сцена-поворот истории' },
  encounter: { label: 'Испытание', plural: 'Испытания', hint: 'Бой, погоня или другое препятствие' },
  ending: { label: 'Финал', plural: 'Финалы', hint: 'Завершение ветки или всего квеста' },
};

export const NODE_TYPE_ORDER: NodeType[] = [
  'scene',
  'dialogue',
  'choice',
  'check',
  'event',
  'encounter',
  'ending',
];

export const TONE_META: Record<EndingTone, { label: string; hint: string }> = {
  good: { label: 'Хороший', hint: 'Желаемый исход' },
  bad: { label: 'Плохой', hint: 'Проигрыш или цена ошибки' },
  neutral: { label: 'Нейтральный', hint: 'Неоднозначный исход' },
  secret: { label: 'Тайный', hint: 'Скрытая ветка или особая награда' },
};

export const QUEST_STATUS_META: Record<QuestStatus, { label: string; color: string }> = {
  draft: { label: 'Черновик', color: '#b8a27a' },
  ready: { label: 'Готов', color: '#83b89c' },
  done: { label: 'Проверен', color: '#7eafd0' },
};

export const WORLD_KIND_META: Record<
  WorldEntityKind,
  { label: string; one: string; description: string }
> = {
  npc: { label: 'НПС', one: 'НПС', description: 'Персонажи, с которыми встречается герой' },
  location: { label: 'Локации', one: 'Локация', description: 'Места действия' },
  item: { label: 'Предметы', one: 'Предмет', description: 'Улики, награды и артефакты' },
  faction: { label: 'Фракции', one: 'Фракция', description: 'Силы и организации мира' },
};

export const WORLD_KIND_ORDER: WorldEntityKind[] = ['npc', 'location', 'item', 'faction'];

export const VARIABLE_TYPE_META: Record<VariableType, { label: string }> = {
  boolean: { label: 'Флаг (да / нет)' },
  number: { label: 'Число' },
  string: { label: 'Строка' },
};

export const DEFAULT_TITLES: Record<NodeType, string> = {
  scene: 'Новая сцена',
  dialogue: 'Новый диалог',
  choice: 'Новая развилка',
  check: 'Проверка навыка',
  event: 'Новое событие',
  encounter: 'Новое испытание',
  ending: 'Новый финал',
};

export function defaultVariableValue(type: VariableType): VarValue {
  if (type === 'boolean') return false;
  if (type === 'number') return 0;
  return '';
}

export function createDialogueLine(speakerId?: string): DialogueLine {
  return { id: uid('line'), speakerId, text: '' };
}

export function createNode(
  type: NodeType,
  position: { x: number; y: number },
  title = DEFAULT_TITLES[type],
): QuestNode {
  const base: QuestNode = {
    id: uid('node'),
    type,
    title,
    text: '',
    position,
    npcIds: [],
    notes: '',
  };
  if (type === 'dialogue') base.dialogue = [createDialogueLine()];
  if (type === 'check') base.check = { skill: 'Внимание', difficulty: 12 };
  if (type === 'ending') base.endingTone = 'neutral';
  return base;
}

export function normalizeForType(node: QuestNode, type: NodeType): QuestNode {
  const next = { ...node, type };
  if (type === 'dialogue' && !next.dialogue) next.dialogue = [createDialogueLine()];
  if (type === 'check' && !next.check) next.check = { skill: 'Внимание', difficulty: 12 };
  if (type === 'ending' && !next.endingTone) next.endingTone = 'neutral';
  return next;
}

export function createEdge(
  source: string,
  target: string,
  label = '',
  patch: Partial<QuestEdge> = {},
): QuestEdge {
  return {
    id: uid('edge'),
    source,
    target,
    label,
    conditions: [],
    conditionMode: 'all',
    effects: [],
    ...patch,
  };
}

export function createCondition(subject: EdgeCondition['subject'] = 'variable'): EdgeCondition {
  if (subject === 'variable') {
    return { id: uid('cond'), subject, operator: 'eq' };
  }
  if (subject === 'item') {
    return { id: uid('cond'), subject, operator: 'has' };
  }
  return { id: uid('cond'), subject, operator: 'visited' };
}

export function createEffect(type: EdgeEffect['type'] = 'setVariable'): EdgeEffect {
  if (type === 'addVariable') {
    return { id: uid('fx'), type, amount: 1 };
  }
  return { id: uid('fx'), type };
}

export function createVariable(
  scope: VariableDef['scope'],
  questId?: string,
  index = 1,
): VariableDef {
  return {
    id: uid('var'),
    name: 'Новая переменная',
    key: `flag_${index}`,
    type: 'boolean',
    initial: false,
    scope,
    ...(scope === 'quest' && questId ? { questId } : {}),
  };
}

export function createWorldEntity(kind: WorldEntityKind): WorldEntity {
  const titles: Record<WorldEntityKind, string> = {
    npc: 'Новый НПС',
    location: 'Новая локация',
    item: 'Новый предмет',
    faction: 'Новая фракция',
  };
  return {
    id: uid('world'),
    kind,
    name: titles[kind],
    role: '',
    description: '',
  };
}

export function createStarterQuest(title = 'Первый квест'): Quest {
  const start = createNode('scene', { x: 0, y: 0 }, 'Начало');
  start.text = 'Опишите, с чего начинается приключение.';
  const ending = createNode('ending', { x: 360, y: 0 }, 'Финал');
  ending.text = 'Чем завершается этот путь?';
  ending.endingTone = 'neutral';
  return {
    id: uid('quest'),
    title,
    summary: '',
    status: 'draft',
    startNodeId: start.id,
    nodes: [start, ending],
    edges: [createEdge(start.id, ending.id, 'Далее')],
  };
}

export function createBlankProject(name: string, chapterTitle: string): Project {
  const now = new Date().toISOString();
  const chapter: Chapter = {
    id: uid('chapter'),
    title: chapterTitle || 'Глава 1',
    summary: '',
    quests: [createStarterQuest()],
  };
  return {
    id: uid('project'),
    name: name || 'Новый проект',
    description: '',
    chapters: [chapter],
    world: [],
    variables: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function findChapter(
  project: Project,
  chapterId: string | undefined,
): Chapter | undefined {
  return project.chapters.find((chapter) => chapter.id === chapterId);
}

export function findQuest(
  project: Project,
  questId: string | undefined,
): { chapter: Chapter; quest: Quest } | undefined {
  if (!questId) return undefined;
  for (const chapter of project.chapters) {
    const quest = chapter.quests.find((candidate) => candidate.id === questId);
    if (quest) return { chapter, quest };
  }
  return undefined;
}

export function countProject(project: Project): { chapters: number; quests: number; nodes: number } {
  let quests = 0;
  let nodes = 0;
  for (const chapter of project.chapters) {
    quests += chapter.quests.length;
    for (const quest of chapter.quests) nodes += quest.nodes.length;
  }
  return { chapters: project.chapters.length, quests, nodes };
}

export function getScopedVariables(project: Project, questId: string): VariableDef[] {
  return project.variables.filter(
    (variable) =>
      variable.scope === 'global' ||
      (variable.scope === 'quest' && variable.questId === questId),
  );
}

export function getVariable(project: Project, variableId: string | undefined): VariableDef | undefined {
  return project.variables.find((variable) => variable.id === variableId);
}

export function entityName(
  project: Project,
  entityId: string | undefined,
  fallback = '',
): string {
  if (!entityId) return fallback;
  return project.world.find((entity) => entity.id === entityId)?.name ?? fallback;
}

export function getWorldByKind(project: Project, kind: WorldEntityKind): WorldEntity[] {
  return project.world.filter((entity) => entity.kind === kind);
}

export function plural(count: number, one: string, few: string, many: string): string {
  const n10 = count % 10;
  const n100 = count % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function slugifyFileTitle(value: string): string {
  return (
    value
      .replace(/[\\/:*?"<>|]+/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 80) || 'project'
  );
}

export function sanitizeVariableKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-zа-яё0-9_]+/gi, '')
    .slice(0, 40);
}
