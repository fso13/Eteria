import { useState } from 'react';
import { CircleAlert, Plus, Trash2 } from 'lucide-react';
import type { Chapter } from '../types';
import { Modal } from './Modal';

export function NewProjectModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (name: string, chapterTitle: string) => void;
}) {
  const [name, setName] = useState('');
  const [chapterTitle, setChapterTitle] = useState('Глава 1');
  const canSubmit = name.trim().length > 0 && chapterTitle.trim().length > 0;
  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!canSubmit) return;
    onCreate(name.trim(), chapterTitle.trim());
  };
  return (
    <Modal
      title="Новый проект"
      eyebrow="Чистый лист"
      subtitle="Внутри появится первая глава и квест-заготовка, которую можно сразу менять."
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button className="btn btn-primary" type="submit" form="new-project-form" disabled={!canSubmit}>
            Создать проект
          </button>
        </>
      }
    >
      <form id="new-project-form" className="form-stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="new-project-name">Название проекта</label>
          <input
            id="new-project-name"
            className="input"
            autoFocus
            placeholder="Например, «Северная корона»"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="new-project-chapter">Первая глава</label>
          <input
            id="new-project-chapter"
            className="input"
            value={chapterTitle}
            onChange={(event) => setChapterTitle(event.target.value)}
          />
        </div>
        <div className="form-hint">
          <Plus size={15} />
          Будет создан квест «Первый квест» с двумя сценами: «Начало» и «Финал».
        </div>
      </form>
    </Modal>
  );
}

export function QuestFormModal({
  chapterTitle,
  onClose,
  onCreate,
}: {
  chapterTitle: string;
  onClose: () => void;
  onCreate: (title: string) => void;
}) {
  const [title, setTitle] = useState('');
  const canSubmit = title.trim().length > 0;
  return (
    <Modal
      title="Новый квест"
      eyebrow={chapterTitle}
      subtitle="Создадим стартовую сцену и финал, соединённые переходом. Название всегда можно изменить позже."
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button
            className="btn btn-primary"
            type="submit"
            form="new-quest-form"
            disabled={!canSubmit}
          >
            Создать квест
          </button>
        </>
      }
    >
      <form
        id="new-quest-form"
        className="form-stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) onCreate(title.trim());
        }}
      >
        <div className="field">
          <label htmlFor="new-quest-title">Название квеста</label>
          <input
            id="new-quest-title"
            className="input"
            autoFocus
            placeholder="Например, «Шёпот в архивах»"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="form-hint">
          <Plus size={15} />
          Заготовка сразу появится на холсте — останется дописать текст и добавить ветки.
        </div>
      </form>
    </Modal>
  );
}

export function ChapterFormModal({
  mode,
  chapter,
  projectName,
  canDelete,
  onClose,
  onSubmit,
  onDelete,
}: {
  mode: 'new' | 'edit';
  chapter?: Chapter;
  projectName: string;
  canDelete: boolean;
  onClose: () => void;
  onSubmit: (title: string, summary: string) => void;
  onDelete?: () => void;
}) {
  const [title, setTitle] = useState(chapter?.title ?? '');
  const [summary, setSummary] = useState(chapter?.summary ?? '');
  const canSubmit = title.trim().length > 0;
  const formId = mode === 'new' ? 'new-chapter-form' : 'edit-chapter-form';

  const remove = () => {
    if (!onDelete || !chapter) return;
    if (
      window.confirm(
        `Удалить главу «${chapter.title}» и все её квесты? Это действие можно отменить сочетанием ⌘Z.`,
      )
    ) {
      onDelete();
    }
  };

  return (
    <Modal
      title={mode === 'new' ? 'Новая глава' : 'Настройки главы'}
      eyebrow={projectName}
      subtitle={
        mode === 'new'
          ? 'Глава объединяет квесты одной сюжетной дуги.'
          : 'Название и описание помогают ориентироваться в структуре проекта.'
      }
      onClose={onClose}
      size="sm"
      footer={
        <>
          {mode === 'edit' && onDelete && (
            <button
              className="btn btn-danger-ghost modal-footer-left"
              onClick={remove}
              disabled={!canDelete}
              title={canDelete ? 'Удалить главу' : 'В проекте должна остаться хотя бы одна глава'}
            >
              <Trash2 size={15} />
              Удалить главу
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button className="btn btn-primary" type="submit" form={formId} disabled={!canSubmit}>
            {mode === 'new' ? 'Создать главу' : 'Сохранить'}
          </button>
        </>
      }
    >
      <form
        id={formId}
        className="form-stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) onSubmit(title.trim(), summary.trim());
        }}
      >
        <div className="field">
          <label htmlFor="chapter-title">Название главы</label>
          <input
            id="chapter-title"
            className="input"
            autoFocus
            placeholder="Например, «Глава 2. Пепел и сталь»"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="chapter-summary">Краткое описание</label>
          <textarea
            id="chapter-summary"
            className="textarea"
            rows={3}
            placeholder="О чём эта глава и какие события она запускает…"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}

export function ImportErrorModal({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  return (
    <Modal
      title="Не удалось импортировать файл"
      eyebrow="Импорт"
      onClose={onClose}
      size="md"
      footer={
        <button className="btn btn-primary" onClick={onClose}>
          Понятно
        </button>
      }
    >
      <div className="import-error-box">
        <CircleAlert size={22} />
        <p>{message}</p>
      </div>
      <div className="import-help">
        <strong>Что можно сделать</strong>
        <ul>
          <li>Выберите файл <code>.etrquest</code>, созданный кнопкой «Экспорт» в «Развилке».</li>
          <li>Подойдёт также JSON-копия проекта, экспортированная из этого приложения.</li>
          <li>Проверьте, что файл не повреждён и не изменялся вручную до несовместимого состояния.</li>
        </ul>
      </div>
    </Modal>
  );
}
