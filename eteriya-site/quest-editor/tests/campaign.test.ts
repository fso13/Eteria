import { describe, expect, it } from 'vitest';
import { CAMPAIGN_PROJECT_ID, makeCampaignProject } from '../src/lib/campaign';
import { validateQuest } from '../src/lib/validation';
import { buildProjectBundle, parseProjectFile } from '../src/lib/export';

const project = makeCampaignProject();
const quests = project.chapters.flatMap((chapter) => chapter.quests);

describe('полная кампания «Тени над Конклавом»', () => {
  it('собрана из восьми глав и всех квестов', () => {
    expect(project.id).toBe(CAMPAIGN_PROJECT_ID);
    expect(project.chapters).toHaveLength(8);
    expect(project.chapters.map((chapter) => chapter.quests.length)).toEqual([
      5, 4, 4, 4, 4, 26, 5, 4,
    ]);
    expect(quests).toHaveLength(56);
    expect(new Set(quests.map((quest) => quest.id)).size).toBe(quests.length);
    expect(quests.every((quest) => quest.title.trim().length > 0)).toBe(true);
    expect(quests.every((quest) => quest.summary.trim().length > 0)).toBe(true);
  });

  it('каждый граф проходит структурную проверку без ошибок и предупреждений', () => {
    const failures = quests
      .map((quest) => ({ quest, issues: validateQuest(project, quest) }))
      .filter(({ issues }) => issues.length > 0);
    expect(
      failures.map(({ quest, issues }) => ({
        quest: quest.title,
        issues: issues.map((issue) => `${issue.severity}: ${issue.title}`),
      })),
    ).toEqual([]);
  });

  it('все сцены имеют корректные ссылки, а в квестах есть финалы', () => {
    for (const quest of quests) {
      expect(quest.nodes.length, quest.title).toBeGreaterThanOrEqual(4);
      expect(quest.nodes.some((node) => node.type === 'ending'), quest.title).toBe(true);
      const nodeIds = new Set(quest.nodes.map((node) => node.id));
      for (const node of quest.nodes) {
        if (node.type === 'check') {
          expect(node.check?.skill, `${quest.title} / ${node.title}`).toBeTruthy();
          expect(Number.isFinite(node.check?.difficulty), `${quest.title} / ${node.title}`).toBe(
            true,
          );
        }
        if (node.type === 'ending') expect(node.endingTone).toBeTruthy();
        for (const npcId of node.npcIds) {
          expect(project.world.some((entity) => entity.id === npcId), node.title).toBe(true);
        }
        if (node.locationId) {
          expect(project.world.some((entity) => entity.id === node.locationId), node.title).toBe(
            true,
          );
        }
        for (const line of node.dialogue ?? []) {
          if (line.speakerId) {
            expect(project.world.some((entity) => entity.id === line.speakerId), line.text).toBe(
              true,
            );
          }
        }
      }
      for (const edge of quest.edges) {
        expect(nodeIds.has(edge.source), edge.id).toBe(true);
        expect(nodeIds.has(edge.target), edge.id).toBe(true);
      }
    }
  });

  it('у кампании есть справочник мира и корректные переменные квестов', () => {
    expect(project.world.some((entity) => entity.kind === 'npc')).toBe(true);
    expect(project.world.some((entity) => entity.kind === 'location')).toBe(true);
    expect(project.world.some((entity) => entity.kind === 'item')).toBe(true);
    expect(new Set(project.world.map((entity) => entity.id)).size).toBe(project.world.length);
    expect(
      new Set(project.world.map((entity) => `${entity.kind}:${entity.name.toLocaleLowerCase('ru-RU')}`))
        .size,
    ).toBe(project.world.length);
    for (const variable of project.variables) {
      expect(variable.scope).toBe('quest');
      expect(quests.some((quest) => quest.id === variable.questId), variable.name).toBe(true);
    }
  });

  it('файл .etrquest сохраняет и возвращает всю кампанию', () => {
    const parsed = parseProjectFile(buildProjectBundle(project), 'teni-nad-konklavom.etrquest');
    expect(parsed.project.chapters).toHaveLength(8);
    expect(parsed.project.chapters.flatMap((chapter) => chapter.quests)).toHaveLength(quests.length);
    expect(parsed.project.chapters[0].quests[0].nodes).toHaveLength(quests[0].nodes.length);
    expect(parsed.project.chapters[0].quests[0].edges).toEqual(quests[0].edges);
    expect(parsed.project.world).toHaveLength(project.world.length);
  });
});
