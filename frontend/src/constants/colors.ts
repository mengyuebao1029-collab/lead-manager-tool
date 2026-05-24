/** Soft UI 多巴胺配色（对齐参考仪表盘） */
export const C_PURPLE = '#7B61FF';
export const C_GREEN = '#05CD99';
export const C_BLUE = '#4DABF7';
export const C_RED = '#FF5C5C';
export const C_GRAY = '#A3AED0';
export const C_TEXT = '#2B3674';
export const C_TRACK = '#E9EDF7';

/** 圆环/饼图：紫 + 翠绿 + 天蓝 + 深灰 */
export const CHART_PALETTE = [C_PURPLE, C_GREEN, C_BLUE, C_GRAY] as const;

const INDUSTRY_COLOR_MAP: Record<string, string> = {
  美妆: C_PURPLE,
  鞋服: C_GREEN,
  消费电子: C_BLUE,
  智能通讯: C_PURPLE,
  其他行业: C_GRAY,
};

export function colorForIndustry(name: string, index: number): string {
  return INDUSTRY_COLOR_MAP[name] ?? CHART_PALETTE[index % CHART_PALETTE.length];
}

/** 进度条：紫 / 绿 / 蓝 轮换 */
export const PROGRESS_COLORS = [C_PURPLE, C_GREEN, C_BLUE, C_PURPLE] as const;
