import { useRef } from 'react';
import { COLUMNS, PRIORITIES, PRIORITY_NAME, STATUS_NAME } from '../lib/constants';
import { dueInfo, formatShortDate } from '../lib/dates';
import type { Label, Member, Priority, Status } from '../lib/types';
import { Avatar, AvatarStack } from './Avatar';
import { Icon, PriorityIcon, StatusIcon } from './Icons';
import { CheckOptions, Dropdown, MenuOptions } from './Popover';

export function StatusPicker({ value, onChange }: { value: Status; onChange: (s: Status) => void }) {
  return (
    <Dropdown
      label="Status"
      width={200}
      renderTrigger={(p) => (
        <button type="button" className="prop-btn" {...p} aria-label={`Status: ${STATUS_NAME[value]}`}>
          <StatusIcon status={value} />
          <span>{STATUS_NAME[value]}</span>
        </button>
      )}
    >
      {(close) => (
        <MenuOptions
          options={COLUMNS.map((c) => ({ id: c.id, label: c.name, leading: <StatusIcon status={c.id} /> }))}
          value={value}
          onPick={onChange}
          close={close}
        />
      )}
    </Dropdown>
  );
}

export function PriorityPicker({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <Dropdown
      label="Priority"
      width={180}
      renderTrigger={(p) => (
        <button type="button" className="prop-btn" {...p} aria-label={`Priority: ${PRIORITY_NAME[value]}`}>
          <PriorityIcon priority={value} />
          <span>{PRIORITY_NAME[value]}</span>
        </button>
      )}
    >
      {(close) => (
        <MenuOptions
          options={PRIORITIES.map((pr) => ({ id: pr.id, label: pr.name, leading: <PriorityIcon priority={pr.id} /> }))}
          value={value}
          onPick={onChange}
          close={close}
        />
      )}
    </Dropdown>
  );
}

export function DuePicker({
  value,
  status,
  onChange,
}: {
  value: string | null;
  status: Status;
  onChange: (d: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const info = value ? dueInfo(value, status) : null;
  return (
    <span className={`prop-btn prop-btn--date ${info ? `due--${info.tone}` : ''}`}>
      <Icon name="calendar" size={14} />
      <span>{value ? formatShortDate(value) : 'Due date'}</span>
      <input
        ref={inputRef}
        type="date"
        className="prop-btn__date-input"
        value={value ?? ''}
        aria-label="Due date"
        onChange={(e) => onChange(e.target.value || null)}
        onClick={() => {
          try {
            inputRef.current?.showPicker?.();
          } catch {
            /* older browsers open the picker on their own */
          }
        }}
      />
      {value && (
        <button type="button" className="prop-btn__clear" onClick={() => onChange(null)} aria-label="Clear due date">
          <Icon name="x" size={12} />
        </button>
      )}
    </span>
  );
}

export function AssigneePicker({
  members,
  selected,
  onToggle,
}: {
  members: Member[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const chosen = members.filter((m) => selected.includes(m.id));
  return (
    <Dropdown
      label="Assignees"
      renderTrigger={(p) => (
        <button type="button" className="prop-btn" {...p} aria-label="Assignees">
          {chosen.length ? <AvatarStack members={chosen} size={18} max={4} /> : <Icon name="users" size={14} />}
          <span>
            {chosen.length === 0 ? 'Assign' : chosen.length === 1 ? chosen[0].name : `${chosen.length} people`}
          </span>
        </button>
      )}
    >
      {() => (
        <CheckOptions
          options={members.map((m) => ({ id: m.id, label: m.name, leading: <Avatar member={m} size={18} /> }))}
          selected={selected}
          onToggle={onToggle}
          empty="Add team members from the sidebar to assign them."
        />
      )}
    </Dropdown>
  );
}

export function LabelPicker({
  labels,
  selected,
  onToggle,
}: {
  labels: Label[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const chosen = labels.filter((l) => selected.includes(l.id));
  return (
    <Dropdown
      label="Labels"
      renderTrigger={(p) => (
        <button type="button" className="prop-btn" {...p} aria-label="Labels">
          {chosen.length ? (
            <span className="dot-row">
              {chosen.slice(0, 4).map((l) => (
                <span key={l.id} className="dot" style={{ background: l.color }} />
              ))}
            </span>
          ) : (
            <Icon name="tag" size={14} />
          )}
          <span>
            {chosen.length === 0 ? 'Label' : chosen.length === 1 ? chosen[0].name : `${chosen.length} labels`}
          </span>
        </button>
      )}
    >
      {() => (
        <CheckOptions
          options={labels.map((l) => ({
            id: l.id,
            label: l.name,
            leading: <span className="dot" style={{ background: l.color }} />,
          }))}
          selected={selected}
          onToggle={onToggle}
          empty="Create labels from the sidebar to tag tasks."
        />
      )}
    </Dropdown>
  );
}
