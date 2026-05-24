const API = '/api';

function headers(userId: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'X-User-Id': userId,
  };
}

async function request<T>(path: string, userId: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { ...headers(userId), ...init?.headers },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || '请求失败');
  }
  return res.json();
}

export interface User {
  id: string;
  name: string;
  role: string;
  unit: string | null;
}

export interface FollowUpRecord {
  id: number;
  content: string;
  created_at: string;
  created_by: string;
}

export interface ActivityLogItem {
  at: string;
  user_name: string;
  action: string;
  detail: string;
}

export interface Lead {
  id: number;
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
  status: string;
  created_at?: string;
  assigned_to?: string;
  created_by?: string;
  follow_up_records?: FollowUpRecord[];
  activity_log?: ActivityLogItem[];
}

export interface DashboardData {
  total_leads: number;
  converted: number;
  conversion_rate: number;
  industry_breakdown: Record<string, number>;
  unit_matrix: Record<string, number>;
  progress: Record<string, { percent: number; count: number; status: string }>;
}

export interface NewsItem {
  id: number;
  industry: string;
  title: string;
  summary: string;
  type?: string;
  url?: string;
  source?: string;
}

export interface IntelBoardItem {
  id: number;
  industry: string;
  type: string;
  title: string;
  summary: string;
  url: string;
  source?: string;
  date: string;
}

export interface IntelBoardColumn {
  industry: string;
  items: IntelBoardItem[];
}

export interface IntelBoardResponse {
  columns: IntelBoardColumn[];
  refreshed_at: string;
  total: number;
}

export interface MarketingActivity {
  id: number;
  name: string;
  category: string;
  status: string;
  period: string;
  progress: number;
  description: string;
  lead_count: number;
  conversion_rate: number;
  alternatives?: { id: number; title: string; industry: string }[];
  materials?: {
    news_links: string[];
    album_links: string[];
    sop_links: string[];
    docs: string[];
  };
  retrospectives?: {
    id: number;
    title: string;
    content: string;
    feishu_link?: string;
    author: string;
    at: string;
  }[];
  surveys?: unknown[];
}

export interface SalesProfile {
  sales_id: string;
  sales_name: string;
  unit: string;
  activities: {
    activity_id: number;
    activity_name: string;
    lead_count: number;
    converted_count: number;
    participated_at?: string;
    zero_lead: boolean;
  }[];
  total_leads: number;
  converted: number;
  conversion_rate: number;
  yellow_count: number;
  banned: boolean;
  rating: { level: string; touch_ability: string; resource_ability: string; summary: string };
}

