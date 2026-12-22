import dagre from '@dagrejs/dagre';
import type { Point, QuestEdge, QuestNode } from '../types';

export const NODE_WIDTH = 256;
export const NODE_HEIGHT = 150;

export function layoutNodes(nodes: QuestNode[], edges: QuestEdge[]): QuestNode[] {
  if (nodes.length === 0) return nodes;

  try {
    const graph = new dagre.graphlib.Graph();
    graph.setDefaultEdgeLabel(() => ({}));
    graph.setGraph({
      rankdir: 'LR',
      align: 'UL',
      nodesep: 44,
      ranksep: 96,
      marginx: 24,
      marginy: 24,
    });

    for (const node of nodes) {
      graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
    }
    for (const edge of edges) {
      if (nodes.some((node) => node.id === edge.source) && nodes.some((node) => node.id === edge.target)) {
        graph.setEdge(edge.source, edge.target);
      }
    }

    dagre.layout(graph);

    return nodes.map((node) => {
      const point = graph.node(node.id) as Point | undefined;
      if (!point) return node;
      return {
        ...node,
        position: {
          x: Math.round(point.x - NODE_WIDTH / 2),
          y: Math.round(point.y - NODE_HEIGHT / 2),
        },
      };
    });
  } catch {
    return nodes;
  }
}

export function boundsCenter(nodes: QuestNode[]): Point {
  if (nodes.length === 0) return { x: 0, y: 0 };
  const minX = Math.min(...nodes.map((node) => node.position.x));
  const maxX = Math.max(...nodes.map((node) => node.position.x + NODE_WIDTH));
  const minY = Math.min(...nodes.map((node) => node.position.y));
  const maxY = Math.max(...nodes.map((node) => node.position.y + NODE_HEIGHT));
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
}

export function nextNodePosition(nodes: QuestNode[]): Point {
  if (nodes.length === 0) return { x: 0, y: 0 };
  const rightmost = nodes.reduce((best, node) =>
    node.position.x + NODE_WIDTH > best.position.x + NODE_WIDTH ? node : best,
  );
  return {
    x: rightmost.position.x + NODE_WIDTH + 92,
    y: rightmost.position.y,
  };
}
