import type { Priority, Status } from '../lib/types';

const PATHS: Record<string, string> = {
  search: 'M11 11l3.5 3.5M12.5 7a5.5 5.5 0 11-11 0 5.5 5.5 0 0111 0z',
  plus: 'M8 3v10M3 8h10',
  x: 'M4 4l8 8M12 4l-8 8',
  menu: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11',
  filter: 'M2.5 4h11M4.5 8h7M6.5 12h3',
  sun: 'M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1M10.75 8a2.75 2.75 0 11-5.5 0 2.75 2.75 0 015.5 0z',
  moon: 'M13.5 9.5A5.5 5.5 0 016.5 2.5a5.5 5.5 0 107 7z',
  trash: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.4a1 1 0 001 .9h3.8a1 1 0 001-.9l.6-8.4',
  calendar: 'M2.5 5.5h11M5 1.75v2.5M11 1.75v2.5M3.5 3.25h9a1 1 0 011 1v8.5a1 1 0 01-1 1h-9a1 1 0 01-1-1v-8.5a1 1 0 011-1z',
  users: 'M6 7.25a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5zM1.75 13.25c0-2.2 1.9-3.75 4.25-3.75s4.25 1.55 4.25 3.75M10.75 2.9a2.25 2.25 0 010 4.2M12.5 9.75c1.1.55 1.75 1.95 1.75 3.5',
  tag: 'M2 2.75v4.1a1 1 0 00.3.7l6.15 6.15a1 1 0 001.4 0l3.8-3.8a1 1 0 000-1.4L7.5 2.35a1 1 0 00-.7-.3H2.75a.75.75 0 00-.75.7zM5 5h.01',
  check: 'M3.5 8.5l3 3 6-7',
  chevron: 'M4.5 6.25L8 9.75l3.5-3.5',
  message: 'M2.5 3.5h11a1 1 0 011 1v6.25a1 1 0 01-1 1H6l-3 2.25v-2.25h-.5a1 1 0 01-1-1V4.5a1 1 0 011-1z',
  history: 'M2.25 8a5.75 5.75 0 101.7-4.1M2 2.5v2.75h2.75M8 5v3.25l2 1.25',
  alert: 'M8 5.5v3M8 11h.01M7.1 2.4L1.6 12a1 1 0 00.9 1.5h11a1 1 0 00.9-1.5L8.9 2.4a1 1 0 00-1.8 0z',
  refresh: 'M13.5 3v3.5H10M2.5 13v-3.5H6M12.9 6.5A5.25 5.25 0 003.6 4.6L2.5 6M3.1 9.5a5.25 5.25 0 009.3 1.9l1.1-1.4',
  sparkle: 'M8 1.75l1.4 3.6 3.6 1.4-3.6 1.4L8 11.75l-1.4-3.6L3 6.75l3.6-1.4L8 1.75zM12.5 11l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4z',
  logout: 'M6 2.5H3.5a1 1 0 00-1 1v9a1 1 0 001 1H6M10.5 11l3-3-3-3M13.5 8H6',
  text: 'M2.5 4h11M2.5 8h11M2.5 12h7',
  grip: 'M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'grip' ? 2.4 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Status glyph: a ring that fills as work moves toward Done. */
export function StatusIcon({ status, size = 14 }: { status: Status; size?: number }) {
  const fraction = { todo: 0, in_progress: 0.5, in_review: 0.75, done: 1 }[status];
  const color = `var(--st-${status})`;
  const r = 3.25;
  let pie: string | null = null;
  if (fraction > 0 && fraction < 1) {
    const angle = fraction * Math.PI * 2;
    const x = 7 + r * Math.sin(angle);
    const y = 7 - r * Math.cos(angle);
    pie = `M7 7 L7 ${7 - r} A${r} ${r} 0 ${fraction > 0.5 ? 1 : 0} 1 ${x.toFixed(3)} ${y.toFixed(3)} Z`;
  }
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" className="status-icon">
      {status === 'done' ? (
        <>
          <circle cx="7" cy="7" r="6.25" fill={color} />
          <path d="M4.4 7.2l1.8 1.8 3.5-3.7" fill="none" stroke="var(--on-status)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="7" cy="7" r="5.75" fill="none" stroke={color} strokeWidth="1.5" />
          {pie && <path d={pie} fill={color} />}
        </>
      )}
    </svg>
  );
}

/** Signal-bar priority glyph: 1, 2 or 3 bars lit. */
export function PriorityIcon({ priority, size = 14 }: { priority: Priority; size?: number }) {
  const lit = { low: 1, normal: 2, high: 3 }[priority];
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" className={`priority-icon priority-icon--${priority}`}>
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={1.5 + i * 4}
          y={9 - i * 3}
          width="3"
          height={3.5 + i * 3}
          rx="1"
          fill={i < lit ? 'currentColor' : 'var(--bar-off)'}
        />
      ))}
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <rect x="7" y="8" width="3.5" height="16" rx="1.75" fill="#fff" opacity=".45" />
      <rect x="12.5" y="8" width="3.5" height="12" rx="1.75" fill="#fff" opacity=".65" />
      <rect x="18" y="8" width="3.5" height="9" rx="1.75" fill="#fff" opacity=".85" />
      <rect x="23.5" y="8" width="3.5" height="5" rx="1.75" fill="#fff" />
    </svg>
  );
}
