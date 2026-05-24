import type { NewsItem } from '../api';

/** 看板四列资讯兜底（后端未更新时仍可展示） */
export const DASHBOARD_INTEL_FALLBACK: NewsItem[] = [
  {
    id: 101,
    industry: '美妆',
    type: '展会',
    title: 'CBE中国美容博览会（上海）官网',
    summary: '亚洲最大美容展会之一，集中展示美妆品牌、供应链与跨境渠道资源，适合对接品牌方与仓配需求。',
    url: 'https://www.cbeshanghai.com/',
    source: 'CBE中国美容博览会',
  },
  {
    id: 102,
    industry: '美妆',
    type: '媒体',
    title: '国家统计局：化妆品类消费品零售数据',
    summary: '权威统计数据可研判美妆消费景气度，为区域仓配与促销备货提供参考。',
    url: 'https://www.stats.gov.cn/',
    source: '国家统计局',
  },
  {
    id: 103,
    industry: '鞋服',
    type: '展会',
    title: '中国国际服装服饰博览会 CHIC',
    summary: '服装服饰行业大型专业展会，品牌方与渠道商集中，适合鞋服物流方案推介。',
    url: 'https://www.chicfair.com/',
    source: 'CHIC服装展',
  },
  {
    id: 104,
    industry: '鞋服',
    type: '峰会',
    title: '中国纺织工业联合会新闻中心',
    summary: '纺织鞋服产业政策、行业运行与供应链趋势发布，关注柔性供应链与快反仓配。',
    url: 'http://www.ctei.cn/',
    source: '中国纺织工业联合会',
  },
  {
    id: 7,
    industry: '消费电子',
    type: '展会',
    title: 'CITE 2026：TCL、海信、海尔等龙头集结亮相',
    summary:
      '第十四届中国电子信息博览会在深圳举办，AI电视、折叠笔电、裸眼3D显示等热点集中展示，消费电子仓配与峰值履约需求突出。',
    url: 'https://www.citexpo.org/press_center/exhibition_ews/551',
    source: 'CITE中国电子信息博览会',
  },
  {
    id: 8,
    industry: '消费电子',
    type: '媒体',
    title: 'CITE2026：八大前沿热点引爆电子信息产业新机遇',
    summary: 'AI终端、新型显示、全屋智能等方向成为展会焦点，产业链对高价值仓储与干线协同需求持续升温。',
    url: 'https://www.citexpo.org/press_center/exhibition_ews/457',
    source: 'CITE中国电子信息博览会',
  },
  {
    id: 9,
    industry: '智能通讯',
    type: '峰会',
    title: '华为：5G-A × AI，加速迈入智能体互联网时代',
    summary:
      'MWC 2026 期间华为提出 5G-A 与 AI 深度融合，运营商向 AI 服务升级，智能体互联网带来万亿级产业空间。',
    url: 'https://www.huawei.com/cn/news/2026/3/mwc-5ga-ai-agentic',
    source: '华为',
  },
  {
    id: 10,
    industry: '智能通讯',
    type: '媒体',
    title: '中国移动 5G-A 超级上行启航，智赋 AI 产业',
    summary: '5G-A 超级上行峰值可达 1Gbps，已在多地规模试点，AI 与无线网络协同对仓配时效提出更高要求。',
    url: 'https://www.huawei.com/cn/news/2026/4/5ga-super-uplink-launch',
    source: '华为',
  },
];
