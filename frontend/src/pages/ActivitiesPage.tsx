import { useCallback, useEffect, useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { api, type MarketingActivity } from '../api';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/StatCard';
import { HubFilterSelect, UiField, UiInput, UiSelect, UiTextarea } from '../components/FormControls';
import { CHART_PALETTE, C_PURPLE, C_GREEN } from '../constants/colors';

function ModalActions({
  onCancel,
  onSubmit,
  submitLabel,
}: {
  onCancel: () => void;
  onSubmit: () => void;
  submitLabel: string;
}) {
  return (
    <div className="modal-actions">
      <button type="button" className="btn-ghost" onClick={onCancel}>
        取消
      </button>
      <button type="button" className="btn-primary" onClick={onSubmit}>
        {submitLabel}
      </button>
    </div>
  );
}

export default function ActivitiesPage() {
  const { user } = useAuth();
  const [data, setData] = useState<Awaited<ReturnType<typeof api.activitiesOverview>> | null>(null);
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [modal, setModal] = useState<
    | null
    | { type: 'survey'; act: MarketingActivity }
    | { type: 'retro'; act: MarketingActivity }
    | { type: 'viewRetro'; act: MarketingActivity }
    | { type: 'materials'; act: MarketingActivity }
    | { type: 'create' }
  >(null);
  const [survey, setSurvey] = useState({ rating: 5, feedback: '' });
  const [retro, setRetro] = useState({ title: '活动复盘', content: '', feishu_link: '' });
  const [materials, setMaterials] = useState({
    news_links: '',
    album_links: '',
    sop_links: '',
    docs: '',
  });
  const [newAct, setNewAct] = useState({
    name: '',
    category: '自办旗舰IP活动',
    status: '规划中',
    period: '2026-06',
    description: '',
  });

  const load = useCallback(() => {
    if (!user) return;
    api
      .activitiesOverview(user.id, {
        category: category || undefined,
        status: status || undefined,
      })
      .then(setData);
  }, [user, category, status]);

  useEffect(() => {
    load();
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [load]);

  if (!data) return <div className="loading">加载市场活动簿...</div>;

  const saveSurvey = async () => {
    if (!user || !modal || modal.type !== 'survey') return;
    await api.submitSurvey(user.id, modal.act.id, {
      ...survey,
      author: user.name,
    });
    setModal(null);
    load();
    alert('问卷已提交');
  };

  const saveRetro = async () => {
    if (!user || !modal || modal.type !== 'retro') return;
    await api.addRetrospective(user.id, modal.act.id, retro);
    setModal(null);
    load();
    alert('复盘已保存');
  };

  const saveMaterials = async () => {
    if (!user || !modal || modal.type !== 'materials') return;
    const split = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
    await api.updateMaterials(user.id, modal.act.id, {
      news_links: split(materials.news_links),
      album_links: split(materials.album_links),
      sop_links: split(materials.sop_links),
      docs: split(materials.docs),
    });
    setModal(null);
    load();
    alert('资料已归档');
  };

  const createActivity = async () => {
    if (!user || !newAct.name.trim()) {
      alert('请填写活动名称');
      return;
    }
    await api.createActivity(user.id, newAct);
    setModal(null);
    load();
    alert('活动已创建');
  };

  return (
    <div className="hub-page">
      <header className="hub-header">
        <div>
          <h1>市场活动簿</h1>
          <p>全年市场工作规划 · 五类活动 · 复盘问卷 · 资料归档</p>
        </div>
        <button type="button" className="btn-create" onClick={() => setModal({ type: 'create' })}>
          ＋ 新建活动
        </button>
      </header>

      <div className="hub-stat-row">
        <StatCard label="活动总数" value={data.summary.total} />
        <StatCard label="进行中/筹备" value={data.summary.ongoing} />
        <StatCard label="已落地/完结" value={data.summary.done} />
        <StatCard label="平均转化率" value={`${data.summary.avg_conversion}%`} />
      </div>

      <section className="hub-chart-row">
        <div className="hub-chart-card">
          <h3>五类活动数量占比</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={data.by_category}
                dataKey="value"
                nameKey="name"
                innerRadius={45}
                outerRadius={75}
                paddingAngle={2}
              >
                {data.by_category.map((_, i) => (
                  <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="hub-chart-card">
          <h3>各类活动线索产出</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.cat_leads}>
              <XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} angle={-12} textAnchor="end" height={50} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="leads" fill={C_PURPLE} name="线索" radius={[6, 6, 0, 0]} />
              <Bar dataKey="conv" fill={C_GREEN} name="转化率" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="hub-chart-card">
          <h3>月度线索产出走势</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data.trend}>
              <XAxis dataKey="period" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="leads" stroke={C_PURPLE} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="hub-filters">
        <HubFilterSelect value={category} onChange={setCategory} aria-label="活动类目">
          <option value="">全部类目</option>
          {data.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </HubFilterSelect>
        <HubFilterSelect value={status} onChange={setStatus} aria-label="活动状态">
          <option value="">全部状态</option>
          {data.statuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </HubFilterSelect>
      </section>

      <section className="activity-list">
        {data.items.map((act) => (
          <article key={act.id} className="activity-card">
            <div className="activity-card-top">
              <div>
                <span className="act-cat">{act.category}</span>
                <span className={`act-status act-status-${act.status}`}>{act.status}</span>
              </div>
              <span className="act-period">{act.period}</span>
            </div>
            <h3>{act.name}</h3>
            <p className="act-desc">{act.description}</p>
            <div className="act-metrics">
              <span>线索 {act.lead_count}</span>
              <span>转化率 {act.conversion_rate}%</span>
              <span>进度 {act.progress}%</span>
            </div>
            <div className="act-progress-bar">
              <div style={{ width: `${act.progress}%` }} />
            </div>
            {act.alternatives && act.alternatives.length > 0 && (
              <div className="act-alts">
                <strong>同类型参考（资讯台）：</strong>
                {act.alternatives.map((a) => (
                  <span key={a.id} className="alt-chip">
                    {a.title}
                  </span>
                ))}
              </div>
            )}
            <div className="act-actions">
              <button type="button" className="btn-action" onClick={() => setModal({ type: 'survey', act })}>
                填写问卷
              </button>
              <button type="button" className="btn-action" onClick={() => setModal({ type: 'retro', act })}>
                新建复盘
              </button>
              <button
                type="button"
                className="btn-action"
                onClick={() => setModal({ type: 'viewRetro', act })}
              >
                查看复盘({act.retrospectives?.length || 0})
              </button>
              <button
                type="button"
                className="btn-action"
                onClick={() => {
                  const m = act.materials ?? {
                    news_links: [] as string[],
                    album_links: [] as string[],
                    sop_links: [] as string[],
                    docs: [] as string[],
                  };
                  setMaterials({
                    news_links: (m.news_links || []).join('\n'),
                    album_links: (m.album_links || []).join('\n'),
                    sop_links: (m.sop_links || []).join('\n'),
                    docs: (m.docs || []).join('\n'),
                  });
                  setModal({ type: 'materials', act });
                }}
              >
                资料归档
              </button>
            </div>
          </article>
        ))}
      </section>

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <header className="modal-header">
              <h2>
                {modal.type === 'survey' && '活动评价问卷'}
                {modal.type === 'retro' && '新建复盘'}
                {modal.type === 'viewRetro' && '查看复盘'}
                {modal.type === 'materials' && '活动资料归档'}
                {modal.type === 'create' && '新建市场活动'}
              </h2>
              <button type="button" className="modal-close" onClick={() => setModal(null)}>
                ×
              </button>
            </header>
            <div className="modal-body">
              {modal.type !== 'create' && modal.type !== 'viewRetro' && (
                <p className="modal-subtitle">{modal.act.name}</p>
              )}
              {modal.type === 'survey' && (
                <div className="modal-form-grid">
                  <UiField label="活动评分" hint="1 为待改进，5 为非常满意">
                    <div className="ui-rating-row">
                      <div className="ui-rating-dots">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            className={survey.rating === n ? 'active' : ''}
                            onClick={() => setSurvey((s) => ({ ...s, rating: n }))}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <UiInput
                        type="number"
                        min={1}
                        max={5}
                        value={survey.rating}
                        onChange={(e) =>
                          setSurvey((s) => ({
                            ...s,
                            rating: Math.min(5, Math.max(1, +e.target.value || 1)),
                          }))
                        }
                      />
                    </div>
                  </UiField>
                  <UiField label="反馈意见" span={2}>
                    <UiTextarea
                      rich
                      rows={5}
                      placeholder="请描述活动组织、线索质量、现场体验等方面的评价…"
                      value={survey.feedback}
                      onChange={(e) => setSurvey((s) => ({ ...s, feedback: e.target.value }))}
                    />
                  </UiField>
                  <ModalActions
                    onCancel={() => setModal(null)}
                    onSubmit={saveSurvey}
                    submitLabel="提交问卷"
                  />
                </div>
              )}
              {modal.type === 'retro' && (
                <div className="modal-form-grid">
                  <UiField label="复盘标题" required>
                    <UiInput
                      value={retro.title}
                      onChange={(e) => setRetro((r) => ({ ...r, title: e.target.value }))}
                      placeholder="如：春季峰会复盘"
                    />
                  </UiField>
                  <UiField label="飞书文档链接">
                    <UiInput
                      placeholder="https://..."
                      value={retro.feishu_link}
                      onChange={(e) => setRetro((r) => ({ ...r, feishu_link: e.target.value }))}
                    />
                  </UiField>
                  <UiField label="文字复盘内容" span={2}>
                    <UiTextarea
                      rich
                      rows={6}
                      placeholder="目标达成、亮点、问题、改进计划…"
                      value={retro.content}
                      onChange={(e) => setRetro((r) => ({ ...r, content: e.target.value }))}
                    />
                  </UiField>
                  <ModalActions
                    onCancel={() => setModal(null)}
                    onSubmit={saveRetro}
                    submitLabel="保存复盘"
                  />
                </div>
              )}
              {modal.type === 'viewRetro' && (
                <>
                  <p className="modal-subtitle">{modal.act.name}</p>
                  <ul className="retro-list">
                    {(modal.act.retrospectives || []).length === 0 ? (
                      <li className="retro-empty">暂无复盘记录</li>
                    ) : (
                      modal.act.retrospectives?.map((r) => (
                        <li key={r.id}>
                          <strong>
                            {r.title} · {r.author} · {r.at}
                          </strong>
                          <p>{r.content}</p>
                          {r.feishu_link && (
                            <a href={r.feishu_link} target="_blank" rel="noreferrer">
                              打开飞书文档 →
                            </a>
                          )}
                        </li>
                      ))
                    )}
                  </ul>
                  <div className="modal-actions">
                    <button type="button" className="btn-ghost" onClick={() => setModal(null)}>
                      关闭
                    </button>
                  </div>
                </>
              )}
              {modal.type === 'materials' && (
                <div className="modal-form-grid">
                  <UiField label="新闻稿外链" hint="每行一条 URL" span={2}>
                    <UiTextarea
                      rows={3}
                      placeholder="https://..."
                      value={materials.news_links}
                      onChange={(e) => setMaterials((m) => ({ ...m, news_links: e.target.value }))}
                    />
                  </UiField>
                  <UiField label="云相册链接" hint="每行一条 URL">
                    <UiTextarea
                      rows={3}
                      placeholder="相册分享链接"
                      value={materials.album_links}
                      onChange={(e) => setMaterials((m) => ({ ...m, album_links: e.target.value }))}
                    />
                  </UiField>
                  <UiField label="SOP 流程链接" hint="每行一条 URL">
                    <UiTextarea
                      rows={3}
                      placeholder="标准作业流程文档链接"
                      value={materials.sop_links}
                      onChange={(e) => setMaterials((m) => ({ ...m, sop_links: e.target.value }))}
                    />
                  </UiField>
                  <UiField label="方案 / 物料 / 细则" hint="每行一条链接或说明" span={2}>
                    <UiTextarea
                      rich
                      rows={4}
                      placeholder="活动方案、物料清单、执行细则等"
                      value={materials.docs}
                      onChange={(e) => setMaterials((m) => ({ ...m, docs: e.target.value }))}
                    />
                  </UiField>
                  <ModalActions
                    onCancel={() => setModal(null)}
                    onSubmit={saveMaterials}
                    submitLabel="保存资料"
                  />
                </div>
              )}
              {modal.type === 'create' && (
                <div className="modal-form-grid">
                  <UiField label="活动名称" required span={2}>
                    <UiInput
                      placeholder="请输入活动名称"
                      value={newAct.name}
                      onChange={(e) => setNewAct((a) => ({ ...a, name: e.target.value }))}
                    />
                  </UiField>
                  <UiField label="活动类目">
                    <UiSelect
                      value={newAct.category}
                      onChange={(e) => setNewAct((a) => ({ ...a, category: e.target.value }))}
                    >
                      {data.categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </UiSelect>
                  </UiField>
                  <UiField label="活动状态">
                    <UiSelect
                      value={newAct.status}
                      onChange={(e) => setNewAct((a) => ({ ...a, status: e.target.value }))}
                    >
                      {data.statuses.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </UiSelect>
                  </UiField>
                  <UiField label="活动周期">
                    <UiInput
                      placeholder="如 2026-06"
                      value={newAct.period}
                      onChange={(e) => setNewAct((a) => ({ ...a, period: e.target.value }))}
                    />
                  </UiField>
                  <UiField label="活动说明" span={2}>
                    <UiTextarea
                      rows={3}
                      placeholder="活动目标、覆盖行业、预期线索规模等"
                      value={newAct.description}
                      onChange={(e) => setNewAct((a) => ({ ...a, description: e.target.value }))}
                    />
                  </UiField>
                  <ModalActions
                    onCancel={() => setModal(null)}
                    onSubmit={createActivity}
                    submitLabel="创建活动"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
