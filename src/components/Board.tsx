import { useCallback, useMemo, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { BoardActions } from '../hooks/useBoard';
import { useDragAndDrop, type DropTarget } from '../hooks/useDragAndDrop';
import { COLUMNS } from '../lib/constants';
import type { Label, Member, Status, Task } from '../lib/types';
import { Icon, StatusIcon } from './Icons';
import { TaskCard, type KeyMove } from './TaskCard';

interface Props {
  tasks: Task[]; // already filtered
  totalByStatus: Record<Status, number>;
  labelsByTask: Map<string, Label[]>;
  membersByTask: Map<string, Member[]>;
  filtering: boolean;
  actions: BoardActions;
  onOpen: (id: string) => void;
  onAdd: (status: Status) => void;
}

const NONE: never[] = [];

export function Board({ tasks, totalByStatus, labelsByTask, membersByTask, filtering, actions, onOpen, onAdd }: Props) {
  const byStatus = useMemo(() => {
    const groups: Record<Status, Task[]> = { todo: [], in_progress: [], in_review: [], done: [] };
    for (const t of tasks) groups[t.status].push(t);
    for (const key of Object.keys(groups) as Status[]) groups[key].sort((a, b) => a.position - b.position);
    return groups;
  }, [tasks]);

  const handleDrop = (taskId: string, target: DropTarget) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const list = byStatus[target.status].filter((t) => t.id !== taskId);
    const before = list[target.index - 1];
    const after = list[target.index];

    // Dropped back where it started: nothing to save.
    const original = byStatus[task.status];
    const i = original.findIndex((t) => t.id === taskId);
    if (task.status === target.status && original[i - 1]?.id === before?.id && original[i + 1]?.id === after?.id) {
      return;
    }
    void actions.moveTask(taskId, target.status, before, after);
  };

  const dnd = useDragAndDrop(handleDrop);

  const onKeyMove = useCallback(
    (taskId: string, move: KeyMove) => {
      const task = tasks.find((t) => t.id === taskId);
      if (!task) return;
      const col = COLUMNS.findIndex((c) => c.id === task.status);
      const list = byStatus[task.status];
      const i = list.findIndex((t) => t.id === taskId);

      if (move === 'left' || move === 'right') {
        const next = COLUMNS[col + (move === 'left' ? -1 : 1)];
        if (!next) return;
        void actions.moveTask(taskId, next.id, undefined, byStatus[next.id][0]);
      } else if (move === 'up' && i > 0) {
        void actions.moveTask(taskId, task.status, list[i - 2], list[i - 1]);
      } else if (move === 'down' && i < list.length - 1) {
        void actions.moveTask(taskId, task.status, list[i + 1], list[i + 2]);
      }
      // Keep keyboard focus on the moved card after it re-renders.
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(`[data-card-id="${taskId}"]`)?.focus(),
      );
    },
    [tasks, byStatus, actions],
  );

  const ghostTask = dnd.draggingId ? tasks.find((t) => t.id === dnd.draggingId) : undefined;

  return (
    <>
      <div className="board" ref={dnd.boardRef}>
        {COLUMNS.map((col) => {
          const visible = byStatus[col.id].filter((t) => t.id !== dnd.draggingId);
          const items: ReactNode[] = visible.map((t) => (
            <TaskCard
              key={t.id}
              task={t}
              labels={labelsByTask.get(t.id) ?? NONE}
              members={membersByTask.get(t.id) ?? NONE}
              onOpen={(id) => !dnd.shouldIgnoreClick() && onOpen(id)}
              onPointerDown={dnd.onPointerDown}
              onKeyMove={onKeyMove}
            />
          ));
          const isTarget = dnd.target?.status === col.id;
          if (isTarget && dnd.ghostSize) {
            items.splice(
              dnd.target!.index,
              0,
              <div key="__placeholder" className="drop-placeholder" style={{ height: dnd.ghostSize.height }} />,
            );
          }
          // Keep the card being dragged mounted (but invisible) so touch events
          // keep flowing to it; removing it would end the gesture on some browsers.
          const source = byStatus[col.id].find((t) => t.id === dnd.draggingId);
          const isEmpty = items.length === 0;
          if (source) {
            items.push(
              <TaskCard
                key={source.id}
                task={source}
                labels={labelsByTask.get(source.id) ?? NONE}
                members={membersByTask.get(source.id) ?? NONE}
                hidden
              />,
            );
          }
          const count = byStatus[col.id].length;

          return (
            <section
              key={col.id}
              className={`column column--${col.id} ${isTarget ? 'column--over' : ''}`}
              data-column={col.id}
              aria-label={`${col.name}, ${count} tasks`}
            >
              <header className="column__head">
                <StatusIcon status={col.id} />
                <h2 className="column__title">{col.name}</h2>
                <span className="column__count">
                  {filtering && count !== totalByStatus[col.id] ? `${count} of ${totalByStatus[col.id]}` : count}
                </span>
                <button className="icon-btn icon-btn--sm column__add" onClick={() => onAdd(col.id)} aria-label={`Add a task to ${col.name}`}>
                  <Icon name="plus" size={14} />
                </button>
              </header>
              <div className="column__body" data-column-body>
                {items}
                {isEmpty && (
                  <div className="column__empty">
                    <p>{filtering ? 'No tasks match your filters.' : col.empty}</p>
                    {!filtering && (
                      <button className="link-btn" onClick={() => onAdd(col.id)}>
                        <Icon name="plus" size={13} /> Add a task
                      </button>
                    )}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {ghostTask &&
        dnd.ghostSize &&
        createPortal(
          <div className="drag-ghost" data-drag-ghost style={{ width: dnd.ghostSize.width, transform: dnd.ghostTransform() }}>
            <TaskCard
              task={ghostTask}
              labels={labelsByTask.get(ghostTask.id) ?? NONE}
              members={membersByTask.get(ghostTask.id) ?? NONE}
              ghost
            />
          </div>,
          document.body,
        )}
    </>
  );
}
