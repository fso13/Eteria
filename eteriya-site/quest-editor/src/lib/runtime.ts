import type {
  ConditionMode,
  ConditionOperator,
  ConditionSubject,
  EdgeCondition,
  EdgeEffect,
  PlayContext,
  PlayRun,
  PlaySnapshot,
  Project,
  Quest,
  QuestEdge,
  VarValue,
  VariableDef,
} from '../types';
import { entityName, getScopedVariables, getVariable } from './model';

export const CONDITION_OPERATORS: Record<
  ConditionSubject,
  { value: ConditionOperator; label: string }[]
> = {
  variable: [
    { value: 'eq', label: 'равно' },
    { value: 'neq', label: 'не равно' },
    { value: 'gt', label: 'больше' },
    { value: 'gte', label: 'больше или равно' },
    { value: 'lt', label: 'меньше' },
    { value: 'lte', label: 'меньше или равно' },
  ],
  item: [
    { value: 'has', label: 'есть у игрока' },
    { value: 'not_has', label: 'нет у игрока' },
  ],
  visited: [
    { value: 'visited', label: 'посещена' },
    { value: 'not_visited', label: 'не посещена' },
  ],
};

export const EFFECT_TYPE_LABEL: Record<EdgeEffect['type'], string> = {
  setVariable: 'Установить переменную',
  addVariable: 'Изменить число',
  giveItem: 'Выдать предмет',
  removeItem: 'Забрать предмет',
};

export function variableIsAvailable(variable: VariableDef, questId: string): boolean {
  return variable.scope === 'global' || variable.questId === questId;
}

export function coerceValue(value: unknown, variable: VariableDef): VarValue {
  if (variable.type === 'boolean') {
    return value === true || value === 'true' || value === 1;
  }
  if (variable.type === 'number') {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : 0;
  }
  return value == null ? '' : String(value);
}

export function createInitialContext(project: Project, quest: Quest): PlayContext {
  const variables: Record<string, VarValue> = {};
  for (const variable of getScopedVariables(project, quest.id)) {
    variables[variable.id] = variable.initial;
  }
  return { variables, items: [], visited: [] };
}

export function conditionMatches(
  project: Project,
  condition: EdgeCondition,
  context: PlayContext,
): boolean {
  if (condition.subject === 'variable') {
    const variable = getVariable(project, condition.variableId);
    if (!variable || condition.value === undefined) return false;
    const current = coerceValue(context.variables[variable.id] ?? variable.initial, variable);
    const expected = coerceValue(condition.value, variable);
    switch (condition.operator) {
      case 'eq':
        return current === expected;
      case 'neq':
        return current !== expected;
      case 'gt':
        return Number(current) > Number(expected);
      case 'gte':
        return Number(current) >= Number(expected);
      case 'lt':
        return Number(current) < Number(expected);
      case 'lte':
        return Number(current) <= Number(expected);
      default:
        return false;
    }
  }
  if (condition.subject === 'item') {
    const has = Boolean(condition.itemId) && context.items.includes(condition.itemId as string);
    if (condition.operator === 'has') return has;
    if (condition.operator === 'not_has') return !has;
    return false;
  }
  const visited = Boolean(condition.nodeId) && context.visited.includes(condition.nodeId as string);
  if (condition.operator === 'visited') return visited;
  if (condition.operator === 'not_visited') return !visited;
  return false;
}

export function conditionsMatch(
  project: Project,
  conditions: EdgeCondition[],
  mode: ConditionMode,
  context: PlayContext,
): boolean {
  if (conditions.length === 0) return true;
  const matches = conditions.map((condition) => conditionMatches(project, condition, context));
  return mode === 'any' ? matches.some(Boolean) : matches.every(Boolean);
}

export function edgeIsAvailable(
  project: Project,
  quest: Quest,
  edge: QuestEdge,
  currentId: string,
  context: PlayContext,
): boolean {
  if (edge.source !== currentId) return false;
  if (!quest.nodes.some((node) => node.id === edge.target)) return false;
  return conditionsMatch(project, edge.conditions, edge.conditionMode, context);
}

export function availableEdges(
  project: Project,
  quest: Quest,
  currentId: string,
  context: PlayContext,
): QuestEdge[] {
  return quest.edges.filter((edge) => edgeIsAvailable(project, quest, edge, currentId, context));
}

export function applyEffects(
  project: Project,
  questId: string,
  effects: EdgeEffect[],
  context: PlayContext,
): PlayContext {
  const next: PlayContext = {
    variables: { ...context.variables },
    items: [...context.items],
    visited: [...context.visited],
  };

  for (const effect of effects) {
    if (effect.type === 'giveItem') {
      if (effect.itemId && !next.items.includes(effect.itemId)) next.items.push(effect.itemId);
      continue;
    }
    if (effect.type === 'removeItem') {
      if (effect.itemId) next.items = next.items.filter((id) => id !== effect.itemId);
      continue;
    }

    const variable = getVariable(project, effect.variableId);
    if (!variable || !variableIsAvailable(variable, questId)) continue;

    if (effect.type === 'addVariable' && variable.type === 'number') {
      const current = Number(next.variables[variable.id] ?? variable.initial);
      const amount = Number(effect.amount ?? 0);
      next.variables[variable.id] = Number.isFinite(amount)
        ? current + amount
        : current;
      continue;
    }

    if (effect.type === 'setVariable' && effect.value !== undefined) {
      next.variables[variable.id] = coerceValue(effect.value, variable);
    }
  }

  return next;
}

