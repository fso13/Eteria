import type { Project } from '../types';

const HISTORY_LIMIT = 80;
const COALESCE_WINDOW_MS = 900;

export interface LibraryState {
  projects: Project[];
  activeId: string;
  past: Project[];
  future: Project[];
  lastKey?: string;
  lastAt?: number;
}

export type LibraryAction =
  | { type: 'hydrate'; projects: Project[]; activeId: string }
  | { type: 'mutate'; fn: (project: Project) => Project; key?: string; now: number }
  | { type: 'undo'; now: number }
  | { type: 'redo'; now: number }
  | { type: 'openProject'; id: string }
  | { type: 'addProject'; project: Project }
  | { type: 'deleteProject'; id: string };

export const emptyLibraryState: LibraryState = {
  projects: [],
  activeId: '',
  past: [],
  future: [],
};

function stamped(project: Project, now: number): Project {
  return { ...project, updatedAt: new Date(now).toISOString() };
}

export function libraryReducer(state: LibraryState, action: LibraryAction): LibraryState {
  switch (action.type) {
    case 'hydrate':
      return {
        ...state,
        projects: action.projects,
        activeId: action.activeId,
        past: [],
        future: [],
        lastKey: undefined,
        lastAt: undefined,
      };
    case 'mutate': {
      const current = state.projects.find((project) => project.id === state.activeId);
      if (!current) return state;
      const next = action.fn(current);
      if (next === current) return state;
      const coalesce = Boolean(
        action.key &&
          state.lastKey === action.key &&
          state.lastAt !== undefined &&
          action.now - state.lastAt <= COALESCE_WINDOW_MS,
      );
      return {
        ...state,
        projects: state.projects.map((project) =>
          project.id === current.id ? stamped(next, action.now) : project,
        ),
        past: coalesce ? state.past : [...state.past, current].slice(-HISTORY_LIMIT),
        future: [],
        lastKey: action.key,
        lastAt: action.now,
      };
    }
    case 'undo': {
      if (state.past.length === 0) return state;
      const current = state.projects.find((project) => project.id === state.activeId);
      if (!current) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        projects: state.projects.map((project) =>
          project.id === current.id ? stamped(previous, action.now) : project,
        ),
        past: state.past.slice(0, -1),
        future: [current, ...state.future].slice(0, HISTORY_LIMIT),
        lastKey: undefined,
        lastAt: undefined,
      };
    }
    case 'redo': {
      if (state.future.length === 0) return state;
      const current = state.projects.find((project) => project.id === state.activeId);
      if (!current) return state;
      const next = state.future[0];
      return {
        ...state,
        projects: state.projects.map((project) =>
          project.id === current.id ? stamped(next, action.now) : project,
        ),
        past: [...state.past, current].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
        lastKey: undefined,
        lastAt: undefined,
      };
    }
    case 'openProject': {
      if (action.id === state.activeId) return state;
      if (!state.projects.some((project) => project.id === action.id)) return state;
      return {
        ...state,
        activeId: action.id,
        past: [],
        future: [],
        lastKey: undefined,
        lastAt: undefined,
      };
    }
    case 'addProject':
      return {
        ...state,
        projects: [action.project, ...state.projects],
        activeId: action.project.id,
        past: [],
        future: [],
        lastKey: undefined,
        lastAt: undefined,
      };
    case 'deleteProject': {
      if (state.projects.length <= 1) return state;
      const index = state.projects.findIndex((project) => project.id === action.id);
      if (index === -1) return state;
      const remaining = state.projects.filter((project) => project.id !== action.id);
      if (action.id !== state.activeId) {
        return { ...state, projects: remaining };
      }
      const nextIndex = Math.min(index, remaining.length - 1);
      return {
        ...state,
        projects: remaining,
        activeId: remaining[nextIndex].id,
        past: [],
        future: [],
        lastKey: undefined,
        lastAt: undefined,
      };
    }
    default:
      return state;
  }
}
