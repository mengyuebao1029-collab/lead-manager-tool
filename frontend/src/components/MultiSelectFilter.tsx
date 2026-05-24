import { useEffect, useRef, useState } from 'react';

export default function MultiSelectFilter({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const toggle = (opt: string) => {
    if (value.includes(opt)) {
      onChange(value.filter((v) => v !== opt));
    } else {
      onChange([...value, opt]);
    }
  };

  const summary =
    value.length === 0
      ? '全部'
      : value.length === 1
        ? value[0]
        : `已选 ${value.length} 项`;

  return (
    <div className="filter-field" ref={ref}>
      <span className="filter-field-label">{label}</span>
      <button
        type="button"
        className={`filter-field-trigger${value.length ? ' has-value' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="filter-field-value">{summary}</span>
        <svg className="filter-field-chevron" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
          <path d="M5 7l5 5 5-5" />
        </svg>
      </button>
      {open && (
        <div className="filter-field-menu" role="listbox">
          <div className="filter-menu-actions">
            <button type="button" onClick={() => onChange([...options])}>
              全选
            </button>
            <button type="button" onClick={() => onChange([])}>
              清空
            </button>
          </div>
          <ul>
            {options.map((opt) => (
              <li key={opt}>
                <label className="filter-check-item">
                  <input
                    type="checkbox"
                    checked={value.includes(opt)}
                    onChange={() => toggle(opt)}
                  />
                  <span>{opt}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