export const api = {
  users: () => request<User[]>('/users', 'admin'),
  meta: (userId: string) => request<{
    industries: string[];
    business_units: string[];
    channels: string[];
    cities: string[];
    status_options: string[];
  }>('/meta', userId),
  dashboard: (userId: string) => request<DashboardData>('/dashboard', userId),
  leads: (userId: string) =>
    request<{ total: number; items: Lead[]; role: string }>('/leads', userId),
  getLead: (userId: string, id: number) => request<Lead>(`/leads/${id}`, userId),
  addFollowUp: (userId: string, id: number, content: string) =>
    request<Lead>(`/leads/${id}/follow-ups`, userId, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  parse: (userId: string, text: string) =>
    request<Record<string, string>>('/leads/parse', userId, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  createLead: (userId: string, body: Record<string, unknown>) =>
    request<Lead>('/leads', userId, { method: 'POST', body: JSON.stringify(body) }),
  updateLead: (userId: string, id: number, body: Record<string, unknown>) =>
    request<Lead>(`/leads/${id}`, userId, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  assignLead: (userId: string, id: number, assigned_to: string, owner_name: string) =>
    request<Lead>(`/leads/${id}/assign`, userId, {
      method: 'POST',
      body: JSON.stringify({ assigned_to, owner_name }),
    }),
  remindLead: (userId: string, id: number) =>
    request<{ ok: boolean; message: string; notify_target: string }>(
      `/leads/${id}/remind`,
      userId,
      { method: 'POST' },
    ),
  batchRemind: (userId: string, leadIds: number[]) =>
    request<{ ok: boolean; count: number; message: string }>('/leads/batch-remind', userId, {
      method: 'POST',
      body: JSON.stringify({ lead_ids: leadIds }),
    }),
  mockCrm: (id: number) =>
    fetch(`${API}/crm/mock-sync/${id}`, { method: 'POST' }).then((r) => r.json()),
  news: () => request<NewsItem[]>('/intelligence/news', 'admin'),
  script: (newsId: number) =>
    request<{
      script: string;
      news: NewsItem;
      activity?: { id: number; name: string; category: string };
    }>('/intelligence/generate-script', 'admin', {
      method: 'POST',
      body: JSON.stringify({ news_id: newsId }),
    }),
  downloadTemplate: () => {
    window.open(`${API}/leads/import-template`, '_blank');
  },
  activitiesOverview: (userId: string, params?: { category?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.category) q.set('category', params.category);
    if (params?.status) q.set('status', params.status);
    const qs = q.toString();
    return request<{
      summary: { total: number; ongoing: number; done: number; avg_conversion: number };
      by_category: { name: string; value: number }[];
      cat_leads: { name: string; leads: number; conv: number }[];
      trend: { period: string; leads: number }[];
      progress: { name: string; progress: number; status: string }[];
      items: MarketingActivity[];
      categories: string[];
      statuses: string[];
    }>(`/marketing/activities/overview${qs ? `?${qs}` : ''}`, userId);
  },
  createActivity: (userId: string, body: Record<string, unknown>) =>
    request<MarketingActivity>('/marketing/activities', userId, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  submitSurvey: (userId: string, id: number, body: Record<string, unknown>) =>
    request(`/marketing/activities/${id}/survey`, userId, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  addRetrospective: (userId: string, id: number, body: Record<string, unknown>) =>
    request(`/marketing/activities/${id}/retrospectives`, userId, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateMaterials: (userId: string, id: number, body: Record<string, unknown>) =>
    request(`/marketing/activities/${id}/materials`, userId, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  salesHubOverview: (
    userId: string,
    params?: { unit?: string; sales_id?: string; activity_id?: number; yellow_only?: boolean },
  ) => {
    const q = new URLSearchParams();
    if (params?.unit) q.set('unit', params.unit);
    if (params?.sales_id) q.set('sales_id', params.sales_id);
    if (params?.activity_id) q.set('activity_id', String(params.activity_id));
    if (params?.yellow_only) q.set('yellow_only', 'true');
    const qs = q.toString();
    return request<{
      departments: {
        unit: string;
        participants: number;
        total_leads: number;
        avg_leads: number;
        conversion_rate: number;
      }[];
      profiles: SalesProfile[];
      participations: unknown[];
      dept_leads_bar: { name: string; leads: number; conv: number }[];
      dept_people_pie: { name: string; value: number }[];
      trend_line: { period: string; leads: number }[];
      suggestions: {
        id: number;
        author: string;
        at: string;
        desired_activity?: string;
        optimization?: string;
        requests?: string;
      }[];
      units: string[];
    }>(`/marketing/sales-hub/overview${qs ? `?${qs}` : ''}`, userId);
  },
  createSuggestion: (userId: string, body: Record<string, unknown>) =>
    request('/marketing/suggestions', userId, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  intelBoard: () =>
    request<IntelBoardResponse>('/marketing/intel/board', 'admin'),
  intelRefresh: () =>
    request<IntelBoardResponse>('/marketing/intel/refresh', 'admin', { method: 'POST' }),
  intelOverview: (industry?: string) => {
    const qs = industry ? `?industry=${encodeURIComponent(industry)}` : '';
    return request<{
      items: {
        id: number;
        industry: string;
        type: string;
        title: string;
        summary: string;
        date: string;
        heat: number;
        url: string;
        source?: string;
      }[];
      industries: string[];
      heat_bar: { name: string; expo: number; heat: number }[];
      total: number;
    }>(`/marketing/intel/overview${qs}`, 'admin');
  },
  batchImport: async (userId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${API}/leads/batch-import`, {
      method: 'POST',
      headers: { 'X-User-Id': userId },
      body: form,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || '导入失败');
    }
    return res.json() as Promise<{ imported: number }>;
  },
};
