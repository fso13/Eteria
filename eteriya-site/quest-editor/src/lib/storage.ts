import { get, set } from 'idb-keyval';
import type { Project } from '../types';
import { normalizeProject } from './export';

const STORAGE_KEY = 'razvilka-state-v1';

export interface SavedAppState {
  projects: Project[];
  activeId: string;
}

export async function loadSavedState(): Promise<SavedAppState | null> {
  try {
    const raw = await get<SavedAppState>(STORAGE_KEY);
    if (!raw || !Array.isArray(raw.projects) || raw.projects.length === 0) return null;
    const projects = raw.projects.map((project) => normalizeProject(project));
    const activeId = projects.some((project) => project.id === raw.activeId)
      ? raw.activeId
      : projects[0].id;
    return { projects, activeId };
  } catch {
    return null;
  }
}

export async function saveAppState(state: SavedAppState): Promise<boolean> {
  try {
    await set(STORAGE_KEY, state);
    return true;
  } catch {
    return false;
  }
}
