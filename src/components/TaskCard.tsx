import { memo, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { PRIORITY_NAME, STATUS_NAME } from '../lib/constants';
import { dueInfo } from '../lib/dates';
import type { Label, Member, Task } from '../lib/types';
import { AvatarStack } from './Avatar';
import { Icon, PriorityIcon } from './Icons';

export type KeyMove = 'left' | 'right' | 'up' | 'down';

interface Props {
  task: Task;
  labels: Label[];
  members: Member[];
  ghost?: boolean;
  /** The original of a card that is being dragged: kept mounted but invisible. */
  hidden?: boolean;
  onOpen?: (id: string) => void;
  onPointerDown?: (e: PointerEvent<HTMLElement>, id: string) => void;
  onKeyMove?: (id: string, move: KeyMove) => void;
}

export const TaskCard = memo(function TaskCard({ task, labels, members, ghost, hidden, onOpen, onPointerDown, onKeyMove }: Props) {
  const due = task.due_date ? dueInfo(task.due_date, task.status) : null;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen?.(task.id);
      return;
    }
    // Keyboard alternative to dragging: Alt/Option + arrow keys.
    if (e.altKey && onKeyMove) {
      const map: Record<string, KeyMove> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
      const move = map[e.key];
      if (move) {
        e.preventDefault();
        onKeyMove(task.id, move);
      }
    }
  };

  return (
    <div
      className={`card ${ghost ? 'card--ghost' : ''} ${hidden ? 'card--source' : ''} ${task.status === 'done' ? 'card--done' : ''}`}
      aria-hidden={hidden || undefined}
      data-card-id={ghost ? undefined : task.id}
      role={ghost ? undefined : 'button'}
      tabIndex={ghost ? -1 : 0}
      aria-label={
        ghost
          ? undefined
          : `${task.title}. ${STATUS_NAME[task.status]}, ${PRIORITY_NAME[task.priority]} priority${due ? `, ${due.title}` : ''}. Press Enter to open, Alt and arrow keys to move.`
      }
      onClick={() => onOpen?.(task.id)}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => onPointerDown?.(e, task.id)}
      onContextMenu={(e) => {
        // Long-press on touch devices would otherwise open the context menu.
        if ((e.nativeEvent as PointerEvent['nativeEvent']).pointerType === 'touch') e.preventDefault();
      }}
    >
      {labels.length > 0 && (
        <div className="card__labels">
          {labels.map((l) => (
            <span key={l.id} className="chip" style={{ '--chip': l.color } as CSSProperties}>
              {l.name}
            </span>
          ))}
        </div>
      )}
      <p className="card__title">{task.title}</p>
      {task.description && <p className="card__desc">{task.description}</p>}
      <div className="card__meta">
        <span className="card__priority" title={`${PRIORITY_NAME[task.priority]} priority`}>
          <PriorityIcon priority={task.priority} />
        </span>
        {due && (
          <span className={`due-badge due--${due.tone}`} title={due.title}>
            <Icon name={due.tone === 'overdue' ? 'alert' : 'calendar'} size={12} />
            {due.label}
          </span>
        )}
        <span className="spacer" />
        <AvatarStack members={members} size={22} />
      </div>
    </div>
  );
});
