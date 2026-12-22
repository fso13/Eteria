import { CheckCircle2, CircleAlert, Crosshair, TriangleAlert } from 'lucide-react';
import type { Issue, Quest } from '../types';
import { Modal } from './Modal';

interface ValidationModalProps {
  quest: Quest;
  issues: Issue[];
  onClose: () => void;
  onFocusIssue: (issue: Issue) => void;
}

export function ValidationModal({ quest, issues, onClose, onFocusIssue }: ValidationModalProps) {
  const errors = issues.filter((issue) => issue.severity === 'error').length;
  const warnings = issues.filter((issue) => issue.severity === 'warning').length;
  const isClean = issues.length === 0;

  return (
    <Modal
      title="Проверка квеста"
      eyebrow={quest.title}
      subtitle="Структурные ошибки, тупики и недостижимые сцены. Проверка не оценивает художественный текст."
      onClose={onClose}
      size="lg"
      className="validation-modal"
      footer={
        <>
          <span className="modal-footnote">
            Проверено сцен: {quest.nodes.length} · переходов: {quest.edges.length}
          </span>
          <button className="btn btn-primary" onClick={onClose}>
            Готово
          </button>
        </>
      }
    >
      {isClean ? (
        <div className="validation-success">
          <span className="validation-success-icon">
            <CheckCircle2 size={28} />
          </span>
          <div>
            <h3>Структура квеста в порядке</h3>
            <p>
              Стартовая сцена выбрана, все сцены достижимы, тупиков и ошибок в условиях не найдено.
              Можно проходить квест и экспортировать проект.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="validation-summary">
            {errors > 0 && (
              <div className="validation-count is-error">
                <CircleAlert size={16} />
                <strong>{errors}</strong>
                <span>{errors === 1 ? 'ошибка' : errors < 5 ? 'ошибки' : 'ошибок'}</span>
              </div>
            )}
            {warnings > 0 && (
              <div className="validation-count is-warning">
                <TriangleAlert size={16} />
                <strong>{warnings}</strong>
                <span>{warnings === 1 ? 'предупреждение' : warnings < 5 ? 'предупреждения' : 'предупреждений'}</span>
              </div>
            )}
            <p>
              {errors > 0
                ? 'Исправьте ошибки перед прохождением: часть переходов может не работать.'
                : 'Критичных ошибок нет, но есть предупреждения — проверьте ветки.'}
            </p>
          </div>
          <div className="issue-list">
            {issues.map((issue) => (
              <div className={`issue-card severity-${issue.severity}`} key={issue.id}>
                <span className="issue-icon">
                  {issue.severity === 'error' ? <CircleAlert size={17} /> : <TriangleAlert size={17} />}
                </span>
                <div className="issue-copy">
                  <strong>{issue.title}</strong>
                  {issue.detail && <p>{issue.detail}</p>}
                </div>
                {(issue.nodeId || issue.edgeId) && (
                  <button
                    className="btn btn-outline btn-sm issue-show"
                    onClick={() => onFocusIssue(issue)}
                    title="Показать на графе"
                  >
                    <Crosshair size={13} />
                    Показать
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}
