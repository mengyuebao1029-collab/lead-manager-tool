import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import AssignLeadModal from '../components/AssignLeadModal';
import CreateLeadModals, { type CreateMode } from '../components/CreateLeadModals';
import LeadPreviewPopover from '../components/LeadPreviewPopover';
import MultiSelectFilter from '../components/MultiSelectFilter';
import { api, type Lead } from '../api';
import { useAuth } from '../context/AuthContext';

const PAGE_SIZE = 10;

type Filters = {
  channels: string[];
  cities: string[];
  industries: string[];
  business_units: string[];
  statuses: string[];
};

const EMPTY_FILTERS: Filters = {
  channels: [],
  cities: [],
  industries: [],
  business_units: [],
  statuses: [],
};

function matchMulti(selected: string[], field: string) {
  return selected.length === 0 || selected.includes(field);
}

function statusClass(status: string) {
  if (status === '待指派') return 'status-pending';
  if (status === '终止') return 'status-terminated';
  if (status.includes('CRM')) return 'status-converted';
  return 'status-following';
}

function roleScopeLabel(role: string) {
  if (role === 'admin') return '管理员全量视域';
  if (role === 'sales_assistant') return '销售助理 · 全量视域';
  if (role === 'sales') return '销售隔离视域';
  return '线索视域';
}

function canRemindRole(role: string) {
  return role === 'admin' || role === 'sales_assistant';
}

function isRemindable(lead: Lead) {
  return lead.status === '销售跟进中';
}

