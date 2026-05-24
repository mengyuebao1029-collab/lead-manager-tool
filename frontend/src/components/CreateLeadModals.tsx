import { useRef, useState } from 'react';
import { api } from '../api';
import type { User } from '../api';

const SAMPLE_TEXT =
  '张总13812345678，上海云创科技有限公司，我们是做美妆跨境的，需要华东保税仓+干线运输，伙伴推荐过来的。';

export type CreateMode = 'manual' | 'ai' | 'batch' | null;

export interface LeadFormState {
  channel: string;
  owner_name: string;
  contact_name: string;
  contact_title: string;
  company: string;
  city: string;
  industry: string;
  business_unit: string;
  need_description: string;
  phone: string;
  follow_up: string;
}

const REQUIRED_KEYS: { key: keyof LeadFormState; label: string }[] = [
  { key: 'channel', label: '获取渠道' },
  { key: 'contact_name', label: '联系人' },
  { key: 'company', label: '客户公司' },
  { key: 'industry', label: '行业' },
  { key: 'need_description', label: '合作需求' },
  { key: 'phone', label: '联系方式' },
];

export function validateLeadForm(form: LeadFormState): string | null {
  const missing = REQUIRED_KEYS.filter(({ key }) => !form[key].trim()).map(({ label }) => label);
  if (missing.length) return `请填写必填项：${missing.join('、')}`;
  return null;
}

export function emptyForm(
  ownerName: string,
  meta: {
    channels: string[];
    industries: string[];
    business_units: string[];
  },
): LeadFormState {
  return {
    channel: '',
    owner_name: ownerName,
    contact_name: '',
    contact_title: '业务负责人',
    company: '',
    city: '上海',
    industry: '',
    business_unit: meta.business_units[0] || '',
    need_description: '',
    phone: '',
    follow_up: '新录入线索，待首次跟进',
  };
}

interface Props {
  mode: CreateMode;
  onClose: () => void;
  user: User;
  users: User[];
  meta: {
    channels: string[];
    industries: string[];
    business_units: string[];
    status_options: string[];
  };
  onSuccess: () => void;
}

