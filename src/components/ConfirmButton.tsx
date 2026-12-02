import { useEffect, useState } from 'react';
import { Icon, type IconName } from './Icons';

/**
 * Two-step destructive button: the first click arms it ("Delete task?"),
 * the second confirms. Disarms itself after a few seconds.
 */
export function ConfirmButton({
  onConfirm,
  label,
  confirmLabel,
  icon,
  showLabel = false,
  className = 'icon-btn',
}: {
  onConfirm: () => void;
  label: string;
  confirmLabel: string;
  icon?: IconName;
  showLabel?: boolean;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(t);
  }, [armed]);

  return (
    <button
      type="button"
      className={`${className} ${armed ? 'is-armed' : ''}`}
      aria-label={armed ? `${confirmLabel} Click again to confirm.` : label}
      title={armed ? undefined : label}
      onClick={(e) => {
        e.stopPropagation();
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
    >
      {icon && <Icon name={icon} size={14} />}
      {armed ? <span>{confirmLabel}</span> : showLabel ? <span>{label}</span> : null}
    </button>
  );
}
