import { useEffect, useState } from 'react';
import { Plus, Trash2, Variable as VariableIcon } from 'lucide-react';
import type { Project, Quest, VarValue, VariableDef, VariableType } from '../types';
import {
  VARIABLE_TYPE_META,
  createVariable,
  defaultVariableValue,
  getScopedVariables,
  sanitizeVariableKey,
} from '../lib/model';
import { Modal } from './Modal';

interface VariablesModalProps {
  project: Project;
  quest: Quest;
  onClose: () => void;
  onAdd: (variable: VariableDef) => void;
  onUpdate: (id: string, patch: Partial<VariableDef>, historyKey?: string) => void;
  onDelete: (id: string) => void;
}

function NumberValueInput({
  value,
  onChange,
}: {
  value: VarValue;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(typeof value === 'number' ? String(value) : '0');
  useEffect(() => {
    setDraft(typeof value === 'number' ? String(value) : '0');
  }, [value]);
  const commit = () => {
    const parsed = draft.trim() === '' ? 0 : Number(draft);
    if (Number.isFinite(parsed)) onChange(parsed);
  };
  return (
    <input
      className="input"
      type="number"
      aria-label="Начальное значение"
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

function InitialValueField({
  variable,
  onChange,
}: {
  variable: VariableDef;
  onChange: (value: VarValue, historyKey?: string) => void;
}) {
  if (variable.type === 'boolean') {
    return (
      <select
        className="select"
        aria-label="Начальное значение"
        value={variable.initial === true ? 'true' : 'false'}
        onChange={(event) => onChange(event.target.value === 'true')}
      >
        <option value="true">да</option>
        <option value="false">нет</option>
      </select>
    );
  }
  if (variable.type === 'number') {
    return (
      <NumberValueInput
        value={variable.initial}
        onChange={(value) => onChange(value, 'initial')}
      />
    );
  }
  return (
    <input
      className="input"
      aria-label="Начальное значение"
      value={typeof variable.initial === 'string' ? variable.initial : ''}
      onChange={(event) => onChange(event.target.value, 'initial')}
    />
  );
}

function countVariableUses(project: Project, variableId: string): number {
  let count = 0;
  for (const chapter of project.chapters) {
    for (const quest of chapter.quests) {
      for (const edge of quest.edges) {
        count += edge.conditions.filter((condition) => condition.variableId === variableId).length;
        count += edge.effects.filter((effect) => effect.variableId === variableId).length;
      }
    }
  }
  return count;
}

function nextVariable(project: Project, scope: VariableDef['scope'], questId: string): VariableDef {
  let index = project.variables.length + 1;
  while (project.variables.some((variable) => variable.key === `flag_${index}`)) index += 1;
  return createVariable(scope, questId, index);
}

export function VariablesModal({
  project,
  quest,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
}: VariablesModalProps) {
  const local = getScopedVariables(project, quest.id).filter((variable) => variable.scope === 'quest');
  const global = project.variables.filter((variable) => variable.scope === 'global');

  const addVariable = (scope: VariableDef['scope']) => {
    onAdd(nextVariable(project, scope, quest.id));
  };

  const deleteVariable = (variable: VariableDef) => {
    const uses = countVariableUses(project, variable.id);
    const suffix =
      uses > 0
        ? `\n\nПеременная используется в ${uses} условиях и последствиях. Они будут удалены.`
        : '';
    if (!window.confirm(`Удалить переменную «${variable.name}»?${suffix}`)) return;
    onDelete(variable.id);
  };

  const renderVariable = (variable: VariableDef) => {
    const isUsed = countVariableUses(project, variable.id) > 0;
    return (
      <div className="variable-card" key={variable.id}>
        <div className="variable-top">
          <input
            className="input variable-name"
            aria-label="Название переменной"
            value={variable.name}
            placeholder="Название для автора"
            onChange={(event) =>
              onUpdate(variable.id, { name: event.target.value }, `var:${variable.id}:name`)
            }
          />
          <span className={`scope-badge scope-${variable.scope}`}>
            {variable.scope === 'global' ? 'Весь проект' : 'Этот квест'}
          </span>
          <button
            className="icon-btn icon-btn-danger"
            onClick={() => deleteVariable(variable)}
            aria-label="Удалить переменную"
            title="Удалить переменную"
          >
            <Trash2 size={15} />
          </button>
        </div>
        <div className="variable-grid">
          <div className="field">
            <label>Ключ</label>
            <div className="key-input-wrap">
              <span>#</span>
              <input
                className="input"
                aria-label="Ключ переменной"
                value={variable.key}
                placeholder="flag_name"
                spellCheck={false}
                onChange={(event) =>
                  onUpdate(
                    variable.id,
                    { key: sanitizeVariableKey(event.target.value) },
                    `var:${variable.id}:key`,
                  )
                }
              />
            </div>
          </div>
          <div className="field">
            <label>Тип</label>
            <select
              className="select"
              aria-label="Тип переменной"
              value={variable.type}
              onChange={(event) => {
                const type = event.target.value as VariableType;
                onUpdate(variable.id, { type, initial: defaultVariableValue(type) });
              }}
            >
              {Object.entries(VARIABLE_TYPE_META).map(([type, meta]) => (
                <option key={type} value={type}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Начальное значение</label>
            <InitialValueField
              variable={variable}
              onChange={(value, key) =>
                onUpdate(variable.id, { initial: value }, key ? `var:${variable.id}:${key}` : undefined)
              }
            />
          </div>
        </div>
        {isUsed && (
          <div className="variable-used">
            Используется в переходах · {countVariableUses(project, variable.id)}
          </div>
        )}
      </div>
    );
  };

  const footer = (
    <>
      <span className="modal-footnote">Значения меняются только во время прохождения</span>
      <button className="btn btn-primary" onClick={onClose}>
        Готово
      </button>
    </>
  );

  return (
    <Modal
      title="Переменные"
      eyebrow="Логика квеста"
      subtitle="Флаги, числа и строки, которые меняются в последствиях и проверяются в условиях."
      onClose={onClose}
      size="lg"
      className="variables-modal"
      footer={footer}
    >
      <div className="variables-intro">
        <span className="variables-intro-icon">
          <VariableIcon size={18} />
        </span>
        <p>
          <strong>Как это работает.</strong> Добавьте переменную, задайте начальное значение, затем
          выбирайте её в условиях или последствиях перехода. У каждой переменной есть ключ — он
          пригодится при чтении JSON.
        </p>
      </div>

      <section className="variable-section">
        <div className="variable-section-head">
          <div>
            <h3>Переменные квеста</h3>
            <p>Доступны только в «{quest.title}».</p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => addVariable('quest')}>
            <Plus size={14} />
            Переменная
          </button>
        </div>
        {local.length === 0 ? (
          <button className="dashed-add" onClick={() => addVariable('quest')}>
            <Plus size={14} />
            Добавить первую переменную квеста
          </button>
        ) : (
          <div className="variable-list">{local.map(renderVariable)}</div>
        )}
      </section>

      <section className="variable-section">
        <div className="variable-section-head">
          <div>
            <h3>Общие переменные проекта</h3>
            <p>Доступны во всех главах и квестах проекта.</p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => addVariable('global')}>
            <Plus size={14} />
            Переменная
          </button>
        </div>
        {global.length === 0 ? (
          <div className="variables-empty">
            Общих переменных пока нет. Они полезны, если исход одного квеста должен влиять на другой.
          </div>
        ) : (
          <div className="variable-list">{global.map(renderVariable)}</div>
        )}
      </section>
    </Modal>
  );
}
