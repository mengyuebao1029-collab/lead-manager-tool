import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, type ActivityLogItem, type FollowUpRecord, type Lead } from '../api';
import { useAuth } from '../context/AuthContext';

const DETAIL_FIELDS: {
  key: Exclude<keyof Lead, 'follow_up_records' | 'activity_log' | 'status'>;
  label: string;
}[] = [
  { key: 'created_at', label: '创建时间' },
  { key: 'channel', label: '获取渠道' },
  { key: 'owner_name', label: '负责同事' },
  { key: 'contact_name', label: '联系人' },
  { key: 'contact_title', label: '职务' },
  { key: 'company', label: '客户公司' },
  { key: 'city', label: '城市' },
  { key: 'industry', label: '行业' },
  { key: 'business_unit', label: '业务部门' },
  { key: 'need_description', label: '合作需求' },
  { key: 'phone', label: '联系方式' },
];

function statusClass(status: string) {
  if (status === '待指派') return 'status-pending';
  if (status === '终止') return 'status-terminated';
  if (status.includes('CRM')) return 'status-converted';
  return 'status-following';
}

export default function LeadDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [lead, setLead] = useState<Lead | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);

  const load = useCallback(() => {
    if (!user || !id) return;
    api
      .getLead(user.id, Number(id))
      .then(setLead)
      .catch(() => {
        alert('无法加载线索');
        navigate('/leads');
      });
  }, [user, id, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddFollowUp = async () => {
    if (!user || !lead || !note.trim()) return;
    setSaving(true);
    try {
      const updated = await api.addFollowUp(user.id, lead.id, note.trim());
      setLead(updated);
      setNote('');
    } catch (e) {
      alert(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!user || !lead || newStatus === lead.status) return;
    setStatusSaving(true);
    try {
      const updated = await api.updateLead(user.id, lead.id, { status: newStatus });
      setLead(updated);
    } catch (e) {
      alert(e instanceof Error ? e.message : '状态更新失败');
    } finally {
      setStatusSaving(false);
    }
  };

  if (!lead) return <div className="loading">加载线索详情...</div>;

  const records = (lead.follow_up_records || []) as FollowUpRecord[];
  const logs = (lead.activity_log || []) as ActivityLogItem[];
  const canEditStatus =
    lead.status !== '终止' && lead.status !== '已录入CRM（转为商机）';

  return (
    <div className="lead-detail-page">
      <div className="detail-breadcrumb">
        <Link to="/leads">← 返回线索智控池</Link>
      </div>

      <section className="detail-card">
        <header className="detail-card-head">
          <div>
            <h1>{lead.company}</h1>
            <p className="detail-sub">线索 #{lead.id}</p>
          </div>
        </header>

        <dl className="detail-field-grid">
          {DETAIL_FIELDS.map(({ key, label }) => (
            <div key={key} className="detail-field">
              <dt>{label}</dt>
              <dd>{String(lead[key] ?? '—')}</dd>
            </div>
          ))}
          <div className="detail-field">
            <dt>转化状态</dt>
            <dd>
              {canEditStatus ? (
                <div className="status-edit-row">
                  <span className={statusClass(lead.status)}>{lead.status}</span>
                  <select
                    value=""
                    disabled={statusSaving}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v) handleStatusChange(v);
                      e.target.value = '';
                    }}
                  >
                    <option value="">修改为…</option>
                    <option value="终止">终止</option>
                  </select>
                </div>
              ) : (
                <span className={statusClass(lead.status)}>{lead.status}</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section className="detail-card">
        <h2>跟进情况</h2>
        <p className="detail-hint">可多次新增跟进记录，最新一条将同步为列表摘要</p>

        <ul className="follow-up-list">
          {[...records].reverse().map((r) => (
            <li key={r.id} className="follow-up-item">
              <div className="follow-up-meta">
                <strong>{r.created_by}</strong>
                <time>{r.created_at}</time>
              </div>
              <p>{r.content}</p>
            </li>
          ))}
        </ul>

        <div className="follow-up-compose">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="填写本次跟进内容..."
            rows={3}
          />
          <button
            type="button"
            className="btn-primary"
            disabled={saving || !note.trim()}
            onClick={handleAddFollowUp}
          >
            {saving ? '保存中...' : '新增跟进记录'}
          </button>
        </div>
      </section>

      <section className="detail-card detail-log-card">
        <h2>更新日志</h2>
        <ul className="activity-log">
          {logs.length === 0 ? (
            <li className="log-empty">暂无操作记录</li>
          ) : (
            logs.map((log, i) => (
              <li key={`${log.at}-${i}`}>
                <div className="log-head">
                  <span className="log-action">{log.action}</span>
                  <time>{log.at}</time>
                </div>
                <p className="log-user">{log.user_name}</p>
                <p className="log-detail">{log.detail}</p>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
