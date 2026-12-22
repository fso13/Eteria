import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type {
  Chapter,
  CheckInfo,
  ConditionMode,
  ConditionOperator,
  ConditionSubject,
  DialogueLine,
  EdgeCondition,
  EdgeEffect,
  EffectType,
  EndingTone,
  NodeType,
  Project,
  Quest,
  QuestEdge,
  QuestNode,
  QuestStatus,
  VarValue,
  VariableDef,
  VariableScope,
  VariableType,
  WorldEntity,
  WorldEntityKind,
} from '../types';
import {
  createDialogueLine,
  defaultVariableValue,
  uid,
} from './model';

export const FORMAT_NAME = 'etrquest';
export const FORMAT_VERSION = 1;

export interface BundleManifest {
  format: typeof FORMAT_NAME;
  formatVersion: number;
  app: 'Развилка';
  appVersion: string;
  exportedAt: string;
  title: string;
  projectId: string;
  projectUpdatedAt: string;
}

const NODE_TYPES: NodeType[] = [
  'scene',
  'dialogue',
  'choice',
  'check',
  'event',
  'encounter',
  'ending',
];
const STATUSES: QuestStatus[] = ['draft', 'ready', 'done'];
const TONES: EndingTone[] = ['good', 'bad', 'neutral', 'secret'];
const KINDS: WorldEntityKind[] = ['npc', 'location', 'item', 'faction'];
const VAR_TYPES: VariableType[] = ['boolean', 'number', 'string'];
const VAR_SCOPES: VariableScope[] = ['global', 'quest'];
const SUBJECTS: ConditionSubject[] = ['variable', 'item', 'visited'];
const EFFECTS: EffectType[] = ['setVariable', 'addVariable', 'giveItem', 'removeItem'];
const OPERATORS: ConditionOperator[] = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'has',
  'not_has',
  'visited',
  'not_visited',
];

type R = Record<string, unknown>;

