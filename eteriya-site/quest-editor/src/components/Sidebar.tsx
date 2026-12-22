import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  ChevronDown,
  ChevronRight,
  HardDrive,
  Pencil,
  Plus,
  Search,
  Variable,
  Waypoints,
  X,
} from 'lucide-react';
import type { Project } from '../types';
import {
  QUEST_STATUS_META,
  countProject,
  plural,
} from '../lib/model';

interface SidebarProps {
  project: Project;
  collapsed?: boolean;
  siteHref?: string;
  activeChapterId?: string;
  activeQuestId?: string;
  onSelectQuest: (chapterId: string, questId: string) => void;
  onOpenProjects: () => void;
  onAddChapter: () => void;
  onEditChapter: (chapterId: string) => void;
  onAddQuest: (chapterId: string) => void;
  onOpenWorld: () => void;
  onOpenVariables: () => void;
}

export function Sidebar({
  project,
  collapsed = false,
  siteHref,
  activeChapterId,
  activeQuestId,
  onSelectQuest,
  onOpenProjects,
  onAddChapter,
  onEditChapter,
  onAddQuest,
  onOpenWorld,
  onOpenVariables,
}: SidebarProps) {
  const [collapsedChapters, setCollapsedChapters] = useState<Set<string>>(
    () =>
      new Set(
        project.chapters
          .filter((chapter) => chapter.id !== activeChapterId)
          .map((chapter) => chapter.id),
      ),
  );
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLowerCase();
  const totals = useMemo(() => countProject(project), [project]);
  const scopedVariables = useMemo(
    () =>
      project.variables.filter(
        (variable) =>
          variable.scope === 'global' ||
          (variable.scope === 'quest' && variable.questId === activeQuestId),
      ).length,
    [project.variables, activeQuestId],
  );
  const visibleChapters = useMemo(() => {
    if (!normalizedQuery) {
      return project.chapters.map((chapter) => ({ chapter, quests: chapter.quests }));
    }
    return project.chapters
      .map((chapter) => {
        const chapterMatches = chapter.title.toLowerCase().includes(normalizedQuery);
        const quests = chapterMatches
          ? chapter.quests
          : chapter.quests.filter(
              (quest) =>
                quest.title.toLowerCase().includes(normalizedQuery) ||
                quest.summary.toLowerCase().includes(normalizedQuery),
            );
        return { chapter, quests };
      })
      .filter(({ chapter, quests }) => {
        const chapterMatches = chapter.title.toLowerCase().includes(normalizedQuery);
        return chapterMatches || quests.length > 0;
      });
  }, [normalizedQuery, project.chapters]);
  const foundQuests = visibleChapters.reduce((total, group) => total + group.quests.length, 0);

  const toggleChapter = (chapterId: string) => {
    setCollapsedChapters((previous) => {
      const next = new Set(previous);
      if (next.has(chapterId)) next.delete(chapterId);
      else next.add(chapterId);
      return next;
    });
  };

  return (
    <aside className={`sidebar${collapsed ? ' is-collapsed' : ''}`}>
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <Waypoints size={21} strokeWidth={2.1} />
        </div>
        <div>
          <div className="brand-name">Развилка</div>
          <div className="brand-caption">редактор приключений</div>
        </div>
      </div>

      <button className="project-switch" onClick={onOpenProjects} title="Открыть список проектов">
        <div className="project-switch-copy">
          <span className="project-overline">Проект</span>
          <span className="project-name">{project.name}</span>
          <span className="project-meta">
            {totals.chapters} {plural(totals.chapters, 'глава', 'главы', 'глав')}
            <span className="dot-sep">·</span>
            {totals.quests} {plural(totals.quests, 'квест', 'квеста', 'квестов')}
          </span>
        </div>
        <ChevronDown size={16} className="project-chevron" />
      </button>

      <div className="sidebar-search">
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          value={query}
          placeholder="Поиск квестов…"
          aria-label="Поиск по квестам"
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            aria-label="Очистить поиск"
            title="Очистить поиск"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <div className="sidebar-scroll">
        <div className="sidebar-section-label">
          <span>Структура</span>
          <span className="sidebar-section-count">
            {normalizedQuery ? `Найдено: ${foundQuests}` : `${totals.nodes} сцен`}
          </span>
        </div>

        <div className="chapter-list">
          {visibleChapters.map(({ chapter, quests }) => {
            const isCollapsed = normalizedQuery ? false : collapsedChapters.has(chapter.id);
            return (
              <div className="chapter-block" key={chapter.id}>
                <div
                  className={`chapter-head${chapter.id === activeChapterId ? ' is-current' : ''}`}
                >
                  <button
                    className="chapter-toggle"
                    onClick={() => toggleChapter(chapter.id)}
                    aria-expanded={!isCollapsed}
                    aria-label={isCollapsed ? 'Развернуть главу' : 'Свернуть главу'}
                  >
                    {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                  </button>
                  <button
                    className="chapter-title"
                    onClick={() => toggleChapter(chapter.id)}
                    title={chapter.title}
                  >
                    {chapter.title}
                  </button>
                  <div className="chapter-actions">
                    <button
                      className="mini-icon-btn"
                      onClick={() => onEditChapter(chapter.id)}
                      title="Настройки главы"
                      aria-label="Настройки главы"
                    >
                      <Pencil size={12.5} />
                    </button>
                    <button
                      className="mini-icon-btn"
                      onClick={() => onAddQuest(chapter.id)}
                      title="Новый квест в этой главе"
                      aria-label="Новый квест в этой главе"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="chapter-quests">
                    {quests.length === 0 ? (
                      <button
                        className="add-quest-empty"
                        onClick={() => onAddQuest(chapter.id)}
                      >
                        <Plus size={13} />
                        Создать первый квест
                      </button>
                    ) : (
                      quests.map((quest) => {
                        const status = QUEST_STATUS_META[quest.status];
                        return (
                          <button
                            key={quest.id}
                            className={`quest-row${quest.id === activeQuestId ? ' is-active' : ''}`}
                            onClick={() => onSelectQuest(chapter.id, quest.id)}
                            title={quest.title}
                          >
                            <span
                              className="quest-status-dot"
                              style={{ background: status.color }}
                              aria-label={status.label}
                              title={status.label}
                            />
                            <span className="quest-row-title">{quest.title}</span>
                            <span className="quest-row-count">{quest.nodes.length}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {visibleChapters.length === 0 && (
            <div className="sidebar-search-empty">
              Ничего не найдено. Попробуйте другое слово или очистите поиск.
            </div>
          )}
        </div>

        <button className="add-chapter-btn" onClick={onAddChapter}>
          <Plus size={15} />
          Новая глава
        </button>
      </div>

      <div className="sidebar-footer">
        <button className="sidebar-link" onClick={onOpenWorld}>
          <BookMarked size={16} />
          <span>Справочник мира</span>
          <span className="sidebar-link-count">{project.world.length}</span>
        </button>
        <button className="sidebar-link" onClick={onOpenVariables}>
          <Variable size={16} />
          <span>Переменные</span>
          <span className="sidebar-link-count">{scopedVariables}</span>
        </button>
        {siteHref && (
          <a className="sidebar-site-link" href={siteHref}>
            <ArrowLeft size={14} />
            <span>На сайт «Этерия»</span>
          </a>
        )}
        <div className="local-note">
          <HardDrive size={12.5} />
          <span>Локальное хранение · делайте экспорт</span>
        </div>
      </div>
    </aside>
  );
}
