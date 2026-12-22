import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  BookOpen,
  CheckCircle2,
  CircleAlert,
  Plus,
  Waypoints,
} from 'lucide-react';
import type {
  Chapter,
  Issue,
  NodeType,
  Point,
  Project,
  Quest,
  Selection,
  VariableDef,
  WorldEntity,
  WorldEntityKind,
} from './types';
import {
  countProject,
  createBlankProject,
  createEdge,
  createNode,
  createStarterQuest,
  createWorldEntity,
  slugifyFileTitle,
  uid,
} from './lib/model';
import {
  addChapter,
  addQuest,
  addVariable,
  addWorldEntity,
  removeChapter,
  removeEdge,
  removeNode,
  removeQuest,
  removeVariable,
  removeWorldEntity,
  replaceChapter,
  replaceQuest,
  updateVariable,
  updateWorldEntity,
} from './lib/projectOps';
import { layoutNodes } from './lib/layout';
import { validateQuest, issueNodeIds, validationSummary } from './lib/validation';
import { buildProjectBundle, parseProjectFile, projectToJson } from './lib/export';
import { loadSavedState, saveAppState } from './lib/storage';
import {
  emptyLibraryState,
  libraryReducer,
} from './lib/library';
import { downloadBytes, readFileBytes } from './lib/download';
import { resolveHydratedProjects } from './lib/hydration';
import { Sidebar } from './components/Sidebar';
import { TopBar, type SaveState } from './components/TopBar';
import {
  QuestCanvas,
  type FocusRequest,
  type QuestCanvasHandle,
} from './components/QuestCanvas';
import { Inspector } from './components/Inspector';
import { WorldModal } from './components/WorldModal';
import { VariablesModal } from './components/VariablesModal';
import { ValidationModal } from './components/ValidationModal';
import { PlaytestModal } from './components/PlaytestModal';
import { ProjectsModal } from './components/ProjectsModal';
import {
  ChapterFormModal,
  ImportErrorModal,
  NewProjectModal,
  QuestFormModal,
} from './components/FormModals';

type ModalState =
  | { type: 'projects' }
  | { type: 'world' }
  | { type: 'variables' }
  | { type: 'validation' }
  | { type: 'playtest' }
  | { type: 'newProject' }
  | { type: 'newChapter' }
  | { type: 'newQuest'; chapterId: string }
  | { type: 'editChapter'; chapterId: string }
  | { type: 'importError'; message: string }
  | null;

type ToastTone = 'success' | 'info' | 'error';
type ToastState = { id: number; text: string; tone: ToastTone };

