import { Plus, Trash2, Upload, Waypoints } from 'lucide-react';
import type { Project } from '../types';
import { countProject, formatDate, plural } from '../lib/model';
import { Modal } from './Modal';

interface ProjectsModalProps {
  projects: Project[];
  activeId: string;
  onOpen: (projectId: string) => void;
  onNew: () => void;
  onImport: () => void;
  onDelete: (projectId: string) => void;
  onClose: () => void;
}

export function ProjectsModal({
  projects,
  activeId,
  onOpen,
  onNew,
  onImport,
  onDelete,
  onClose,
}: ProjectsModalProps) {
  const sorted = [...projects].sort(
    (first, second) => Date.parse(second.updatedAt) - Date.parse(first.updatedAt),
  );

  const removeProject = (project: Project) => {
    if (projects.length <= 1) return;
    if (
      !window.confirm(
        `Удалить проект «${project.name}» из этого браузера?\n\nЭкспортированные файлы останутся на диске.`,
      )
    ) {
      return;
    }
    onDelete(project.id);
  };

  return (
    <Modal
      title="Проекты"
      eyebrow="Библиотека"
      subtitle="Все проекты хранятся локально в этом браузере. Для переноса на другое устройство используйте экспорт."
      onClose={onClose}
      size="lg"
      className="projects-modal"
      footer={
        <>
          <span className="modal-footnote">
            Импорт создаёт новый проект и не перезаписывает открытый
          </span>
          <button className="btn btn-primary" onClick={onClose}>
            Закрыть
          </button>
        </>
      }
    >
      <div className="projects-toolbar">
        <button className="btn btn-primary" onClick={onNew}>
          <Plus size={16} />
          Новый проект
        </button>
        <button className="btn btn-outline" onClick={onImport}>
          <Upload size={15} />
          Импортировать файл
        </button>
        <span className="projects-toolbar-count">
          {projects.length} {plural(projects.length, 'проект', 'проекта', 'проектов')}
        </span>
      </div>
      <div className="project-list">
        {sorted.map((project) => {
          const totals = countProject(project);
          const active = project.id === activeId;
          return (
            <div className={`project-card${active ? ' is-active' : ''}`} key={project.id}>
              <button
                className="project-card-main"
                onClick={() => onOpen(project.id)}
                title={active ? 'Текущий проект' : 'Открыть проект'}
              >
                <span className="project-card-icon">
                  <Waypoints size={20} />
                </span>
                <span className="project-card-copy">
                  <span className="project-card-title-row">
                    <strong>{project.name}</strong>
                    {active && <span className="project-active-badge">Открыт</span>}
                  </span>
                  <span className="project-card-meta">
                    {totals.chapters} {plural(totals.chapters, 'глава', 'главы', 'глав')} ·{' '}
                    {totals.quests} {plural(totals.quests, 'квест', 'квеста', 'квестов')} ·{' '}
                    {totals.nodes} {plural(totals.nodes, 'сцена', 'сцены', 'сцен')}
                  </span>
                  {project.description && (
                    <span className="project-card-description">{project.description}</span>
                  )}
                  <span className="project-card-date">Изменён {formatDate(project.updatedAt)}</span>
                </span>
              </button>
              <button
                className="icon-btn icon-btn-danger project-card-delete"
                onClick={() => removeProject(project)}
                disabled={projects.length <= 1}
                title={
                  projects.length <= 1
                    ? 'Нельзя удалить единственный проект'
                    : 'Удалить проект'
                }
                aria-label={`Удалить проект ${project.name}`}
              >
                <Trash2 size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
