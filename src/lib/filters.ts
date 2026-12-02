import type { BoardData, Filters, Task } from './types';

export const EMPTY_FILTERS: Filters = { search: '', priorities: [], memberIds: [], labelIds: [] };

export function activeFilterCount(f: Filters): number {
  return f.priorities.length + f.memberIds.length + f.labelIds.length;
}

/** Returns the tasks that match every active filter (search AND priority AND assignee AND label). */
export function applyFilters(data: BoardData, f: Filters): Task[] {
  const q = f.search.trim().toLowerCase();
  const membersByTask = groupIds(data.assignees.map((a) => [a.task_id, a.member_id]));
  const labelsByTask = groupIds(data.taskLabels.map((l) => [l.task_id, l.label_id]));

  return data.tasks.filter((t) => {
    if (q && !t.title.toLowerCase().includes(q)) return false;
    if (f.priorities.length && !f.priorities.includes(t.priority)) return false;
    if (f.memberIds.length) {
      const ids = membersByTask.get(t.id);
      if (!ids || !f.memberIds.some((id) => ids.has(id))) return false;
    }
    if (f.labelIds.length) {
      const ids = labelsByTask.get(t.id);
      if (!ids || !f.labelIds.some((id) => ids.has(id))) return false;
    }
    return true;
  });
}

export function groupIds(pairs: Array<[string, string]>): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const [key, value] of pairs) {
    let set = map.get(key);
    if (!set) map.set(key, (set = new Set()));
    set.add(value);
  }
  return map;
}

export function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}
