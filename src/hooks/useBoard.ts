import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../lib/api';
import { POSITION_GAP } from '../lib/constants';
import { errorMessage } from '../lib/errors';
import type { BoardData, Label, Member, NewTaskInput, Status, Task, TaskPatch } from '../lib/types';
import { useToast } from './useToasts';

const EMPTY: BoardData = { tasks: [], members: [], labels: [], assignees: [], taskLabels: [] };

const message = errorMessage;

export type LoadStatus = 'loading' | 'ready' | 'error';

/**
 * Owns the board's data. Every change is applied optimistically so the UI reacts
 * instantly; if the server rejects it, the board reloads from the database and a
 * toast explains what failed.
 */
export function useBoard(userId: string) {
  const toast = useToast();
  const [data, setData] = useState<BoardData>(EMPTY);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  const dataRef = useRef(data);
  dataRef.current = data;
  const pending = useRef(0); // in-flight writes
  const staleWhilePending = useRef(false); // a realtime event arrived mid-write

  const load = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    try {
      const next = await api.fetchBoard();
      setData(next);
      setStatus('ready');
      setError(null);
    } catch (e) {
      if (!silent) {
        setError(message(e));
        setStatus('error');
      }
    }
  }, []);

  useEffect(() => {
    setData(EMPTY);
    void load();
  }, [userId, load]);

  // Realtime: refresh when this user's rows change elsewhere (another tab or device).
  useEffect(() => {
    let timer: number | undefined;
    const onChange = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (pending.current > 0) staleWhilePending.current = true;
        else void load(true);
      }, 400);
    };
    let unsubscribe = () => {};
    try {
      unsubscribe = api.subscribeToBoard(userId, onChange);
    } catch {
      // Realtime is a nice-to-have; the board still works on drop without it.
    }
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [userId, load]);

  /** Runs a write with an optional optimistic update; reloads + toasts on failure. */
  const run = useCallback(
    async <T,>(
      failTitle: string,
      op: () => Promise<T>,
      optimistic?: (d: BoardData) => BoardData,
    ): Promise<T | undefined> => {
      if (optimistic) setData((d) => optimistic(d));
      pending.current += 1;
      try {
        return await op();
      } catch (e) {
        toast({ tone: 'error', title: failTitle, body: message(e) });
        staleWhilePending.current = true; // resync with the server below
        return undefined;
      } finally {
        pending.current -= 1;
        if (pending.current === 0 && staleWhilePending.current) {
          staleWhilePending.current = false;
          void load(true);
        }
      }
    },
    [load, toast],
  );

  const replaceTask = (task: Task) =>
    setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === task.id ? task : t)) }));

  // ------------------------------------------------------------ tasks

  const createTask = useCallback(
    async (input: NewTaskInput): Promise<Task | undefined> => {
      const column = dataRef.current.tasks.filter((t) => t.status === input.status);
      const position = column.length
        ? Math.min(...column.map((t) => t.position)) - POSITION_GAP
        : POSITION_GAP;

      return run('Couldn’t create the task', async () => {
        const task = await api.createTask({
          title: input.title,
          description: input.description,
          status: input.status,
          priority: input.priority,
          due_date: input.due_date,
          position,
        });
        const assignees = input.assigneeIds.map((member_id) => ({ task_id: task.id, member_id }));
        const taskLabels = input.labelIds.map((label_id) => ({ task_id: task.id, label_id }));
        setData((d) => ({
          ...d,
          tasks: [...d.tasks, task],
          assignees: [...d.assignees, ...assignees],
          taskLabels: [...d.taskLabels, ...taskLabels],
        }));
        await Promise.all([api.addAssignees(assignees), api.addTaskLabels(taskLabels)]);
        return task;
      });
    },
    [run],
  );

  const updateTask = useCallback(
    async (id: string, patch: TaskPatch, failTitle = 'Couldn’t save your change') => {
      await run(
        failTitle,
        async () => replaceTask(await api.updateTask(id, patch)),
        (d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }),
      );
    },
    [run],
  );

  /**
   * Moves a task to `status`, placed between `before` and `after`
   * (its neighbours in the column as the user sees it).
   */
  const moveTask = useCallback(
    async (id: string, status: Status, before: Task | undefined, after: Task | undefined) => {
      let position: number;
      if (before && after) position = (before.position + after.position) / 2;
      else if (before) position = before.position + POSITION_GAP;
      else if (after) position = after.position - POSITION_GAP;
      else position = POSITION_GAP;

      const from = dataRef.current.tasks.find((t) => t.id === id)?.status;
      await updateTask(
        id,
        { status, position },
        from === status ? 'Couldn’t reorder the task' : 'Couldn’t move the task',
      );
    },
    [updateTask],
  );

  /** Moves a task to the top of another column (used by the status picker). */
  const moveToColumn = useCallback(
    async (id: string, status: Status) => {
      const first = dataRef.current.tasks
        .filter((t) => t.status === status && t.id !== id)
        .sort((a, b) => a.position - b.position)[0];
      await moveTask(id, status, undefined, first);
    },
    [moveTask],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const ok = await run(
        'Couldn’t delete the task',
        async () => {
          await api.deleteTask(id);
          return true;
        },
        (d) => ({
          ...d,
          tasks: d.tasks.filter((t) => t.id !== id),
          assignees: d.assignees.filter((a) => a.task_id !== id),
          taskLabels: d.taskLabels.filter((l) => l.task_id !== id),
        }),
      );
      if (ok) toast({ tone: 'success', title: 'Task deleted' });
    },
    [run, toast],
  );

  const toggleAssignee = useCallback(
    async (taskId: string, memberId: string) => {
      const has = dataRef.current.assignees.some(
        (a) => a.task_id === taskId && a.member_id === memberId,
      );
      await run(
        has ? 'Couldn’t remove the assignee' : 'Couldn’t assign the member',
        () =>
          has
            ? api.removeAssignee(taskId, memberId)
            : api.addAssignees([{ task_id: taskId, member_id: memberId }]),
        (d) => ({
          ...d,
          assignees: has
            ? d.assignees.filter((a) => !(a.task_id === taskId && a.member_id === memberId))
            : [...d.assignees, { task_id: taskId, member_id: memberId }],
        }),
      );
    },
    [run],
  );

  const toggleLabel = useCallback(
    async (taskId: string, labelId: string) => {
      const has = dataRef.current.taskLabels.some(
        (l) => l.task_id === taskId && l.label_id === labelId,
      );
      await run(
        has ? 'Couldn’t remove the label' : 'Couldn’t add the label',
        () =>
          has
            ? api.removeTaskLabel(taskId, labelId)
            : api.addTaskLabels([{ task_id: taskId, label_id: labelId }]),
        (d) => ({
          ...d,
          taskLabels: has
            ? d.taskLabels.filter((l) => !(l.task_id === taskId && l.label_id === labelId))
            : [...d.taskLabels, { task_id: taskId, label_id: labelId }],
        }),
      );
    },
    [run],
  );

  // ------------------------------------------------------------ team & labels

  const addMember = useCallback(
    async (name: string, color: string): Promise<Member | undefined> =>
      run('Couldn’t add the team member', async () => {
        const member = await api.createMember(name, color);
        setData((d) => ({ ...d, members: [...d.members, member] }));
        return member;
      }),
    [run],
  );

  const removeMember = useCallback(
    async (id: string) => {
      await run(
        'Couldn’t remove the team member',
        () => api.deleteMember(id),
        (d) => ({
          ...d,
          members: d.members.filter((m) => m.id !== id),
          assignees: d.assignees.filter((a) => a.member_id !== id),
        }),
      );
    },
    [run],
  );

  const addLabel = useCallback(
    async (name: string, color: string): Promise<Label | undefined> =>
      run('Couldn’t create the label', async () => {
        const label = await api.createLabel(name, color);
        setData((d) => ({ ...d, labels: [...d.labels, label] }));
        return label;
      }),
    [run],
  );

  const removeLabel = useCallback(
    async (id: string) => {
      await run(
        'Couldn’t delete the label',
        () => api.deleteLabel(id),
        (d) => ({
          ...d,
          labels: d.labels.filter((l) => l.id !== id),
          taskLabels: d.taskLabels.filter((l) => l.label_id !== id),
        }),
      );
    },
    [run],
  );

  const loadSample = useCallback(async () => {
    const ok = await run('Couldn’t load the sample project', async () => {
      await api.seedSampleBoard();
      return true;
    });
    if (ok) {
      await load(true);
      toast({ tone: 'success', title: 'Sample project loaded' });
    }
  }, [run, load, toast]);

  return {
    data,
    status,
    error,
    reload: () => load(),
    actions: {
      createTask,
      updateTask,
      moveTask,
      moveToColumn,
      deleteTask,
      toggleAssignee,
      toggleLabel,
      addMember,
      removeMember,
      addLabel,
      removeLabel,
      loadSample,
    },
  };
}

export type BoardActions = ReturnType<typeof useBoard>['actions'];
