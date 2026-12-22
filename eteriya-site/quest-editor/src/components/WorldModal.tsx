import { useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import type { Project, WorldEntity, WorldEntityKind } from '../types';
import {
  WORLD_KIND_META,
  WORLD_KIND_ORDER,
} from '../lib/model';
import { Modal } from './Modal';
import { WORLD_ICONS } from './icons';

interface WorldModalProps {
  project: Project;
  onClose: () => void;
  onAdd: (kind: WorldEntityKind) => WorldEntity;
  onUpdate: (id: string, patch: Partial<WorldEntity>, historyKey?: string) => void;
  onDelete: (id: string) => void;
}

const FIELD_COPY: Record<
  WorldEntityKind,
  { name: string; role: string; description: string; rolePlaceholder: string }
> = {
  npc: {
    name: 'Имя',
    role: 'Роль или должность',
    description: 'Характер, мотив, что важно знать автору',
    rolePlaceholder: 'Например, капитан городской стражи',
  },
  location: {
    name: 'Название',
    role: 'Район или тип места',
    description: 'Что это за место и чем оно важно для сюжета',
    rolePlaceholder: 'Например, старый порт',
  },
  item: {
    name: 'Название',
    role: 'Тип или роль в сюжете',
    description: 'Внешний вид, свойства и зачем предмет нужен герою',
    rolePlaceholder: 'Например, улика или награда',
  },
  faction: {
    name: 'Название',
    role: 'Тип организации',
    description: 'Цели, методы и отношение к герою',
    rolePlaceholder: 'Например, тайный культ',
  },
};

export function WorldModal({
  project,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
}: WorldModalProps) {
  const [kind, setKind] = useState<WorldEntityKind>('npc');
  const initial = project.world.find((entity) => entity.kind === 'npc');
  const [selectedId, setSelectedId] = useState<string | null>(initial?.id ?? null);
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLowerCase();
  const allOfKind = project.world.filter((entity) => entity.kind === kind);
  const filtered = normalizedQuery
    ? allOfKind.filter((entity) =>
        `${entity.name} ${entity.role} ${entity.description}`
          .toLowerCase()
          .includes(normalizedQuery),
      )
    : allOfKind;
  const selected = allOfKind.find((entity) => entity.id === selectedId) ?? null;
  const copy = FIELD_COPY[kind];

  const changeKind = (nextKind: WorldEntityKind) => {
    setKind(nextKind);
    setQuery('');
    setSelectedId(project.world.find((entity) => entity.kind === nextKind)?.id ?? null);
  };

  const addEntity = () => {
    setQuery('');
    const entity = onAdd(kind);
    setSelectedId(entity.id);
  };

  const deleteEntity = () => {
    if (!selected) return;
    const confirmed = window.confirm(
      `Удалить «${selected.name}»?\n\nСсылки на этот объект в сценах и переходах будут удалены.`,
    );
    if (!confirmed) return;
    const index = allOfKind.findIndex((entity) => entity.id === selected.id);
    const next = allOfKind[index + 1] ?? allOfKind[index - 1] ?? null;
    onDelete(selected.id);
    setSelectedId(next?.id ?? null);
  };

  const footer = (
    <>
      <span className="modal-footnote">Изменения сохраняются сразу</span>
      <button className="btn btn-primary" onClick={onClose}>
        Готово
      </button>
    </>
  );

  return (
    <Modal
      title="Справочник мира"
      eyebrow="Ресурсы проекта"
      subtitle="Персонажи, места, предметы и силы, которые переиспользуются в сценах."
      onClose={onClose}
      size="xl"
      className="catalog-modal"
      footer={footer}
    >
      <div className="catalog-tabs" role="tablist" aria-label="Разделы справочника">
        {WORLD_KIND_ORDER.map((tabKind) => {
          const Icon = WORLD_ICONS[tabKind];
          const count = project.world.filter((entity) => entity.kind === tabKind).length;
          return (
            <button
              key={tabKind}
              role="tab"
              aria-selected={kind === tabKind}
              className={`catalog-tab${kind === tabKind ? ' is-active' : ''}`}
              onClick={() => changeKind(tabKind)}
            >
              <Icon size={15} />
              {WORLD_KIND_META[tabKind].label}
              <span>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="catalog-layout">
        <aside className="catalog-sidebar">
          <div className="catalog-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              value={query}
              placeholder={`Поиск: ${WORLD_KIND_META[kind].label.toLowerCase()}…`}
              aria-label="Поиск по справочнику"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button onClick={() => setQuery('')} aria-label="Очистить поиск" title="Очистить поиск">
                <X size={13} />
              </button>
            )}
          </div>
          <button className="btn btn-outline btn-sm catalog-add" onClick={addEntity}>
            <Plus size={14} />
            Добавить: {WORLD_KIND_META[kind].one.toLowerCase()}
          </button>
          {allOfKind.length === 0 ? (
            <div className="catalog-empty">
              <p>В этом разделе пока пусто.</p>
              <button className="inline-link" onClick={addEntity}>
                Создать первый объект →
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="catalog-empty">
              <p>Ничего не найдено по запросу «{query.trim()}».</p>
              <button className="inline-link" onClick={() => setQuery('')}>
                Очистить поиск →
              </button>
            </div>
          ) : (
            <div className="catalog-list" role="listbox" aria-label={WORLD_KIND_META[kind].label}>
              {filtered.map((entity) => {
                const Icon = WORLD_ICONS[entity.kind];
                return (
                  <button
                    key={entity.id}
                    role="option"
                    aria-selected={selected?.id === entity.id}
                    className={`catalog-item${selected?.id === entity.id ? ' is-active' : ''}`}
                    onClick={() => setSelectedId(entity.id)}
                  >
                    <span className="catalog-item-avatar">
                      <Icon size={16} />
                    </span>
                    <span className="catalog-item-copy">
                      <span className="catalog-item-name">{entity.name || 'Без названия'}</span>
                      <span className="catalog-item-role">{entity.role || WORLD_KIND_META[kind].one}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <div className="catalog-editor">
          {selected ? (
            <>
              <div className="catalog-editor-heading">
                <div>
                  <div className="eyebrow">{WORLD_KIND_META[selected.kind].one}</div>
                  <h3>{selected.name || 'Без названия'}</h3>
                </div>
                <button
                  className="icon-btn icon-btn-danger"
                  onClick={deleteEntity}
                  title="Удалить объект"
                  aria-label="Удалить объект"
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="field">
                <label htmlFor="world-name">{copy.name}</label>
                <input
                  id="world-name"
                  className="input"
                  value={selected.name}
                  placeholder={copy.name}
                  onChange={(event) =>
                    onUpdate(selected.id, { name: event.target.value }, `world:${selected.id}:name`)
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="world-role">{copy.role}</label>
                <input
                  id="world-role"
                  className="input"
                  value={selected.role}
                  placeholder={copy.rolePlaceholder}
                  onChange={(event) =>
                    onUpdate(selected.id, { role: event.target.value }, `world:${selected.id}:role`)
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="world-description">{copy.description}</label>
                <textarea
                  id="world-description"
                  className="textarea"
                  rows={6}
                  value={selected.description}
                  placeholder="Свободные заметки для автора…"
                  onChange={(event) =>
                    onUpdate(
                      selected.id,
                      { description: event.target.value },
                      `world:${selected.id}:description`,
                    )
                  }
                />
              </div>
              <div className="catalog-editor-note">
                Этот объект уже доступен для привязки к сценам и условиям. Переименование не
                ломает связи.
              </div>
            </>
          ) : (
            <div className="catalog-empty catalog-empty-large">
              <span className="catalog-empty-icon">
                {(() => {
                  const Icon = WORLD_ICONS[kind];
                  return <Icon size={24} />;
                })()}
              </span>
              <h3>Добавьте первый объект</h3>
              <p>{WORLD_KIND_META[kind].description}. Он появится в списках выбора в инспекторе сцен.</p>
              <button className="btn btn-primary" onClick={addEntity}>
                <Plus size={15} />
                Добавить: {WORLD_KIND_META[kind].one.toLowerCase()}
              </button>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
