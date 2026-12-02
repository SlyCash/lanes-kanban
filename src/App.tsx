import { useCallback, useEffect, useMemo, useState } from 'react';
import { Board } from './components/Board';
import { Sidebar } from './components/Sidebar';
import { BoardError, BoardSkeleton, ErrorScreen, SetupScreen, Splash, Welcome } from './components/States';
import { TaskDrawer } from './components/TaskDrawer';
import { TaskModal } from './components/TaskModal';
import { TopBar } from './components/TopBar';
import { useBoard } from './hooks/useBoard';
import { useGuestSession } from './hooks/useGuestSession';
import { ToastProvider } from './hooks/useToasts';
import { activeFilterCount, applyFilters, EMPTY_FILTERS, toggle } from './lib/filters';
import { isConfigured } from './lib/supabase';
import type { Filters, Label, Member, Status } from './lib/types';

export default function App() {
  if (!isConfigured) return <SetupScreen />;
  return (
    <ToastProvider>
      <GuestGate />
    </ToastProvider>
  );
}

function GuestGate() {
  const session = useGuestSession();
  if (session.status === 'loading') return <Splash message="Setting up your guest board…" />;
  if (session.status === 'error') {
    return <ErrorScreen title="Couldn’t start a guest session" message={session.error} onRetry={session.retry} />;
  }
  return <Workspace key={session.user.id} userId={session.user.id} onNewGuest={session.startNewGuest} />;
}

type Theme = 'light' | 'dark';

function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0E1117' : '#F3F5F9');
    try {
      localStorage.setItem('lanes-theme', theme);
    } catch {
      /* storage can be unavailable (private mode); the theme still applies */
    }
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

function Workspace({ userId, onNewGuest }: { userId: string; onNewGuest: () => void }) {
  const { data, status, error, reload, actions } = useBoard(userId);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [creating, setCreating] = useState<Status | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [theme, toggleTheme] = useTheme();

  const visible = useMemo(() => applyFilters(data, filters), [data, filters]);
  const filtering = activeFilterCount(filters) > 0 || filters.search.trim() !== '';

  const totalByStatus = useMemo(() => {
    const t: Record<Status, number> = { todo: 0, in_progress: 0, in_review: 0, done: 0 };
    for (const task of data.tasks) t[task.status] += 1;
    return t;
  }, [data.tasks]);

  const { labelsByTask, membersByTask, labelIdsByTask, memberIdsByTask } = useMemo(() => {
    const labelById = new Map(data.labels.map((l) => [l.id, l]));
    const memberById = new Map(data.members.map((m) => [m.id, m]));
    const labelsByTask = new Map<string, Label[]>();
    const membersByTask = new Map<string, Member[]>();
    const labelIdsByTask = new Map<string, string[]>();
    const memberIdsByTask = new Map<string, string[]>();
    for (const tl of data.taskLabels) {
      const l = labelById.get(tl.label_id);
      if (!l) continue;
      labelsByTask.set(tl.task_id, [...(labelsByTask.get(tl.task_id) ?? []), l]);
      labelIdsByTask.set(tl.task_id, [...(labelIdsByTask.get(tl.task_id) ?? []), l.id]);
    }
    for (const a of data.assignees) {
      const m = memberById.get(a.member_id);
      if (!m) continue;
      membersByTask.set(a.task_id, [...(membersByTask.get(a.task_id) ?? []), m]);
      memberIdsByTask.set(a.task_id, [...(memberIdsByTask.get(a.task_id) ?? []), m.id]);
    }
    // Keep labels and avatars in a stable order (creation order).
    const labelOrder = new Map(data.labels.map((l, i) => [l.id, i]));
    const memberOrder = new Map(data.members.map((m, i) => [m.id, i]));
    for (const list of labelsByTask.values()) list.sort((a, b) => labelOrder.get(a.id)! - labelOrder.get(b.id)!);
    for (const list of membersByTask.values()) list.sort((a, b) => memberOrder.get(a.id)! - memberOrder.get(b.id)!);
    return { labelsByTask, membersByTask, labelIdsByTask, memberIdsByTask };
  }, [data]);

  const openTask = openTaskId ? data.tasks.find((t) => t.id === openTaskId) : undefined;

  // Close the drawer if its task disappears (deleted here or in another tab).
  useEffect(() => {
    if (openTaskId && status === 'ready' && !openTask) setOpenTaskId(null);
  }, [openTaskId, openTask, status]);

  const openCreate = useCallback((s: Status = 'todo') => setCreating(s), []);
  const closeDrawer = useCallback(() => setOpenTaskId(null), []);
  const closeCreate = useCallback(() => setCreating(null), []);

  const loadSample = async () => {
    setLoadingSample(true);
    await actions.loadSample();
    setLoadingSample(false);
  };

  return (
    <div className="app">
      <Sidebar
        data={data}
        loading={status === 'loading'}
        filters={filters}
        open={sidebarOpen}
        guestId={userId}
        theme={theme}
        onClose={() => setSidebarOpen(false)}
        onToggleMember={(id) => setFilters((f) => ({ ...f, memberIds: toggle(f.memberIds, id) }))}
        onToggleLabel={(id) => setFilters((f) => ({ ...f, labelIds: toggle(f.labelIds, id) }))}
        onAddMember={actions.addMember}
        onRemoveMember={(id) => {
          setFilters((f) => ({ ...f, memberIds: f.memberIds.filter((x) => x !== id) }));
          void actions.removeMember(id);
        }}
        onAddLabel={actions.addLabel}
        onRemoveLabel={(id) => {
          setFilters((f) => ({ ...f, labelIds: f.labelIds.filter((x) => x !== id) }));
          void actions.removeLabel(id);
        }}
        onToggleTheme={toggleTheme}
        onNewGuest={onNewGuest}
      />

      <main className="main">
        <TopBar
          filters={filters}
          members={data.members}
          labels={data.labels}
          shown={visible.length}
          total={data.tasks.length}
          onFilters={setFilters}
          onNewTask={() => openCreate('todo')}
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        {status === 'loading' && <BoardSkeleton />}
        {status === 'error' && <BoardError message={error ?? 'Something went wrong.'} onRetry={reload} />}
        {status === 'ready' && (
          <>
            {data.tasks.length === 0 && (
              <Welcome onCreate={() => openCreate('todo')} onSample={loadSample} loadingSample={loadingSample} />
            )}
            <Board
              tasks={visible}
              totalByStatus={totalByStatus}
              labelsByTask={labelsByTask}
              membersByTask={membersByTask}
              filtering={filtering}
              actions={actions}
              onOpen={setOpenTaskId}
              onAdd={openCreate}
            />
          </>
        )}
      </main>

      {creating && (
        <TaskModal
          initialStatus={creating}
          members={data.members}
          labels={data.labels}
          onCreate={actions.createTask}
          onClose={closeCreate}
        />
      )}

      {openTask && (
        <TaskDrawer
          task={openTask}
          members={data.members}
          labels={data.labels}
          assigneeIds={memberIdsByTask.get(openTask.id) ?? []}
          labelIds={labelIdsByTask.get(openTask.id) ?? []}
          actions={actions}
          onClose={closeDrawer}
        />
      )}
    </div>
  );
}
