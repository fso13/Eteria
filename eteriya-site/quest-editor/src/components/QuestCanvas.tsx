import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  applyEdgeChanges,
  applyNodeChanges,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import {
  ChevronDown,
  CirclePlus,
  LayoutTemplate,
  Plus,
  Scan,
  Waypoints,
} from 'lucide-react';
import type { NodeType, Point, Project, Quest, Selection } from '../types';
import {
  NODE_TYPE_META,
  NODE_TYPE_ORDER,
  entityName,
} from '../lib/model';
import { NODE_HEIGHT, NODE_WIDTH } from '../lib/layout';
import { NODE_ACCENT, TONE_ACCENT } from '../lib/colors';
import type { QuestFlowEdge, QuestFlowNode } from './graphTypes';
import { QuestNodeCard } from './QuestNodeCard';
import { QuestEdgeView } from './QuestEdgeView';
import { NODE_ICONS } from './icons';
import { useClickOutside } from './Modal';

const nodeTypes = { questNode: QuestNodeCard };
const edgeTypes = { questEdge: QuestEdgeView };

export interface QuestCanvasHandle {
  fitAll: () => void;
  focusNode: (nodeId: string) => void;
}

export interface FocusRequest {
  nodeId: string;
  token: number;
}

interface QuestCanvasProps {
  project: Project;
  quest: Quest;
  selection: Selection;
  issueNodes: Set<string>;
  focusRequest: FocusRequest | null;
  onSelect: (selection: Selection) => void;
  onCreateNode: (type: NodeType, position: Point) => void;
  onMoveNode: (nodeId: string, position: Point) => void;
  onConnectNodes: (sourceId: string, targetId: string) => void;
  onAutoLayout: () => void;
}

const marker = {
  type: MarkerType.ArrowClosed,
  width: 17,
  height: 17,
  color: '#60776a',
};

function edgeColorFor(node: QuestFlowNode | undefined): string {
  if (!node) return '#6e8778';
  if (node.data.node.type === 'ending') {
    return TONE_ACCENT[node.data.node.endingTone ?? 'neutral'];
  }
  return NODE_ACCENT[node.data.node.type];
}