function snapshotOf(run: PlayRun): PlaySnapshot {
  return {
    currentId: run.currentId,
    variables: { ...run.variables },
    items: [...run.items],
    visited: [...run.visited],
    steps: run.steps,
    trail: [...run.trail],
  };
}

export function createInitialRun(project: Project, quest: Quest): PlayRun | null {
  const start = quest.nodes.find((node) => node.id === quest.startNodeId);
  if (!start) return null;
  const context = createInitialContext(project, quest);
  return {
    ...context,
    currentId: start.id,
    visited: [start.id],
    steps: 0,
    trail: [],
    stack: [],
  };
}

export function advanceRun(
  project: Project,
  quest: Quest,
  run: PlayRun,
  edge: QuestEdge,
): PlayRun {
  const target = quest.nodes.find((node) => node.id === edge.target);
  if (!target) return run;
  const applied = applyEffects(project, quest.id, edge.effects, {
    variables: run.variables,
    items: run.items,
    visited: run.visited,
  });
  return {
    ...applied,
    currentId: target.id,
    visited: applied.visited.includes(target.id)
      ? applied.visited
      : [...applied.visited, target.id],
    steps: run.steps + 1,
    trail: [
      ...run.trail,
      { edgeId: edge.id, label: edge.label.trim() || 'Далее', targetId: target.id },
    ],
    stack: [...run.stack, snapshotOf(run)],
  };
}

export function goBack(run: PlayRun): PlayRun {
  if (run.stack.length === 0) return run;
  const stack = [...run.stack];
  const previous = stack.pop() as PlaySnapshot;
  return { ...previous, stack };
}

function formatRawValue(value: VarValue | undefined): string {
  if (value === undefined) return '…';
  if (typeof value === 'boolean') return value ? 'да' : 'нет';
  if (typeof value === 'number') return String(value);
  return `«${value}»`;
}

export function describeCondition(project: Project, condition: EdgeCondition): string {
  if (condition.subject === 'variable') {
    const variable = getVariable(project, condition.variableId);
    const operator =
      CONDITION_OPERATORS.variable.find((item) => item.value === condition.operator)?.label ??
      condition.operator;
    return `${variable?.name ?? 'Неизвестная переменная'} ${operator} ${formatRawValue(condition.value)}`;
  }
  if (condition.subject === 'item') {
    const name = entityName(project, condition.itemId, 'Неизвестный предмет');
    return condition.operator === 'has'
      ? `Предмет «${name}» есть у игрока`
      : `Предмета «${name}» нет у игрока`;
  }
  const name = project.chapters
    .flatMap((chapter) => chapter.quests)
    .flatMap((quest) => quest.nodes)
    .find((node) => node.id === condition.nodeId)?.title;
  const visitLabel = condition.operator === 'visited' ? 'посещена' : 'не посещена';
  return `Сцена «${name ?? 'Неизвестная сцена'}» ${visitLabel}`;
}

export function describeEffect(project: Project, effect: EdgeEffect): string {
  if (effect.type === 'giveItem') {
    return `Выдать: ${entityName(project, effect.itemId, 'неизвестный предмет')}`;
  }
  if (effect.type === 'removeItem') {
    return `Забрать: ${entityName(project, effect.itemId, 'неизвестный предмет')}`;
  }
  const variable = getVariable(project, effect.variableId);
  if (effect.type === 'addVariable') {
    const amount = Number(effect.amount ?? 0);
    const sign = amount >= 0 ? '+' : '';
    return `${variable?.name ?? 'Неизвестная переменная'}: ${sign}${amount}`;
  }
  return `${variable?.name ?? 'Неизвестная переменная'} = ${formatRawValue(effect.value)}`;
}

export function describeConditionsShort(
  project: Project,
  quest: Quest,
  edge: QuestEdge,
): string {
  if (edge.conditions.length === 0) return 'Условий нет';
  const items = edge.conditions.map((condition) => describeConditionForQuest(project, quest, condition));
  return `${edge.conditionMode === 'all' ? 'И' : 'ИЛИ'}: ${items.join('; ')}`;
}

function describeConditionForQuest(project: Project, quest: Quest, condition: EdgeCondition): string {
  if (condition.subject === 'visited') {
    const name = quest.nodes.find((node) => node.id === condition.nodeId)?.title;
    const label = condition.operator === 'visited' ? 'посещена' : 'не посещена';
    return `Сцена «${name ?? 'Неизвестная сцена'}» ${label}`;
  }
  return describeCondition(project, condition);
}

export function formatVariableValue(value: VarValue): string {
  return formatRawValue(value);
}
