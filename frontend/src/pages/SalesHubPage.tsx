import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/StatCard';
import { HubFilterSelect, UiField, UiInput, UiSelect, UiTextarea } from '../components/FormControls';
import { CHART_PALETTE, C_PURPLE, C_GREEN } from '../constants/colors';

export default function SalesHubPage() {
  const { user } = useAuth();
  const [data, setData] = useState<Awaited<ReturnType<typeof api.salesHubOverview>> | null>(null);
  const [unit, setUnit] = useState('');
  const [salesId, setSalesId] = useState('');
  const [yellowOnly, setYellowOnly] = useState(false);
  const [expandedUnit, setExpandedUnit] = useState<string | null>(null);
  const [sForm, setSForm] = useState({
    unit: '',
    desired_activity: '',
    problems: '',
    optimization: '',
    requests: '',
  });

  const load = useCallback(() => {
    if (!user) return;
    api
      .salesHubOverview(user.id, {
        unit: unit || undefined,
        sales_id: salesId || undefined,
        yellow_only: yellowOnly,
      })
      .then(setData);
  }, [user, unit, salesId, yellowOnly]);

  useEffect(() => {
    load();
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [load]);

  const submitSuggestion = async () => {
    if (!user) return;
    await api.createSuggestion(user.id, {
      ...sForm,
      author: user.name,
      unit: sForm.unit || unit,
    });
    setSForm({ unit: '', desired_activity: '', problems: '', optimization: '', requests: '' });
    alert('建议已提交');
    load();
  };

  if (!data) return <div className="loading">加载销售统筹站...</div>;

  const deptProfiles = expandedUnit
    ? data.profiles.filter((p) => p.unit === expandedUnit)
    : [];

  return (
    <div className="hub-page">
      <header className="hub-header">
        <div>
          <h1>销售统筹站</h1>
          <p>部门人员统筹 · 活动参与台账 · 获客成果 · 能力评估 · 黄牌管控</p>
        </div>
      </header>

      <div className="hub-stat-row">
        {data.departments.slice(0, 4).map((d) => (
          <StatCard
            key={d.unit}
            label={d.unit.slice(0, 8)}
            value={d.total_leads}
            sub={`${d.participants}人参与 · 人均${d.avg_leads}条 · 转化${d.conversion_rate}%`}
          />
        ))}
      </div>

      <section className="hub-chart-row">
        <div className="hub-chart-card">
          <h3>各部门获线索量对比</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.dept_leads_bar}>
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="leads" fill={C_PURPLE} name="线索数" radius={[6, 6, 0, 0]} />
              <Bar dataKey="conv" fill={C_GREEN} name="转化率%" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="hub-chart-card">
          <h3>各部门参与人数占比</h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={data.dept_people_pie}
                dataKey="value"
                nameKey="name"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={3}
              >
                {data.dept_people_pie.map((_, i) => (
                  <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="hub-chart-card">
          <h3>线索获取趋势</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={data.trend_line}>
              <XAxis dataKey="period" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="leads" stroke={C_PURPLE} strokeWidth={2} dot />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="hub-filters">
        <HubFilterSelect value={unit} onChange={setUnit} aria-label="筛选部门">
          <option value="">全部部门</option>
          {data.units.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </HubFilterSelect>
        <HubFilterSelect value={salesId} onChange={setSalesId} aria-label="筛选销售">
          <option value="">全部销售</option>
          {data.profiles.map((p) => (
            <option key={p.sales_id} value={p.sales_id}>
              {p.sales_name}
            </option>
          ))}
        </HubFilterSelect>
        <label className="filter-check">
          <input
            type="checkbox"
            checked={yellowOnly}
            onChange={(e) => setYellowOnly(e.target.checked)}
          />
          仅看黄牌
        </label>
      </section>

      <section className="dept-grid">
        {data.departments.map((d) => (
          <button
            key={d.unit}
            type="button"
            className={`dept-card${expandedUnit === d.unit ? ' active' : ''}`}
            onClick={() => setExpandedUnit(expandedUnit === d.unit ? null : d.unit)}
          >
            <h3>{d.unit}</h3>
            <p>参与 {d.participants} 人</p>
            <p>线索 {d.total_leads} · 转化 {d.conversion_rate}%</p>
            <span className="dept-hint">点击查看销售名单</span>
          </button>
        ))}
      </section>

      {expandedUnit && (
        <section className="table-panel">
          <h2>{expandedUnit} · 销售人员明细</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>销售</th>
                  <th>参与活动数</th>
                  <th>获线索</th>
                  <th>转化率</th>
                  <th>黄牌</th>
                  <th>综合评定</th>
                  <th>活动明细</th>
                </tr>
              </thead>
              <tbody>
                {deptProfiles.map((p) => (
                  <tr key={p.sales_id} className={p.banned ? 'row-banned' : ''}>
                    <td>
                      {p.sales_name}
                      {p.banned && <span className="badge-yellow">限制参与活动</span>}
                    </td>
                    <td>{p.activities.length}</td>
                    <td>{p.total_leads}</td>
                    <td>{p.conversion_rate}%</td>
                    <td>{p.yellow_count}</td>
                    <td>
                      <span className="rating-tag">{p.rating.level}</span>
                      <small>{p.rating.summary}</small>
                    </td>
                    <td className="cell-activities">
                      {p.activities.map((a) => (
                        <div key={a.activity_id} className="act-mini">
                          {a.activity_name.slice(0, 12)}… · 线索{a.lead_count}
                          {a.zero_lead && <em className="yellow-flag">黄牌</em>}
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="hub-suggest-panel">
        <h2>市场建议提交专区</h2>
        <p className="suggest-panel-desc">向市场部反馈活动参与体验与业务诉求，表单样式与系统录入页保持一致</p>
        <div className="suggest-form">
          <UiField label="所属部门" required>
            <UiSelect
              value={sForm.unit}
              onChange={(e) => setSForm((f) => ({ ...f, unit: e.target.value }))}
            >
              <option value="">请选择部门</option>
              {data.units.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </UiSelect>
          </UiField>
          <UiField label="意向参与的市场活动">
            <UiInput
              placeholder="如：CBE 美妆展、智链神州大会"
              value={sForm.desired_activity}
              onChange={(e) => setSForm((f) => ({ ...f, desired_activity: e.target.value }))}
            />
          </UiField>
          <UiField label="过往活动问题与不足" span={2}>
            <UiTextarea
              rich
              rows={4}
              placeholder="请描述参与过的市场活动中遇到的问题、资源缺口或流程卡点…"
              value={sForm.problems}
              onChange={(e) => setSForm((f) => ({ ...f, problems: e.target.value }))}
            />
          </UiField>
          <UiField label="优化思路" span={2}>
            <UiTextarea
              rich
              rows={4}
              placeholder="对活动组织、线索分配、现场支持等方面的改进建议…"
              value={sForm.optimization}
              onChange={(e) => setSForm((f) => ({ ...f, optimization: e.target.value }))}
            />
          </UiField>
          <UiField label="其他业务诉求" span={2}>
            <UiTextarea
              rich
              rows={4}
              placeholder="仓配、跨境、峰值履约等其他合作或资源诉求…"
              value={sForm.requests}
              onChange={(e) => setSForm((f) => ({ ...f, requests: e.target.value }))}
            />
          </UiField>
          <div className="suggest-form-actions">
            <button type="button" className="btn-primary" onClick={submitSuggestion}>
              提交建议
            </button>
          </div>
        </div>
        {data.suggestions.length > 0 && (
          <ul className="suggest-list">
            {data.suggestions.slice(0, 5).map((s) => (
              <li key={s.id}>
                <strong>{s.author}</strong> · {s.at}
                <p>{s.desired_activity || s.optimization || s.requests}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
