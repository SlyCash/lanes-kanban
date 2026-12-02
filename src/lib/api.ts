/**
 * All database access lives here. Components never talk to Supabase directly,
 * which keeps queries in one place and makes the data layer easy to swap or test.
 */
import { getClient } from './supabase';
import type {
  Activity,
  BoardData,
  Comment,
  Label,
  Member,
  Priority,
  Status,
  Task,
  TaskAssignee,
  TaskLabel,
  TaskPatch,
} from './types';

type Result<T> = { data: T | null; error: { message: string } | null };

function unwrap<T>(res: Result<T>): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ---------------------------------------------------------------- board

export async function fetchBoard(): Promise<BoardData> {
  const db = getClient();
  // RLS limits every query to the signed-in guest's rows, so no user filter is needed.
  const [tasks, members, labels, assignees, taskLabels] = await Promise.all([
    db.from('tasks').select('*').order('position', { ascending: true }),
    db.from('team_members').select('*').order('created_at', { ascending: true }),
    db.from('labels').select('*').order('created_at', { ascending: true }),
    db.from('task_assignees').select('task_id, member_id'),
    db.from('task_labels').select('task_id, label_id'),
  ]);
  return {
    tasks: unwrap<Task[]>(tasks),
    members: unwrap<Member[]>(members),
    labels: unwrap<Label[]>(labels),
    assignees: unwrap<TaskAssignee[]>(assignees),
    taskLabels: unwrap<TaskLabel[]>(taskLabels),
  };
}

/** Calls `onChange` whenever any of this user's board rows change (other tabs/devices). */
export function subscribeToBoard(userId: string, onChange: () => void): () => void {
  const db = getClient();
  const channel = db.channel(`board-${userId}`);
  for (const table of ['tasks', 'task_assignees', 'task_labels', 'team_members', 'labels']) {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table, filter: `user_id=eq.${userId}` },
      onChange,
    );
  }
  channel.subscribe();
  return () => {
    void db.removeChannel(channel);
  };
}

// ---------------------------------------------------------------- tasks

export interface TaskInsert {
  title: string;
  description: string | null;
  status: Status;
  priority: Priority;
  due_date: string | null;
  position: number;
}

export async function createTask(input: TaskInsert): Promise<Task> {
  const res = await getClient().from('tasks').insert(input).select().single();
  return unwrap<Task>(res);
}

export async function updateTask(id: string, patch: TaskPatch): Promise<Task> {
  const res = await getClient().from('tasks').update(patch).eq('id', id).select().single();
  return unwrap<Task>(res);
}

export async function deleteTask(id: string): Promise<void> {
  unwrap(await getClient().from('tasks').delete().eq('id', id));
}

// ---------------------------------------------------------------- assignees & labels

export async function addAssignees(rows: TaskAssignee[]): Promise<void> {
  if (rows.length === 0) return;
  unwrap(await getClient().from('task_assignees').insert(rows));
}

export async function removeAssignee(taskId: string, memberId: string): Promise<void> {
  unwrap(
    await getClient()
      .from('task_assignees')
      .delete()
      .eq('task_id', taskId)
      .eq('member_id', memberId),
  );
}

export async function addTaskLabels(rows: TaskLabel[]): Promise<void> {
  if (rows.length === 0) return;
  unwrap(await getClient().from('task_labels').insert(rows));
}

export async function removeTaskLabel(taskId: string, labelId: string): Promise<void> {
  unwrap(
    await getClient().from('task_labels').delete().eq('task_id', taskId).eq('label_id', labelId),
  );
}

// ---------------------------------------------------------------- team & labels

export async function createMember(name: string, color: string): Promise<Member> {
  return unwrap<Member>(
    await getClient().from('team_members').insert({ name, color }).select().single(),
  );
}

export async function deleteMember(id: string): Promise<void> {
  unwrap(await getClient().from('team_members').delete().eq('id', id));
}

export async function createLabel(name: string, color: string): Promise<Label> {
  return unwrap<Label>(await getClient().from('labels').insert({ name, color }).select().single());
}

export async function deleteLabel(id: string): Promise<void> {
  unwrap(await getClient().from('labels').delete().eq('id', id));
}

// ---------------------------------------------------------------- comments & activity

export async function fetchComments(taskId: string): Promise<Comment[]> {
  return unwrap<Comment[]>(
    await getClient()
      .from('comments')
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', { ascending: true }),
  );
}

