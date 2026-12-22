import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  FileArchive,
  FileJson,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Redo2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { Chapter, Quest } from '../types';
import { useClickOutside } from './Modal';

export type SaveState = 'saved' | 'saving' | 'error';

interface TopBarProps {
  chapter?: Chapter | null;
  quest?: Quest | null;
  saveState: SaveState;
  canUndo: boolean;
  canRedo: boolean;
  errors: number;
  warnings: number;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onValidate: () => void;
  onPlaytest: () => void;
  onExport: (format: 'bundle' | 'json') => void;
  onImport: () => void;
  onToggleLeft: () => void;
  onToggleRight: () => void;
}

export function TopBar({
  chapter,
  quest,
  saveState,
  canUndo,
  canRedo,
  errors,
  warnings,
  leftCollapsed,
  rightCollapsed,
  onUndo,
  onRedo,
  onValidate,
  onPlaytest,
  onExport,
  onImport,
  onToggleLeft,
  onToggleRight,
}: TopBarProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  useClickOutside(exportRef, () => setExportOpen(false), exportOpen);

  useEffect(() => {
    if (!exportOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setExportOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [exportOpen]);

  const saveLabel =
    saveState === 'saved'
      ? 'Сохранено локально'
      : saveState === 'saving'
        ? 'Сохранение…'
        : 'Не удалось сохранить';

  const checkTone = errors > 0 ? 'has-errors' : warnings > 0 ? 'has-warnings' : 'is-clean';
  const checkCount = errors > 0 ? errors : warnings;

  return (
    <header className="topbar">
      <div className="topbar-heading">
        <div className="crumbs">
          <span className="crumb-chapter">{chapter?.title ?? 'Проект'}</span>
          <span className="crumb-separator">/</span>
          <span className="crumb-quest">{quest?.title ?? 'Нет активного квеста'}</span>
        </div>
        <div className={`save-indicator save-${saveState}`}>
          <span className="save-dot" />
          {saveLabel}
        </div>
      </div>

      <div className="topbar-actions">
        <div className="panel-toggles" role="group" aria-label="Боковые панели">
          <button
            type="button"
            className={`icon-btn panel-toggle${leftCollapsed ? ' is-collapsed' : ''}`}
            onClick={onToggleLeft}
            aria-label={leftCollapsed ? 'Показать левую панель' : 'Свернуть левую панель'}
            title={leftCollapsed ? 'Показать левую панель' : 'Свернуть левую панель'}
          >
            {leftCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <button
            type="button"
            className={`icon-btn panel-toggle${rightCollapsed ? ' is-collapsed' : ''}`}
            onClick={onToggleRight}
            disabled={!quest}
            aria-label={rightCollapsed ? 'Показать правую панель' : 'Свернуть правую панель'}
            title={
              quest
                ? rightCollapsed
                  ? 'Показать правую панель'
                  : 'Свернуть правую панель'
                : 'Сначала откройте квест'
            }
          >
            {rightCollapsed ? <PanelRightOpen size={17} /> : <PanelRightClose size={17} />}
          </button>
        </div>
        <span className="topbar-divider" />
        <button
          className="icon-btn"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Отменить действие"
          title="Отменить (⌘Z)"
        >
          <Undo2 size={17} />
        </button>
        <button
          className="icon-btn"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Повторить действие"
          title="Повторить (⇧⌘Z)"
        >
          <Redo2 size={17} />
        </button>
        <span className="topbar-divider" />
        <button
          className={`topbar-btn check-btn ${checkTone}`}
          onClick={() => {
            setExportOpen(false);
            onValidate();
          }}
          disabled={!quest}
          title="Проверить структуру квеста"
        >
          {checkCount === 0 ? <Check size={16} /> : <ListChecks size={16} />}
          <span className="btn-label">Проверка</span>
          {quest && checkCount > 0 && <span className="count-badge">{checkCount}</span>}
        </button>
        <div className="export-wrap" ref={exportRef}>
          <button
            className="topbar-btn"
            onClick={() => setExportOpen((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={exportOpen}
            title="Экспортировать проект в файл"
          >
            <Download size={16} />
            <span className="btn-label">Экспорт</span>
            <ChevronDown size={14} className="btn-chevron" />
          </button>
          {exportOpen && (
            <div className="menu-panel export-menu" role="menu">
              <div className="menu-caption">Сохранить проект</div>
              <button
                className="menu-item"
                role="menuitem"
                onClick={() => {
                  onExport('bundle');
                  setExportOpen(false);
                }}
              >
                <span className="menu-icon">
                  <FileArchive size={17} />
                </span>
                <span>
                  <span className="menu-item-title">Файл проекта .etrquest</span>
                  <span className="menu-item-note">Полный перенос: структура, мир, переменные</span>
                </span>
              </button>
              <button
                className="menu-item"
                role="menuitem"
                onClick={() => {
                  onExport('json');
                  setExportOpen(false);
                }}
              >
                <span className="menu-icon">
                  <FileJson size={17} />
                </span>
                <span>
                  <span className="menu-item-title">JSON-копия</span>
                  <span className="menu-item-note">Для Git и внешних инструментов</span>
                </span>
              </button>
            </div>
          )}
        </div>
        <button
          className="topbar-btn"
          onClick={onImport}
          title="Импортировать .etrquest или .json"
        >
          <Upload size={16} />
          <span className="btn-label">Импорт</span>
        </button>
        <span className="topbar-divider" />
        <button
          className="btn btn-primary topbar-play"
          onClick={onPlaytest}
          disabled={!quest}
          title="Пройти квест в режиме проверки"
        >
          <Play size={15} fill="currentColor" />
          <span>Пройти квест</span>
        </button>
      </div>
    </header>
  );
}
