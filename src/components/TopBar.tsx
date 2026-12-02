import { useEffect, useRef } from 'react';
import { PRIORITIES, PRIORITY_NAME } from '../lib/constants';
import { activeFilterCount, toggle } from '../lib/filters';
import type { Filters, Label, Member } from '../lib/types';
import { Avatar } from './Avatar';
import { Icon, PriorityIcon } from './Icons';
import { CheckOptions, Dropdown } from './Popover';

interface Props {
  filters: Filters;
  members: Member[];
  labels: Label[];
  shown: number;
  total: number;
  onFilters: (f: Filters) => void;
  onNewTask: () => void;
  onOpenSidebar: () => void;
}

export function TopBar({ filters, members, labels, shown, total, onFilters, onNewTask, onOpenSidebar }: Props) {
  const searchRef = useRef<HTMLInputElement>(null);
  const count = activeFilterCount(filters);
  const filtering = count > 0 || filters.search.trim() !== '';

  // "/" focuses search, "n" opens a new task — unless the user is typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable="true"]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('.overlay, .drawer, .popover')) return;
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        onNewTask();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNewTask]);

  const chips = [
    ...filters.priorities.map((p) => ({
      key: `p-${p}`,
      label: `${PRIORITY_NAME[p]} priority`,
      remove: () => onFilters({ ...filters, priorities: toggle(filters.priorities, p) }),
    })),
    ...members
      .filter((m) => filters.memberIds.includes(m.id))
      .map((m) => ({
        key: `m-${m.id}`,
        label: m.name,
        remove: () => onFilters({ ...filters, memberIds: toggle(filters.memberIds, m.id) }),
      })),
    ...labels
      .filter((l) => filters.labelIds.includes(l.id))
      .map((l) => ({
        key: `l-${l.id}`,
        label: l.name,
        color: l.color,
        remove: () => onFilters({ ...filters, labelIds: toggle(filters.labelIds, l.id) }),
      })),
  ];

  return (
    <header className="topbar">
      <div className="topbar__row">
        <button className="icon-btn topbar__menu" onClick={onOpenSidebar} aria-label="Open sidebar">
          <Icon name="menu" />
        </button>
        <div className="topbar__title">
          <h1>Board</h1>
          <span className="topbar__sub">
            {filtering ? `Showing ${shown} of ${total} tasks` : `${total} ${total === 1 ? 'task' : 'tasks'}`}
          </span>
        </div>

        <div className="topbar__actions">
          <label className="search">
            <Icon name="search" size={15} />
            <input
              ref={searchRef}
              type="search"
              placeholder="Search tasks"
              value={filters.search}
              onChange={(e) => onFilters({ ...filters, search: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  onFilters({ ...filters, search: '' });
                  e.currentTarget.blur();
                }
              }}
              aria-label="Search tasks by title"
            />
            {filters.search ? (
              <button className="icon-btn icon-btn--sm" onClick={() => onFilters({ ...filters, search: '' })} aria-label="Clear search">
                <Icon name="x" size={13} />
              </button>
            ) : (
              <kbd aria-hidden="true">/</kbd>
            )}
          </label>

          <Dropdown
            label="Filters"
            width={260}
            align="end"
            renderTrigger={(p) => (
              <button className={`btn btn--secondary ${count ? 'is-active' : ''}`} {...p}>
                <Icon name="filter" size={15} />
                <span className="hide-sm">Filter</span>
                {count > 0 && <span className="badge">{count}</span>}
              </button>
            )}
          >
            {() => (
              <div className="filter-menu">
                <p className="filter-menu__title">Priority</p>
                <CheckOptions
                  options={PRIORITIES.map((p) => ({ id: p.id, label: p.name, leading: <PriorityIcon priority={p.id} /> }))}
                  selected={filters.priorities}
                  onToggle={(id) => onFilters({ ...filters, priorities: toggle(filters.priorities, id as Filters['priorities'][number]) })}
                  empty={null}
                />
                <p className="filter-menu__title">Assignee</p>
                <CheckOptions
                  options={members.map((m) => ({ id: m.id, label: m.name, leading: <Avatar member={m} size={18} /> }))}
                  selected={filters.memberIds}
                  onToggle={(id) => onFilters({ ...filters, memberIds: toggle(filters.memberIds, id) })}
                  empty="No team members yet."
                />
                <p className="filter-menu__title">Label</p>
                <CheckOptions
                  options={labels.map((l) => ({ id: l.id, label: l.name, leading: <span className="dot" style={{ background: l.color }} /> }))}
                  selected={filters.labelIds}
                  onToggle={(id) => onFilters({ ...filters, labelIds: toggle(filters.labelIds, id) })}
                  empty="No labels yet."
                />
                {count > 0 && (
                  <button
                    className="link-btn filter-menu__clear"
                    onClick={() => onFilters({ ...filters, priorities: [], memberIds: [], labelIds: [] })}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </Dropdown>

          <button className="btn btn--primary" onClick={onNewTask}>
            <Icon name="plus" size={15} />
            <span className="hide-sm">New task</span>
          </button>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="filter-chips" aria-label="Active filters">
          {chips.map((c) => (
            <button key={c.key} className="filter-chip" onClick={c.remove} aria-label={`Remove filter ${c.label}`}>
              {'color' in c && c.color && <span className="dot" style={{ background: c.color }} />}
              {c.label}
              <Icon name="x" size={12} />
            </button>
          ))}
          <button
            className="link-btn"
            onClick={() => onFilters({ ...filters, priorities: [], memberIds: [], labelIds: [] })}
          >
            Clear all
          </button>
        </div>
      )}
    </header>
  );
}
