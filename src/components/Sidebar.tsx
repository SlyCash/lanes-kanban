import { useMemo, useState, type FormEvent } from 'react';
import { COLUMNS, SWATCH_NAMES, SWATCHES } from '../lib/constants';
import { isDueSoon, isOverdue } from '../lib/dates';
import type { BoardData, Filters } from '../lib/types';
import { Avatar } from './Avatar';
import { ConfirmButton } from './ConfirmButton';
import { Icon, Logo, StatusIcon } from './Icons';

interface Props {
  data: BoardData;
  loading: boolean;
  filters: Filters;
  open: boolean;
  guestId: string;
  theme: 'light' | 'dark';
  onClose: () => void;
  onToggleMember: (id: string) => void;
  onToggleLabel: (id: string) => void;
  onAddMember: (name: string, color: string) => Promise<unknown>;
  onRemoveMember: (id: string) => void;
  onAddLabel: (name: string, color: string) => Promise<unknown>;
  onRemoveLabel: (id: string) => void;
  onToggleTheme: () => void;
  onNewGuest: () => void;
}

export function Sidebar(props: Props) {
  const { data, loading, filters, open, guestId, theme } = props;

  const stats = useMemo(() => {
    const counts = { todo: 0, in_progress: 0, in_review: 0, done: 0 };
    let overdue = 0;
    let soon = 0;
    for (const t of data.tasks) {
      counts[t.status] += 1;
      if (isOverdue(t.due_date, t.status)) overdue += 1;
      else if (isDueSoon(t.due_date, t.status)) soon += 1;
    }
    const total = data.tasks.length;
    return { counts, total, overdue, soon, pct: total ? Math.round((counts.done / total) * 100) : 0 };
  }, [data.tasks]);

  const assignedCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of data.assignees) m.set(a.member_id, (m.get(a.member_id) ?? 0) + 1);
    return m;
  }, [data.assignees]);

  const labelCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of data.taskLabels) m.set(l.label_id, (m.get(l.label_id) ?? 0) + 1);
    return m;
  }, [data.taskLabels]);

  return (
    <>
      <div className={`sidebar-backdrop ${open ? 'is-open' : ''}`} onClick={props.onClose} aria-hidden="true" />
      <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label="Board overview">
        <div className="sidebar__brand">
          <Logo size={28} />
          <span className="sidebar__name">Lanes</span>
          <button className="icon-btn sidebar__close" onClick={props.onClose} aria-label="Close sidebar">
            <Icon name="x" />
          </button>
        </div>

        <div className="sidebar__scroll">
          <section className="side-section" aria-labelledby="overview-h">
            <h3 id="overview-h" className="side-section__title">Overview</h3>
            {loading ? (
              <div className="skeleton skeleton--stats" />
            ) : (
              <>
                <div className="stats">
                  <Stat value={stats.total} label="Total tasks" />
                  <Stat value={stats.counts.done} label="Completed" />
                  <Stat value={stats.overdue} label="Overdue" tone={stats.overdue ? 'danger' : undefined} />
                  <Stat value={stats.soon} label="Due in 3 days" tone={stats.soon ? 'warn' : undefined} />
                </div>

                <div className="flow" role="img" aria-label={`${stats.pct}% of tasks are done`}>
                  {stats.total === 0 ? (
                    <span className="flow__empty" />
                  ) : (
                    COLUMNS.map((c) =>
                      stats.counts[c.id] ? (
                        <span
                          key={c.id}
                          className="flow__seg"
                          style={{ flexGrow: stats.counts[c.id], background: `var(--st-${c.id})` }}
                          title={`${c.name}: ${stats.counts[c.id]}`}
                        />
                      ) : null,
                    )
                  )}
                </div>
                <ul className="flow-legend">
                  {COLUMNS.map((c) => (
                    <li key={c.id}>
                      <StatusIcon status={c.id} size={12} />
                      <span>{c.name}</span>
                      <span className="flow-legend__n">{stats.counts[c.id]}</span>
                    </li>
                  ))}
                </ul>
                <p className="progress-note">
                  <strong>{stats.pct}%</strong> of the board is done
                </p>
              </>
            )}
          </section>

          <section className="side-section" aria-labelledby="team-h">
            <h3 id="team-h" className="side-section__title">Team</h3>
            <ul className="side-list">
              {data.members.map((m) => {
                const active = filters.memberIds.includes(m.id);
                return (
                  <li key={m.id} className={`side-row ${active ? 'is-active' : ''}`}>
                    <button
                      className="side-row__main"
                      onClick={() => props.onToggleMember(m.id)}
                      aria-pressed={active}
                      title={active ? `Stop filtering by ${m.name}` : `Show only ${m.name}'s tasks`}
                    >
                      <Avatar member={m} size={22} />
                      <span className="side-row__name">{m.name}</span>
                      <span className="side-row__n">{assignedCount.get(m.id) ?? 0}</span>
                    </button>
                    <ConfirmButton
                      className="icon-btn icon-btn--sm side-row__remove"
                      icon="x"
                      label={`Remove ${m.name}`}
                      confirmLabel="Remove?"
                      onConfirm={() => props.onRemoveMember(m.id)}
                    />
                  </li>
                );
              })}
            </ul>
            {!loading && data.members.length === 0 && (
              <p className="side-hint">Add the people you work with, then assign them to tasks.</p>
            )}
            <AddForm placeholder="Name" cta="Add member" onSubmit={props.onAddMember} max={40} />
          </section>

          <section className="side-section" aria-labelledby="labels-h">
            <h3 id="labels-h" className="side-section__title">Labels</h3>
            <ul className="side-list">
              {data.labels.map((l) => {
                const active = filters.labelIds.includes(l.id);
                return (
                  <li key={l.id} className={`side-row ${active ? 'is-active' : ''}`}>
                    <button
                      className="side-row__main"
                      onClick={() => props.onToggleLabel(l.id)}
                      aria-pressed={active}
                      title={active ? `Stop filtering by ${l.name}` : `Show only tasks labelled ${l.name}`}
                    >
                      <span className="label-swatch" style={{ background: l.color }} />
                      <span className="side-row__name">{l.name}</span>
                      <span className="side-row__n">{labelCount.get(l.id) ?? 0}</span>
                    </button>
                    <ConfirmButton
                      className="icon-btn icon-btn--sm side-row__remove"
                      icon="x"
                      label={`Delete label ${l.name}`}
                      confirmLabel="Delete?"
                      onConfirm={() => props.onRemoveLabel(l.id)}
                    />
                  </li>
                );
              })}
            </ul>
            {!loading && data.labels.length === 0 && (
              <p className="side-hint">Labels like Bug or Design make the board easy to scan and filter.</p>
            )}
            <AddForm placeholder="Label name" cta="New label" onSubmit={props.onAddLabel} max={30} />
          </section>
        </div>

        <footer className="sidebar__foot">
          <span className="guest-badge" aria-hidden="true">
            <Icon name="users" size={14} />
          </span>
          <div className="guest-meta">
            <strong>Guest session</strong>
            <span title={guestId}>ID {guestId.slice(0, 8)}</span>
          </div>
          <button
            className="icon-btn"
            onClick={props.onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <ConfirmButton
            className="icon-btn"
            icon="logout"
            label="Start a new guest board"
            confirmLabel="New board?"
            onConfirm={props.onNewGuest}
          />
        </footer>
      </aside>
    </>
  );
}

