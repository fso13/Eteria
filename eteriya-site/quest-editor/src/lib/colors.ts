import type { EndingTone, NodeType } from '../types';

export const NODE_ACCENT: Record<NodeType, string> = {
  scene: '#84b096',
  dialogue: '#d8ad6c',
  choice: '#87aac4',
  check: '#cf9569',
  event: '#a88fce',
  encounter: '#cd8078',
  ending: '#71b4a7',
};

export const TONE_ACCENT: Record<EndingTone, string> = {
  good: '#84b096',
  bad: '#d37e77',
  neutral: '#c8b28f',
  secret: '#a88fce',
};
