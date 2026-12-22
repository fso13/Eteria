import type { Edge, Node } from '@xyflow/react';
import type { QuestNode } from '../types';

export interface QuestNodeData extends Record<string, unknown> {
  node: QuestNode;
  isStart: boolean;
  hasIssue: boolean;
  locationName?: string;
  npcNames: string[];
}

export type QuestFlowNode = Node<QuestNodeData, 'questNode'>;

export interface QuestEdgeData extends Record<string, unknown> {
  label: string;
  conditionCount: number;
  effectCount: number;
  onSelect: () => void;
}

export type QuestFlowEdge = Edge<QuestEdgeData, 'questEdge'>;
