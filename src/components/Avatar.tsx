import type { Member } from '../lib/types';

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ member, size = 22 }: { member: Pick<Member, 'name' | 'color'>; size?: number }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: member.color, fontSize: Math.round(size * 0.42) }}
      title={member.name}
    >
      {initials(member.name)}
    </span>
  );
}

export function AvatarStack({ members, max = 3, size = 22 }: { members: Member[]; max?: number; size?: number }) {
  if (members.length === 0) return null;
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <span className="avatar-stack" aria-label={`Assigned to ${members.map((m) => m.name).join(', ')}`}>
      {shown.map((m) => (
        <Avatar key={m.id} member={m} size={size} />
      ))}
      {extra > 0 && (
        <span className="avatar avatar--more" style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}>
          +{extra}
        </span>
      )}
    </span>
  );
}
