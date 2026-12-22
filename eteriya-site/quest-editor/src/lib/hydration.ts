import type { Project } from '../types';
import { CAMPAIGN_PROJECT_ID, makeCampaignProject } from './campaign';
import type { SavedAppState } from './storage';

export interface HydrationResult {
  projects: Project[];
  activeId: string;
  campaignSeen: boolean;
  repairedEmptyCampaign: boolean;
}

function isEmptyCampaign(project: Project): boolean {
  return project.id === CAMPAIGN_PROJECT_ID && project.chapters.every((chapter) => chapter.quests.length === 0);
}

/**
 * Приводит локальную библиотеку к состоянию, в котором полная кампания
 * доступна. Пустая кампания — след старой версии-заготовки; её можно
 * безопасно заменить, потому что в ней нет пользовательских квестов.
 * Остальные проекты и уже заполненная кампания не трогаются.
 */
export function resolveHydratedProjects(
  saved: SavedAppState | null,
  campaignSeen: boolean,
): HydrationResult {
  if (!saved) {
    const campaign = makeCampaignProject();
    return {
      projects: [campaign],
      activeId: campaign.id,
      campaignSeen: true,
      repairedEmptyCampaign: false,
    };
  }

  let projects = saved.projects;
  let activeId = saved.activeId;
  let seen = campaignSeen;
  let campaign = projects.find((project) => project.id === CAMPAIGN_PROJECT_ID);
  let repairedEmptyCampaign = false;

  if (campaign && isEmptyCampaign(campaign)) {
    const freshCampaign = makeCampaignProject();
    projects = projects.map((project) =>
      project.id === CAMPAIGN_PROJECT_ID ? freshCampaign : project,
    );
    campaign = freshCampaign;
    activeId = freshCampaign.id;
    repairedEmptyCampaign = true;
  }

  if (!seen) {
    if (!campaign) {
      campaign = makeCampaignProject();
      projects = [campaign, ...projects];
    }
    activeId = campaign.id;
    seen = true;
  }

  return { projects, activeId, campaignSeen: seen, repairedEmptyCampaign };
}
