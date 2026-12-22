import type {
  Chapter,
  CheckInfo,
  ConditionMode,
  ConditionOperator,
  DialogueLine,
  EdgeCondition,
  EdgeEffect,
  EndingTone,
  NodeType,
  Project,
  Quest,
  QuestEdge,
  QuestNode,
  VariableDef,
  VariableType,
  VarValue,
  WorldEntity,
  WorldEntityKind,
} from '../types';
import { layoutNodes } from './layout';
import outlineJson from '../data/campaign-outline.json';

export const CAMPAIGN_PROJECT_ID = 'project-eteriya-teni-nad-konklavom';

const CHAPTER_META: Array<Pick<Chapter, 'id' | 'title' | 'summary'>> = [
  {
    id: 'glava-1',
    title: 'Глава 1. Шёпот в камне',
    summary:
      'Солнцеград, таверна «Пьяный Единорог»: знак культа, нападение и похищенный чертёж запускают расследование. Герои идут по следу от мастерской архитектора до ритуала на площади Морвана, а затем предстают перед князем Люцианом.',
  },
  {
    id: 'glava-2',
    title: 'Глава 2. Удавка голода',
    summary:
      'След ведёт в Верданию: отравленные колодцы, Лига Бесконечного Змея, бухта Трёх Скал и часовня в лесу. Культ охотится за наследием принцессы Ланы, а герои ищут правду и союз с леди Морганой.',
  },
  {
    id: 'glava-3',
    title: 'Глава 3. Кровь Аурелиуса',
    summary:
      'Среброжил оказывается клеткой для души принцессы Ланы. Через Перевал Предателей герои попадают к горным королям Хаймрока, а затем — в Пещеру Забытых Теней, где культ готовит второй Ключ.',
  },
  {
    id: 'glava-4',
    title: 'Глава 4. Глубинная Кузня',
    summary:
      'Пепельные Земли и Глубинная Кузня: испытание раскалённым железом, заговор в тени и Сердце Тьмы. Герои ищут союз с дуэргарами и пытаются помешать Келвину Торну подчинить энергию вулкана.',
  },
  {
    id: 'glava-5',
    title: 'Глава 5. Сердце Тьмы',
    summary:
      'Осаждённый Вестмарш, Улицы Безумия, Врата Собора, Неф Кошмаров и Алтарь Бездны. Финальная битва с Келвином Торном решит судьбу Этерии и Сердечного Камня.',
  },
  {
    id: 'side-solncegrad',
    title: 'Побочные квесты · Солнцеград и окрестности',
    summary:
      'Двадцать шесть побочных историй Солнцеграда, его таверн, гавани, собора и лесных рощ: поручения горожан, интриги знати, контрабанда, проклятия и тайны старого леса.',
  },
  {
    id: 'side-eteriya',
    title: 'Побочные квесты · Дороги Этерии',
    summary:
      'Пять самостоятельных приключений в дороге: заброшенные дома, странные попутчики, морские знаки и тени прошлого.',
  },
  {
    id: 'personal',
    title: 'Личные квесты героев',
    summary:
      'Четыре личных истории Громмаша, Каэля, Мидаса и Сигурда. Их прошлое возвращается — и требует выбора.',
  },
];

