import type {
  EdgeCondition,
  EdgeEffect,
  Issue,
  Project,
  Quest,
  QuestEdge,
  QuestNode,
  VariableDef,
} from '../types';
import { getVariable, entityName } from './model';
import { CONDITION_OPERATORS, variableIsAvailable } from './runtime';

function isValidVariableForQuest(variable: VariableDef | undefined, quest: Quest): variable is VariableDef {
  return Boolean(variable && variableIsAvailable(variable, quest.id));
}

function validateCondition(
  project: Project,
  quest: Quest,
  condition: EdgeCondition,
): { title: string; detail?: string } | null {
  if (condition.subject === 'variable') {
    if (!condition.variableId) {
      return { title: 'Не выбрана переменная в условии', detail: 'Откройте переход и заполните условие.' };
    }
    const variable = getVariable(project, condition.variableId);
    if (!isValidVariableForQuest(variable, quest)) {
      return {
        title: 'Условие ссылается на недоступную переменную',
        detail: 'Переменная удалена или принадлежит другому квесту.',
      };
    }
    if (condition.value === undefined) {
      return {
        title: 'Не задано значение в условии',
        detail: `Для переменной «${variable.name}» не указано, с чем сравнивать её значение.`,
      };
    }
    const allowed = CONDITION_OPERATORS.variable.some((item) => item.value === condition.operator);
    if (!allowed) {
      return {
        title: 'Неподходящий оператор в условии',
        detail: 'Для переменной доступны только сравнения значений.',
      };
    }
    if (
      (condition.operator === 'gt' ||
        condition.operator === 'gte' ||
        condition.operator === 'lt' ||
        condition.operator === 'lte') &&
      variable.type !== 'number'
    ) {
      return {
        title: 'Сравнение больше / меньше для нечисловой переменной',
        detail: `Переменная «${variable.name}» имеет тип «${variable.type}».`,
      };
    }
    return null;
  }

  if (condition.subject === 'item') {
    if (!condition.itemId) return { title: 'Не выбран предмет в условии' };
    const item = project.world.find((entity) => entity.id === condition.itemId);
    if (!item || item.kind !== 'item') {
      return { title: 'Условие ссылается на неизвестный предмет' };
    }
    if (condition.operator !== 'has' && condition.operator !== 'not_has') {
      return { title: 'Неподходящий оператор для предмета в условии' };
    }
    return null;
  }

  if (!condition.nodeId) return { title: 'Не выбрана сцена в условии' };
  if (!quest.nodes.some((node) => node.id === condition.nodeId)) {
    return { title: 'Условие ссылается на неизвестную сцену' };
  }
  if (condition.operator !== 'visited' && condition.operator !== 'not_visited') {
    return { title: 'Неподходящий оператор для посещённой сцены' };
  }
  return null;
}

function validateEffect(
  project: Project,
  quest: Quest,
  effect: EdgeEffect,
): { title: string; detail?: string } | null {
  if (effect.type === 'giveItem' || effect.type === 'removeItem') {
    if (!effect.itemId) return { title: 'Не выбран предмет в последствии' };
    const item = project.world.find((entity) => entity.id === effect.itemId);
    if (!item || item.kind !== 'item') {
      return { title: 'Последствие ссылается на неизвестный предмет' };
    }
    return null;
  }

  if (!effect.variableId) return { title: 'Не выбрана переменная в последствии' };
  const variable = getVariable(project, effect.variableId);
  if (!isValidVariableForQuest(variable, quest)) {
    return {
      title: 'Последствие ссылается на недоступную переменную',
      detail: 'Переменная удалена или принадлежит другому квесту.',
    };
  }

  if (effect.type === 'addVariable') {
    if (variable.type !== 'number') {
      return {
        title: 'Изменять число можно только у числовой переменной',
        detail: `Переменная «${variable.name}» имеет другой тип.`,
      };
    }
    if (typeof effect.amount !== 'number' || !Number.isFinite(effect.amount)) {
      return { title: 'Не задано число в последствии' };
    }
    return null;
  }

  if (effect.value === undefined) {
    return {
      title: 'Не задано значение в последствии',
      detail: `Переменной «${variable.name}» не назначено значение.`,
    };
  }
  return null;
}

function outgoingOf(quest: Quest, nodeId: string): QuestEdge[] {
  return quest.edges.filter((edge) => edge.source === nodeId);
}

