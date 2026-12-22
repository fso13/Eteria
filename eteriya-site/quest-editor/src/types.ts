export type NodeType =
  | 'scene'
  | 'dialogue'
  | 'choice'
  | 'check'
  | 'event'
  | 'encounter'
  | 'ending';

export type EndingTone = 'good' | 'bad' | 'neutral' | 'secret';

export type QuestStatus = 'draft' | 'ready' | 'done';

export type WorldEntityKind = 'npc' | 'location' | 'item' | 'faction';

export type VarValue = string | number | boolean;
export type VariableType = 'boolean' | 'number' | 'string';
export type VariableScope = 'global' | 'quest';

export type ConditionSubject = 'variable' | 'item' | 'visited';
export type ConditionOperator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'has'
  | 'not_has'
  | 'visited'
  | 'not_visited';

export type ConditionMode = 'all' | 'any';

export type EffectType = 'setVariable' | 'addVariable' | 'giveItem' | 'removeItem';

export interface Point {
  x: number;
  y: number;
}

export interface DialogueLine {
  id: string;
  speakerId?: string;
  text: string;
}

export interface CheckInfo {
  skill: string;
  difficulty: number;
}

export interface QuestNode {
  id: string;
  type: NodeType;
  title: string;
  text: string;
  position: Point;
  npcIds: string[];
  locationId?: string;
  notes: string;
  dialogue?: DialogueLine[];
  check?: CheckInfo;
  endingTone?: EndingTone;
}

export interface EdgeCondition {
  id: string;
  subject: ConditionSubject;
  operator: ConditionOperator;
  variableId?: string;
  itemId?: string;
  nodeId?: string;
  value?: VarValue;
}

export interface EdgeEffect {
  id: string;
  type: EffectType;
  variableId?: string;
  value?: VarValue;
  amount?: number;
  itemId?: string;
}

export interface QuestEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  conditions: EdgeCondition[];
  conditionMode: ConditionMode;
  effects: EdgeEffect[];
}

export interface Quest {
  id: string;
  title: string;
  summary: string;
  status: QuestStatus;
  startNodeId?: string;
  nodes: QuestNode[];
  edges: QuestEdge[];
}

export interface Chapter {
  id: string;
  title: string;
  summary: string;
  quests: Quest[];
}

export interface WorldEntity {
  id: string;
  kind: WorldEntityKind;
  name: string;
  role: string;
  description: string;
}

export interface VariableDef {
  id: string;
  name: string;
  key: string;
  type: VariableType;
  initial: VarValue;
  scope: VariableScope;
  questId?: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  chapters: Chapter[];
  world: WorldEntity[];
  variables: VariableDef[];
  createdAt: string;
  updatedAt: string;
}

export type Selection =
  | { kind: 'node'; id: string }
  | { kind: 'edge'; id: string }
  | null;

export interface Issue {
  id: string;
  severity: 'error' | 'warning';
  title: string;
  detail?: string;
  nodeId?: string;
  edgeId?: string;
}

export interface PlayContext {
  variables: Record<string, VarValue>;
  items: string[];
  visited: string[];
}

export interface PlaySnapshot extends PlayContext {
  currentId: string;
  steps: number;
  trail: { edgeId: string; label: string; targetId: string }[];
}

export interface PlayRun extends PlaySnapshot {
  stack: PlaySnapshot[];
}
