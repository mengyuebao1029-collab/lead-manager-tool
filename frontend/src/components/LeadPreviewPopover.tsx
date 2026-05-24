import type { Lead } from '../api';

const FIELDS: { key: keyof Lead | 'follow_up'; label: string }[] = [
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
  { key: 'follow_up', label: '跟进情况' },
];

export default function LeadPreviewPopover({
  lead,
  style,
}: {
  lead: Lead;
  style?: React.CSSProperties;
}) {
  return (
    <div className="lead-popover" style={style} role="tooltip">
      <div className="lead-popover-head">
        <strong>{lead.company}</strong>
        <span>#{lead.id}</span>
      </div>
      <dl className="lead-popover-grid">
        {FIELDS.map(({ key, label }) => (
          <div key={label} className="lead-popover-row">
            <dt>{label}</dt>
            <dd>{String(lead[key as keyof Lead] ?? '—')}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