export function validateQuest(project: Project, quest: Quest): Issue[] {
  const issues: Issue[] = [];
  const add = (issue: Issue) => issues.push(issue);
  const nodesById = new Map<string, QuestNode>(quest.nodes.map((node) => [node.id, node]));

  if (quest.nodes.length === 0) {
    add({
      id: 'empty-quest',
      severity: 'error',
      title: 'В квесте нет ни одной сцены',
      detail: 'Добавьте стартовую сцену, чтобы собрать граф приключения.',
    });
    return issues;
  }

  const startNode = quest.startNodeId ? nodesById.get(quest.startNodeId) : undefined;
  if (!quest.startNodeId) {
    add({
      id: 'missing-start',
      severity: 'error',
      title: 'Не выбрана стартовая сцена',
      detail: 'Выберите сцену и нажмите «Сделать стартом» в инспекторе.',
    });
  } else if (!startNode) {
    add({
      id: 'broken-start',
      severity: 'error',
      title: 'Стартовая сцена не найдена',
      detail: 'Сцена была удалена или файл повреждён. Назначьте новый старт.',
    });
  } else if (startNode.type === 'ending') {
    add({
      id: 'start-is-ending',
      severity: 'warning',
      title: 'Квест начинается сразу с финала',
      detail: 'Проверьте, что стартовая сцена действительно должна быть финалом.',
      nodeId: startNode.id,
    });
  }

  for (const node of quest.nodes) {
    const outgoing = outgoingOf(quest, node.id);
    if (!node.title.trim()) {
      add({
        id: `no-title-${node.id}`,
        severity: 'error',
        title: 'У сцены нет названия',
        detail: 'Название отображается на карточке и помогает ориентироваться в графе.',
        nodeId: node.id,
      });
    }
    if (node.type !== 'ending' && outgoing.length === 0) {
      add({
        id: `dead-end-${node.id}`,
        severity: 'warning',
        title: 'Тупик: из сцены нет переходов',
        detail: `«${node.title || 'Без названия'}» — не финал, но игрок не сможет пойти дальше.`,
        nodeId: node.id,
      });
    }
    if (node.type === 'ending' && outgoing.length > 0) {
      add({
        id: `ending-outgoing-${node.id}`,
        severity: 'warning',
        title: 'Из финала есть исходящие переходы',
        detail: `«${node.title || 'Без названия'}» помечена как финал, но продолжает ветку.`,
        nodeId: node.id,
      });
    }
    if (outgoing.length > 0 && outgoing.every((edge) => edge.conditions.length > 0)) {
      add({
        id: `all-conditional-${node.id}`,
        severity: 'warning',
        title: 'Все переходы из сцены условные',
        detail: `«${node.title || 'Без названия'}»: если ни одно условие не выполнится, игрок застрянет.`,
        nodeId: node.id,
      });
    }
    if (node.type === 'check' && (!node.check || !node.check.skill.trim() || !Number.isFinite(node.check.difficulty))) {
      add({
        id: `check-missing-${node.id}`,
        severity: 'warning',
        title: 'У проверки не заполнены параметры',
        detail: 'Укажите навык и сложность проверки в инспекторе.',
        nodeId: node.id,
      });
    }
  }

  for (const edge of quest.edges) {
    const source = nodesById.get(edge.source);
    const target = nodesById.get(edge.target);
    if (!source || !target) {
      add({
        id: `broken-edge-${edge.id}`,
        severity: 'error',
        title: 'Переход ведёт в несуществующую сцену',
        detail: 'Удалите повреждённый переход или восстановите сцену.',
        edgeId: edge.id,
      });
      continue;
    }
    if (edge.conditions.length > 0) {
      edge.conditions.forEach((condition, index) => {
        const problem = validateCondition(project, quest, condition);
        if (problem) {
          add({
            id: `condition-${edge.id}-${condition.id || index}`,
            severity: 'error',
            title: problem.title,
            detail: `Переход «${source.title}» → «${target.title}». ${problem.detail ?? ''}`.trim(),
            edgeId: edge.id,
          });
        }
      });
    }
    edge.effects.forEach((effect, index) => {
      const problem = validateEffect(project, quest, effect);
      if (problem) {
        add({
          id: `effect-${edge.id}-${effect.id || index}`,
          severity: 'error',
          title: problem.title,
          detail: `Переход «${source.title}» → «${target.title}». ${problem.detail ?? ''}`.trim(),
          edgeId: edge.id,
        });
      }
    });
  }

  if (startNode) {
    const reachable = new Set<string>();
    const queue: string[] = [startNode.id];
    while (queue.length > 0) {
      const current = queue.shift() as string;
      if (reachable.has(current)) continue;
      reachable.add(current);
      for (const edge of quest.edges) {
        if (edge.source !== current) continue;
        if (!nodesById.has(edge.target)) continue;
        if (!reachable.has(edge.target)) queue.push(edge.target);
      }
    }
    for (const node of quest.nodes) {
      if (!reachable.has(node.id)) {
        add({
          id: `unreachable-${node.id}`,
          severity: 'warning',
          title: 'Сцена недостижима из старта',
          detail: `«${node.title || 'Без названия'}»: к ней не ведёт ни один путь от стартовой сцены.`,
          nodeId: node.id,
        });
      }
    }
  }

  return issues;
}

export function validationSummary(issues: Issue[]): { errors: number; warnings: number } {
  return {
    errors: issues.filter((issue) => issue.severity === 'error').length,
    warnings: issues.filter((issue) => issue.severity === 'warning').length,
  };
}

export function issueNodeIds(issues: Issue[]): Set<string> {
  const result = new Set<string>();
  for (const issue of issues) {
    if (issue.nodeId) result.add(issue.nodeId);
  }
  return result;
}

export function edgeSummary(project: Project, edge: QuestEdge): string {
  const parts: string[] = [];
  if (edge.conditions.length > 0) {
    parts.push(
      edge.conditions
        .map((condition) => {
          if (condition.subject === 'variable') {
            return getVariable(project, condition.variableId)?.name ?? 'условие';
          }
          if (condition.subject === 'item') {
            return entityName(project, condition.itemId, 'предмет');
          }
          return 'посещённая сцена';
        })
        .join(edge.conditionMode === 'all' ? ' И ' : ' ИЛИ '),
    );
  }
  if (edge.effects.length > 0) parts.push(`последствий: ${edge.effects.length}`);
  return parts.join(' · ');
}
