import { ChevronDown } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';

export type CatalogFilterOption = { value: string; label: string };

export function CatalogFilterSelect({ label, value, options, emptyLabel, onChange }: {
  label?: string;
  value: string;
  options: CatalogFilterOption[];
  emptyLabel: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedLabel = options.find((option) => option.value === value)?.label ?? emptyLabel;

  const positionMenu = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const viewportPadding = 8;
    const width = Math.min(Math.max(rect.width, 180), window.innerWidth - viewportPadding * 2);
    const left = Math.max(viewportPadding, Math.min(rect.left, window.innerWidth - width - viewportPadding));
    const roomBelow = window.innerHeight - rect.bottom - viewportPadding;
    const maxHeight = Math.min(320, Math.max(120, roomBelow));
    setMenuStyle({ left, top: rect.bottom + 4, width, maxHeight });
  }, []);

  useEffect(() => {
    if (!open) return;
    positionMenu();
    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu, true);
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('resize', positionMenu);
      window.removeEventListener('scroll', positionMenu, true);
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open, positionMenu]);

  const choose = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div className="field catalogSelectField">
      {label && <span>{label}</span>}
      <button
        ref={buttonRef}
        className="catalogSelectButton"
        type="button"
        aria-label={label ?? emptyLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!open) positionMenu();
          setOpen((current) => !current);
        }}
      >
        <span>{selectedLabel}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && createPortal(
        <div ref={menuRef} className="catalogSelectMenu" role="listbox" aria-label={label ?? emptyLabel} style={menuStyle}>
          <button type="button" role="option" aria-selected={!value} onClick={() => choose('')}>{emptyLabel}</button>
          {options.map((option) => (
            <button key={option.value} type="button" role="option" aria-selected={value === option.value} onClick={() => choose(option.value)}>{option.label}</button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
