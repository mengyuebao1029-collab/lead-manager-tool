import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Label,
} from 'recharts';
import { api, type DashboardData, type NewsItem } from '../api';
import { useAuth } from '../context/AuthContext';
import { C_PURPLE, C_GREEN, C_TRACK, PROGRESS_COLORS, colorForIndustry } from '../constants/colors';
import { DASHBOARD_INTEL_FALLBACK } from '../constants/dashboardIntelNews';

const FOCUS_INTEL_INDUSTRIES = ['美妆', '鞋服', '消费电子', '智能通讯'] as const;

function normalizeIntelIndustry(industry: string) {
  const map: Record<string, string> = {
    电子: '消费电子',
    消费电子: '消费电子',
    智能通讯: '智能通讯',
    智能通信: '智能通讯',
  };
  return map[industry] || industry;
}

function groupIntelByIndustry(news: NewsItem[]) {
  const merged = [...news, ...DASHBOARD_INTEL_FALLBACK];
  const seen = new Set<number>();
  const normalized: NewsItem[] = [];
  for (const n of merged) {
    if (seen.has(n.id)) continue;
    seen.add(n.id);
    normalized.push({ ...n, industry: normalizeIntelIndustry(n.industry) });
  }
  return FOCUS_INTEL_INDUSTRIES.map((industry) => ({
    industry,
    items: normalized.filter((n) => n.industry === industry).slice(0, 2),
  }));
}

