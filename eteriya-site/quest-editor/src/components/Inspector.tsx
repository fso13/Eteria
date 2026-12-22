import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  ChevronRight,
  Dices,
  Diamond,
  Flag,
  Play,
  Plus,
  Sparkles,
  Star,
  Trash2,
  UserRound,
  Variable,
  X,
  Zap,
} from 'lucide-react';
import type {
  EdgeCondition,
  EdgeEffect,
  EdgeEffect as EdgeEffectType,
  EndingTone,
  NodeType,
  Project,
  Quest,
  QuestEdge,
  QuestNode,
  Selection,
  VarValue,
  VariableDef,
} from '../types';
import {
  NODE_TYPE_META,
  NODE_TYPE_ORDER,
  QUEST_STATUS_META,
  TONE_META,
  countProject,
  createCondition,
  createDialogueLine,
  createEffect,
  getScopedVariables,
  normalizeForType,
} from '../lib/model';
import {
  CONDITION_OPERATORS,
  EFFECT_TYPE_LABEL,
  describeCondition,
} from '../lib/runtime';
import { NODE_ICONS } from './icons';

interface InspectorProps {
  project: Project;
  quest: Quest;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onUpdateQuest: (updater: (quest: Quest) => Quest, historyKey?: string) => void;
  onCreateEdge: (sourceId: string, targetId: string, label: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onDeleteQuest: () => void;
  onOpenWorld: () => void;
  onOpenVariables: () => void;
}

function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="insp-section">
      <div className="insp-section-head">
        <h3>{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function NumberInput({
  value,
  onCommit,
  ariaLabel,
  placeholder,
  min,
  className = 'input input-sm',
}: {
  value: number | undefined;
  onCommit: (value: number) => void;
  ariaLabel: string;
  placeholder?: string;
  min?: number;
  className?: string;
}) {
  const [draft, setDraft] = useState(value === undefined ? '' : String(value));
  useEffect(() => {
    setDraft(value === undefined ? '' : String(value));
  }, [value]);
  const commit = () => {
    const parsed = draft.trim() === '' ? 0 : Number(draft);
    if (Number.isFinite(parsed)) onCommit(parsed);
  };
  return (
    <input
      className={className}
      type="number"
      aria-label={ariaLabel}
      placeholder={placeholder}
      min={min}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          commit();
          (event.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}

function VariableValueInput({
  variable,
  value,
  onChange,
}: {
  variable: VariableDef;
  value: VarValue | undefined;
  onChange: (value: VarValue) => void;
}) {
  if (variable.type === 'boolean') {
    return (
      <select
        className="select select-sm"
        aria-label="Значение переменной"
        value={value === true ? 'true' : 'false'}
        onChange={(event) => onChange(event.target.value === 'true')}
      >
        <option value="true">да</option>
        <option value="false">нет</option>
      </select>
    );
  }
  if (variable.type === 'number') {
    return (
      <NumberInput
        value={typeof value === 'number' ? value : undefined}
        onCommit={onChange}
        ariaLabel="Числовое значение"
      />
    );
  }
  return (
    <input
      className="input input-sm"
      aria-label="Строковое значение"
      placeholder="значение"
      value={typeof value === 'string' ? value : ''}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function firstValueFor(variable: VariableDef): VarValue {
  if (variable.type === 'boolean') return true;
  return variable.initial;
}

export function Inspector(props: InspectorProps) {
  const { quest, selection } = props;
  if (selection?.kind === 'node') {
    const node = quest.nodes.find((candidate) => candidate.id === selection.id);
    if (node) return <NodeInspector {...props} node={node} />;
  }
  if (selection?.kind === 'edge') {
    const edge = quest.edges.find((candidate) => candidate.id === selection.id);
    if (edge) return <EdgeInspector {...props} edge={edge} />;
  }
  return <QuestInspector {...props} />;
}

function InspectorHeader({
  eyebrow,
  title,
  onBack,
  nodeType,
  tone,
}: {
  eyebrow: string;
  title: string;
  onBack?: () => void;
  nodeType?: NodeType;
  tone?: EndingTone;
}) {
  return (
    <div className="inspector-header">
      {onBack && (
        <button className="inspector-back" onClick={onBack}>
          <ArrowLeft size={13} />
          К квесту
        </button>
      )}
      <div className="eyebrow">{eyebrow}</div>
      <div className="inspector-title-row">
        {nodeType && (
          <span className="inspector-node-icon" data-node-type={nodeType} data-tone={tone}>
            {(() => {
              const Icon = NODE_ICONS[nodeType];
              return <Icon size={17} />;
            })()}
          </span>
        )}
        <h2 title={title}>{title}</h2>
      </div>
    </div>
  );
}

function QuestInspector({
  project,
  quest,
  onUpdateQuest,
  onSelect,
  onOpenWorld,
  onOpenVariables,
  onDeleteQuest,
}: InspectorProps) {
  const totals = countProject(project);
  const start = quest.nodes.find((node) => node.id === quest.startNodeId);
  const scopedVars = getScopedVariables(project, quest.id);
  const endings = quest.nodes.filter((node) => node.type === 'ending').length;
  const globalVars = scopedVars.filter((variable) => variable.scope === 'global').length;

  return (
    <aside className="inspector">
      <InspectorHeader eyebrow="Инспектор" title="О квесте" />
      <div className="inspector-body">
        <div className="field">
          <label htmlFor="quest-title">Название квеста</label>
          <input
            id="quest-title"
            className="input"
            value={quest.title}
            onChange={(event) =>
              onUpdateQuest(
                (current) => ({ ...current, title: event.target.value }),
                'quest-title',
              )
            }
          />
        </div>
        <div className="field">
          <label htmlFor="quest-status">Статус</label>
          <select
            id="quest-status"
            className="select"
            value={quest.status}
            onChange={(event) =>
              onUpdateQuest((current) => ({
                ...current,
                status: event.target.value as Quest['status'],
              }))
            }
          >
            {Object.entries(QUEST_STATUS_META).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="quest-summary">Сюжет и цель</label>
          <textarea
            id="quest-summary"
            className="textarea"
            rows={4}
            placeholder="Коротко опишите, что происходит в квесте и к чему он ведёт."
            value={quest.summary}
            onChange={(event) =>
              onUpdateQuest(
                (current) => ({ ...current, summary: event.target.value }),
                'quest-summary',
              )
            }
          />
        </div>

        <Section title="Стартовая сцена">
          {start ? (
            <button
              className="insp-start-card"
              onClick={() => onSelect({ kind: 'node', id: start.id })}
              title="Открыть стартовую сцену"
            >
              <span className="insp-start-icon">
                <Play size={12} fill="currentColor" />
              </span>
              <span className="insp-start-copy">
                <span className="insp-start-label">Отсюда начинается квест</span>
                <span className="insp-start-title">{start.title || 'Без названия'}</span>
              </span>
              <ChevronRight size={15} />
            </button>
          ) : (
            <div className="insp-callout is-warning">
              <Flag size={15} />
              <div>
                <strong>Старт не выбран</strong>
                <span>Откройте нужную сцену и нажмите «Сделать стартом».</span>
              </div>
            </div>
          )}
        </Section>

        <Section title="Структура">
          <div className="stat-grid">
            <div className="stat-card">
              <strong>{quest.nodes.length}</strong>
              <span>сцен</span>
            </div>
            <div className="stat-card">
              <strong>{quest.edges.length}</strong>
              <span>переходов</span>
            </div>
            <div className="stat-card">
              <strong>{endings}</strong>
              <span>финалов</span>
            </div>
          </div>
          <p className="insp-note">
            В проекте {totals.chapters} глав, {totals.quests} квестов и {totals.nodes} сцен.
          </p>
        </Section>

        <Section title="Справочники">
          <button className="insp-link-row" onClick={onOpenWorld}>
            <span className="insp-link-icon">
              <BookMarked size={16} />
            </span>
            <span className="insp-link-copy">
              <strong>Справочник мира</strong>
              <small>НПС, локации, предметы и фракции</small>
            </span>
            <span className="insp-link-count">{project.world.length}</span>
            <ChevronRight size={15} />
          </button>
          <button className="insp-link-row" onClick={onOpenVariables}>
            <span className="insp-link-icon">
              <Variable size={16} />
            </span>
            <span className="insp-link-copy">
              <strong>Переменные квеста</strong>
              <small>
                {scopedVars.length} доступно · {globalVars} общих
              </small>
            </span>
            <span className="insp-link-count">{scopedVars.length}</span>
            <ChevronRight size={15} />
          </button>
        </Section>

        <div className="insp-tip">
          <Sparkles size={15} />
          <div>
            <strong>Как собрать ветку</strong>
            <p>
              Потяните за точку справа от карточки к следующей сцене. Затем выберите переход
              и добавьте подпись, условие или последствия.
            </p>
          </div>
        </div>

        <button className="btn btn-danger-ghost btn-full insp-delete-quest" onClick={onDeleteQuest}>
          <Trash2 size={15} />
          Удалить квест
        </button>
      </div>
    </aside>
  );
}

function NodeInspector({
  project,
  quest,
  node,
  onSelect,
  onUpdateQuest,
  onCreateEdge,
  onDeleteNode,
  onOpenWorld,
}: InspectorProps & { node: QuestNode }) {
  const [addingEdge, setAddingEdge] = useState(false);
  const candidates = quest.nodes.filter((candidate) => candidate.id !== node.id);
  const [edgeTarget, setEdgeTarget] = useState(candidates[0]?.id ?? '');
  const [edgeLabel, setEdgeLabel] = useState('');
  const outgoing = quest.edges.filter((edge) => edge.source === node.id);
  const npcs = project.world.filter((entity) => entity.kind === 'npc');
  const locations = project.world.filter((entity) => entity.kind === 'location');
  const isStart = quest.startNodeId === node.id;

  const patchNode = (patch: Partial<QuestNode>, historyKey?: string) => {
    onUpdateQuest(
      (current) => ({
        ...current,
        nodes: current.nodes.map((candidate) =>
          candidate.id === node.id ? { ...candidate, ...patch } : candidate,
        ),
      }),
      historyKey,
    );
  };

  const setNodeType = (type: NodeType) => {
    onUpdateQuest((current) => ({
      ...current,
      nodes: current.nodes.map((candidate) =>
        candidate.id === node.id ? normalizeForType(candidate, type) : candidate,
      ),
    }));
  };

  const updateLine = (lineId: string, patch: Partial<{ speakerId?: string; text: string }>, key: string) => {
    patchNode(
      {
        dialogue: (node.dialogue ?? []).map((line) =>
          line.id === lineId ? { ...line, ...patch } : line,
        ),
      },
      `line:${lineId}:${key}`,
    );
  };

  const addLine = () => {
    patchNode({ dialogue: [...(node.dialogue ?? []), createDialogueLine()] });
  };

  const removeLine = (lineId: string) => {
    patchNode({ dialogue: (node.dialogue ?? []).filter((line) => line.id !== lineId) });
  };

  const addNpc = (npcId: string) => {
    if (!npcId || node.npcIds.includes(npcId)) return;
    patchNode({ npcIds: [...node.npcIds, npcId] });
  };

  const removeNpc = (npcId: string) => {
    patchNode({ npcIds: node.npcIds.filter((id) => id !== npcId) });
  };

  const submitEdge = () => {
    if (!edgeTarget) return;
    onCreateEdge(node.id, edgeTarget, edgeLabel.trim());
    setAddingEdge(false);
    setEdgeLabel('');
  };

  return (
    <aside className="inspector">
      <InspectorHeader
        eyebrow={NODE_TYPE_META[node.type].label}
        title={node.title.trim() || 'Без названия'}
        onBack={() => onSelect(null)}
        nodeType={node.type}
        tone={node.endingTone}
      />
      <div className="inspector-body">
        <div className="field">
          <label htmlFor="node-title">Название</label>
          <input
            id="node-title"
            className="input"
            value={node.title}
            placeholder="Название сцены"
            onChange={(event) => patchNode({ title: event.target.value }, 'title')}
          />
        </div>
        <div className="field">
          <label htmlFor="node-type">Тип сцены</label>
          <select
            id="node-type"
            className="select"
            value={node.type}
            onChange={(event) => setNodeType(event.target.value as NodeType)}
          >
            {NODE_TYPE_ORDER.map((type) => (
              <option key={type} value={type}>
                {NODE_TYPE_META[type].label}
              </option>
            ))}
          </select>
        </div>

        {node.type === 'check' && (
          <div className="field field-split">
            <div>
              <label htmlFor="check-skill">Навык</label>
              <input
                id="check-skill"
                className="input"
                value={node.check?.skill ?? ''}
                placeholder="Внимание"
                onChange={(event) =>
                  patchNode(
                    {
                      check: {
                        skill: event.target.value,
                        difficulty: node.check?.difficulty ?? 12,
                      },
                    },
                    'check-skill',
                  )
                }
              />
            </div>
            <div>
              <label htmlFor="check-difficulty">Сложность</label>
              <NumberInput
                value={node.check?.difficulty}
                ariaLabel="Сложность проверки"
                min={0}
                className="input"
                onCommit={(value) =>
                  patchNode(
                    {
                      check: {
                        skill: node.check?.skill ?? 'Внимание',
                        difficulty: value,
                      },
                    },
                    'check-difficulty',
                  )
                }
              />
            </div>
          </div>
        )}

        {node.type === 'ending' && (
          <div className="field">
            <label>Тон финала</label>
            <div className="tone-grid">
              {(Object.keys(TONE_META) as EndingTone[]).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  className={`tone-option tone-${tone}${node.endingTone === tone ? ' is-active' : ''}`}
                  onClick={() => patchNode({ endingTone: tone })}
                  title={TONE_META[tone].hint}
                >
                  <span className="tone-dot" />
                  {TONE_META[tone].label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="field">
          <label htmlFor="node-text">{node.type === 'dialogue' ? 'Вступление' : 'Текст сцены'}</label>
          <textarea
            id="node-text"
            className="textarea"
            rows={4}
            placeholder={
              node.type === 'dialogue'
                ? 'Опишите обстановку перед репликами…'
                : 'Что увидит и узнает игрок в этой сцене?'
            }
            value={node.text}
            onChange={(event) => patchNode({ text: event.target.value }, 'text')}
          />
        </div>

        {node.type === 'dialogue' && (
          <Section
            title={`Реплики · ${node.dialogue?.length ?? 0}`}
            aside={
              <button className="link-btn" onClick={addLine}>
                <Plus size={13} />
                Реплика
              </button>
            }
          >
            <div className="dialogue-list">
              {(node.dialogue ?? []).map((line, index) => (
                <div className="dialogue-card" key={line.id}>
                  <div className="dialogue-card-head">
                    <span className="dialogue-number">{String(index + 1).padStart(2, '0')}</span>
                    <select
                      className="select select-sm dialogue-speaker"
                      aria-label="Кто говорит"
                      value={line.speakerId ?? ''}
                      onChange={(event) =>
                        updateLine(
                          line.id,
                          { speakerId: event.target.value || undefined },
                          'speaker',
                        )
                      }
                    >
                      <option value="">Вы / рассказчик</option>
                      {npcs.map((npc) => (
                        <option key={npc.id} value={npc.id}>
                          {npc.name}
                        </option>
                      ))}
                      {line.speakerId && !npcs.some((npc) => npc.id === line.speakerId) && (
                        <option value={line.speakerId}>Неизвестный НПС</option>
                      )}
                    </select>
                    <button
                      className="mini-icon-btn"
                      onClick={() => removeLine(line.id)}
                      aria-label="Удалить реплику"
                      title="Удалить реплику"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <textarea
                    className="textarea dialogue-text"
                    rows={2}
                    placeholder="Текст реплики…"
                    value={line.text}
                    onChange={(event) => updateLine(line.id, { text: event.target.value }, 'text')}
                  />
                </div>
              ))}
              {(node.dialogue?.length ?? 0) === 0 && (
                <button className="dashed-add" onClick={addLine}>
                  <Plus size={14} />
                  Добавить первую реплику
                </button>
              )}
            </div>
            {npcs.length === 0 && (
              <button className="inline-link" onClick={onOpenWorld}>
                Добавить НПС в справочник мира
              </button>
            )}
          </Section>
        )}

        <Section title="Привязки">
          <div className="field">
            <label>НПС в сцене</label>
            {node.npcIds.length > 0 && (
              <div className="chip-list">
                {node.npcIds.map((npcId) => {
                  const npc = project.world.find((entity) => entity.id === npcId);
                  return (
                    <span
                      className={`entity-chip${npc ? '' : ' is-missing'}`}
                      key={npcId}
                    >
                      <UserRound size={12} />
                      {npc?.name ?? 'Неизвестный НПС'}
                      <button
                        onClick={() => removeNpc(npcId)}
                        aria-label={`Убрать ${npc?.name ?? 'НПС'}`}
                        title="Убрать из сцены"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            {npcs.length > 0 ? (
              <select
                className="select select-sm select-add"
                aria-label="Добавить НПС в сцену"
                value=""
                onChange={(event) => addNpc(event.target.value)}
              >
                <option value="">+ Добавить НПС…</option>
                {npcs
                  .filter((npc) => !node.npcIds.includes(npc.id))
                  .map((npc) => (
                    <option key={npc.id} value={npc.id}>
                      {npc.name}
                    </option>
                  ))}
              </select>
            ) : (
              <button className="inline-link" onClick={onOpenWorld}>
                Создать первого НПС в справочнике →
              </button>
            )}
          </div>
          <div className="field">
            <label htmlFor="node-location">Локация</label>
            <select
              id="node-location"
              className="select"
              value={node.locationId ?? ''}
              onChange={(event) => patchNode({ locationId: event.target.value || undefined })}
            >
              <option value="">Место не указано</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
              {node.locationId && !locations.some((location) => location.id === node.locationId) && (
                <option value={node.locationId}>Локация не найдена</option>
              )}
            </select>
            {locations.length === 0 && (
              <button className="inline-link" onClick={onOpenWorld}>
                Добавить локации в справочник
              </button>
            )}
          </div>
        </Section>

        <Section title="Заметки автора">
          <textarea
            className="textarea textarea-notes"
            rows={3}
            placeholder="Скрытые детали, мотивация НПС, что важно не забыть…"
            value={node.notes}
            onChange={(event) => patchNode({ notes: event.target.value }, 'notes')}
            aria-label="Заметки автора"
          />
        </Section>

        <Section
          title={`Переходы · ${outgoing.length}`}
          aside={
            <button
              className="link-btn"
              onClick={() => setAddingEdge((value) => !value)}
              disabled={candidates.length === 0}
              title={candidates.length === 0 ? 'В квесте пока нет других сцен' : 'Добавить переход'}
            >
              <Plus size={13} />
              Переход
            </button>
          }
        >
          {addingEdge && candidates.length > 0 && (
            <div className="add-transition">
              <select
                className="select select-sm"
                aria-label="Куда ведёт переход"
                value={edgeTarget}
                onChange={(event) => setEdgeTarget(event.target.value)}
              >
                {candidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.title || 'Без названия'}
                  </option>
                ))}
              </select>
              <div className="add-transition-row">
                <input
                  className="input input-sm"
                  placeholder="Подпись варианта"
                  value={edgeLabel}
                  onChange={(event) => setEdgeLabel(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') submitEdge();
                  }}
                />
                <button className="btn btn-primary btn-sm" onClick={submitEdge}>
                  ОК
                </button>
              </div>
              <button className="inline-link" onClick={() => setAddingEdge(false)}>
                Отмена
              </button>
            </div>
          )}
          {outgoing.length > 0 ? (
            <div className="transition-list">
              {outgoing.map((edge) => {
                const target = quest.nodes.find((candidate) => candidate.id === edge.target);
                return (
                  <button
                    key={edge.id}
                    className="transition-row"
                    onClick={() => onSelect({ kind: 'edge', id: edge.id })}
                    title="Открыть свойства перехода"
                  >
                    <span className="transition-arrow">
                      <ArrowRight size={14} />
                    </span>
                    <span className="transition-copy">
                      <span className="transition-label">
                        {edge.label.trim() || 'Без подписи'}
                      </span>
                      <span className="transition-target">
                        → {target?.title || 'Сцена не найдена'}
                      </span>
                    </span>
                    <span className="transition-flags">
                      {edge.conditions.length > 0 && (
                        <span title="Есть условия" className="flag-diamond">
                          <Diamond size={10} fill="currentColor" />
                        </span>
                      )}
                      {edge.effects.length > 0 && (
                        <span title="Есть последствия" className="flag-zap">
                          <Zap size={10} fill="currentColor" />
                        </span>
                      )}
                    </span>
                    <ChevronRight size={14} />
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="insp-empty">Из сцены пока нет переходов.</p>
          )}
        </Section>

        <div className="insp-actions-stack">
          {isStart ? (
            <div className="insp-start-flag">
              <Star size={14} fill="currentColor" />
              Стартовая сцена квеста
            </div>
          ) : (
            <button
              className="btn btn-outline btn-full"
              onClick={() => onUpdateQuest((current) => ({ ...current, startNodeId: node.id }))}
            >
              <Play size={14} />
              Сделать стартом
            </button>
          )}
          <button className="btn btn-danger-ghost btn-full" onClick={() => onDeleteNode(node.id)}>
            <Trash2 size={15} />
            Удалить сцену
          </button>
        </div>
      </div>
    </aside>
  );
}

function defaultCondition(project: Project, quest: Quest, subject: EdgeCondition['subject']): EdgeCondition {
  const condition = createCondition(subject);
  if (subject === 'variable') {
    const variable = getScopedVariables(project, quest.id)[0];
    if (variable) {
      condition.variableId = variable.id;
      condition.operator = 'eq';
      condition.value = firstValueFor(variable);
    }
  } else if (subject === 'item') {
    const item = project.world.find((entity) => entity.kind === 'item');
    if (item) condition.itemId = item.id;
  } else {
    condition.nodeId =
      quest.nodes.find((node) => node.type !== 'ending')?.id ?? quest.nodes[0]?.id;
  }
  return condition;
}

function defaultEffect(project: Project, quest: Quest, type: EdgeEffect['type']): EdgeEffect {
  const effect = createEffect(type);
  const scoped = getScopedVariables(project, quest.id);
  if (type === 'addVariable') {
    const variable = scoped.find((candidate) => candidate.type === 'number');
    if (variable) {
      effect.variableId = variable.id;
      effect.amount = 1;
    }
  } else if (type === 'setVariable') {
    const variable = scoped[0];
    if (variable) {
      effect.variableId = variable.id;
      effect.value = firstValueFor(variable);
    }
  } else {
    const item = project.world.find((entity) => entity.kind === 'item');
    if (item) effect.itemId = item.id;
  }
  return effect;
}

function conditionOperatorOptions(variable: VariableDef | undefined) {
  if (!variable) return CONDITION_OPERATORS.variable;
  if (variable.type === 'number') return CONDITION_OPERATORS.variable;
  return CONDITION_OPERATORS.variable.filter(
    (operator) => operator.value === 'eq' || operator.value === 'neq',
  );
}

function ConditionEditor({
  project,
  quest,
  condition,
  onChange,
  onReplace,
  onRemove,
  onOpenVariables,
  onOpenWorld,
}: {
  project: Project;
  quest: Quest;
  condition: EdgeCondition;
  onChange: (patch: Partial<EdgeCondition>, historyKey?: string) => void;
  onReplace: (next: EdgeCondition) => void;
  onRemove: () => void;
  onOpenVariables: () => void;
  onOpenWorld: () => void;
}) {
  const variables = getScopedVariables(project, quest.id);
  const items = project.world.filter((entity) => entity.kind === 'item');
  const variable = variables.find((candidate) => candidate.id === condition.variableId);
  const operators =
    condition.subject === 'variable'
      ? conditionOperatorOptions(variable)
      : CONDITION_OPERATORS[condition.subject];

  const changeSubject = (subject: EdgeCondition['subject']) => {
    const next = defaultCondition(project, quest, subject);
    onReplace({ ...next, id: condition.id });
  };

  const changeVariable = (variableId: string) => {
    const nextVariable = variables.find((candidate) => candidate.id === variableId);
    if (!nextVariable) {
      onChange({ variableId: undefined, value: undefined });
      return;
    }
    const allowed = conditionOperatorOptions(nextVariable).map((operator) => operator.value);
    const operator = allowed.includes(condition.operator) ? condition.operator : 'eq';
    onChange({
      variableId: nextVariable.id,
      operator,
      value: firstValueFor(nextVariable),
    });
  };

  return (
    <div className="rule-card">
      <div className="rule-card-head">
        <select
          className="select select-sm rule-subject"
          aria-label="Что проверяет условие"
          value={condition.subject}
          onChange={(event) => changeSubject(event.target.value as EdgeCondition['subject'])}
        >
          <option value="variable">Переменная</option>
          <option value="item">Предмет</option>
          <option value="visited">Посещённая сцена</option>
        </select>
        <button
          className="mini-icon-btn rule-remove"
          onClick={onRemove}
          aria-label="Удалить условие"
          title="Удалить условие"
        >
          <X size={14} />
        </button>
      </div>

      {condition.subject === 'variable' && (
        <>
          {variables.length === 0 ? (
            <div className="rule-missing">
              Нет переменных для условия.{' '}
              <button className="inline-link" onClick={onOpenVariables}>
                Создать переменную
              </button>
            </div>
          ) : (
            <>
              <select
                className="select select-sm"
                aria-label="Переменная"
                value={condition.variableId ?? ''}
                onChange={(event) => changeVariable(event.target.value)}
              >
                <option value="">Выберите переменную…</option>
                {variables.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name} · #{candidate.key}
                  </option>
                ))}
              </select>
              <div className="rule-fields">
                <select
                  className="select select-sm"
                  aria-label="Оператор сравнения"
                  value={condition.operator}
                  onChange={(event) => onChange({ operator: event.target.value as EdgeCondition['operator'] })}
                >
                  {operators.map((operator) => (
                    <option key={operator.value} value={operator.value}>
                      {operator.label}
                    </option>
                  ))}
                </select>
                {variable ? (
                  <VariableValueInput
                    variable={variable}
                    value={condition.value}
                    onChange={(value) => onChange({ value }, 'value')}
                  />
                ) : (
                  <input className="input input-sm" disabled placeholder="значение" />
                )}
              </div>
            </>
          )}
        </>
      )}

      {condition.subject === 'item' && (
        <>
          {items.length === 0 ? (
            <div className="rule-missing">
              В справочнике нет предметов.{' '}
              <button className="inline-link" onClick={onOpenWorld}>
                Открыть справочник
              </button>
            </div>
          ) : (
            <>
              <select
                className="select select-sm"
                aria-label="Предмет"
                value={condition.itemId ?? ''}
                onChange={(event) => onChange({ itemId: event.target.value || undefined })}
              >
                <option value="">Выберите предмет…</option>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <select
                className="select select-sm"
                aria-label="Условие для предмета"
                value={condition.operator}
                onChange={(event) => onChange({ operator: event.target.value as EdgeCondition['operator'] })}
              >
                {CONDITION_OPERATORS.item.map((operator) => (
                  <option key={operator.value} value={operator.value}>
                    {operator.label}
                  </option>
                ))}
              </select>
            </>
          )}
        </>
      )}

      {condition.subject === 'visited' && (
        <>
          <select
            className="select select-sm"
            aria-label="Сцена"
            value={condition.nodeId ?? ''}
            onChange={(event) => onChange({ nodeId: event.target.value || undefined })}
          >
            <option value="">Выберите сцену…</option>
            {quest.nodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.title || 'Без названия'}
              </option>
            ))}
          </select>
          <select
            className="select select-sm"
            aria-label="Условие посещения"
            value={condition.operator}
            onChange={(event) => onChange({ operator: event.target.value as EdgeCondition['operator'] })}
          >
            {CONDITION_OPERATORS.visited.map((operator) => (
              <option key={operator.value} value={operator.value}>
                {operator.label}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}

function EffectEditor({
  project,
  quest,
  effect,
  onChange,
  onReplace,
  onRemove,
  onOpenVariables,
  onOpenWorld,
}: {
  project: Project;
  quest: Quest;
  effect: EdgeEffectType;
  onChange: (patch: Partial<EdgeEffectType>, historyKey?: string) => void;
  onReplace: (next: EdgeEffectType) => void;
  onRemove: () => void;
  onOpenVariables: () => void;
  onOpenWorld: () => void;
}) {
  const variables = getScopedVariables(project, quest.id);
  const numericVariables = variables.filter((variable) => variable.type === 'number');
  const items = project.world.filter((entity) => entity.kind === 'item');
  const variable = variables.find((candidate) => candidate.id === effect.variableId);
  const isVariableEffect = effect.type === 'setVariable' || effect.type === 'addVariable';
  const variableOptions = effect.type === 'addVariable' ? numericVariables : variables;

  const changeType = (type: EdgeEffect['type']) => {
    const next = defaultEffect(project, quest, type);
    onReplace({ ...next, id: effect.id });
  };

  const changeVariable = (variableId: string) => {
    const nextVariable = variables.find((candidate) => candidate.id === variableId);
    if (!nextVariable) {
      onChange({ variableId: undefined, value: undefined, amount: undefined });
      return;
    }
    if (effect.type === 'addVariable') {
      onChange({ variableId, amount: 1 });
    } else {
      onChange({ variableId, value: firstValueFor(nextVariable) });
    }
  };

  return (
    <div className="rule-card">
      <div className="rule-card-head">
        <select
          className="select select-sm rule-subject"
          aria-label="Тип последствия"
          value={effect.type}
          onChange={(event) => changeType(event.target.value as EdgeEffect['type'])}
        >
          {Object.entries(EFFECT_TYPE_LABEL).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </select>
        <button
          className="mini-icon-btn rule-remove"
          onClick={onRemove}
          aria-label="Удалить последствие"
          title="Удалить последствие"
        >
          <X size={14} />
        </button>
      </div>

      {isVariableEffect && (
        <>
          {variableOptions.length === 0 ? (
            <div className="rule-missing">
              {effect.type === 'addVariable'
                ? 'Нужна числовая переменная.'
                : 'Нет переменных для последствия.'}{' '}
              <button className="inline-link" onClick={onOpenVariables}>
                Создать переменную
              </button>
            </div>
          ) : (
            <>
              <select
                className="select select-sm"
                aria-label="Переменная последствия"
                value={effect.variableId ?? ''}
                onChange={(event) => changeVariable(event.target.value)}
              >
                <option value="">Выберите переменную…</option>
                {variableOptions.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name} · #{candidate.key}
                  </option>
                ))}
              </select>
              {effect.type === 'setVariable' ? (
                variable ? (
                  <VariableValueInput
                    variable={variable}
                    value={effect.value}
                    onChange={(value) => onChange({ value }, 'value')}
                  />
                ) : (
                  <input className="input input-sm" disabled placeholder="значение" />
                )
              ) : (
                <div className="rule-amount">
                  <span className="rule-amount-label">изменить на</span>
                  <NumberInput
                    value={effect.amount}
                    ariaLabel="На сколько изменить число"
                    onCommit={(value) => onChange({ amount: value }, 'amount')}
                  />
                </div>
              )}
            </>
          )}
        </>
      )}

      {(effect.type === 'giveItem' || effect.type === 'removeItem') && (
        <>
          {items.length === 0 ? (
            <div className="rule-missing">
              В справочнике нет предметов.{' '}
              <button className="inline-link" onClick={onOpenWorld}>
                Открыть справочник
              </button>
            </div>
          ) : (
            <select
              className="select select-sm"
              aria-label="Предмет последствия"
              value={effect.itemId ?? ''}
              onChange={(event) => onChange({ itemId: event.target.value || undefined })}
            >
              <option value="">Выберите предмет…</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          )}
        </>
      )}
    </div>
  );
}

function EdgeInspector({
  project,
  quest,
  edge,
  onSelect,
  onUpdateQuest,
  onDeleteEdge,
  onOpenWorld,
  onOpenVariables,
}: InspectorProps & { edge: QuestEdge }) {
  const source = quest.nodes.find((node) => node.id === edge.source);
  const target = quest.nodes.find((node) => node.id === edge.target);

  const updateEdge = (patch: Partial<QuestEdge>, historyKey?: string) => {
    onUpdateQuest(
      (current) => ({
        ...current,
        edges: current.edges.map((candidate) =>
          candidate.id === edge.id ? { ...candidate, ...patch } : candidate,
        ),
      }),
      historyKey,
    );
  };

  const updateCondition = (id: string, patch: Partial<EdgeCondition>, historyKey?: string) => {
    updateEdge(
      {
        conditions: edge.conditions.map((condition) =>
          condition.id === id ? { ...condition, ...patch } : condition,
        ),
      },
      historyKey ? `cond:${id}:${historyKey}` : undefined,
    );
  };

  const replaceCondition = (id: string, next: EdgeCondition) => {
    updateEdge({
      conditions: edge.conditions.map((condition) => (condition.id === id ? next : condition)),
    });
  };

  const addCondition = () => {
    const subjects: EdgeCondition['subject'][] = ['variable', 'item', 'visited'];
    const subject =
      getScopedVariables(project, quest.id).length > 0
        ? 'variable'
        : project.world.some((entity) => entity.kind === 'item')
          ? 'item'
          : quest.nodes.length > 0
            ? 'visited'
            : subjects[0];
    updateEdge({ conditions: [...edge.conditions, defaultCondition(project, quest, subject)] });
  };

  const removeCondition = (id: string) => {
    updateEdge({ conditions: edge.conditions.filter((condition) => condition.id !== id) });
  };

  const updateEffect = (id: string, patch: Partial<EdgeEffect>, historyKey?: string) => {
    updateEdge(
      {
        effects: edge.effects.map((effect) => (effect.id === id ? { ...effect, ...patch } : effect)),
      },
      historyKey ? `fx:${id}:${historyKey}` : undefined,
    );
  };

  const replaceEffect = (id: string, next: EdgeEffect) => {
    updateEdge({ effects: edge.effects.map((effect) => (effect.id === id ? next : effect)) });
  };

  const addEffect = () => {
    const scoped = getScopedVariables(project, quest.id);
    const type: EdgeEffect['type'] =
      scoped.length > 0
        ? 'setVariable'
        : project.world.some((entity) => entity.kind === 'item')
          ? 'giveItem'
          : 'setVariable';
    updateEdge({ effects: [...edge.effects, defaultEffect(project, quest, type)] });
  };

  const removeEffect = (id: string) => {
    updateEdge({ effects: edge.effects.filter((effect) => effect.id !== id) });
  };

  return (
    <aside className="inspector">
      <InspectorHeader
        eyebrow="Переход"
        title={edge.label.trim() || 'Без подписи'}
        onBack={() => onSelect(null)}
      />
      <div className="inspector-body">
        <div className="edge-route">
          <button
            className="edge-route-node"
            onClick={() => source && onSelect({ kind: 'node', id: source.id })}
            title={source ? 'Открыть сцену-источник' : 'Сцена не найдена'}
          >
            <span className="edge-route-dot" />
            {source?.title || 'Сцена не найдена'}
          </button>
          <ArrowRight size={15} />
          <button
            className="edge-route-node"
            onClick={() => target && onSelect({ kind: 'node', id: target.id })}
            title={target ? 'Открыть сцену-назначение' : 'Сцена не найдена'}
          >
            <span className="edge-route-dot" />
            {target?.title || 'Сцена не найдена'}
          </button>
        </div>

        <div className="field">
          <label htmlFor="edge-label">Подпись варианта</label>
          <input
            id="edge-label"
            className="input"
            placeholder="Например, «Осмотреть алтарь»"
            value={edge.label}
            onChange={(event) => updateEdge({ label: event.target.value }, 'label')}
          />
          <p className="field-hint">
            Этот текст увидит игрок при выборе. Если переход автоматический, подпись может быть
            короткой — например, «Далее».
          </p>
        </div>

        <Section
          title={`Условия показа · ${edge.conditions.length}`}
          aside={
            edge.conditions.length > 1 ? (
              <div className="mode-switch" role="group" aria-label="Режим условий">
                <button
                  className={edge.conditionMode === 'all' ? 'is-active' : ''}
                  onClick={() => updateEdge({ conditionMode: 'all' })}
                  title="Выполнены все условия"
                >
                  все
                </button>
                <button
                  className={edge.conditionMode === 'any' ? 'is-active' : ''}
                  onClick={() => updateEdge({ conditionMode: 'any' })}
                  title="Выполнено хотя бы одно условие"
                >
                  любое
                </button>
              </div>
            ) : undefined
          }
        >
          {edge.conditions.length === 0 ? (
            <p className="insp-empty">
              Условий нет — переход доступен всегда. Добавьте условие, если ветка должна
              открываться только после определённых событий.
            </p>
          ) : (
            <div className="rule-list">
              {edge.conditions.map((condition) => (
                <ConditionEditor
                  key={condition.id}
                  project={project}
                  quest={quest}
                  condition={condition}
                  onChange={(patch, key) => updateCondition(condition.id, patch, key)}
                  onReplace={(next) => replaceCondition(condition.id, next)}
                  onRemove={() => removeCondition(condition.id)}
                  onOpenVariables={onOpenVariables}
                  onOpenWorld={onOpenWorld}
                />
              ))}
            </div>
          )}
          <button className="dashed-add" onClick={addCondition}>
            <Plus size={14} />
            Добавить условие
          </button>
          {edge.conditions.length > 0 && (
            <p className="field-hint">
              {edge.conditionMode === 'all'
                ? 'Переход доступен, только когда выполнены все условия.'
                : 'Переход доступен, когда выполнено хотя бы одно условие.'}
            </p>
          )}
        </Section>

        <Section
          title={`Последствия перехода · ${edge.effects.length}`}
          aside={
            <button className="link-btn" onClick={addEffect}>
              <Plus size={13} />
              Действие
            </button>
          }
        >
          {edge.effects.length === 0 ? (
            <p className="insp-empty">
              Переход ничего не меняет: переменные, предметы и посещённые сцены остаются как
              были.
            </p>
          ) : (
            <div className="rule-list">
              {edge.effects.map((effect) => (
                <EffectEditor
                  key={effect.id}
                  project={project}
                  quest={quest}
                  effect={effect}
                  onChange={(patch, key) => updateEffect(effect.id, patch, key)}
                  onReplace={(next) => replaceEffect(effect.id, next)}
                  onRemove={() => removeEffect(effect.id)}
                  onOpenVariables={onOpenVariables}
                  onOpenWorld={onOpenWorld}
                />
              ))}
            </div>
          )}
          {edge.effects.length > 0 && (
            <p className="field-hint">Выполняются при входе по этому переходу — сверху вниз.</p>
          )}
        </Section>

        <div className="insp-summary-line">
          <Dices size={14} />
          <span>
            {edge.conditions.length > 0
              ? describeCondition(project, edge.conditions[0])
              : 'Переход без условий'}
          </span>
        </div>

        <button className="btn btn-danger-ghost btn-full" onClick={() => onDeleteEdge(edge.id)}>
          <Trash2 size={15} />
          Удалить переход
        </button>
      </div>
    </aside>
  );
}