export default function CreateLeadModals({ mode, onClose, user, users, meta, onSuccess }: Props) {
  const defaultOwner = user.role === 'sales' ? user.name : '';
  const [form, setForm] = useState(() => emptyForm(defaultOwner, meta));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parsed, setParsed] = useState<Record<string, string> | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!mode) return null;

  const set = (key: keyof LeadFormState, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => {
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const runValidate = () => {
    const msg = validateLeadForm(form);
    if (!msg) {
      setErrors({});
      return true;
    }
    const next: Record<string, string> = {};
    REQUIRED_KEYS.forEach(({ key, label }) => {
      if (!form[key].trim()) next[key] = `${label}为必填项`;
    });
    setErrors(next);
    alert(msg);
    return false;
  };

  const submitLead = async () => {
    if (!runValidate()) return;
    setSubmitting(true);
    try {
      const salesUser = users.find((u) => u.id === user.id);
      await api.createLead(user.id, {
        ...form,
        assigned_to: salesUser?.role === 'sales' ? user.id : undefined,
        created_by: user.id,
      });
      onSuccess();
      onClose();
      alert('线索已成功录入');
    } catch (e) {
      alert(e instanceof Error ? e.message : '提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleParse = async () => {
    if (!pasteText.trim()) return;
    setParsing(true);
    try {
      const res = await api.parse(user.id, pasteText);
      setParsed(res);
      setForm((f) => ({
        ...f,
        channel: res.channel || f.channel,
        owner_name: res.owner_name || f.owner_name,
        contact_name: res.contact_name || '',
        contact_title: res.contact_title || f.contact_title,
        company: res.company || '',
        city: res.city || f.city,
        industry: res.industry || f.industry,
        business_unit: res.business_unit || f.business_unit,
        need_description: res.need_description || '',
        phone: res.phone || '',
      }));
      setErrors({});
    } catch (e) {
      alert(e instanceof Error ? e.message : '解析失败');
    } finally {
      setParsing(false);
    }
  };

  const handleImport = async (file: File) => {
    setImporting(true);
    setImportResult(null);
    try {
      const res = await api.batchImport(user.id, file);
      setImportResult(`成功导入 ${res.imported} 条线索`);
      onSuccess();
    } catch (e) {
      alert(e instanceof Error ? e.message : '导入失败');
    } finally {
      setImporting(false);
    }
  };

  const title =
    mode === 'manual' ? '直接录入' : mode === 'ai' ? 'AI 智能快录' : '批量导入';

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className={`modal-panel modal-${mode}`}
        role="dialog"
        aria-modal
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </header>

        {mode === 'manual' && (
          <div className="modal-body">
            <LeadFormFields form={form} set={set} meta={meta} errors={errors} />
            <div className="modal-actions">
              <button type="button" className="btn-ghost" onClick={onClose}>
                取消
              </button>
              <button type="button" className="btn-primary" disabled={submitting} onClick={submitLead}>
                {submitting ? '提交中...' : '确认录入'}
              </button>
            </div>
          </div>
        )}

        {mode === 'ai' && (
          <div className="modal-body">
            <p className="modal-hint">粘贴企微聊天记录，AI 秒级拆解并生成规范线索</p>
            <textarea
              className="ai-paste-area"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={SAMPLE_TEXT}
              rows={5}
            />
            <div className="modal-actions modal-actions-inline">
              <button type="button" className="btn-primary" disabled={parsing} onClick={handleParse}>
                {parsing ? 'AI 解析中...' : '⚡ AI 智能解析'}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setPasteText(SAMPLE_TEXT)}>
                填入示例
              </button>
            </div>
            {parsed && (
              <>
                <div className="parse-preview">
                  <h4>解析结果</h4>
                  <div className="parse-grid">
                    <span>公司：{parsed.company}</span>
                    <span>联系人：{parsed.contact_name}</span>
                    <span>行业：{parsed.industry}</span>
                    <span>部门：{parsed.business_unit}</span>
                  </div>
                </div>
                <LeadFormFields form={form} set={set} meta={meta} errors={errors} />
                <div className="modal-actions">
                  <button type="button" className="btn-ghost" onClick={onClose}>
                    取消
                  </button>
                  <button type="button" className="btn-primary" disabled={submitting} onClick={submitLead}>
                    {submitting ? '写入中...' : '确认写入线索池'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {mode === 'batch' && (
          <div className="modal-body">
            <p className="modal-hint">
              上传 CSV（Excel 可另存为 CSV），表头须与模板一致；必填项未填将导入失败
            </p>
            <div className="batch-actions">
              <button type="button" className="btn-template" onClick={() => api.downloadTemplate()}>
                下载导入模板
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="file-input-hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImport(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="btn-primary"
                disabled={importing}
                onClick={() => fileRef.current?.click()}
              >
                {importing ? '导入中...' : '选择文件上传'}
              </button>
            </div>
            {importResult && <p className="import-result">{importResult}</p>}
            <div className="modal-actions">
              <button type="button" className="btn-ghost" onClick={onClose}>
                关闭
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ReqLabel({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <span className="req-star" aria-hidden>
        *
      </span>
    </>
  );
}

function LeadFormFields({
  form,
  set,
  meta,
  errors,
}: {
  form: LeadFormState;
  set: (k: keyof LeadFormState, v: string) => void;
  meta: Props['meta'];
  errors: Record<string, string>;
}) {
  const fieldClass = (key: string) => (errors[key] ? 'field-error' : '');

  return (
    <div className="lead-form-grid">
      <label className={fieldClass('channel')}>
        <ReqLabel>获取渠道</ReqLabel>
        <select value={form.channel} onChange={(e) => set('channel', e.target.value)}>
          <option value="">请选择</option>
          {meta.channels.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {errors.channel && <span className="field-error-msg">{errors.channel}</span>}
      </label>
      <label>
        负责同事
        <input
          value={form.owner_name}
          onChange={(e) => set('owner_name', e.target.value)}
          placeholder="留空则状态为待指派"
        />
      </label>
      <label className={fieldClass('contact_name')}>
        <ReqLabel>联系人</ReqLabel>
        <input value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} />
        {errors.contact_name && <span className="field-error-msg">{errors.contact_name}</span>}
      </label>
      <label>
        职务
        <input value={form.contact_title} onChange={(e) => set('contact_title', e.target.value)} />
      </label>
      <label className={`span-2 ${fieldClass('company')}`}>
        <ReqLabel>客户公司</ReqLabel>
        <input value={form.company} onChange={(e) => set('company', e.target.value)} />
        {errors.company && <span className="field-error-msg">{errors.company}</span>}
      </label>
      <label>
        城市
        <input value={form.city} onChange={(e) => set('city', e.target.value)} />
      </label>
      <label className={fieldClass('industry')}>
        <ReqLabel>行业</ReqLabel>
        <select value={form.industry} onChange={(e) => set('industry', e.target.value)}>
          <option value="">请选择</option>
          {meta.industries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {errors.industry && <span className="field-error-msg">{errors.industry}</span>}
      </label>
      <label>
        业务部门
        <select value={form.business_unit} onChange={(e) => set('business_unit', e.target.value)}>
          {meta.business_units.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className={`span-2 ${fieldClass('need_description')}`}>
        <ReqLabel>合作需求</ReqLabel>
        <textarea
          value={form.need_description}
          onChange={(e) => set('need_description', e.target.value)}
          rows={2}
        />
        {errors.need_description && (
          <span className="field-error-msg">{errors.need_description}</span>
        )}
      </label>
      <label className={fieldClass('phone')}>
        <ReqLabel>联系方式</ReqLabel>
        <input
          value={form.phone}
          onChange={(e) => set('phone', e.target.value)}
          placeholder="手机或座机"
        />
        {errors.phone && <span className="field-error-msg">{errors.phone}</span>}
      </label>
      <label>
        跟进情况
        <input value={form.follow_up} onChange={(e) => set('follow_up', e.target.value)} />
      </label>
    </div>
  );
}
