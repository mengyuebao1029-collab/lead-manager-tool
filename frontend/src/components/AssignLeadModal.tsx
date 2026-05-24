import { useState } from 'react';
import type { Lead, User } from '../api';

export default function AssignLeadModal({
  lead,
  users,
  onClose,
  onConfirm,
}: {
  lead: Lead;
  users: User[];
  onClose: () => void;
  onConfirm: (assignedTo: string, ownerName: string) => Promise<void>;
}) {
  const sales = users.filter((u) => u.role === 'sales');
  const preferred = sales.find((u) => u.unit === lead.business_unit);
  const [targetId, setTargetId] = useState(preferred?.id || sales[0]?.id || '');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    const target = sales.find((u) => u.id === targetId);
    if (!target) {
      alert('请选择销售同事');
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm(target.id, target.name);
      onClose();
    } catch (e) {
      alert(e instanceof Error ? e.message : '指派失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal-panel modal-assign"
        role="dialog"
        aria-modal
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2>指派线索</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </header>
        <div className="modal-body">
          <p className="modal-hint">
            线索 #{lead.id} · {lead.company}（{lead.business_unit}）
          </p>
          <label className="assign-select-label">
            指派给销售同事
            <select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
              {sales.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · {u.unit}
                </option>
              ))}
            </select>
          </label>
          <p className="modal-hint">指派后状态将变为「销售跟进中」，且不可改回「待指派」。</p>
          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onClose}>
              取消
            </button>
            <button type="button" className="btn-primary" disabled={submitting} onClick={submit}>
              {submitting ? '指派中...' : '确认指派'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