export default function ListView() {
  const { user, users } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [role, setRole] = useState('');
  const [meta, setMeta] = useState<{
    channels: string[];
    cities: string[];
    industries: string[];
    business_units: string[];
    status_options: string[];
  } | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState<CreateMode>(null);
  const [hoverLead, setHoverLead] = useState<Lead | null>(null);
  const [assignLead, setAssignLead] = useState<Lead | null>(null);
  const [selectedRemind, setSelectedRemind] = useState<Set<number>>(new Set());
  const [reminding, setReminding] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    if (!user) return;
    api.leads(user.id).then((res) => {
      setLeads(res.items);
      setRole(res.role);
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    api.meta(user.id).then(setMeta);
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [user, load]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setCreateOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const filtered = useMemo(
    () =>
      leads.filter(
        (l) =>
          matchMulti(filters.channels, l.channel) &&
          matchMulti(filters.cities, l.city) &&
          matchMulti(filters.industries, l.industry) &&
          matchMulti(filters.business_units, l.business_unit) &&
          matchMulti(filters.statuses, l.status),
      ),
    [leads, filters],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  useEffect(() => {
    setSelectedRemind(new Set());
  }, [page, filters, role]);

  const pageRemindableIds = useMemo(
    () => pageItems.filter(isRemindable).map((l) => l.id),
    [pageItems],
  );

  const toggleRemindSelect = (lead: Lead) => {
    if (!isRemindable(lead)) return;
    setSelectedRemind((prev) => {
      const next = new Set(prev);
      if (next.has(lead.id)) next.delete(lead.id);
      else next.add(lead.id);
      return next;
    });
  };

  const togglePageRemindAll = () => {
    const allSelected = pageRemindableIds.every((id) => selectedRemind.has(id));
    setSelectedRemind((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        pageRemindableIds.forEach((id) => next.delete(id));
      } else {
        pageRemindableIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleBatchRemind = async () => {
    if (!user || selectedRemind.size === 0) return;
    setReminding(true);
    try {
      await api.batchRemind(user.id, [...selectedRemind]);
      alert('已在飞书提醒。');
      setSelectedRemind(new Set());
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : '一键提醒失败');
    } finally {
      setReminding(false);
    }
  };

  const openMode = (mode: CreateMode) => {
    setCreateOpen(false);
    setCreateMode(mode);
  };

  const handleAssignConfirm = async (leadId: number, assignedTo: string, ownerName: string) => {
    if (!user) return;
    await api.assignLead(user.id, leadId, assignedTo, ownerName);
    load();
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const hasActiveFilters = Object.values(filters).some((v) => v.length > 0);
  const showRemind = canRemindRole(role);

  return (
    <div className="list-view">
      <section className="table-panel">
        <div className="table-toolbar">
          <h2>全量市场线索智控池</h2>
          <span className="count-badge">
            {roleScopeLabel(role)} · 共 {filtered.length} 条
          </span>
          <div className="create-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="btn-create"
              onClick={() => setCreateOpen((v) => !v)}
              aria-expanded={createOpen}
            >
              ＋ 新建
            </button>
            {createOpen && (
              <div className="create-dropdown" role="menu">
                <button type="button" role="menuitem" onClick={() => openMode('manual')}>
                  直接录入
                </button>
                <button type="button" role="menuitem" onClick={() => openMode('ai')}>
                  AI 智能快录
                </button>
                <button type="button" role="menuitem" onClick={() => openMode('batch')}>
                  批量导入
                </button>
              </div>
            )}
          </div>
        </div>

        {meta && (
          <div className="lead-filters">
            <MultiSelectFilter
              label="获取渠道"
              options={meta.channels}
              value={filters.channels}
              onChange={(v) => setFilter('channels', v)}
            />
            <MultiSelectFilter
              label="城市"
              options={meta.cities}
              value={filters.cities}
              onChange={(v) => setFilter('cities', v)}
            />
            <MultiSelectFilter
              label="行业"
              options={meta.industries}
              value={filters.industries}
              onChange={(v) => setFilter('industries', v)}
            />
            <MultiSelectFilter
              label="业务部门"
              options={meta.business_units}
              value={filters.business_units}
              onChange={(v) => setFilter('business_units', v)}
            />
            <MultiSelectFilter
              label="转化状态"
              options={meta.status_options}
              value={filters.statuses}
              onChange={(v) => setFilter('statuses', v)}
            />
            {hasActiveFilters && (
              <button type="button" className="btn-filter-reset" onClick={resetFilters}>
                重置筛选
              </button>
            )}
          </div>
        )}

        <div className="table-wrap">
          <table className="leads-table">
            <colgroup>
              <col className="col-index" />
              <col className="col-time" />
              <col className="col-channel" />
              <col className="col-owner" />
              <col className="col-contact" />
              <col className="col-company" />
              <col className="col-city" />
              <col className="col-industry" />
              <col className="col-unit" />
              <col className="col-status" />
              <col className="col-actions" />
              {showRemind && <col className="col-remind" />}
            </colgroup>
            <thead>
              <tr>
                <th className="col-index">序号</th>
                <th className="col-time">创建时间</th>
                <th className="col-channel">获取渠道</th>
                <th className="col-owner">负责同事</th>
                <th className="col-contact">联系人</th>
                <th className="col-company">客户公司</th>
                <th className="col-city">城市</th>
                <th className="col-industry">行业</th>
                <th className="col-unit">业务部门</th>
                <th className="col-status">转化状态</th>
                <th className="col-actions">操作</th>
                {showRemind && (
                  <th className="col-batch-remind">
                    <div className="batch-remind-head">
                      <button
                        type="button"
                        className="btn-batch-remind"
                        disabled={reminding || selectedRemind.size === 0}
                        onClick={handleBatchRemind}
                      >
                        {reminding ? '发送中...' : '一键提醒'}
                      </button>
                      {pageRemindableIds.length > 0 && (
                        <label className="batch-remind-all" title="本页可提醒项全选">
                          <input
                            type="checkbox"
                            checked={
                              pageRemindableIds.length > 0 &&
                              pageRemindableIds.every((id) => selectedRemind.has(id))
                            }
                            onChange={togglePageRemindAll}
                          />
                          全选
                        </label>
                      )}
                    </div>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={showRemind ? 12 : 11} className="table-empty">
                    暂无符合条件的线索
                  </td>
                </tr>
              ) : (
                pageItems.map((lead, rowIndex) => (
                  <tr
                    key={lead.id}
                  className={lead.status.includes('CRM') ? 'row-converted' : ''}
                  >
                    <td className="col-index">{(safePage - 1) * PAGE_SIZE + rowIndex + 1}</td>
                    <td className="col-time cell-time">{lead.created_at || '—'}</td>
                    <td
                      className="col-channel cell-channel cell-channel-hover"
                      onMouseEnter={() => setHoverLead(lead)}
                      onMouseLeave={() => setHoverLead(null)}
                    >
                      {lead.channel}
                      {hoverLead?.id === lead.id && <LeadPreviewPopover lead={lead} />}
                    </td>
                    <td className="col-owner">{lead.owner_name}</td>
                    <td className="col-contact">{lead.contact_name}</td>
                    <td className="col-company">{lead.company}</td>
                    <td className="col-city">{lead.city}</td>
                    <td className="col-industry">
                      <span className={`ind-tag ind-${lead.industry}`}>{lead.industry}</span>
                    </td>
                    <td className="col-unit cell-unit" title={lead.business_unit}>
                      {lead.business_unit}
                    </td>
                    <td className="col-status">
                      <span className={statusClass(lead.status)}>{lead.status}</span>
                    </td>
                    <td className="col-actions cell-actions">
                      <Link to={`/leads/${lead.id}`} className="btn-action">
                        详情
                      </Link>
                      {role === 'sales_assistant' && lead.status === '待指派' && (
                        <button
                          type="button"
                          className="btn-action btn-action-primary"
                          onClick={() => setAssignLead(lead)}
                        >
                          指派
                        </button>
                      )}
                    </td>
                    {showRemind && (
                      <td className="col-remind-check">
                        <input
                          type="checkbox"
                          className="remind-checkbox"
                          checked={selectedRemind.has(lead.id)}
                          disabled={!isRemindable(lead)}
                          onChange={() => toggleRemindSelect(lead)}
                          aria-label={`选择提醒线索 ${lead.id}`}
                        />
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > 0 && (
          <div className="table-pagination">
            <span className="pagination-info">
              第 {safePage} / {totalPages} 页 · 本页 {pageItems.length} 条 · 每页 {PAGE_SIZE} 条
            </span>
            <div className="pagination-controls">
              <button
                type="button"
                className="btn-page"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                上一页
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (n) =>
                    n === 1 ||
                    n === totalPages ||
                    (n >= safePage - 2 && n <= safePage + 2),
                )
                .map((n, idx, arr) => {
                  const prev = arr[idx - 1];
                  const gap = prev !== undefined && n - prev > 1;
                  return (
                    <span key={n} className="pagination-num-wrap">
                      {gap && <span className="pagination-ellipsis">…</span>}
                      <button
                        type="button"
                        className={`btn-page-num${n === safePage ? ' active' : ''}`}
                        onClick={() => setPage(n)}
                      >
                        {n}
                      </button>
                    </span>
                  );
                })}
              <button
                type="button"
                className="btn-page"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                下一页
              </button>
            </div>
          </div>
        )}
      </section>

      <aside className="demo-tips">
        <strong>Demo 操作提示</strong>
        <ul>
          <li>列表默认每页 10 条，按创建时间倒序排列</li>
          <li>上方筛选支持获取渠道、城市、行业、部门、转化状态多选</li>
          <li>鼠标悬浮「获取渠道」可预览线索完整信息</li>
          <li>「详情」页可新增多条跟进记录，底部查看更新日志</li>
          <li>销售助理可指派「待指派」线索；管理员/助理可对「销售跟进中」批量一键提醒</li>
        </ul>
      </aside>

      {assignLead && (
        <AssignLeadModal
          lead={assignLead}
          users={users}
          onClose={() => setAssignLead(null)}
          onConfirm={(assignedTo, ownerName) =>
            handleAssignConfirm(assignLead.id, assignedTo, ownerName)
          }
        />
      )}

      {user && meta && (
        <CreateLeadModals
          mode={createMode}
          onClose={() => setCreateMode(null)}
          user={user}
          users={users}
          meta={meta}
          onSuccess={load}
        />
      )}
    </div>
  );
}
