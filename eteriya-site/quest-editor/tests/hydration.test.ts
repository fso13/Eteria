import { describe, expect, it } from 'vitest';
import { CAMPAIGN_PROJECT_ID, makeCampaignProject } from '../src/lib/campaign';
import { resolveHydratedProjects } from '../src/lib/hydration';
import type { Project } from '../src/types';

function questCount(project: Project): number {
  return project.chapters.reduce((total, chapter) => total + chapter.quests.length, 0);
}

function projectOf(projects: Project[], id: string): Project {
  const project = projects.find((candidate) => candidate.id === id);
  if (!project) throw new Error(`Проект ${id} не найден`);
  return project;
}

describe('восстановление локальной библиотеки', () => {
  it('на чистом браузере создаёт полную кампанию', () => {
    const result = resolveHydratedProjects(null, false);
    expect(result.projects).toHaveLength(1);
    expect(result.activeId).toBe(CAMPAIGN_PROJECT_ID);
    expect(questCount(result.projects[0])).toBe(56);
  });

  it('добавляет полную кампанию к старой библиотеке, не удаляя старые проекты', () => {
    const legacy: Project = { ...makeCampaignProject(), id: 'old-project', name: 'Старый проект' };
    const result = resolveHydratedProjects(
      { projects: [legacy], activeId: legacy.id },
      false,
    );
    expect(result.projects).toHaveLength(2);
    expect(result.projects.some((project) => project.id === 'old-project')).toBe(true);
    expect(result.activeId).toBe(CAMPAIGN_PROJECT_ID);
    expect(questCount(projectOf(result.projects, CAMPAIGN_PROJECT_ID))).toBe(56);
  });

  it('чинит пустую кампанию-заготовку, сохраняя остальные проекты', () => {
    const emptyCampaign = makeCampaignProject();
    emptyCampaign.chapters = emptyCampaign.chapters.map((chapter) => ({
      ...chapter,
      quests: [],
    }));
    emptyCampaign.variables = [];
    const userProject: Project = {
      ...makeCampaignProject(),
      id: 'user-project',
      name: 'Мой проект',
    };
    const result = resolveHydratedProjects(
      { projects: [emptyCampaign, userProject], activeId: 'user-project' },
      true,
    );
    expect(result.repairedEmptyCampaign).toBe(true);
    expect(result.activeId).toBe(CAMPAIGN_PROJECT_ID);
    expect(questCount(projectOf(result.projects, CAMPAIGN_PROJECT_ID))).toBe(56);
    expect(questCount(projectOf(result.projects, 'user-project'))).toBe(56);
    expect(result.projects).toHaveLength(2);
  });

  it('не трогает заполненную кампанию и не возвращает её после осознанного удаления', () => {
    const campaign = makeCampaignProject();
    const other = { ...campaign, id: 'other', name: 'Другой проект' };
    const keep = resolveHydratedProjects(
      { projects: [campaign, other], activeId: 'other' },
      true,
    );
    expect(keep.projects).toHaveLength(2);
    expect(keep.activeId).toBe('other');
    expect(questCount(projectOf(keep.projects, CAMPAIGN_PROJECT_ID))).toBe(56);

    const deleted = resolveHydratedProjects({ projects: [other], activeId: 'other' }, true);
    expect(deleted.projects).toHaveLength(1);
    expect(deleted.projects.some((project) => project.id === CAMPAIGN_PROJECT_ID)).toBe(false);
    expect(deleted.activeId).toBe('other');
  });
});