export default function App() {
  const [library, dispatch] = useReducer(libraryReducer, emptyLibraryState);
  const [hydrated, setHydrated] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [current, setCurrent] = useState<{ chapterId: string; questId: string } | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const siteHref = import.meta.env.VITE_SITE_HOME || undefined;
  const [modal, setModal] = useState<ModalState>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<QuestCanvasHandle>(null);

  const activeProject =
    library.projects.find((project) => project.id === library.activeId) ?? null;
  const activeChapter =
    activeProject?.chapters.find((chapter) => chapter.id === current?.chapterId) ??
    activeProject?.chapters[0] ??
    null;
  const activeQuest =
    activeChapter?.quests.find((quest) => quest.id === current?.questId) ??
    activeChapter?.quests[0] ??
    null;

  const issues = useMemo(
    () => (activeProject && activeQuest ? validateQuest(activeProject, activeQuest) : []),
    [activeProject, activeQuest],
  );
  const issueNodes = useMemo(() => issueNodeIds(issues), [issues]);
  const issueCounts = useMemo(() => validationSummary(issues), [issues]);

  const showToast = useCallback((text: string, tone: ToastTone = 'success') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadSavedState();
      if (cancelled) return;
      let campaignSeen = false;
      try {
        campaignSeen = localStorage.getItem('razvilka-campaign-v1-seen') === '1';
      } catch {
        campaignSeen = false;
      }
      const hydrated = resolveHydratedProjects(saved, campaignSeen);
      dispatch({
        type: 'hydrate',
        projects: hydrated.projects,
        activeId: hydrated.activeId,
      });
      try {
        localStorage.setItem('razvilka-campaign-v1-seen', '1');
      } catch {
        // Приватный режим может запрещать localStorage — кампания всё равно
        // сохранится в IndexedDB и не будет добавлена повторно.
      }
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setSaveState('saving');
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const ok = await saveAppState({
        projects: library.projects,
        activeId: library.activeId,
      });
      if (!cancelled) setSaveState(ok ? 'saved' : 'error');
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [hydrated, library.projects, library.activeId]);

  useEffect(() => {
    setSelection(null);
    setFocusRequest(null);
  }, [activeQuest?.id]);

  useEffect(() => {
    if (!selection || !activeQuest) return;
    const exists =
      selection.kind === 'node'
        ? activeQuest.nodes.some((node) => node.id === selection.id)
        : activeQuest.edges.some((edge) => edge.id === selection.id);
    if (!exists) setSelection(null);
  }, [activeQuest, selection]);

  const mutate = useCallback(
    (fn: (project: Project) => Project, key?: string) => {
      dispatch({ type: 'mutate', fn, key, now: Date.now() });
    },
    [],
  );

  const activeQuestId = activeQuest?.id;
  const updateQuest = useCallback(
    (updater: (quest: Quest) => Quest, historyKey?: string) => {
      if (!activeQuestId) return;
      dispatch({
        type: 'mutate',
        fn: (project) => replaceQuest(project, activeQuestId, updater),
        key: historyKey ? `${activeQuestId}:${historyKey}` : undefined,
        now: Date.now(),
      });
    },
    [activeQuestId],
  );

  const handleSelect = useCallback((next: Selection) => setSelection(next), []);

  const handleSelectQuest = useCallback((chapterId: string, questId: string) => {
    setCurrent({ chapterId, questId });
  }, []);

  const handleCreateNode = useCallback(
    (type: NodeType, position: Point) => {
      if (!activeQuestId) return;
      const node = createNode(type, position);
      dispatch({
        type: 'mutate',
        fn: (project) =>
          replaceQuest(project, activeQuestId, (quest) => ({
            ...quest,
            nodes: [...quest.nodes, node],
            startNodeId: quest.startNodeId ?? node.id,
          })),
        now: Date.now(),
      });
      setSelection({ kind: 'node', id: node.id });
      setFocusRequest({ nodeId: node.id, token: Date.now() });
    },
    [activeQuestId],
  );

  const handleMoveNode = useCallback(
    (nodeId: string, position: Point) => {
      if (!activeQuestId) return;
      dispatch({
        type: 'mutate',
        fn: (project) =>
          replaceQuest(project, activeQuestId, (quest) => ({
            ...quest,
            nodes: quest.nodes.map((node) =>
              node.id === nodeId ? { ...node, position } : node,
            ),
          })),
        now: Date.now(),
      });
    },
    [activeQuestId],
  );

  const handleConnectNodes = useCallback(
    (sourceId: string, targetId: string) => {
      if (!activeQuestId) return;
      const edge = createEdge(sourceId, targetId);
      dispatch({
        type: 'mutate',
        fn: (project) =>
          replaceQuest(project, activeQuestId, (quest) => {
            const hasOutgoing = quest.edges.some((candidate) => candidate.source === sourceId);
            return {
              ...quest,
              edges: [
                ...quest.edges,
                { ...edge, label: hasOutgoing ? 'Новый переход' : 'Далее' },
              ],
            };
          }),
        now: Date.now(),
      });
      setSelection({ kind: 'edge', id: edge.id });
    },
    [activeQuestId],
  );

  const handleCreateEdge = useCallback(
    (sourceId: string, targetId: string, label: string) => {
      if (!activeQuestId) return;
      const edge = createEdge(sourceId, targetId, label.trim() || 'Далее');
      dispatch({
        type: 'mutate',
        fn: (project) =>
          replaceQuest(project, activeQuestId, (quest) => ({
            ...quest,
            edges: [...quest.edges, edge],
          })),
        now: Date.now(),
      });
      setSelection({ kind: 'edge', id: edge.id });
    },
    [activeQuestId],
  );

  const handleAutoLayout = useCallback(() => {
    if (!activeQuestId) return;
    dispatch({
      type: 'mutate',
      fn: (project) =>
        replaceQuest(project, activeQuestId, (quest) => ({
          ...quest,
          nodes: layoutNodes(quest.nodes, quest.edges),
        })),
      now: Date.now(),
    });
  }, [activeQuestId]);

  const deleteEdge = useCallback(
    (edgeId: string) => {
      if (!activeQuestId) return;
      dispatch({
        type: 'mutate',
        fn: (project) => removeEdge(project, activeQuestId, edgeId),
        now: Date.now(),
      });
      setSelection((previous) =>
        previous?.kind === 'edge' && previous.id === edgeId ? null : previous,
      );
    },
    [activeQuestId],
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      if (!activeQuestId || !activeQuest) return;
      const node = activeQuest.nodes.find((candidate) => candidate.id === nodeId);
      if (!node) return;
      if (
        !window.confirm(
          `Удалить сцену «${node.title || 'Без названия'}»?\n\nВсе связанные с ней переходы и условия посещения будут удалены.`,
        )
      ) {
        return;
      }
      dispatch({
        type: 'mutate',
        fn: (project) => removeNode(project, activeQuestId, nodeId),
        now: Date.now(),
      });
      setSelection((previous) =>
        previous?.kind === 'node' && previous.id === nodeId ? null : previous,
      );
      setFocusRequest(null);
    },
    [activeQuestId, activeQuest],
  );

  const deleteSelection = useCallback(() => {
    if (!selection || !activeQuest) return;
    if (selection.kind === 'node') deleteNode(selection.id);
    else deleteEdge(selection.id);
  }, [selection, activeQuest, deleteNode, deleteEdge]);

  const handleDeleteQuest = useCallback(() => {
    if (!activeQuest) return;
    if (
      !window.confirm(
        `Удалить квест «${activeQuest.title}»?\n\nЕго сцены, переходы и переменные квеста будут удалены. Действие можно отменить через ⌘Z.`,
      )
    ) {
      return;
    }
    dispatch({
      type: 'mutate',
      fn: (project) => removeQuest(project, activeQuest.id),
      now: Date.now(),
    });
    setSelection(null);
    setFocusRequest(null);
    showToast('Квест удалён');
  }, [activeQuest, showToast]);

  const handleDeleteChapter = useCallback(
    (chapterId: string) => {
      if (!activeProject || activeProject.chapters.length <= 1) return;
      dispatch({
        type: 'mutate',
        fn: (project) => removeChapter(project, chapterId),
        now: Date.now(),
      });
      setCurrent(null);
      setSelection(null);
      setFocusRequest(null);
      setModal(null);
      showToast('Глава удалена');
    },
    [activeProject, showToast],
  );

  const handleCreateQuest = useCallback(
    (chapterId: string, title: string) => {
      const quest = createStarterQuest(title);
      dispatch({
        type: 'mutate',
        fn: (project) => addQuest(project, chapterId, quest),
        now: Date.now(),
      });
      setCurrent({ chapterId, questId: quest.id });
      setSelection(null);
      setModal(null);
      showToast('Квест создан');
    },
    [showToast],
  );

  const handleCreateChapter = useCallback(
    (title: string, summary: string) => {
      const chapterId = uid('chapter');
      const chapter: Chapter = { id: chapterId, title, summary, quests: [] };
      dispatch({
        type: 'mutate',
        fn: (project) => addChapter(project, chapter),
        now: Date.now(),
      });
      setCurrent({ chapterId, questId: '' });
      setSelection(null);
      setModal(null);
      showToast('Глава создана');
    },
    [showToast],
  );

  const handleSubmitChapter = useCallback(
    (chapterId: string | null, title: string, summary: string) => {
      if (chapterId) {
        dispatch({
          type: 'mutate',
          fn: (project) =>
            replaceChapter(project, chapterId, (chapter) => ({ ...chapter, title, summary })),
          now: Date.now(),
        });
        setModal(null);
        showToast('Глава сохранена');
      } else {
        handleCreateChapter(title, summary);
      }
    },
    [handleCreateChapter, showToast],
  );

  const handleAddWorldEntity = useCallback(
    (kind: WorldEntityKind): WorldEntity => {
      const entity = createWorldEntity(kind);
      mutate((project) => addWorldEntity(project, entity));
      return entity;
    },
    [mutate],
  );

  const handleUpdateWorldEntity = useCallback(
    (id: string, patch: Partial<WorldEntity>, historyKey?: string) => {
      mutate((project) => updateWorldEntity(project, id, patch), historyKey);
    },
    [mutate],
  );

  const handleDeleteWorldEntity = useCallback(
    (id: string) => {
      mutate((project) => removeWorldEntity(project, id));
    },
    [mutate],
  );

  const handleAddVariable = useCallback(
    (variable: VariableDef) => {
      mutate((project) => addVariable(project, variable));
    },
    [mutate],
  );

  const handleUpdateVariable = useCallback(
    (id: string, patch: Partial<VariableDef>, historyKey?: string) => {
      mutate((project) => updateVariable(project, id, patch), historyKey);
    },
    [mutate],
  );

  const handleDeleteVariable = useCallback(
    (id: string) => {
      mutate((project) => removeVariable(project, id));
    },
    [mutate],
  );

  const openProjects = useCallback(() => setModal({ type: 'projects' }), []);
  const openWorld = useCallback(() => setModal({ type: 'world' }), []);
  const openVariables = useCallback(() => {
    if (!activeQuest) {
      showToast('Сначала создайте квест — переменные квеста привязаны к нему', 'info');
      return;
    }
    setModal({ type: 'variables' });
  }, [activeQuest, showToast]);

  const handleNewProject = useCallback(
    (name: string, chapterTitle: string) => {
      const project = createBlankProject(name, chapterTitle);
      dispatch({ type: 'addProject', project });
      setCurrent(null);
      setSelection(null);
      setFocusRequest(null);
      setModal(null);
      showToast('Проект создан');
    },
    [showToast],
  );

  const handleOpenProject = useCallback(
    (id: string) => {
      if (id !== library.activeId) {
        dispatch({ type: 'openProject', id });
        setCurrent(null);
        setSelection(null);
        setFocusRequest(null);
      }
      setModal(null);
    },
    [library.activeId],
  );

  const handleDeleteProject = useCallback(
    (id: string) => {
      dispatch({ type: 'deleteProject', id });
      setCurrent(null);
      setSelection(null);
      setFocusRequest(null);
      showToast('Проект удалён из браузера');
    },
    [showToast],
  );

  const triggerImport = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleImportFile = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const bytes = await readFileBytes(file);
        if (bytes.byteLength === 0) throw new Error('Выбранный файл пуст.');
        const parsed = parseProjectFile(bytes, file.name);
        const nameTaken = library.projects.some(
          (project) => project.name === parsed.project.name,
        );
        let importedName = parsed.project.name;
        if (nameTaken) {
          let suffix = 1;
          do {
            importedName = `${parsed.project.name} (импорт${suffix > 1 ? ` ${suffix}` : ''})`;
            suffix += 1;
          } while (library.projects.some((project) => project.name === importedName));
        }
        const imported: Project = {
          ...parsed.project,
          id: uid('project'),
          name: importedName,
          updatedAt: new Date().toISOString(),
        };
        dispatch({ type: 'addProject', project: imported });
        setCurrent(null);
        setSelection(null);
        setFocusRequest(null);
        setModal(null);
        showToast(`Импортирован проект «${imported.name}»`);
      } catch (error) {
        setModal({
          type: 'importError',
          message: error instanceof Error ? error.message : 'Неизвестная ошибка импорта.',
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [library.projects, showToast],
  );

  const handleExport = useCallback(
    (format: 'bundle' | 'json') => {
      if (!activeProject) return;
      const base = slugifyFileTitle(activeProject.name);
      if (format === 'bundle') {
        const filename = `${base}.etrquest`;
        downloadBytes(buildProjectBundle(activeProject), filename);
        showToast(`Файл ${filename} сохранён`);
      } else {
        const filename = `${base}.json`;
        downloadBytes(projectToJson(activeProject), filename, 'application/json');
        showToast(`Файл ${filename} сохранён`);
      }
    },
    [activeProject, showToast],
  );

  const handleFocusIssue = useCallback(
    (issue: Issue) => {
      if (!activeQuest) return;
      if (issue.nodeId) {
        setSelection({ kind: 'node', id: issue.nodeId });
        setFocusRequest({ nodeId: issue.nodeId, token: Date.now() });
      } else if (issue.edgeId) {
        const edge = activeQuest.edges.find((edge) => edge.id === issue.edgeId);
        if (edge) {
          setSelection({ kind: 'edge', id: edge.id });
          setFocusRequest({ nodeId: edge.source, token: Date.now() });
        }
      }
      setModal(null);
    },
    [activeQuest],
  );

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (modal) return;
      const target = event.target as HTMLElement | null;
      const editing = target
        ? target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT'
        : false;
      const modifier = event.metaKey || event.ctrlKey;

      if (modifier && event.key.toLowerCase() === 'z') {
        if (editing) return;
        event.preventDefault();
        dispatch({ type: event.shiftKey ? 'redo' : 'undo', now: Date.now() });
        return;
      }
      if (modifier && event.key.toLowerCase() === 'y') {
        if (editing) return;
        event.preventDefault();
        dispatch({ type: 'redo', now: Date.now() });
        return;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && !editing) {
        if (selection) {
          event.preventDefault();
          deleteSelection();
        }
        return;
      }
      if (event.key === 'Escape' && !editing) {
        setSelection(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [modal, selection, deleteSelection]);

  if (!hydrated || !activeProject) {
    return (
      <div className="loading-screen">
        <div className="loading-content">
          <span className="loading-mark">
            <Waypoints size={30} />
          </span>
          <span className="loading-name">Развилка</span>
          <span className="loading-caption">Открываем сцену…</span>
        </div>
      </div>
    );
  }

  const totals = countProject(activeProject);
  const currentChapter = activeChapter?.id;
  const currentChapterForEdit =
    modal?.type === 'editChapter'
      ? activeProject.chapters.find((chapter) => chapter.id === modal.chapterId) ?? null
      : null;

  return (
    <div className="app">
      <Sidebar
        project={activeProject}
        collapsed={leftCollapsed}
        siteHref={siteHref}
        activeChapterId={currentChapter}
        activeQuestId={activeQuest?.id}
        onSelectQuest={handleSelectQuest}
        onOpenProjects={openProjects}
        onAddChapter={() => setModal({ type: 'newChapter' })}
        onEditChapter={(chapterId) => setModal({ type: 'editChapter', chapterId })}
        onAddQuest={(chapterId) => setModal({ type: 'newQuest', chapterId })}
        onOpenWorld={openWorld}
        onOpenVariables={openVariables}
      />

      <main className="workspace">
        <TopBar
          chapter={activeChapter}
          quest={activeQuest}
          saveState={saveState}
          canUndo={library.past.length > 0}
          canRedo={library.future.length > 0}
          errors={issueCounts.errors}
          warnings={issueCounts.warnings}
          leftCollapsed={leftCollapsed}
          rightCollapsed={rightCollapsed}
          onUndo={() => dispatch({ type: 'undo', now: Date.now() })}
          onRedo={() => dispatch({ type: 'redo', now: Date.now() })}
          onValidate={() => activeQuest && setModal({ type: 'validation' })}
          onPlaytest={() => activeQuest && setModal({ type: 'playtest' })}
          onExport={handleExport}
          onImport={triggerImport}
          onToggleLeft={() => setLeftCollapsed((collapsed) => !collapsed)}
          onToggleRight={() => setRightCollapsed((collapsed) => !collapsed)}
        />

        {activeQuest && activeChapter ? (
          <div className={`editor${rightCollapsed ? ' is-inspector-collapsed' : ''}`}>
            <QuestCanvas
              ref={canvasRef}
              project={activeProject}
              quest={activeQuest}
              selection={selection}
              issueNodes={issueNodes}
              focusRequest={focusRequest}
              onSelect={handleSelect}
              onCreateNode={handleCreateNode}
              onMoveNode={handleMoveNode}
              onConnectNodes={handleConnectNodes}
              onAutoLayout={handleAutoLayout}
            />
            <Inspector
              key={selection ? `${selection.kind}:${selection.id}` : `quest:${activeQuest.id}`}
              project={activeProject}
              quest={activeQuest}
              selection={selection}
              onSelect={handleSelect}
              onUpdateQuest={updateQuest}
              onCreateEdge={handleCreateEdge}
              onDeleteNode={deleteNode}
              onDeleteEdge={deleteEdge}
              onDeleteQuest={handleDeleteQuest}
              onOpenWorld={openWorld}
              onOpenVariables={openVariables}
            />
          </div>
        ) : (
          <div className="empty-editor">
            <div className="empty-editor-inner">
              <span className="empty-editor-icon">
                <BookOpen size={27} />
              </span>
              <span className="eyebrow">Глава без квестов</span>
              <h2>Здесь пока нечего проходить</h2>
              <p>
                В главе «{activeChapter?.title ?? 'Без названия'}» ещё нет квестов. Создайте первый —
                он появится на холсте с готовой стартовой сценой и финалом.
              </p>
              <button
                className="btn btn-primary"
                onClick={() =>
                  activeChapter &&
                  setModal({ type: 'newQuest', chapterId: activeChapter.id })
                }
              >
                <Plus size={16} />
                Создать первый квест
              </button>
              <span className="empty-editor-meta">
                {totals.chapters} глав · {totals.quests} квестов в проекте
              </span>
            </div>
          </div>
        )}
      </main>

      {modal?.type === 'projects' && (
        <ProjectsModal
          projects={library.projects}
          activeId={library.activeId}
          onOpen={handleOpenProject}
          onNew={() => setModal({ type: 'newProject' })}
          onImport={triggerImport}
          onDelete={handleDeleteProject}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'world' && (
        <WorldModal
          project={activeProject}
          onClose={() => setModal(null)}
          onAdd={handleAddWorldEntity}
          onUpdate={handleUpdateWorldEntity}
          onDelete={handleDeleteWorldEntity}
        />
      )}
      {modal?.type === 'variables' && activeQuest && (
        <VariablesModal
          project={activeProject}
          quest={activeQuest}
          onClose={() => setModal(null)}
          onAdd={handleAddVariable}
          onUpdate={handleUpdateVariable}
          onDelete={handleDeleteVariable}
        />
      )}
      {modal?.type === 'validation' && activeQuest && (
        <ValidationModal
          quest={activeQuest}
          issues={issues}
          onClose={() => setModal(null)}
          onFocusIssue={handleFocusIssue}
        />
      )}
      {modal?.type === 'playtest' && activeQuest && (
        <PlaytestModal
          project={activeProject}
          quest={activeQuest}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'newProject' && (
        <NewProjectModal
          onClose={() => setModal(null)}
          onCreate={handleNewProject}
        />
      )}
      {modal?.type === 'newChapter' && (
        <ChapterFormModal
          mode="new"
          projectName={activeProject.name}
          canDelete={false}
          onClose={() => setModal(null)}
          onSubmit={(title, summary) => handleSubmitChapter(null, title, summary)}
        />
      )}
      {modal?.type === 'newQuest' && (
        <QuestFormModal
          chapterTitle={
            activeProject.chapters.find((chapter) => chapter.id === modal.chapterId)?.title ??
            'Новый квест'
          }
          onClose={() => setModal(null)}
          onCreate={(title) => handleCreateQuest(modal.chapterId, title)}
        />
      )}
      {modal?.type === 'editChapter' && currentChapterForEdit && (
        <ChapterFormModal
          mode="edit"
          chapter={currentChapterForEdit}
          projectName={activeProject.name}
          canDelete={activeProject.chapters.length > 1}
          onClose={() => setModal(null)}
          onSubmit={(title, summary) =>
            handleSubmitChapter(currentChapterForEdit.id, title, summary)
          }
          onDelete={() => handleDeleteChapter(currentChapterForEdit.id)}
        />
      )}
      {modal?.type === 'importError' && (
        <ImportErrorModal
          message={modal.message}
          onClose={() => setModal(null)}
        />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".etrquest,.json,application/json,application/zip"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleImportFile}
      />

      {toast && (
        <div className={`toast toast-${toast.tone}`} role="status" key={toast.id}>
          {toast.tone === 'success' ? (
            <CheckCircle2 size={17} />
          ) : (
            <CircleAlert size={17} />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
