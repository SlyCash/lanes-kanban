export type Status = 'todo' | 'in_progress' | 'in_review' | 'done';
export type Priority = 'low' | 'normal' | 'high';

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  status: Status;
  priority: Priority;
  due_date: string | null; // YYYY-MM-DD
  position: number;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface Label {
  id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface TaskAssignee {
  task_id: string;
  member_id: string;
}

export interface TaskLabel {
  task_id: string;
  label_id: string;
}

export interface Comment {
  id: string;
  task_id: string;
  body: string;
  created_at: string;
}

export type ActivityType =
  | 'created'
  | 'status'
  | 'title'
  | 'priority'
  | 'due_date'
  | 'description'
  | 'assigned'
  | 'unassigned'
  | 'labeled'
  | 'unlabeled';

export interface Activity {
  id: string;
  task_id: string;
  type: ActivityType;
  data: Record<string, string | null>;
  created_at: string;
}

export interface BoardData {
  tasks: Task[];
  members: Member[];
  labels: Label[];
  assignees: TaskAssignee[];
  taskLabels: TaskLabel[];
}

export interface NewTaskInput {
  title: string;
  description: string | null;
  status: Status;
  priority: Priority;
  due_date: string | null;
  assigneeIds: string[];
  labelIds: string[];
}

export type TaskPatch = Partial<
  Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'due_date' | 'position'>
>;

export interface Filters {
  search: string;
  priorities: Priority[];
  memberIds: string[];
  labelIds: string[];
}
