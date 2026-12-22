import { Handle, Position, type NodeProps } from '@xyflow/react';
import { CircleAlert, MapPin, Play, UserRound } from 'lucide-react';
import type { QuestFlowNode } from './graphTypes';
import {
  NODE_TYPE_META,
  TONE_META,
} from '../lib/model';
import { NODE_ICONS } from './icons';

export function QuestNodeCard({ data }: NodeProps<QuestFlowNode>) {
  const { node, isStart, hasIssue, locationName, npcNames } = data;
  const Icon = NODE_ICONS[node.type];
  const typeLabel = NODE_TYPE_META[node.type].label;
  const isEnding = node.type === 'ending';
  const tone = node.endingTone ?? 'neutral';

  let metaIcon = <MapPin size={12} />;
  let metaText = locationName || 'Место не указано';
  if (node.type === 'check' && node.check) {
    metaIcon = <Icon size={12} />;
    metaText = `${node.check.skill} · Сл ${node.check.difficulty}`;
  } else if (isEnding) {
    metaIcon = <span className={`tone-dot tone-${tone}`} />;
    metaText = `Финал · ${TONE_META[tone].label.toLowerCase()}`;
  }

  const excerptSource =
    node.text.trim() || node.dialogue?.map((line) => line.text).join(' ') || '';

  return (
    <div
      className={`quest-node${isStart ? ' is-start' : ''}${isEnding ? ` ending-${tone}` : ''}`}
      data-node-type={node.type}
    >
      <Handle type="target" position={Position.Left} className="node-handle" />
      <div className="qn-head">
        <span className="qn-icon">
          <Icon size={15} strokeWidth={2} />
        </span>
        <span className="qn-type">{typeLabel}</span>
        <span className="qn-spacer" />
        {hasIssue && (
          <span className="qn-issue" title="У сцены есть замечания в проверке">
            <CircleAlert size={13} />
          </span>
        )}
        {isStart && (
          <span className="qn-start">
            <Play size={9} fill="currentColor" />
            старт
          </span>
        )}
      </div>
      <div className={`qn-title${!node.title.trim() ? ' is-placeholder' : ''}`}>
        {node.title.trim() || 'Без названия'}
      </div>
      <div className={`qn-excerpt${excerptSource ? '' : ' is-placeholder'}`}>
        {excerptSource || 'Добавьте текст сцены…'}
      </div>
      <div className="qn-meta">
        <span className="qn-meta-main">
          {metaIcon}
          <span>{metaText}</span>
        </span>
        {npcNames.length > 0 && (
          <span className="qn-npc" title={npcNames.join(', ')}>
            <UserRound size={11.5} />
            {npcNames.length}
          </span>
        )}
      </div>
      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