const CORE_WORLD: Array<{
  kind: WorldEntityKind;
  name: string;
  role: string;
  description: string;
}> = [
  {
    kind: 'faction',
    name: 'Сыны Безмолвного Шёпота',
    role: 'Тайный культ',
    description:
      'Ищут запретные знания и «слышащих» людей, готовя пробуждение Древнего Бога. Действуют через архивы, шпионов и подпольные лаборатории.',
  },
  {
    kind: 'faction',
    name: 'Лига Бесконечного Змея',
    role: 'Торговая лига',
    description:
      'Богатая и безжалостная организация, которая проникла в Верданию и, как выясняется, связана с культом.',
  },
  {
    kind: 'faction',
    name: 'Орден Алого Рассвета',
    role: 'Воинствующий орден',
    description: 'Инквизиторы и фанатичные служители Этериуса, борющиеся с ересью и колдовством.',
  },
  {
    kind: 'faction',
    name: 'Круг Изумрудной Росы',
    role: 'Друиды Вердании',
    description: 'Хранители лесов под началом леди Морганы. Не доверяют чужакам, но уважают силу и прямоту.',
  },
  {
    kind: 'faction',
    name: 'Гильдия Картографов',
    role: 'Гильдия Солнцеграда',
    description: 'Картографы и архивариусы, чьи старые планы города стали ключом к замыслу культа.',
  },
  {
    kind: 'location',
    name: 'Солнцеград',
    role: 'Столица Ауреи',
    description:
      'Сердце империи и город контрастов: древние стены и подворотни, шумные таверны, Собор Золотого Молота и тёмные кварталы.',
  },
  {
    kind: 'location',
    name: 'Оакхолм',
    role: 'Лесной город Вердании',
    description: 'Город, выросший внутри и вокруг древнего Древа-Города; владение леди Морганы.',
  },
  {
    kind: 'location',
    name: 'Вестмарш',
    role: 'Город-крепость',
    description: 'Приграничный город у Скалистого Хребта, который в финале кампании осаждает орда Гнарра Кровавого Топора.',
  },
  {
    kind: 'location',
    name: 'Пепельные Земли',
    role: 'Край вулканов',
    description: 'Суровые земли дуэргаров и огня, где под горой бьётся Сердце Вулкана.',
  },
  {
    kind: 'location',
    name: 'Хаймрок',
    role: 'Северное княжество',
    description: 'Холодные горы и кланы, которыми правит ярл Ульфрик Скай-Айс.',
  },
  {
    kind: 'item',
    name: 'Среброжил',
    role: 'Клинок принцессы Ланы',
    description: 'Клинок, в который была вкована душа принцессы Ланы. Одновременно оружие и клетка.',
  },
  {
    kind: 'item',
    name: 'Сердечный Камень',
    role: 'Реликвия Этерии',
    description: 'Древний артефакт чистого порядка, вокруг которого была основана империя.',
  },
  {
    kind: 'item',
    name: 'Клинок Эреба',
    role: 'Оружие против богов',
    description: 'Артефакт, который культ собирается выковать из останков принцессы Ланы.',
  },
];

const NODE_TYPES: NodeType[] = [
  'scene',
  'dialogue',
  'choice',
  'check',
  'event',
  'encounter',
  'ending',
];
const ENDING_TONES: EndingTone[] = ['good', 'bad', 'neutral', 'secret'];
const VARIABLE_TYPES: VariableType[] = ['boolean', 'number', 'string'];
const OPERATORS: ConditionOperator[] = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'];
const GENERIC_SPEAKERS = new Set(['вы', 'герой', 'герои', 'игрок', 'рассказчик', 'мастер', 'гм']);

interface OutlineWorldEntry {
  name?: unknown;
  role?: unknown;
  description?: unknown;
}

interface OutlineNode {
  id?: unknown;
  type?: unknown;
  title?: unknown;
  text?: unknown;
  npcNames?: unknown;
  locationName?: unknown;
  dialogue?: unknown;
  check?: unknown;
  endingTone?: unknown;
  notes?: unknown;
}

interface OutlineVariable {
  key?: unknown;
  name?: unknown;
  type?: unknown;
  initial?: unknown;
}

interface OutlineCondition {
  variable?: unknown;
  op?: unknown;
  value?: unknown;
}

interface OutlineEffect {
  type?: unknown;
  variable?: unknown;
  value?: unknown;
  amount?: unknown;
}

interface OutlineEdge {
  id?: unknown;
  source?: unknown;
  target?: unknown;
  label?: unknown;
  conditions?: unknown;
  conditionMode?: unknown;
  effects?: unknown;
}

interface OutlineQuest {
  id?: unknown;
  chapter?: unknown;
  kind?: unknown;
  title?: unknown;
  summary?: unknown;
  start?: unknown;
  variables?: unknown;
  nodes?: unknown;
  edges?: unknown;
}

interface OutlineData {
  quests?: OutlineQuest[];
  world?: {
    npcs?: OutlineWorldEntry[];
    locations?: OutlineWorldEntry[];
    items?: OutlineWorldEntry[];
  };
}

const outline = outlineJson as unknown as OutlineData;

function plain(value: unknown): string {
  return typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
}

class WorldRegistry {
  entities: WorldEntity[] = [];
  private readonly index = new Map<string, WorldEntity>();
  private readonly counters = new Map<WorldEntityKind, number>();

