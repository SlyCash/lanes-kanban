import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import type { BoardActions } from '../hooks/useBoard';
import { useToast } from '../hooks/useToasts';
import * as api from '../lib/api';
import { errorMessage } from '../lib/errors';
import { PRIORITY_NAME, STATUS_NAME } from '../lib/constants';
import { formatShortDate, fullTimestamp, relativeTime } from '../lib/dates';
import type { Activity, Comment, Label, Member, Priority, Status, Task } from '../lib/types';
import { ConfirmButton } from './ConfirmButton';
import { Icon, type IconName, StatusIcon } from './Icons';
import { AssigneePicker, DuePicker, LabelPicker, PriorityPicker, StatusPicker } from './Properties';

interface Props {
  task: Task;
  members: Member[];
  labels: Label[];
  assigneeIds: string[];
  labelIds: string[];
  actions: BoardActions;
  onClose: () => void;
}

export function TaskDrawer({ task, members, labels, assigneeIds, labelIds, actions, onClose }: Props) {
  const [tab, setTab] = useState<'comments' | 'activity'>('comments');
  const [commentCount, setCommentCount] = useState<number | null>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.popover')) return;
      const el = e.target as HTMLElement;
      if (el.matches('textarea, input')) return; // editors handle their own Escape
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    panelRef.current?.focus();
  }, [task.id]);

  // Changes that should refresh the activity timeline.
  const activityKey = `${task.updated_at}|${assigneeIds.join(',')}|${labelIds.join(',')}`;

  return (
    <div className="drawer-layer">
      <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />
      <aside ref={panelRef} className="drawer" role="dialog" aria-modal="true" aria-label={`Task: ${task.title}`} tabIndex={-1}>
        <header className="drawer__head">
          <span className="drawer__crumb">
            <StatusIcon status={task.status} />
            {STATUS_NAME[task.status]}
          </span>
          <span className="spacer" />
          <ConfirmButton
            className="btn btn--ghost btn--sm btn--danger-ghost"
            icon="trash"
            label="Delete"
            showLabel
            confirmLabel="Delete task?"
            onConfirm={() => {
              onClose();
              void actions.deleteTask(task.id);
            }}
          />
          <button className="icon-btn" onClick={onClose} aria-label="Close task">
            <Icon name="x" />
          </button>
        </header>

        <div className="drawer__body">
          <TitleEditor
            key={`title-${task.id}`}
            value={task.title}
            onSave={(title) => actions.updateTask(task.id, { title })}
          />

          <dl className="props">
            <dt>Status</dt>
            <dd>
              <StatusPicker
                value={task.status}
                onChange={(s: Status) => s !== task.status && actions.moveToColumn(task.id, s)}
              />
            </dd>
            <dt>Priority</dt>
            <dd>
              <PriorityPicker
                value={task.priority}
                onChange={(p: Priority) => p !== task.priority && actions.updateTask(task.id, { priority: p })}
              />
            </dd>
            <dt>Due date</dt>
            <dd>
              <DuePicker value={task.due_date} status={task.status} onChange={(d) => actions.updateTask(task.id, { due_date: d })} />
            </dd>
            <dt>Assignees</dt>
            <dd>
              <AssigneePicker members={members} selected={assigneeIds} onToggle={(id) => actions.toggleAssignee(task.id, id)} />
            </dd>
            <dt>Labels</dt>
            <dd>
              <LabelPicker labels={labels} selected={labelIds} onToggle={(id) => actions.toggleLabel(task.id, id)} />
            </dd>
            <dt>Created</dt>
            <dd className="props__muted">{fullTimestamp(task.created_at)}</dd>
          </dl>

          <section className="drawer__section">
            <h3 className="drawer__h">Description</h3>
            <DescriptionEditor
              key={`desc-${task.id}`}
              value={task.description ?? ''}
              onSave={(description) => actions.updateTask(task.id, { description: description || null })}
            />
          </section>

          <div className="tabs" role="tablist" aria-label="Task history">
            <button role="tab" aria-selected={tab === 'comments'} className="tab" onClick={() => setTab('comments')}>
              <Icon name="message" size={14} />
              Comments{commentCount ? <span className="tab__n">{commentCount}</span> : null}
            </button>
            <button role="tab" aria-selected={tab === 'activity'} className="tab" onClick={() => setTab('activity')}>
              <Icon name="history" size={14} />
              Activity
            </button>
          </div>

          <div role="tabpanel">
            {tab === 'comments' ? (
              <Comments key={task.id} taskId={task.id} onCount={setCommentCount} />
            ) : (
              <ActivityList key={task.id} taskId={task.id} refreshKey={activityKey} />
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------ editors

function useAutosize(ref: RefObject<HTMLTextAreaElement | null>, value: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [ref, value]);
}

function TitleEditor({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  const toast = useToast();
  useAutosize(ref, draft);
  useEffect(() => setDraft(value), [value]);

  const commit = () => {
    const t = draft.replace(/\s+/g, ' ').trim();
    if (!t) {
      setDraft(value);
      toast({ tone: 'error', title: 'A task needs a title', body: 'The previous title was kept.' });
      return;
    }
    if (t !== value) onSave(t);
    else setDraft(value);
  };

  return (
    <textarea
      ref={ref}
      className="drawer__title"
      value={draft}
      rows={1}
      maxLength={200}
      aria-label="Task title"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          setDraft(value);
          requestAnimationFrame(() => ref.current?.blur());
        }
      }}
    />
  );
}

