import { COLUMNS } from '../lib/constants';
import { Icon, Logo, StatusIcon } from './Icons';

export function Splash({ message }: { message: string }) {
  return (
    <div className="screen" role="status" aria-live="polite">
      <div className="splash">
        <div className="splash__logo">
          <Logo size={44} />
        </div>
        <p>{message}</p>
        <span className="spinner" aria-hidden="true" />
      </div>
    </div>
  );
}

export function ErrorScreen({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return (
    <div className="screen">
      <div className="screen-card" role="alert">
        <span className="screen-card__icon screen-card__icon--error">
          <Icon name="alert" size={20} />
        </span>
        <h1>{title}</h1>
        <p>{message}</p>
        <button className="btn btn--primary" onClick={onRetry}>
          <Icon name="refresh" size={15} /> Try again
        </button>
      </div>
    </div>
  );
}

/** Shown when the app is deployed without Supabase env vars. */
export function SetupScreen() {
  return (
    <div className="screen">
      <div className="screen-card screen-card--wide">
        <Logo size={40} />
        <h1>Connect Supabase to start</h1>
        <p>This build has no Supabase project configured. Add these two environment variables, then rebuild:</p>
        <pre className="code">
          VITE_SUPABASE_URL=https://your-project.supabase.co{'\n'}VITE_SUPABASE_ANON_KEY=your-public-anon-key
        </pre>
        <p className="muted">
          Locally, put them in <code>.env.local</code>. On Vercel or Netlify, add them under the project’s environment
          variables. Use the public anon key only, never the service role key.
        </p>
      </div>
    </div>
  );
}

export function BoardSkeleton() {
  const heights = [[88, 64, 104], [76, 96], [92], [64, 80]];
  return (
    <div className="board board--loading" aria-label="Loading your board" role="status">
      {COLUMNS.map((c, i) => (
        <section key={c.id} className={`column column--${c.id}`}>
          <header className="column__head">
            <StatusIcon status={c.id} />
            <h2 className="column__title">{c.name}</h2>
          </header>
          <div className="column__body">
            {heights[i].map((h, j) => (
              <div key={j} className="skeleton skeleton--card" style={{ height: h }} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function BoardError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="board-message">
      <div className="screen-card" role="alert">
        <span className="screen-card__icon screen-card__icon--error">
          <Icon name="alert" size={20} />
        </span>
        <h2>Your board didn’t load</h2>
        <p>{message}</p>
        <button className="btn btn--primary" onClick={onRetry}>
          <Icon name="refresh" size={15} /> Reload board
        </button>
      </div>
    </div>
  );
}

export function Welcome({ onCreate, onSample, loadingSample }: { onCreate: () => void; onSample: () => void; loadingSample: boolean }) {
  return (
    <div className="welcome">
      <div className="welcome__text">
        <h2>Your board is empty</h2>
        <p>
          Add your first task, or load a small sample project to try dragging cards, assigning teammates and
          filtering by label.
        </p>
      </div>
      <div className="welcome__actions">
        <button className="btn btn--secondary" onClick={onSample} disabled={loadingSample}>
          <Icon name="sparkle" size={15} />
          {loadingSample ? 'Loading sample…' : 'Load sample project'}
        </button>
        <button className="btn btn--primary" onClick={onCreate}>
          <Icon name="plus" size={15} /> Create a task
        </button>
      </div>
    </div>
  );
}