  constructor() {
    for (const entry of CORE_WORLD) {
      this.add(entry.kind, entry.name, entry.role, entry.description);
    }
  }

  add(
    kind: WorldEntityKind,
    nameValue: unknown,
    roleValue: unknown = '',
    descriptionValue: unknown = '',
  ): WorldEntity | null {
    const name = plain(nameValue).replace(/\s+/g, ' ');
    if (!name) return null;
    const key = `${kind}:${name.toLocaleLowerCase('ru-RU')}`;
    const role = plain(roleValue);
    const description = plain(descriptionValue);
    const existing = this.index.get(key);
    if (existing) {
      if (!existing.role && role) existing.role = role;
      if (!existing.description && description) existing.description = description;
      return existing;
    }
    const next = (this.counters.get(kind) ?? 0) + 1;
    this.counters.set(kind, next);
    const prefix =
      kind === 'npc' ? 'npc' : kind === 'location' ? 'loc' : kind === 'item' ? 'item' : 'faction';
    const entity: WorldEntity = {
      id: `${prefix}-${next}`,
      kind,
      name,
      role,
      description,
    };
    this.entities.push(entity);
    this.index.set(key, entity);
    return entity;
  }

  npc(nameValue: unknown): WorldEntity | null {
    const name = plain(nameValue);
    if (!name || GENERIC_SPEAKERS.has(name.toLocaleLowerCase('ru-RU'))) return null;
    return this.add('npc', name);
  }
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(plain).filter(Boolean) : [];
}

function isVariableType(value: unknown): value is VariableType {
  return typeof value === 'string' && (VARIABLE_TYPES as string[]).includes(value);
}

function coerceInitial(type: VariableType, value: unknown): VarValue {
  if (type === 'boolean') return value === true || value === 'true';
  if (type === 'number') {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : 0;
  }
  return value == null ? '' : String(value);
}

function inferVariableType(effectType: unknown, value: unknown): VariableType {
  if (effectType === 'addVariable') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return 'string';
  return 'boolean';
}

