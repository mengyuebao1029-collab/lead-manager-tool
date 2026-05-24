import { useEffect, useRef, useState } from 'react';
import type { User } from '../api';

export default function RoleSelect({
  users,
  value,
  onChange,
}: {
  users: User[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = users.find((u) => u.id === value);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div className="role-select" ref={ref}>
      <span className="role-select-label">当前角色</span>
      <button
        type="button"
        className="role-select-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="role-select-value">
          {current ? (
            <>
              <em>{current.name}</em>
              <small>
                {current.role === 'admin'
                  ? '管理员 / BP'
                  : current.role === 'sales_assistant'
                    ? '销售助理'
                    : current.unit}
              </small>
            </>
          ) : (
            '选择角色'
          )}
        </span>
        <svg className="role-select-chevron" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
          <path d="M5 7l5 5 5-5" />
        </svg>
      </button>
      {open && (
        <ul className="role-select-menu" role="listbox">
          {users.map((u) => (
            <li key={u.id}>
              <button
                type="button"
                role="option"
                aria-selected={u.id === value}
                className={u.id === value ? 'active' : ''}
                onClick={() => {
                  onChange(u.id);
                  setOpen(false);
                }}
              >
                <span className="role-option-name">{u.name}</span>
                <span className="role-option-meta">
                  {u.role === 'admin'
                    ? '管理员 / BP'
                    : u.role === 'sales_assistant'
                      ? '销售助理'
                      : u.unit}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
