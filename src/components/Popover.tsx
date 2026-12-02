import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icons';

interface TriggerProps {
  ref: Ref<HTMLButtonElement>;
  onClick: () => void;
  'aria-expanded': boolean;
  'aria-haspopup': 'menu';
}

interface DropdownProps {
  renderTrigger: (props: TriggerProps) => ReactNode;
  children: (close: () => void) => ReactNode;
  width?: number;
  align?: 'start' | 'end';
  label: string;
}

/**
 * A small popover rendered in a portal with fixed positioning, so it is never
 * clipped by scrolling containers (the drawer, the board). Flips above the
 * trigger when there is no room below. Arrow keys move between items.
 */
export function Dropdown({ renderTrigger, children, width = 232, align = 'start', label }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(width, vw - 16);
    let left = align === 'end' ? r.right - w : r.left;
    left = Math.max(8, Math.min(left, vw - w - 8));
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    if (below >= 220 || below >= above) {
      setPos({ top: r.bottom + 6, left, maxHeight: Math.max(160, below) });
    } else {
      const h = Math.min(above, 360);
      setPos({ top: r.top - 6 - h, left, maxHeight: h });
    }
  }, [open, width, align]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onViewportChange = (e: Event) => {
      if (e.type === 'scroll' && panelRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open]);

  useEffect(() => {
    if (open && pos) {
      panelRef.current?.querySelector<HTMLElement>('[data-menu-item], input')?.focus();
    }
  }, [open, pos]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('[data-menu-item]') ?? []);
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next].focus();
  };

  return (
    <>
      {renderTrigger({
        ref: triggerRef,
        onClick: () => setOpen((o) => !o),
        'aria-expanded': open,
        'aria-haspopup': 'menu',
      })}
      {open &&
        pos &&
        createPortal(
          <div
            ref={panelRef}
            className="popover"
            role="menu"
            aria-label={label}
            style={{ top: pos.top, left: pos.left, width: Math.min(width, window.innerWidth - 16), maxHeight: pos.maxHeight }}
            onKeyDown={onKeyDown}
          >
            {children(close)}
          </div>,
          document.body,
        )}
    </>
  );
}

export interface Option<T extends string> {
  id: T;
  label: string;
  leading?: ReactNode;
}

/** Single-choice menu (status, priority). Closes on pick. */
export function MenuOptions<T extends string>({
  options,
  value,
  onPick,
  close,
}: {
  options: Option<T>[];
  value: T | null;
  onPick: (id: T) => void;
  close: () => void;
}) {
  return (
    <div className="menu">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="menuitemradio"
          aria-checked={o.id === value}
          data-menu-item
          className="menu__item"
          onClick={() => {
            onPick(o.id);
            close();
          }}
        >
          {o.leading && <span className="menu__leading">{o.leading}</span>}
          <span className="menu__label">{o.label}</span>
          {o.id === value && <Icon name="check" size={14} className="menu__check" />}
        </button>
      ))}
    </div>
  );
}

/** Multi-choice checklist (assignees, labels). Stays open while toggling. */
export function CheckOptions({
  options,
  selected,
  onToggle,
  empty,
}: {
  options: Option<string>[];
  selected: string[];
  onToggle: (id: string) => void;
  empty: ReactNode;
}) {
  if (options.length === 0) return <div className="menu__empty">{empty}</div>;
  return (
    <div className="menu">
      {options.map((o) => {
        const on = selected.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            role="menuitemcheckbox"
            aria-checked={on}
            data-menu-item
            className="menu__item"
            onClick={() => onToggle(o.id)}
          >
            <span className={`checkbox ${on ? 'checkbox--on' : ''}`}>{on && <Icon name="check" size={11} />}</span>
            {o.leading && <span className="menu__leading">{o.leading}</span>}
            <span className="menu__label">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
