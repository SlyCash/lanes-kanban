import { useEffect, useRef, useState, type FormEvent } from 'react';
import { STATUS_NAME } from '../lib/constants';
import { toggle } from '../lib/filters';
import type { Label, Member, NewTaskInput, Priority, Status, Task } from '../lib/types';
import { Icon } from './Icons';
import { AssigneePicker, DuePicker, LabelPicker, PriorityPicker, StatusPicker } from './Properties';

interface Props {
  initialStatus: Status;
  members: Member[];
  labels: Label[];
  onCreate: (input: NewTaskInput) => Promise<Task | undefined>;
  onClose: () => void;
}

export function TaskModal({ initialStatus, members, labels, onCreate, onClose }: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<Status>(initialStatus);
  const [priority, setPriority] = useState<Priority>('normal');
  const [due, setDue] = useState<string | null>(null);
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [labelIds, setLabelIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [keepOpen, setKeepOpen] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.popover')) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Give the task a title.');
      titleRef.current?.focus();
      return;
    }
    setSaving(true);
    const task = await onCreate({
      title: trimmed,
      description: description.trim() || null,
      status,
      priority,
      due_date: due,
      assigneeIds,
      labelIds,
    });
    setSaving(false);
    if (!task) return; // the toast explains the failure; keep the form filled in
    if (keepOpen) {
      setTitle('');
      setDescription('');
      titleRef.current?.focus();
    } else {
      onClose();
    }
  };

  return (
    <div className="overlay" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-task-h"
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit();
        }}
      >
        <div className="dialog__head">
          <h2 id="new-task-h">New task in {STATUS_NAME[status]}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>

        <input
          ref={titleRef}
          autoFocus
          className={`title-input ${error ? 'has-error' : ''}`}
          placeholder="Task title"
          value={title}
          maxLength={200}
          aria-label="Task title"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'title-error' : undefined}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError(null);
          }}
        />
        {error && (
          <p id="title-error" className="field-error">
            {error}
          </p>
        )}
        <textarea
          className="desc-input"
          placeholder="Add a description"
          value={description}
          maxLength={5000}
          rows={3}
          aria-label="Description"
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="prop-row">
          <StatusPicker value={status} onChange={setStatus} />
          <PriorityPicker value={priority} onChange={setPriority} />
          <DuePicker value={due} status={status} onChange={setDue} />
          <AssigneePicker members={members} selected={assigneeIds} onToggle={(id) => setAssigneeIds((l) => toggle(l, id))} />
          <LabelPicker labels={labels} selected={labelIds} onToggle={(id) => setLabelIds((l) => toggle(l, id))} />
        </div>

        <div className="dialog__foot">
          <label className="toggle">
            <input type="checkbox" checked={keepOpen} onChange={(e) => setKeepOpen(e.target.checked)} />
            <span>Create another</span>
          </label>
          <span className="spacer" />
          <span className="hint hide-sm">
            <kbd>Ctrl</kbd> <kbd>Enter</kbd>
          </span>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Creating…' : 'Create task'}
          </button>
        </div>
      </form>
    </div>
  );
}
