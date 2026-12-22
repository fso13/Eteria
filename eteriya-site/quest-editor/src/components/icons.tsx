import type { LucideIcon } from 'lucide-react';
import {
  BookMarked,
  BookOpen,
  CircleAlert,
  Dices,
  Flag,
  GitFork,
  MapPin,
  MessageSquare,
  Package,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  UserRound,
  Variable,
} from 'lucide-react';
import type { NodeType, WorldEntityKind } from '../types';

export const NODE_ICONS: Record<NodeType, LucideIcon> = {
  scene: ScrollText,
  dialogue: MessageSquare,
  choice: GitFork,
  check: Dices,
  event: Sparkles,
  encounter: Swords,
  ending: Flag,
};

export const WORLD_ICONS: Record<WorldEntityKind, LucideIcon> = {
  npc: UserRound,
  location: MapPin,
  item: Package,
  faction: Shield,
};

export const UI_ICONS = {
  book: BookOpen,
  bookMarked: BookMarked,
  alert: CircleAlert,
  variable: Variable,
};