function RingProgress({ rate }: { rate: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const offset = c - (rate / 100) * c;
  return (
    <svg width="130" height="130" className="ring-chart">
      <circle cx="65" cy="65" r={r} fill="none" stroke={C_TRACK} strokeWidth="12" />
      <circle
        cx="65"
        cy="65"
        r={r}
        fill="none"
        stroke={C_PURPLE}
        strokeWidth="12"
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 65 65)"
      />
      <text x="65" y="60" textAnchor="middle" className="ring-value">
        {rate}%
      </text>
      <text x="65" y="82" textAnchor="middle" className="ring-label">
        转化率
      </text>
    </svg>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [script, setScript] = useState('');
  const [matchedActivity, setMatchedActivity] = useState('');
  const [loadingScript, setLoadingScript] = useState(false);
  const [intelFocus, setIntelFocus] = useState(false);

  const load = useCallback(() => {
    if (!user) return;
    api.dashboard(user.id).then(setData);
  }, [user]);

  const loadNews = useCallback(() => {
    api
      .news()
      .then(setNews)
      .catch(() => setNews(DASHBOARD_INTEL_FALLBACK));
  }, []);

  useEffect(() => {
    load();
    loadNews();
    const t = setInterval(() => {
      load();
      loadNews();
    }, 5000);
    return () => clearInterval(t);
  }, [load, loadNews]);

  const closeIntel = () => {
    setIntelFocus(false);
    setScript('');
    setMatchedActivity('');
  };

  const handleScript = async (newsId: number) => {
    setIntelFocus(true);
    setLoadingScript(true);
    try {
      const res = await api.script(newsId);
      setScript(res.script);
      setMatchedActivity(
        res.activity ? `${res.activity.name}（${res.activity.category}）` : '',
      );
    } finally {
      setLoadingScript(false);
    }
  };

  const intelColumns = useMemo(() => groupIntelByIndustry(news), [news]);

  if (!data) return <div className="loading">加载看板数据...</div>;

  const pieData = Object.entries(data.industry_breakdown).map(([name, value]) => ({
    name,
    value,
  }));
  const industryTotal = pieData.reduce((s, d) => s + d.value, 0);
  const barData = Object.entries(data.unit_matrix).map(([name, value]) => ({
    name,
    count: value,
  }));

  return (
    <div className={`dashboard${intelFocus ? ' dashboard-intel-focus' : ''}`}>
      {intelFocus && (
        <button
          type="button"
          className="dashboard-dismiss"
          aria-label="关闭情报站并返回看板"
          onClick={closeIntel}
        />
      )}

      <div className="dashboard-main" onClick={intelFocus ? closeIntel : undefined}>
        <div className="dashboard-align-grid">
          <section className="kpi-row">
            <div className="kpi-card kpi-blue">
              <span className="kpi-label">总线索数</span>
              <strong className="kpi-num">{data.total_leads}</strong>
              <span className="kpi-sub">Total Leads</span>
            </div>
            <div className="kpi-card kpi-orange">
              <span className="kpi-label">有效商机数</span>
              <strong className="kpi-num kpi-num-accent">{data.converted}</strong>
              <span className="kpi-sub">Converted Opportunities</span>
            </div>
            <div className="kpi-card kpi-purple">
              <span className="kpi-label">商机转化率</span>
              <div className="kpi-ring-wrap">
                <RingProgress rate={data.conversion_rate} />
              </div>
            </div>
          </section>

          <section className="dashboard-triple-row">
          <div className="chart-card chart-card--industry">
            <h3>重点行业线索占比</h3>
            <div className="chart-fill">
            <ResponsiveContainer width="100%" height={196}>
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="46%"
                  innerRadius={52}
                  outerRadius={72}
                  paddingAngle={4}
                  stroke="#fff"
                  strokeWidth={2}
                >
                  {pieData.map((entry, i) => (
                    <Cell key={entry.name} fill={colorForIndustry(entry.name, i)} />
                  ))}
                  <Label
                    position="center"
                    content={({ viewBox }) => {
                      if (!viewBox || !('cx' in viewBox)) return null;
                      const { cx, cy } = viewBox as { cx: number; cy: number };
                      return (
                        <g>
                          <text x={cx} y={cy - 6} textAnchor="middle" className="donut-center-num">
                            {industryTotal}
                          </text>
                          <text x={cx} y={cy + 14} textAnchor="middle" className="donut-center-label">
                            线索总量
                          </text>
                        </g>
                      );
                    }}
                  />
                </Pie>
                <Tooltip
                  formatter={(v, _n, p) => {
                    const n = Number(v) || 0;
                    return [
                      `${n} 条 (${industryTotal ? ((n / industryTotal) * 100).toFixed(1) : 0}%)`,
                      p?.payload?.name,
                    ];
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            </div>
            <div className="donut-legend">
              {pieData.map((d, i) => (
                <span key={d.name} className="legend-item">
                  <i style={{ background: colorForIndustry(d.name, i) }} />
                  {d.name} {industryTotal ? Math.round((d.value / industryTotal) * 100) : 0}%
                </span>
              ))}
            </div>
          </div>
          <div className="chart-card chart-card--matrix">
            <h3>业务线线索矩阵</h3>
            <div className="chart-fill chart-fill--stretch chart-fill--matrix">
            <ResponsiveContainer width="100%" height={232}>
              <BarChart data={barData} margin={{ bottom: 0, left: 32, right: 12, top: 8 }}>
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 9 }}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={50}
                  tickMargin={6}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => [v, '线索数']} labelFormatter={(label) => label} />
                <Bar dataKey="count" radius={[10, 10, 0, 0]}>
                  {barData.map((_, i) => (
                    <Cell key={i} fill={i % 2 === 0 ? C_GREEN : C_PURPLE} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            </div>
          </div>

          <div className="panel progress-panel progress-panel--compact">
            <div className="progress-panel-head">
              <h3>2026 年度规划执行进度</h3>
              <Link to="/activities" className="btn-progress-more">
                更多
              </Link>
            </div>
            <div className="progress-body">
              {Object.entries(data.progress).map(([title, p], i) => (
                <div key={title} className="progress-item">
                  <div className="progress-head">
                    <strong>{title}</strong>
                    <span className="progress-pct">{p.percent}% · {p.count}条线索</span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.max(p.percent, 4)}%`,
                        background: PROGRESS_COLORS[i % PROGRESS_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          </section>
        </div>

        <section className="dashboard-intel-row">
          <div
            className={`panel intel-panel${intelFocus ? ' intel-panel-expanded' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="intel-panel-head">
              <h3>AI 行业情报站</h3>
              {intelFocus && (
                <button type="button" className="btn-intel-close" onClick={closeIntel}>
                  收起
                </button>
              )}
            </div>
            {intelFocus && (
              <p className="intel-focus-hint">点击看板其他区域可恢复原始布局</p>
            )}
            <div className="intel-columns-grid">
              {intelColumns.map((col) => (
                <div key={col.industry} className="intel-column">
                  <h4 className="intel-column-title">{col.industry}</h4>
                  <div className="intel-column-items">
                    {col.items.length === 0 ? (
                      <p className="intel-column-empty">暂无资讯</p>
                    ) : (
                      col.items.map((n) => (
                        <article key={n.id} className="news-card intel-hot-card">
                          {n.type && <span className="news-type-tag">{n.type}</span>}
                          <h4>
                            {n.url ? (
                              <a href={n.url} target="_blank" rel="noreferrer">
                                {n.title}
                              </a>
                            ) : (
                              n.title
                            )}
                          </h4>
                          <p>{n.summary}</p>
                          <button
                            type="button"
                            className="btn-script btn-script-sm"
                            disabled={loadingScript}
                            onClick={() => handleScript(n.id)}
                          >
                            一键生成破冰话术
                          </button>
                        </article>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
            <footer className="intel-panel-footer">
              <Link to="/intel" className="btn-intel-more">
                获取更多行业资讯 →
              </Link>
            </footer>
            {script && (
              <div className="script-box">
                <div className="script-head">
                  <div>
                    <strong>智能话术赋能</strong>
                    {matchedActivity && (
                      <span className="script-match">已匹配活动：{matchedActivity}</span>
                    )}
                  </div>
                  <div className="script-actions">
                    <button type="button" onClick={() => navigator.clipboard.writeText(script)}>
                      一键复制
                    </button>
                    <button type="button" className="btn-ghost-sm" onClick={closeIntel}>
                      关闭
                    </button>
                  </div>
                </div>
                <pre>{script}</pre>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
