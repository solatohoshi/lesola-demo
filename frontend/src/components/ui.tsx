import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import type { NewsPost, Tab } from '../types/domain';
import { formatDate } from '../utils/media';

export function NavButton({ tab, activeTab, icon, children, onClick, to, className = '' }: { tab: Tab; activeTab: Tab; icon: ReactNode; children: ReactNode; onClick: (tab: Tab) => void; to: string; className?: string }) {
  const classes = ['navButton', activeTab === tab ? 'active' : '', className].filter(Boolean).join(' ');
  const openInApp = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onClick(tab);
  };
  return <Link className={classes} to={to} onClick={openInApp}>{icon}{children}</Link>;
}

export function Panel({ title, icon, children, className = '' }: { title: string; icon: ReactNode; children: ReactNode; className?: string }) {
  return <section className={['panel', className].filter(Boolean).join(' ')}><h2>{icon}{title}</h2>{children}</section>;
}

export function SmallFeature({ title, copy }: { title: string; copy: string }) {
  return <article><h3>{title}</h3><p>{copy}</p></article>;
}

export function ArticleRow({ post, onClick }: { post: NewsPost; onClick?: () => void }) {
  const content = <><span>{post.title}</span>{post.summary && <p>{post.summary}</p>}<small>{post.sourceName ?? 'LESOLA'} · {formatDate(post.publishedAt)}</small></>;
  if (onClick) {
    const openInApp = (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onClick();
    };
    return <Link className="articleRow" to={`/articles/${encodeURIComponent(post.slug ?? post.id)}`} onClick={openInApp}>{content}</Link>;
  }
  return <a className="articleRow" href={post.sourceUrl ?? '#'} target={post.sourceUrl ? '_blank' : undefined} rel="noreferrer">{content}</a>;
}

export function EmptyState({ icon, title }: { icon: ReactNode; title: string }) {
  return <div className="emptyState">{icon}<p>{title}</p></div>;
}

export function Field({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return <label className="field"><span>{label}</span><input type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

export function Stat({ value, label, onClick, active = false }: { value: number; label: string; onClick?: () => void; active?: boolean }) {
  if (onClick) {
    return <button className={active ? 'stat statButton active' : 'stat statButton'} type="button" onClick={onClick} aria-pressed={active}><strong>{value}</strong><span>{label}</span></button>;
  }
  return <div className="stat"><strong>{value}</strong><span>{label}</span></div>;
}

export function ModalDialog({ open, onClose, labelledBy, className, children }: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  className: string;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const focusable = dialog?.querySelector<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    (focusable ?? dialog)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
      if (!items.length) { event.preventDefault(); dialog.focus(); return; }
      const first = items[0];
      const last = items.at(-1)!;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className={`modalBackdrop ${className}Backdrop`} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} className={className} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1}>
        {children}
      </div>
    </div>,
    document.body,
  );
}