function buildQuest(
  outlineQuest: OutlineQuest,
  world: WorldRegistry,
): { quest: Quest; variables: VariableDef[] } {
  const questId = plain(outlineQuest.id);
  if (!questId) throw new Error('В кампании есть квест без идентификатора.');
  const rawNodes = Array.isArray(outlineQuest.nodes) ? (outlineQuest.nodes as OutlineNode[]) : [];
  const rawEdges = Array.isArray(outlineQuest.edges) ? (outlineQuest.edges as OutlineEdge[]) : [];
  if (rawNodes.length === 0) throw new Error(`[${questId}] нет сцен.`);

  const localNodeIds = new Set<string>();
  for (const node of rawNodes) {
    const localId = plain(node.id);
    if (!localId || localNodeIds.has(localId)) {
      throw new Error(`[${questId}] пустой или повторяющийся id узла: «${localId}».`);
    }
    localNodeIds.add(localId);
  }
  const fullNodeId = (localId: string) =>
    localId.startsWith(`${questId}-`) ? localId : `${questId}-${localId}`;

  const variables = new Map<string, VariableDef>();
  let variableCount = 0;
  const ensureVariable = (keyValue: unknown, hintType?: VariableType): VariableDef | null => {
    const key = plain(keyValue);
    if (!key) return null;
    const existing = variables.get(key);
    if (existing) return existing;
    variableCount += 1;
    const type = hintType ?? 'boolean';
    const variable: VariableDef = {
      id: `${questId}-v${variableCount}`,
      name: key,
      key,
      type,
      initial: type === 'boolean' ? false : type === 'number' ? 0 : '',
      scope: 'quest',
      questId,
    };
    variables.set(key, variable);
    return variable;
  };

  const rawVariables = Array.isArray(outlineQuest.variables)
    ? (outlineQuest.variables as OutlineVariable[])
    : [];
  for (const rawVariable of rawVariables) {
    const key = plain(rawVariable.key);
    if (!key || variables.has(key)) continue;
    const type = isVariableType(rawVariable.type) ? rawVariable.type : inferVariableType(undefined, rawVariable.initial);
    variableCount += 1;
    variables.set(key, {
      id: `${questId}-v${variableCount}`,
      name: plain(rawVariable.name) || key,
      key,
      type,
      initial: coerceInitial(type, rawVariable.initial),
      scope: 'quest',
      questId,
    });
  }

  const nodes: QuestNode[] = rawNodes.map((rawNode) => {
    const localId = plain(rawNode.id);
    const type = (NODE_TYPES as string[]).includes(plain(rawNode.type))
      ? (plain(rawNode.type) as NodeType)
      : 'scene';
    const npcIds: string[] = [];
    for (const name of stringArray(rawNode.npcNames)) {
      const entity = world.npc(name);
      if (entity && !npcIds.includes(entity.id)) npcIds.push(entity.id);
    }
    const locationEntity = rawNode.locationName ? world.add('location', plain(rawNode.locationName)) : null;
    const node: QuestNode = {
      id: fullNodeId(localId),
      type,
      title: plain(rawNode.title) || 'Без названия',
      text: plain(rawNode.text),
      position: { x: 0, y: 0 },
      npcIds,
      notes: plain(rawNode.notes),
    };
    if (locationEntity) node.locationId = locationEntity.id;
    if (type === 'dialogue' && Array.isArray(rawNode.dialogue)) {
      const lines: DialogueLine[] = [];
      rawNode.dialogue.forEach((rawLine, index) => {
        if (!rawLine || typeof rawLine !== 'object') return;
        const line = rawLine as { speaker?: unknown; text?: unknown };
        const text = plain(line.text);
        if (!text) return;
        const speaker = line.speaker == null ? null : plain(line.speaker);
        const speakerEntity = speaker ? world.npc(speaker) : null;
        lines.push({
          id: `${fullNodeId(localId)}-d${index + 1}`,
          ...(speakerEntity ? { speakerId: speakerEntity.id } : {}),
          text,
        });
        if (speakerEntity && !npcIds.includes(speakerEntity.id)) npcIds.push(speakerEntity.id);
      });
      node.dialogue = lines;
    }
    if (type === 'check') {
      const rawCheck = (rawNode.check ?? {}) as { skill?: unknown; difficulty?: unknown };
      const difficulty = Number(rawCheck.difficulty);
      const check: CheckInfo = {
        skill: plain(rawCheck.skill) || 'Проверка',
        difficulty: Number.isFinite(difficulty) ? difficulty : 12,
      };
      node.check = check;
    }
    if (type === 'ending') {
      const toneValue = plain(rawNode.endingTone);
      node.endingTone = (ENDING_TONES as string[]).includes(toneValue)
        ? (toneValue as EndingTone)
        : 'neutral';
    }
    return node;
  });

  const edges: QuestEdge[] = [];
  const edgeIds = new Set<string>();
  rawEdges.forEach((rawEdge, edgeIndex) => {
    const sourceLocal = plain(rawEdge.source);
    const targetLocal = plain(rawEdge.target);
    if (!localNodeIds.has(sourceLocal) || !localNodeIds.has(targetLocal)) {
      throw new Error(
        `[${questId}] переход ведёт в неизвестную сцену: «${sourceLocal}» → «${targetLocal}».`,
      );
    }
    const rawEdgeId = plain(rawEdge.id) || `e${edgeIndex + 1}`;
    const baseEdgeId = rawEdgeId.startsWith(`${questId}-`)
      ? rawEdgeId
      : `${questId}-${rawEdgeId}`;
    let edgeId = baseEdgeId;
    let dedupe = 2;
    while (edgeIds.has(edgeId)) edgeId = `${baseEdgeId}-${dedupe++}`;
    edgeIds.add(edgeId);

    const conditions: EdgeCondition[] = [];
    if (Array.isArray(rawEdge.conditions)) {
      (rawEdge.conditions as OutlineCondition[]).forEach((rawCondition) => {
        if (!rawCondition) return;
        const key = plain(rawCondition.variable);
        if (!key) return;
        let variable = variables.get(key);
        if (!variable) {
          variable = ensureVariable(key, inferVariableType(undefined, rawCondition.value)) as VariableDef;
        }
        let operator = (OPERATORS as string[]).includes(plain(rawCondition.op))
          ? (plain(rawCondition.op) as ConditionOperator)
          : 'eq';
        if (
          variable.type !== 'number' &&
          ['gt', 'gte', 'lt', 'lte'].includes(operator)
        ) {
          operator = 'eq';
        }
        conditions.push({
          id: `${edgeId}-c${conditions.length + 1}`,
          subject: 'variable',
          operator,
          variableId: variable.id,
          value: coerceInitial(variable.type, rawCondition.value),
        });
      });
    }

    const effects: EdgeEffect[] = [];
    if (Array.isArray(rawEdge.effects)) {
      (rawEdge.effects as OutlineEffect[]).forEach((rawEffect) => {
        if (!rawEffect) return;
        const type = plain(rawEffect.type);
        if (type === 'setVariable' || type === 'addVariable') {
          const key = plain(rawEffect.variable);
          if (!key) return;
          let variable = variables.get(key);
          if (!variable) {
            variable = ensureVariable(
              key,
              type === 'addVariable' ? 'number' : inferVariableType(type, rawEffect.value),
            ) as VariableDef;
          }
          if (type === 'addVariable') {
            const amountValue = Number(rawEffect.amount ?? rawEffect.value ?? 1);
            effects.push({
              id: `${edgeId}-f${effects.length + 1}`,
              type,
              variableId: variable.id,
              amount: Number.isFinite(amountValue) ? amountValue : 1,
            });
          } else {
            effects.push({
              id: `${edgeId}-f${effects.length + 1}`,
              type,
              variableId: variable.id,
              value: coerceInitial(variable.type, rawEffect.value),
            });
          }
        }
      });
    }

    const modeValue = plain(rawEdge.conditionMode);
    const conditionMode: ConditionMode = modeValue === 'any' ? 'any' : 'all';
    edges.push({
      id: edgeId,
      source: fullNodeId(sourceLocal),
      target: fullNodeId(targetLocal),
      label: plain(rawEdge.label) || 'Далее',
      conditions,
      conditionMode,
      effects,
    });
  });

  if (!localNodeIds.has(plain(outlineQuest.start))) {
    throw new Error(`[${questId}] стартовая сцена «${plain(outlineQuest.start)}» не найдена.`);
  }

  return {
    quest: {
      id: questId,
      title: plain(outlineQuest.title) || 'Квест без названия',
      summary: plain(outlineQuest.summary),
      status: 'ready',
      startNodeId: fullNodeId(plain(outlineQuest.start)),
      nodes: layoutNodes(nodes, edges),
      edges,
    },
    variables: [...variables.values()],
  };
}

