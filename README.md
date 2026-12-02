# Lanes: Kanban task board

A Kanban board with drag and drop, guest accounts, and per-user data protected by Supabase Row Level Security. It is built with React, TypeScript and Vite, and talks to Supabase directly from the browser.

**Live demo:** _add your Vercel/Netlify URL here_

## Features

**Core**
- Four columns (To Do, In Progress, In Review, Done). Drag cards between columns and reorder them inside a column.
- Drag and drop works with mouse, pen and touch: long-press to pick a card up on phones, and a quick swipe still scrolls the board. The board and columns auto-scroll near their edges. As a keyboard alternative, focus a card and press **Alt + arrow keys**.
- Guest accounts through Supabase anonymous sign-in, created automatically on first visit. Every table has RLS, so each guest only ever sees their own rows.
- Tasks have a title, description, priority, due date, assignees and labels, and are saved to Postgres.
- Changes appear instantly (optimistic updates). If the server rejects a change, the board resyncs and a toast explains what happened.
- Realtime sync between tabs and devices of the same guest.
- Loading skeletons, empty states for the board and each column, and error states with retry (auth, board load, comments, activity).

**Advanced (all seven from the brief)**
1. **Team members and assignees:** add members (name and colour), assign several to a task, avatar stacks on cards.
2. **Comments:** a detail drawer with chronological comments stored in a `comments` table.
3. **Activity log:** written by Postgres triggers, for example "Moved from To Do → In Progress · 2 hours ago". Clients can read it but not write to it.
4. **Labels:** custom coloured labels, several per task, filter by clicking a label.
5. **Due date indicators:** badges for overdue (red), due today or within 3 days (amber), and later (neutral).
6. **Search and filtering:** title search (press `/`) plus priority, assignee and label filters, shown as removable chips.
7. **Board summary:** total, completed, overdue and due-soon counts, plus a "flow bar" showing how the work is spread across columns.

Extras: dark mode, responsive layout (swipeable lanes, slide-in sidebar, bottom-sheet dialogs), shortcuts (`n` new task, `/` search, `Esc` close, `Ctrl/⌘ + Enter` submit), and a one-click sample project.

## Run it locally

Requirements: Node 20.19+ and a free Supabase project.

1. **Create the database.** In Supabase, open **SQL Editor → New query**, paste [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
2. **Turn on guest sign-in.** Go to **Authentication → Sign In / Providers** and enable **Allow anonymous sign-ins**.
3. **Add your keys.** Copy `.env.example` to `.env.local` and fill in the values from **Project Settings → API** (Project URL and the public `anon` / publishable key):
   ```bash
   cp .env.example .env.local
   ```
4. **Install and start:**
   ```bash
   npm install
   npm run dev          # http://localhost:5173
   npm run typecheck    # optional: TypeScript check
   npm run build        # production build in dist/
   ```

## Deploy to Vercel

1. Push this repo to GitHub.
2. In Vercel, choose **Add New → Project**, import the repo, and pick the **Vite** framework preset (build command `npm run build`, output `dist`).
3. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then deploy.

Netlify and Cloudflare Pages work the same way (build `npm run build`, publish `dist`).

## Security

- The browser only ever has the public anon key. The service role key is never used or committed (`.env*` is git-ignored).
- RLS is enabled on every table. Policies check `user_id = auth.uid()`, and the link tables also check that both linked rows belong to the same user, so you can't attach your row to someone else's task.
- The activity log is written by `SECURITY DEFINER` triggers, and clients have no insert, update or delete policy on it, so history can't be forged.
- Check constraints validate status, priority, colour format and text lengths at the database level.

## Project structure

```
supabase/schema.sql        Tables, indexes, RLS policies, activity triggers, realtime
src/lib/api.ts             Every Supabase query (one place to read or swap the data layer)
src/lib/                   Types, constants, date helpers, filtering
src/hooks/useGuestSession  Anonymous sign-in on first launch
src/hooks/useBoard         Board state, optimistic writes, resync on error, realtime
src/hooks/useDragAndDrop   Dependency-free pointer/touch drag and drop
src/components/            Board, TaskCard, TaskDrawer, TaskModal, Sidebar, TopBar, …
src/styles.css             Design tokens (light and dark) and component styles
```

## Trade-offs and what I'd do next

- **Hand-written drag and drop** instead of a library: no dependency, full control over touch behaviour and the drop placeholder. A library such as dnd-kit would add built-in screen-reader announcements; here, Alt + arrow keys is the accessible alternative.
- **Fractional `position` ordering** means each move writes one row. After many moves between the same two cards the gap could run out; a background "rebalance" job would fix that.
- **Guest data is tied to the browser.** Clearing storage loses the board. Next step: let a guest upgrade to email sign-in with Supabase's `linkIdentity`, keeping their data.
- **Anonymous sign-ins can be abused.** For production, turn on Supabase CAPTCHA protection and periodically clean up old anonymous users.
- **Realtime refetches the whole board** on change. That's simple and fine at this size; at scale, apply row-level patches from the payload instead.
- With more time: tests (Vitest and Playwright), comment editing and @mentions, multiple boards, WIP limits per column, and undo for deletes.
