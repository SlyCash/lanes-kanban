import type { Priority, Status } from './types';

export interface ColumnDef {
  id: Status;
  name: string;
  empty: string;
}

export const COLUMNS: ColumnDef[] = [
  { id: 'todo', name: 'To Do', empty: 'Nothing queued. Add a task or drag one here.' },
  { id: 'in_progress', name: 'In Progress', empty: 'No work in flight right now.' },
  { id: 'in_review', name: 'In Review', empty: 'Nothing waiting on a review.' },
  { id: 'done', name: 'Done', empty: 'Finished tasks land here.' },
];

export const STATUS_NAME: Record<Status, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
};

export const PRIORITIES: { id: Priority; name: string }[] = [
  { id: 'high', name: 'High' },
  { id: 'normal', name: 'Normal' },
  { id: 'low', name: 'Low' },
];

export const PRIORITY_NAME: Record<Priority, string> = {
  high: 'High',
  normal: 'Normal',
  low: 'Low',
};

/** Swatches offered for team members and labels. */
export const SWATCH_NAMES: Record<string, string> = {
  '#E5484D': 'Red',
  '#F76B15': 'Orange',
  '#D6A30F': 'Mustard',
  '#30A46C': 'Green',
  '#12A594': 'Teal',
  '#3355FF': 'Cobalt',
  '#8E5CF7': 'Violet',
  '#D6409F': 'Pink',
};
export const SWATCHES = Object.keys(SWATCH_NAMES);

export const POSITION_GAP = 1024;