function Stat({ value, label, tone }: { value: number; label: string; tone?: 'danger' | 'warn' }) {
  return (
    <div className={`stat ${tone ? `stat--${tone}` : ''}`}>
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  );
}

function AddForm({
  placeholder,
  cta,
  max,
  onSubmit,
}: {
  placeholder: string;
  cta: string;
  max: number;
  onSubmit: (name: string, color: string) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState(() => SWATCHES[Math.floor(Math.random() * SWATCHES.length)]);
  const [saving, setSaving] = useState(false);

  if (!open) {
    return (
      <button className="link-btn side-add" onClick={() => setOpen(true)}>
        <Icon name="plus" size={13} /> {cta}
      </button>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    const result = await onSubmit(trimmed, color);
    setSaving(false);
    if (result) {
      setName('');
      setColor(SWATCHES[Math.floor(Math.random() * SWATCHES.length)]);
    }
  };

  return (
    <form className="add-form" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <input
        autoFocus
        className="input input--sm"
        placeholder={placeholder}
        value={name}
        maxLength={max}
        onChange={(e) => setName(e.target.value)}
        aria-label={placeholder}
      />
      <div className="swatches" role="radiogroup" aria-label="Color">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={c === color}
            aria-label={SWATCH_NAMES[c]}
            className={`swatch ${c === color ? 'is-on' : ''}`}
            style={{ background: c }}
            onClick={() => setColor(c)}
          />
        ))}
      </div>
      <div className="add-form__actions">
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setOpen(false)}>
          Done
        </button>
        <button type="submit" className="btn btn--primary btn--sm" disabled={!name.trim() || saving}>
          {saving ? 'Adding…' : 'Add'}
        </button>
      </div>
    </form>
  );
}