export function makeCampaignProject(): Project {
  const now = new Date().toISOString();
  const world = new WorldRegistry();
  const rawWorld = outline.world ?? {};
  for (const entry of rawWorld.npcs ?? []) {
    world.add('npc', entry.name, entry.role, entry.description);
  }
  for (const entry of rawWorld.locations ?? []) {
    world.add('location', entry.name, entry.role, entry.description);
  }
  for (const entry of rawWorld.items ?? []) {
    world.add('item', entry.name, entry.role, entry.description);
  }

  const rawQuests = Array.isArray(outline.quests) ? outline.quests : [];
  const chapterIds = new Set(CHAPTER_META.map((chapter) => chapter.id));
  const grouped = new Map<string, Quest[]>();
  const variables: VariableDef[] = [];

  for (const rawQuest of rawQuests) {
    const chapterId = plain(rawQuest.chapter);
    if (!chapterIds.has(chapterId)) {
      throw new Error(
        `[${plain(rawQuest.id)}] неизвестная глава «${chapterId}». Проверьте данные кампании.`,
      );
    }
    const built = buildQuest(rawQuest, world);
    const list = grouped.get(chapterId) ?? [];
    list.push(built.quest);
    grouped.set(chapterId, list);
    variables.push(...built.variables);
  }

  const defaultRoles: Record<WorldEntityKind, string> = {
    npc: 'Персонаж кампании',
    location: 'Место действия',
    item: 'Предмет',
    faction: 'Фракция',
  };
  for (const entity of world.entities) {
    if (!entity.role) entity.role = defaultRoles[entity.kind];
  }

  return {
    id: CAMPAIGN_PROJECT_ID,
    name: 'Этерия — Тени над Конклавом',
    description:
      'Полная кампания по материалам «Тени над Конклавом»: пять глав, пролог и финалы, 35 второстепенных и личных квестов.',
    chapters: CHAPTER_META.map((meta) => ({
      ...meta,
      quests: grouped.get(meta.id) ?? [],
    })),
    world: world.entities,
    variables,
    createdAt: now,
    updatedAt: now,
  };
}