function DescriptionEditor({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  useAutosize(ref, draft);
  useEffect(() => {
    if (!focused) setDraft(value);
  }, [value, focused]);

  return (
    <div className="desc-editor">
      <textarea
        ref={ref}
        className="desc-editor__input"
        value={draft}
        placeholder="Add more detail, links or acceptance criteria"
        maxLength={5000}
        rows={2}
        aria-label="Description"
        onFocus={() => setFocused(true)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setFocused(false);
          const v = draft.trim();
          if (v !== value.trim()) onSave(v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setDraft(value);
            requestAnimationFrame(() => ref.current?.blur());
          } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.currentTarget.blur();
          }
        }}
      />
      {focused && <p className="desc-editor__hint">Saves when you click away. Esc discards changes.</p>}
    </div>
  );
}

// ------------------------------------------------------------------ comments

type Loadable<T> = { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; items: T[] };

function Comments({ taskId, onCount }: { taskId: string; onCount: (n: number) => void }) {
  const [state, setState] = useState<Loadable<Comment>>({ status: 'loading' });
  const [body, setBody] = useState('');
  const [posting, setPosting] = useState(false);
  const toast = useToast();
  const listEnd = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const items = await api.fetchComments(taskId);
      setState({ status: 'ready', items });
    } catch (e) {
      setState({ status: 'error', error: errorMessage(e) });
    }
  }, [taskId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (state.status === 'ready') onCount(state.items.length);
  }, [state, onCount]);

  const post = async (e?: FormEvent) => {
    e?.preventDefault();
    const text = body.trim();
    if (!text || posting) return;
    setPosting(true);
    try {
      const c = await api.addComment(taskId, text);
      setState((s) => (s.status === 'ready' ? { status: 'ready', items: [...s.items, c] } : { status: 'ready', items: [c] }));
      setBody('');
      requestAnimationFrame(() => listEnd.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    } catch (err) {
      toast({ tone: 'error', title: 'Couldn’t post your comment', body: errorMessage(err) });
    } finally {
      setPosting(false);
    }
  };

  const remove = async (id: string) => {
    const prev = state;
    setState((s) => (s.status === 'ready' ? { status: 'ready', items: s.items.filter((c) => c.id !== id) } : s));
    try {
      await api.deleteComment(id);
    } catch (err) {
      setState(prev);
      toast({ tone: 'error', title: 'Couldn’t delete the comment', body: errorMessage(err) });
    }
  };

  return (
    <div className="comments">
      {state.status === 'loading' && <ListSkeleton />}
      {state.status === 'error' && <InlineError message={state.error} onRetry={load} what="comments" />}
      {state.status === 'ready' && state.items.length === 0 && (
        <p className="panel-empty">No comments yet. Leave a note for whoever picks this up next.</p>
      )}
      {state.status === 'ready' && state.items.length > 0 && (
        <ol className="comment-list">
          {state.items.map((c) => (
            <li key={c.id} className="comment">
              <span className="comment__avatar" aria-hidden="true">
                You
              </span>
              <div className="comment__main">
                <div className="comment__meta">
                  <strong>You</strong>
                  <time dateTime={c.created_at} title={fullTimestamp(c.created_at)}>
                    {relativeTime(c.created_at)}
                  </time>
                  <ConfirmButton
                    className="icon-btn icon-btn--sm comment__delete"
                    icon="trash"
                    label="Delete comment"
                    confirmLabel="Delete?"
                    onConfirm={() => remove(c.id)}
                  />
                </div>
                <p className="comment__body">{c.body}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div ref={listEnd} />

      <form className="composer" onSubmit={post}>
        <textarea
          className="composer__input"
          placeholder="Write a comment"
          value={body}
          rows={2}
          maxLength={2000}
          aria-label="Write a comment"
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void post();
          }}
        />
        <div className="composer__foot">
          <span className="hint hide-sm">
            <kbd>Ctrl</kbd> <kbd>Enter</kbd> to post
          </span>
          <button type="submit" className="btn btn--primary btn--sm" disabled={!body.trim() || posting}>
            {posting ? 'Posting…' : 'Comment'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ------------------------------------------------------------------ activity

function describe(a: Activity): { icon: IconName; text: string } {
  const d = a.data ?? {};
  const status = (s: string | null | undefined) => (s && s in STATUS_NAME ? STATUS_NAME[s as Status] : s ?? '');
  const priority = (p: string | null | undefined) => (p && p in PRIORITY_NAME ? PRIORITY_NAME[p as Priority] : p ?? '');
  switch (a.type) {
    case 'created':
      return { icon: 'sparkle', text: `Created this task in ${status(d.status)}` };
    case 'status':
      return { icon: 'refresh', text: `Moved from ${status(d.from)} → ${status(d.to)}` };
    case 'title':
      return { icon: 'text', text: `Renamed to “${d.to ?? ''}”` };
    case 'priority':
      return { icon: 'filter', text: `Changed priority from ${priority(d.from)} to ${priority(d.to)}` };
    case 'due_date':
      return {
        icon: 'calendar',
        text: d.to ? `Set the due date to ${formatShortDate(d.to)}` : 'Removed the due date',
      };
    case 'description':
      return { icon: 'text', text: 'Updated the description' };
    case 'assigned':
      return { icon: 'users', text: `Assigned ${d.name}` };
    case 'unassigned':
      return { icon: 'users', text: `Unassigned ${d.name}` };
    case 'labeled':
      return { icon: 'tag', text: `Added the ${d.name} label` };
    case 'unlabeled':
      return { icon: 'tag', text: `Removed the ${d.name} label` };
    default:
      return { icon: 'history', text: 'Updated the task' };
  }
}

function ActivityList({ taskId, refreshKey }: { taskId: string; refreshKey: string }) {
  const [state, setState] = useState<Loadable<Activity>>({ status: 'loading' });
  const firstLoad = useRef(true);

  const load = useCallback(
    async (silent: boolean) => {
      if (!silent) setState({ status: 'loading' });
      try {
        const items = await api.fetchActivity(taskId);
        setState({ status: 'ready', items });
      } catch (e) {
        if (!silent) setState({ status: 'error', error: errorMessage(e) });
      }
    },
    [taskId],
  );

  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      void load(false);
      return;
    }
    // Give the write a moment to land, then refresh quietly.
    const t = window.setTimeout(() => void load(true), 500);
    return () => window.clearTimeout(t);
  }, [load, refreshKey]);

  if (state.status === 'loading') return <ListSkeleton />;
  if (state.status === 'error') return <InlineError message={state.error} onRetry={() => load(false)} what="activity" />;
  if (state.items.length === 0) return <p className="panel-empty">No activity recorded yet.</p>;

  return (
    <ol className="timeline">
      {[...state.items].reverse().map((a) => {
        const { icon, text } = describe(a);
        return (
          <li key={a.id} className={`timeline__item timeline__item--${a.type}`}>
            <span className="timeline__icon">
              <Icon name={icon} size={12} />
            </span>
            <span className="timeline__text">{text}</span>
            <time className="timeline__time" dateTime={a.created_at} title={fullTimestamp(a.created_at)}>
              {relativeTime(a.created_at)}
            </time>
          </li>
        );
      })}
    </ol>
  );
}

// ------------------------------------------------------------------ shared bits

function ListSkeleton() {
  return (
    <div className="list-skeleton" aria-label="Loading" role="status">
      <span className="skeleton skeleton--line" />
      <span className="skeleton skeleton--line skeleton--short" />
      <span className="skeleton skeleton--line" />
    </div>
  );
}

function InlineError({ message, onRetry, what }: { message: string; onRetry: () => void; what: string }) {
  return (
    <div className="inline-error" role="alert">
      <Icon name="alert" size={15} />
      <div>
        <strong>Couldn’t load {what}.</strong>
        <span>{message}</span>
      </div>
      <button className="btn btn--secondary btn--sm" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