export async function addComment(taskId: string, body: string): Promise<Comment> {
  return unwrap<Comment>(
    await getClient().from('comments').insert({ task_id: taskId, body }).select().single(),
  );
}

export async function deleteComment(id: string): Promise<void> {
  unwrap(await getClient().from('comments').delete().eq('id', id));
}

export async function fetchActivity(taskId: string): Promise<Activity[]> {
  return unwrap<Activity[]>(
    await getClient()
      .from('task_activity')
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', { ascending: true }),
  );
}

// ---------------------------------------------------------------- sample project

function isoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Fills an empty board with a small game-studio project so every feature is visible. */
export async function seedSampleBoard(): Promise<void> {
  const db = getClient();
  const members = unwrap<Member[]>(
    await db
      .from('team_members')
      .insert([
        { name: 'Maya Chen', color: '#D6409F' },
        { name: 'Jordan Lee', color: '#3355FF' },
        { name: 'Sam Rivera', color: '#F76B15' },
        { name: 'Priya Nair', color: '#12A594' },
      ])
      .select(),
  );
  const labels = unwrap<Label[]>(
    await db
      .from('labels')
      .insert([
        { name: 'Bug', color: '#E5484D' },
        { name: 'Feature', color: '#3355FF' },
        { name: 'Design', color: '#8E5CF7' },
        { name: 'Gameplay', color: '#30A46C' },
      ])
      .select(),
  );
  const m = (name: string) => members.find((x) => x.name.startsWith(name))!.id;
  const l = (name: string) => labels.find((x) => x.name === name)!.id;

  const plan: Array<
    TaskInsert & { members: string[]; labels: string[] }
  > = [
    { title: 'Prototype the daily challenge mode', description: 'One new puzzle a day with a shared seed so friends can compare scores.', status: 'todo', priority: 'high', due_date: isoDate(5), position: 1024, members: ['Jordan', 'Priya'], labels: ['Feature', 'Gameplay'] },
    { title: 'Write onboarding tooltip copy', description: null, status: 'todo', priority: 'low', due_date: null, position: 2048, members: ['Maya'], labels: ['Design'] },
    { title: 'Audit analytics events for level complete', description: 'Make sure level_complete fires once and carries the star count.', status: 'todo', priority: 'normal', due_date: isoDate(9), position: 3072, members: [], labels: [] },
    { title: 'Fix leaderboard not refreshing after a match', description: 'Scores only update after an app restart on Android.', status: 'in_progress', priority: 'high', due_date: isoDate(-1), position: 1024, members: ['Sam'], labels: ['Bug'] },
    { title: 'Redesign the reward chest animation', description: null, status: 'in_progress', priority: 'normal', due_date: isoDate(1), position: 2048, members: ['Maya', 'Jordan'], labels: ['Design'] },
    { title: 'Add haptics to match-3 swaps', description: null, status: 'in_review', priority: 'normal', due_date: isoDate(2), position: 1024, members: ['Priya'], labels: ['Feature', 'Gameplay'] },
    { title: 'Localize store screens for ES and PT-BR', description: null, status: 'in_review', priority: 'low', due_date: null, position: 2048, members: ['Sam'], labels: [] },
    { title: 'Set up crash reporting', description: null, status: 'done', priority: 'normal', due_date: isoDate(-4), position: 1024, members: ['Jordan'], labels: [] },
    { title: 'Ship v1.4 patch notes', description: null, status: 'done', priority: 'low', due_date: null, position: 2048, members: ['Maya'], labels: ['Feature'] },
  ];

  const tasks = unwrap<Task[]>(
    await db
      .from('tasks')
      .insert(
        plan.map((p) => ({
          title: p.title,
          description: p.description,
          status: p.status,
          priority: p.priority,
          due_date: p.due_date,
          position: p.position,
        })),
      )
      .select(),
  );
  const byTitle = (title: string) => tasks.find((t) => t.title === title)!.id;

  await addAssignees(
    plan.flatMap((p) => p.members.map((name) => ({ task_id: byTitle(p.title), member_id: m(name) }))),
  );
  await addTaskLabels(
    plan.flatMap((p) => p.labels.map((name) => ({ task_id: byTitle(p.title), label_id: l(name) }))),
  );
}
