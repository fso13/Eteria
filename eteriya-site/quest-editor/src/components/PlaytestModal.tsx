import { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Dices,
  Flag,
  Lock,
  MapPin,
  Play,
  RotateCcw,
  TriangleAlert,
  UserRound,
} from 'lucide-react';
import type { PlayRun, Project, Quest } from '../types';
import {
  NODE_TYPE_META,
  TONE_META,
  entityName,
  getScopedVariables,
  plural,
} from '../lib/model';
import {
  advanceRun,
  availableEdges,
  createInitialRun,
  formatVariableValue,
  goBack,
} from '../lib/runtime';
import { Modal } from './Modal';
import { NODE_ICONS } from './icons';

interface PlaytestModalProps {
  project: Project;
  quest: Quest;
  onClose: () => void;
}

export function PlaytestModal({ project, quest, onClose }: PlaytestModalProps) {
  const [run, setRun] = useState<PlayRun | null>(() => createInitialRun(project, quest));

  if (!run) {
    return (
      <Modal
        title="Проверка прохождения"
        eyebrow={quest.title}
        onClose={onClose}
        size="md"
        footer={
          <button className="btn btn-primary" onClick={onClose}>
            Понятно
          </button>
        }
      >
        <div className="playtest-unavailable">
          <span>
            <TriangleAlert size={24} />
          </span>
          <h3>Не выбрана стартовая сцена</h3>
          <p>
            Без неё нельзя начать прохождение. Закройте окно, выберите сцену на графе и нажмите
            «Сделать стартом» в инспекторе.
          </p>
        </div>
      </Modal>
    );
  }

  const current = quest.nodes.find((node) => node.id === run.currentId);
  const edges = current ? availableEdges(project, quest, current.id, run) : [];
  const allOutgoing = current ? quest.edges.filter((edge) => edge.source === current.id) : [];
  const blocked = Math.max(0, allOutgoing.length - edges.length);
  const scopedVariables = getScopedVariables(project, quest.id);
  const isEnding = current?.type === 'ending';
  const Icon = current ? NODE_ICONS[current.type] : null;

  const reset = () => setRun(createInitialRun(project, quest));
  const back = () => setRun((previous) => (previous ? goBack(previous) : previous));
  const choose = (edgeId: string) => {
    const edge = quest.edges.find((candidate) => candidate.id === edgeId);
    if (!edge) return;
    setRun((previous) => (previous ? advanceRun(project, quest, previous, edge) : previous));
  };

  if (!current) {
    return (
      <Modal title="Проверка прохождения" eyebrow={quest.title} onClose={onClose} size="md">
        <div className="playtest-unavailable">
          <span>
            <TriangleAlert size={24} />
          </span>
          <h3>Текущая сцена не найдена</h3>
          <p>Похоже, сцена была удалена. Начните прохождение заново.</p>
          <button className="btn btn-primary" onClick={reset}>
            <RotateCcw size={15} />
            Начать заново
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title="Проверка прохождения"
      eyebrow={quest.title}
      subtitle="Пройдите ветку так, как её увидит игрок. Справа — состояние переменных и предметов."
      onClose={onClose}
      size="play"
      className="playtest-modal"
    >
      <div className="playtest-layout">
        <section className="playtest-story">
          <div className="playtest-topline">
            <div className="playtest-topline-info">
              <span className="playtest-step">Шаг {run.steps + 1}</span>
              <span className="playtest-type" data-node-type={current.type}>
                {Icon && <Icon size={13} />}
                {NODE_TYPE_META[current.type].label}
              </span>
              <span className="playtest-progress">
                {run.visited.length} из {quest.nodes.length} сцен
              </span>
            </div>
            <div className="playtest-controls">
              <button
                className="btn btn-ghost btn-sm"
                onClick={back}
                disabled={run.stack.length === 0}
                title="Вернуться на предыдущую сцену"
              >
                <ArrowLeft size={14} />
                Назад
              </button>
              <button className="btn btn-ghost btn-sm" onClick={reset} title="Начать с начала">
                <RotateCcw size={14} />
                Заново
              </button>
            </div>
          </div>

          <div className="playtest-story-scroll">
            <article className="playtest-article">
              <div className="playtest-meta-row">
                {current.locationId && (
                  <span className="playtest-location">
                    <MapPin size={13} />
                    {entityName(project, current.locationId)}
                  </span>
                )}
                {current.npcIds.map((npcId) => (
                  <span className="playtest-npc" key={npcId}>
                    <UserRound size={12} />
                    {entityName(project, npcId, 'Неизвестный НПС')}
                  </span>
                ))}
              </div>

              <h2 className="playtest-title">{current.title || 'Без названия'}</h2>

              {current.type === 'check' && current.check && (
                <div className="playtest-check-card">
                  <span className="playtest-check-icon">
                    <Dices size={18} />
                  </span>
                  <span>
                    <small>Проверка</small>
                    <strong>
                      {current.check.skill || 'Навык'} · сложность {current.check.difficulty}
                    </strong>
                  </span>
                </div>
              )}

              {current.text.trim() && <p className="playtest-text">{current.text}</p>}

              {current.type === 'dialogue' && (current.dialogue?.length ?? 0) > 0 && (
                <div className="playtest-dialogue">
                  {current.dialogue?.map((line) => {
                    const speaker = line.speakerId
                      ? entityName(project, line.speakerId, 'Неизвестный НПС')
                      : 'Вы';
                    return (
                      <div
                        className={`playtest-line${line.speakerId ? '' : ' is-player'}`}
                        key={line.id}
                      >
                        <span className="playtest-speaker">{speaker}</span>
                        <p>{line.text || '…'}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {isEnding ? (
                <div className={`playtest-ending tone-${current.endingTone ?? 'neutral'}`}>
                  <div className="playtest-ending-head">
                    <Flag size={17} />
                    <span>
                      Финал · {TONE_META[current.endingTone ?? 'neutral'].label.toLowerCase()}
                    </span>
                  </div>
                  <strong>Ветка завершена</strong>
                  <p>
                    Можно вернуться на шаг назад, начать заново или закрыть прохождение и
                    продолжить редактирование.
                  </p>
                  <div className="playtest-ending-actions">
                    <button className="btn btn-outline" onClick={reset}>
                      <RotateCcw size={14} />
                      Пройти заново
                    </button>
                    <button className="btn btn-primary" onClick={onClose}>
                      Вернуться к графу
                    </button>
                  </div>
                </div>
              ) : (
                <div className="playtest-choices">
                  <div className="playtest-choices-label">Что вы сделаете?</div>
                  {edges.length > 0 ? (
                    edges.map((edge, index) => (
                      <button
                        key={edge.id}
                        className="playtest-choice"
                        onClick={() => choose(edge.id)}
                      >
                        <span className="playtest-choice-num">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="playtest-choice-label">
                          {edge.label.trim() || 'Продолжить'}
                        </span>
                        <ArrowRight size={17} />
                      </button>
                    ))
                  ) : (
                    <div className="playtest-deadend">
                      <TriangleAlert size={18} />
                      <div>
                        <strong>Тупик</strong>
                        <p>
                          Из этой сцены нет доступных переходов. Проверьте условия или назначьте
                          финал.
                        </p>
                      </div>
                    </div>
                  )}
                  {blocked > 0 && (
                    <p className="playtest-blocked">
                      <Lock size={12} />
                      Ещё {blocked} {plural(blocked, 'переход', 'перехода', 'переходов')} скрыто
                      условиями
                    </p>
                  )}
                </div>
              )}
            </article>
          </div>
        </section>

        <aside className="playtest-side">
          <div className="playtest-side-head">
            <span>
              <Activity size={15} />
              Состояние
            </span>
            <small>в реальном времени</small>
          </div>
          <div className="playtest-side-scroll">
            <div className="playtest-state-block">
              <h3>Переменные</h3>
              {scopedVariables.length === 0 ? (
                <p className="playtest-side-empty">В квесте нет переменных.</p>
              ) : (
                <div className="playtest-var-list">
                  {scopedVariables.map((variable) => (
                    <div className="playtest-var" key={variable.id}>
                      <span className="playtest-var-name">
                        {variable.name}
                        <small>#{variable.key}</small>
                      </span>
                      <span
                        className={`playtest-var-value${
                          typeof run.variables[variable.id] === 'boolean'
                            ? run.variables[variable.id]
                              ? ' is-true'
                              : ' is-false'
                            : ''
                        }`}
                      >
                        {formatVariableValue(run.variables[variable.id] ?? variable.initial)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="playtest-state-block">
              <h3>Инвентарь</h3>
              {run.items.length === 0 ? (
                <p className="playtest-side-empty">Пока пусто. Предметы появляются после срабатывания последствий.</p>
              ) : (
                <div className="playtest-item-list">
                  {run.items.map((itemId) => (
                    <div className="playtest-item" key={itemId}>
                      <span className="playtest-item-dot" />
                      {entityName(project, itemId, 'Неизвестный предмет')}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="playtest-state-block">
              <h3>Маршрут</h3>
              {run.trail.length === 0 ? (
                <p className="playtest-side-empty">Вы в начале квеста.</p>
              ) : (
                <ol className="playtest-trail">
                  {run.trail.map((step, index) => (
                    <li key={`${step.edgeId}-${index}`}>
                      <span>{step.label}</span>
                      <small>
                        →{' '}
                        {quest.nodes.find((node) => node.id === step.targetId)?.title ??
                          'Сцена не найдена'}
                      </small>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="playtest-reward-hint">
              <Play size={13} />
              Состояние сбрасывается при закрытии окна. Реальные данные проекта не меняются.
            </div>
          </div>
        </aside>
      </div>
    </Modal>
  );
}