const QuestCanvasInner = forwardRef<QuestCanvasHandle, QuestCanvasProps>(function QuestCanvasInner(
  {
    project,
    quest,
    selection,
    issueNodes,
    focusRequest,
    onSelect,
    onCreateNode,
    onMoveNode,
    onConnectNodes,
    onAutoLayout,
  },
  ref,
) {
  const rf = useReactFlow<QuestFlowNode, QuestFlowEdge>();
  const [rfNodes, setRfNodes] = useState<QuestFlowNode[]>(() =>
    buildNodes(project, quest, issueNodes, selection),
  );
  const [rfEdges, setRfEdges] = useState<QuestFlowEdge[]>(() =>
    buildEdges(quest, selection, onSelect),
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const paletteRef = useRef<HTMLDivElement>(null);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const fittedRef = useRef<string | null>(null);

  useClickOutside(paletteRef, () => setPaletteOpen(false), paletteOpen);

  useEffect(() => {
    if (!paletteOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [paletteOpen]);

  const fitAll = useCallback(() => {
    rf.fitView({ padding: 0.18, duration: 420, maxZoom: 1 });
  }, [rf]);

  useImperativeHandle(
    ref,
    () => ({
      fitAll,
      focusNode: (nodeId: string) => {
        rf.fitView({ nodes: [{ id: nodeId }], padding: 0.9, duration: 420, maxZoom: 0.95 });
      },
    }),
    [fitAll, rf],
  );

  useEffect(() => {
    setRfNodes((previous) => {
      const previousById = new Map(previous.map((node) => [node.id, node]));
      return buildNodes(project, quest, issueNodes, selectionRef.current).map((node) => {
        const old = previousById.get(node.id);
        // React Flow hides a node until it has measured it. Its measured
        // dimensions live on the node object, so keep them when project data
        // changes — otherwise every keystroke in the inspector causes a blink.
        return old ? { ...old, ...node } : node;
      });
    });
  }, [project, quest, issueNodes]);

  useEffect(() => {
    setRfEdges(buildEdges(quest, selectionRef.current, (next) => onSelectRef.current(next)));
  }, [quest, onSelect]);

  useEffect(() => {
    setRfNodes((nodes) => {
      let changed = false;
      const next = nodes.map((node) => {
        const selected = selection?.kind === 'node' && selection.id === node.id;
        if (Boolean(node.selected) === selected) return node;
        changed = true;
        return { ...node, selected };
      });
      return changed ? next : nodes;
    });
    setRfEdges((edges) => {
      let changed = false;
      const next = edges.map((edge) => {
        const selected = selection?.kind === 'edge' && selection.id === edge.id;
        if (Boolean(edge.selected) === selected) return edge;
        changed = true;
        return { ...edge, selected };
      });
      return changed ? next : edges;
    });
  }, [selection]);

  useEffect(() => {
    const fitKey = `${project.id}:${quest.id}`;
    if (fittedRef.current === fitKey) return;
    const rfNodeIds = new Set(rfNodes.map((node) => node.id));
    if (
      rfNodes.length !== quest.nodes.length ||
      !quest.nodes.every((node) => rfNodeIds.has(node.id))
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      fittedRef.current = fitKey;
      if (quest.nodes.length <= 8) {
        rf.fitView({ padding: 0.24, duration: 420, maxZoom: 0.95 });
        return;
      }
      const start = quest.nodes.find((node) => node.id === quest.startNodeId) ?? quest.nodes[0];
      rf.setCenter(
        start.position.x + NODE_WIDTH / 2 + 185,
        start.position.y + NODE_HEIGHT / 2 + 180,
        { zoom: 0.8, duration: 420 },
      );
    }, 40);
    return () => window.clearTimeout(timer);
  }, [project.id, quest.id, quest.nodes, quest.startNodeId, rf, rfNodes]);

  useEffect(() => {
    if (!focusRequest) return;
    if (!rfNodes.some((node) => node.id === focusRequest.nodeId)) return;
    const frame = requestAnimationFrame(() => {
      rf.fitView({
        nodes: [{ id: focusRequest.nodeId }],
        padding: 0.9,
        duration: 420,
        maxZoom: 0.95,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusRequest, rfNodes, rf]);

  const handleNodesChange = useCallback((changes: NodeChange<QuestFlowNode>[]) => {
    setRfNodes((nodes) => applyNodeChanges(changes, nodes));
  }, []);

  const handleEdgesChange = useCallback((changes: EdgeChange<QuestFlowEdge>[]) => {
    setRfEdges((edges) => applyEdgeChanges(changes, edges));
  }, []);

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      if (connection.source === connection.target) return;
      onConnectNodes(connection.source, connection.target);
    },
    [onConnectNodes],
  );

  const addAtViewportCenter = (type: NodeType) => {
    setPaletteOpen(false);
    const bounds = wrapperRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const center = rf.screenToFlowPosition({
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2,
    });
    onCreateNode(type, {
      x: Math.round(center.x - NODE_WIDTH / 2),
      y: Math.round(center.y - NODE_HEIGHT / 2),
    });
  };

  const handleLayout = () => {
    onAutoLayout();
    window.setTimeout(fitAll, 100);
  };

  return (
    <div className="canvas-shell" ref={wrapperRef}>
      <div className="canvas-glow" aria-hidden="true" />
      <ReactFlow<QuestFlowNode, QuestFlowEdge>
        nodes={rfNodes}
        edges={rfEdges}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onNodeClick={(_, node) => onSelect({ kind: 'node', id: node.id })}
        onEdgeClick={(_, edge) => onSelect({ kind: 'edge', id: edge.id })}
        onNodeDragStart={(_, node) => onSelect({ kind: 'node', id: node.id })}
        onNodeDragStop={(_, node) =>
          onMoveNode(node.id, { x: Math.round(node.position.x), y: Math.round(node.position.y) })
        }
        onPaneClick={() => onSelect(null)}
        onConnect={handleConnect}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={{ type: 'questEdge', markerEnd: marker }}
        connectionLineStyle={{ stroke: '#e7b56a', strokeWidth: 2 }}
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        minZoom={0.22}
        maxZoom={1.7}
        fitView={false}
        nodesConnectable
        elementsSelectable
        zoomOnDoubleClick={false}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={26}
          size={1.15}
          color="#314238"
        />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap
          pannable
          zoomable
          position="bottom-right"
          nodeColor={(node) => edgeColorFor(node as QuestFlowNode)}
          nodeStrokeWidth={0}
          nodeBorderRadius={4}
          maskColor="rgba(7, 12, 9, 0.72)"
          ariaLabel="Обзор графа"
        />
      </ReactFlow>

      <div className="canvas-toolbar">
        <div className="toolbar-add-wrap" ref={paletteRef}>
          <button
            className="tool-btn tool-add"
            onClick={() => setPaletteOpen((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={paletteOpen}
          >
            <Plus size={16} />
            <span>Добавить</span>
            <ChevronDown size={13} className="tool-caret" />
          </button>
          {paletteOpen && (
            <div className="menu-panel node-palette" role="menu">
              <div className="menu-caption">Новый элемент графа</div>
              {NODE_TYPE_ORDER.map((type) => {
                const Icon = NODE_ICONS[type];
                const meta = NODE_TYPE_META[type];
                return (
                  <button
                    key={type}
                    className="palette-item"
                    role="menuitem"
                    onClick={() => addAtViewportCenter(type)}
                  >
                    <span
                      className="palette-icon"
                      style={
                        {
                          '--accent': type === 'ending' ? '#71b4a7' : NODE_ACCENT[type],
                        } as CSSProperties
                      }
                    >
                      <Icon size={16} />
                    </span>
                    <span className="palette-copy">
                      <span className="palette-title">{meta.label}</span>
                      <span className="palette-hint">{meta.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <span className="toolbar-sep" />
        <button className="tool-btn" onClick={handleLayout} title="Автоматически упорядочить сцены">
          <LayoutTemplate size={16} />
          <span>Авто-раскладка</span>
        </button>
        <button className="tool-btn" onClick={fitAll} title="Показать весь граф">
          <Scan size={16} />
          <span>Весь граф</span>
        </button>
      </div>

      {quest.nodes.length === 0 ? (
        <div className="canvas-empty">
          <span className="canvas-empty-icon">
            <Waypoints size={26} />
          </span>
          <h3>Граф пока пуст</h3>
          <p>Начните с первой сцены — потом добавьте следующие и соедините их переходами.</p>
          <button className="btn btn-primary" onClick={() => addAtViewportCenter('scene')}>
            <CirclePlus size={16} />
            Создать первую сцену
          </button>
        </div>
      ) : (
        <div className="canvas-hint">
          <span className="canvas-hint-dot" />
          Тяните от точки справа от сцены к следующей карточке, чтобы создать переход
        </div>
      )}
    </div>
  );
});

function buildNodes(
  project: Project,
  quest: Quest,
  issueNodes: Set<string>,
  selection: Selection,
): QuestFlowNode[] {
  return quest.nodes.map((node) => ({
    id: node.id,
    type: 'questNode',
    position: node.position,
    data: {
      node,
      isStart: quest.startNodeId === node.id,
      hasIssue: issueNodes.has(node.id),
      locationName: node.locationId ? entityName(project, node.locationId) : undefined,
      npcNames: node.npcIds
        .map((npcId) => entityName(project, npcId))
        .filter((name) => Boolean(name)),
    },
    selected: selection?.kind === 'node' && selection.id === node.id,
  }));
}

function buildEdges(
  quest: Quest,
  selection: Selection,
  onSelect: (selection: Selection) => void,
): QuestFlowEdge[] {
  return quest.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    type: 'questEdge',
    markerEnd: marker,
    selected: selection?.kind === 'edge' && selection.id === edge.id,
    data: {
      label: edge.label,
      conditionCount: edge.conditions.length,
      effectCount: edge.effects.length,
      onSelect: () => onSelect({ kind: 'edge', id: edge.id }),
    },
  }));
}

export const QuestCanvas = forwardRef<QuestCanvasHandle, QuestCanvasProps>(function QuestCanvas(
  props,
  ref,
) {
  return (
    <ReactFlowProvider>
      <QuestCanvasInner {...props} ref={ref} />
    </ReactFlowProvider>
  );
});