function asRecord(value: unknown, path: string): R {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Повреждён файл проекта: «${path}» должен быть объектом.`);
  }
  return value as R;
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function idOf(value: unknown, path: string, fallbackPrefix: string): string {
  if (typeof value === 'string' && value.trim()) return value;
  if (value == null) return uid(fallbackPrefix);
  throw new Error(`Повреждён файл проекта: у «${path}» отсутствует идентификатор.`);
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function arrayOf(value: unknown, path: string): unknown[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new Error(`Повреждён файл проекта: «${path}» должен быть массивом.`);
  return value;
}

function optionalValue(value: unknown): VarValue | undefined {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  return undefined;
}

function normalizeDialogue(raw: unknown, path: string): DialogueLine[] {
  return arrayOf(raw, path).map((entry, index) => {
    const line = asRecord(entry, `${path}[${index}]`);
    return {
      id: idOf(line.id, `${path}[${index}].id`, 'line'),
      speakerId: typeof line.speakerId === 'string' ? line.speakerId : undefined,
      text: text(line.text),
    };
  });
}

function normalizeCheck(raw: unknown, path: string): CheckInfo {
  const check = asRecord(raw, path);
  const difficulty = Number(check.difficulty);
  return {
    skill: text(check.skill, 'Внимание'),
    difficulty: Number.isFinite(difficulty) ? difficulty : 12,
  };
}

function normalizeCondition(raw: unknown, path: string): EdgeCondition {
  const source = asRecord(raw, path);
  const subject = oneOf<ConditionSubject>(source.subject, SUBJECTS, 'variable');
  const operator = oneOf<ConditionOperator>(source.operator, OPERATORS, 'eq');
  const condition: EdgeCondition = {
    id: idOf(source.id, `${path}.id`, 'cond'),
    subject,
    operator,
  };
  if (typeof source.variableId === 'string') condition.variableId = source.variableId;
  if (typeof source.itemId === 'string') condition.itemId = source.itemId;
  if (typeof source.nodeId === 'string') condition.nodeId = source.nodeId;
  const value = optionalValue(source.value);
  if (value !== undefined) condition.value = value;
  return condition;
}

function normalizeEffect(raw: unknown, path: string): EdgeEffect {
  const source = asRecord(raw, path);
  const type = oneOf<EffectType>(source.type, EFFECTS, 'setVariable');
  const effect: EdgeEffect = { id: idOf(source.id, `${path}.id`, 'fx'), type };
  if (typeof source.variableId === 'string') effect.variableId = source.variableId;
  if (typeof source.itemId === 'string') effect.itemId = source.itemId;
  const value = optionalValue(source.value);
  if (value !== undefined) effect.value = value;
  if (typeof source.amount === 'number' && Number.isFinite(source.amount)) effect.amount = source.amount;
  return effect;
}

function normalizeNode(raw: unknown, path: string): QuestNode {
  const node = asRecord(raw, path);
  const position = asRecord(node.position, `${path}.position`);
  const x = Number(position.x);
  const y = Number(position.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`Повреждён файл проекта: у сцены ${path} нет корректной позиции на холсте.`);
  }
  const type = oneOf<NodeType>(node.type, NODE_TYPES, 'scene');
  const result: QuestNode = {
    id: idOf(node.id, `${path}.id`, 'node'),
    type,
    title: text(node.title),
    text: text(node.text),
    position: { x, y },
    npcIds: arrayOf(node.npcIds, `${path}.npcIds`).filter(
      (item): item is string => typeof item === 'string',
    ),
    notes: text(node.notes),
  };
  if (typeof node.locationId === 'string' && node.locationId) result.locationId = node.locationId;
  if (node.dialogue != null) result.dialogue = normalizeDialogue(node.dialogue, `${path}.dialogue`);
  if (type === 'dialogue' && !result.dialogue) result.dialogue = [createDialogueLine()];
  if (node.check != null) result.check = normalizeCheck(node.check, `${path}.check`);
  if (type === 'check' && !result.check) result.check = { skill: 'Внимание', difficulty: 12 };
  if (node.endingTone != null) result.endingTone = oneOf<EndingTone>(node.endingTone, TONES, 'neutral');
  if (type === 'ending' && !result.endingTone) result.endingTone = 'neutral';
  return result;
}

function normalizeEdge(raw: unknown, path: string): QuestEdge {
  const edge = asRecord(raw, path);
  if (typeof edge.source !== 'string' || typeof edge.target !== 'string') {
    throw new Error(`Повреждён файл проекта: переход ${path} не содержит source и target.`);
  }
  return {
    id: idOf(edge.id, `${path}.id`, 'edge'),
    source: edge.source,
    target: edge.target,
    label: text(edge.label),
    conditions: arrayOf(edge.conditions, `${path}.conditions`).map((item, index) =>
      normalizeCondition(item, `${path}.conditions[${index}]`),
    ),
    conditionMode: oneOf<ConditionMode>(edge.conditionMode, ['all', 'any'], 'all'),
    effects: arrayOf(edge.effects, `${path}.effects`).map((item, index) =>
      normalizeEffect(item, `${path}.effects[${index}]`),
    ),
  };
}

function normalizeQuest(raw: unknown, path: string): Quest {
  const quest = asRecord(raw, path);
  return {
    id: idOf(quest.id, `${path}.id`, 'quest'),
    title: text(quest.title, 'Квест без названия'),
    summary: text(quest.summary),
    status: oneOf<QuestStatus>(quest.status, STATUSES, 'draft'),
    startNodeId: typeof quest.startNodeId === 'string' ? quest.startNodeId : undefined,
    nodes: arrayOf(quest.nodes, `${path}.nodes`).map((item, index) =>
      normalizeNode(item, `${path}.nodes[${index}]`),
    ),
    edges: arrayOf(quest.edges, `${path}.edges`).map((item, index) =>
      normalizeEdge(item, `${path}.edges[${index}]`),
    ),
  };
}

function normalizeChapter(raw: unknown, path: string): Chapter {
  const chapter = asRecord(raw, path);
  return {
    id: idOf(chapter.id, `${path}.id`, 'chapter'),
    title: text(chapter.title, 'Глава без названия'),
    summary: text(chapter.summary),
    quests: arrayOf(chapter.quests, `${path}.quests`).map((item, index) =>
      normalizeQuest(item, `${path}.quests[${index}]`),
    ),
  };
}

function normalizeWorldEntity(raw: unknown, path: string): WorldEntity {
  const entity = asRecord(raw, path);
  return {
    id: idOf(entity.id, `${path}.id`, 'world'),
    kind: oneOf<WorldEntityKind>(entity.kind, KINDS, 'npc'),
    name: text(entity.name, 'Без названия'),
    role: text(entity.role),
    description: text(entity.description),
  };
}

function normalizeVariable(raw: unknown, path: string): VariableDef {
  const variable = asRecord(raw, path);
  const type = oneOf<VariableType>(variable.type, VAR_TYPES, 'boolean');
  const scope = oneOf<VariableScope>(variable.scope, VAR_SCOPES, 'global');
  const initialRaw = optionalValue(variable.initial);
  let initial: VarValue;
  if (initialRaw === undefined) initial = defaultVariableValue(type);
  else if (type === 'boolean') initial = initialRaw === true || initialRaw === 'true';
  else if (type === 'number') initial = Number.isFinite(Number(initialRaw)) ? Number(initialRaw) : 0;
  else initial = String(initialRaw);
  return {
    id: idOf(variable.id, `${path}.id`, 'var'),
    name: text(variable.name, 'Переменная'),
    key: text(variable.key, 'flag'),
    type,
    initial,
    scope,
    ...(scope === 'quest' && typeof variable.questId === 'string'
      ? { questId: variable.questId }
      : {}),
  };
}

export function normalizeProject(raw: unknown): Project {
  const project = asRecord(raw, 'project');
  const now = new Date().toISOString();
  if (!Array.isArray(project.chapters)) {
    throw new Error(
      'Повреждён файл проекта: «project.chapters» должен быть массивом глав. Это не файл «Развилки».',
    );
  }
  const chapters = arrayOf(project.chapters, 'project.chapters').map((item, index) =>
    normalizeChapter(item, `project.chapters[${index}]`),
  );
  if (chapters.length === 0) {
    chapters.push({
      id: uid('chapter'),
      title: 'Глава 1',
      summary: '',
      quests: [],
    });
  }
  return {
    id: idOf(project.id, 'project.id', 'project'),
    name: text(project.name, 'Проект без названия'),
    description: text(project.description),
    chapters,
    world: arrayOf(project.world, 'project.world').map((item, index) =>
      normalizeWorldEntity(item, `project.world[${index}]`),
    ),
    variables: arrayOf(project.variables, 'project.variables').map((item, index) =>
      normalizeVariable(item, `project.variables[${index}]`),
    ),
    createdAt: text(project.createdAt, now),
    updatedAt: text(project.updatedAt, now),
  };
}

export function buildManifest(project: Project): BundleManifest {
  return {
    format: FORMAT_NAME,
    formatVersion: FORMAT_VERSION,
    app: 'Развилка',
    appVersion: '0.1.0',
    exportedAt: new Date().toISOString(),
    title: project.name,
    projectId: project.id,
    projectUpdatedAt: project.updatedAt,
  };
}

export function projectToJson(project: Project): string {
  return JSON.stringify(project, null, 2);
}

export function buildProjectBundle(project: Project): Uint8Array {
  const manifest = buildManifest(project);
  const readme = [
    'РАЗВИЛКА — файл приключения .etrquest',
    '',
    'Это ZIP-архив с данными проекта.',
    '  manifest.json — сведения о формате и версии;',
    '  project.json  — главы, квесты, графы сцен, справочник мира и переменные.',
    '',
    'Чтобы открыть файл, выберите «Импорт» в приложении «Развилка».',
    `Формат: ${FORMAT_NAME} v${FORMAT_VERSION}.`,
    '',
  ].join('\n');
  return zipSync(
    {
      'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
      'project.json': strToU8(projectToJson(project)),
      'README.txt': strToU8(readme),
    },
    { level: 6 },
  );
}

export interface ParsedProjectFile {
  project: Project;
  manifest?: Partial<BundleManifest>;
  source: 'bundle' | 'json';
}

function looksLikeZip(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
}

export function parseProjectFile(bytes: Uint8Array, filename = ''): ParsedProjectFile {
  if (looksLikeZip(bytes)) {
    let files: Record<string, Uint8Array>;
    try {
      files = unzipSync(bytes);
    } catch {
      throw new Error('Не удалось распаковать архив. Убедитесь, что это файл .etrquest, созданный в «Развилке».');
    }
    const projectFile = files['project.json'];
    if (!projectFile) {
      throw new Error('В архиве нет project.json — это не файл приключения «Развилки».');
    }
    if (projectFile.length > 80 * 1024 * 1024) {
      throw new Error('Файл проекта слишком большой (более 80 МБ).');
    }
    let manifest: Partial<BundleManifest> | undefined;
    if (files['manifest.json']) {
      try {
        manifest = JSON.parse(strFromU8(files['manifest.json'])) as Partial<BundleManifest>;
      } catch {
        manifest = undefined;
      }
    }
    if (manifest?.format && manifest.format !== FORMAT_NAME) {
      throw new Error('Неизвестный формат файла. Ожидается .etrquest от «Развилки».');
    }
    if (typeof manifest?.formatVersion === 'number' && manifest.formatVersion > FORMAT_VERSION) {
      throw new Error(
        'Файл создан в более новой версии «Развилки». Обновите приложение, затем повторите импорт.',
      );
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(strFromU8(projectFile));
    } catch {
      throw new Error('project.json внутри архива повреждён: не удалось прочитать JSON.');
    }
    return { project: normalizeProject(parsed), manifest, source: 'bundle' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error(
      filename.toLowerCase().endsWith('.json')
        ? 'Не удалось прочитать JSON. Проверьте, что файл не повреждён.'
        : 'Неизвестный тип файла. Выберите файл .etrquest или .json, созданный в «Развилке».',
    );
  }
  return { project: normalizeProject(parsed), source: 'json' };
}
