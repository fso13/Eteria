import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from '@xyflow/react';
import { Zap } from 'lucide-react';
import type { QuestFlowEdge } from './graphTypes';

export function QuestEdgeView({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
  markerEnd,
}: EdgeProps<QuestFlowEdge>) {
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 18,
    offset: 24,
  });
  const label = data?.label?.trim() || '';
  const showLabel = Boolean(label) || Boolean(data?.conditionCount) || Boolean(data?.effectCount);

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        interactionWidth={20}
        style={{
          stroke: selected ? '#e7b56a' : '#53695c',
          strokeWidth: selected ? 2.1 : 1.55,
          transition: 'stroke 140ms ease, stroke-width 140ms ease',
        }}
        className="quest-edge-path"
      />
      {showLabel && (
        <EdgeLabelRenderer>
          <button
            type="button"
            aria-label={label || 'Условный переход'}
            className={`edge-pill nodrag nopan${selected ? ' is-selected' : ''}${
              !label ? ' is-compact' : ''
            }`}
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            }}
            onClick={(event) => {
              event.stopPropagation();
              data?.onSelect?.();
            }}
            title={label || 'Условный переход'}
          >
            {label && <span className="edge-pill-text">{label}</span>}
            {!!data?.conditionCount && (
              <span className="edge-pill-flag is-condition" title="У перехода есть условие">
                <span className="edge-diamond" />
                {data.conditionCount > 1 ? data.conditionCount : ''}
              </span>
            )}
            {!!data?.effectCount && (
              <span className="edge-pill-flag is-effect" title="У перехода есть последствия">
                <Zap size={9.5} fill="currentColor" />
                {data.effectCount > 1 ? data.effectCount : ''}
              </span>
            )}
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
