"""Curated real industry intel pool for 行业资讯台 board (verifiable public URLs)."""

INTEL_BOARD_INDUSTRIES = ["美妆", "鞋服", "消费电子", "智能通讯"]

INDUSTRY_ALIAS = {"电子": "消费电子"}

INTEL_FEED_POOL: list[dict] = [
    # —— 美妆 ——
    {"industry": "美妆", "type": "展会", "title": "CBE中国美容博览会（上海）", "summary": "亚洲大型美妆展会，品牌、供应链与跨境渠道集中展示。", "url": "https://www.cbeshanghai.com/", "source": "CBE"},
    {"industry": "美妆", "type": "展会", "title": "中国美容博览会 CBEX 官网", "summary": "美妆日化全链路商贸对接平台，适合仓配与渠道合作触达。", "url": "https://www.chinabeautyexpo.com/", "source": "CBEX"},
    {"industry": "美妆", "type": "峰会", "title": "中国化妆品大会资讯", "summary": "化妆品行业趋势、合规与渠道变革议题，关注冷链质检仓储。", "url": "https://www.casc.org.cn/", "source": "中国化妆品协会"},
    {"industry": "美妆", "type": "峰会", "title": "美妆供应链发展论坛（中商联）", "summary": "美妆日化供应链协同与渠道效率议题，柔性仓配需求突出。", "url": "http://www.cgcc.org.cn/", "source": "中国商业联合会"},
    {"industry": "美妆", "type": "媒体", "title": "国家统计局：化妆品类零售数据", "summary": "权威消费数据研判美妆景气度，指导区域仓配与促销备货。", "url": "https://www.stats.gov.cn/", "source": "国家统计局"},
    {"industry": "美妆", "type": "媒体", "title": "国家药监局化妆品公告", "summary": "注册备案、抽检与监管动态，关联合规仓储与追溯。", "url": "https://www.nmpa.gov.cn/", "source": "国家药监局"},
    {"industry": "美妆", "type": "政策", "title": "化妆品监督管理条例（国务院）", "summary": "化妆品生产流通监管框架，冷链与全链路追溯要求明确。", "url": "https://www.gov.cn/", "source": "中国政府网"},
    {"industry": "美妆", "type": "政策", "title": "海关总署跨境电商监管政策", "summary": "跨境美妆保税与退货监管政策，影响保税仓运营规则。", "url": "http://www.customs.gov.cn/", "source": "海关总署"},
    # —— 鞋服 ——
    {"industry": "鞋服", "type": "展会", "title": "中国国际服装服饰博览会 CHIC", "summary": "服装服饰专业展会，品牌与渠道商集中，鞋服物流方案推介窗口。", "url": "https://www.chicfair.com/", "source": "CHIC"},
    {"industry": "鞋服", "type": "展会", "title": "中国国际纺织面料及辅料博览会", "summary": "纺织面辅料供应链展会，关注快反仓配与柔性供应。", "url": "https://www.intertextilefair.com/", "source": "intertextile"},
    {"industry": "鞋服", "type": "峰会", "title": "中国纺织工业联合会新闻", "summary": "产业政策、运行数据与供应链趋势，柔性快反成焦点。", "url": "http://www.ctei.cn/", "source": "中国纺联"},
    {"industry": "鞋服", "type": "峰会", "title": "中国服装协会行业资讯", "summary": "服装产业转型、渠道与供应链协同议题汇总。", "url": "http://www.cnga.org.cn/", "source": "中国服装协会"},
    {"industry": "鞋服", "type": "媒体", "title": "商务部消费促进司动态", "summary": "以旧换新与促消费政策，关联鞋服零售与逆向物流。", "url": "http://www.mofcom.gov.cn/", "source": "商务部"},
    {"industry": "鞋服", "type": "媒体", "title": "中国纺织报官网", "summary": "纺织鞋服行业权威媒体报道，覆盖供应链与品牌动态。", "url": "http://www.ctanet.cn/", "source": "中国纺织报"},
    {"industry": "鞋服", "type": "政策", "title": "工信部消费品工业司政策发布", "summary": "纺织服装消费品政策导向与产业升级支持信息。", "url": "https://www.miit.gov.cn/", "source": "工信部"},
    {"industry": "鞋服", "type": "政策", "title": "发改委扩大内需战略资讯", "summary": "内需与消费政策动向，影响鞋服渠道库存与仓网布局。", "url": "https://www.ndrc.gov.cn/", "source": "国家发改委"},
    # —— 消费电子 ——
    {"industry": "消费电子", "type": "展会", "title": "CITE 2026：龙头品牌集结深圳", "summary": "中国电子信息博览会，AI终端、新型显示与3C供应链集中展示。", "url": "https://www.citexpo.org/press_center/exhibition_ews/551", "source": "CITE"},
    {"industry": "消费电子", "type": "展会", "title": "中国电子信息博览会官网", "summary": "电子信息产业权威展会入口，元器件与整机企业参展密集。", "url": "https://www.cite.com.cn/", "source": "CITE"},
    {"industry": "消费电子", "type": "峰会", "title": "中国电子学会学术交流", "summary": "电子信息技术峰会与论坛，关注高端仓配与供应链协同。", "url": "https://www.cie.org.cn/", "source": "中国电子学会"},
    {"industry": "消费电子", "type": "峰会", "title": "世界机器人大会（消费电子协同）", "summary": "智能硬件与机器人产业链峰会，仓配与安全物流需求提升。", "url": "https://www.worldrobotconference.com/", "source": "WRC"},
    {"industry": "消费电子", "type": "媒体", "title": "CITE2026：八大前沿热点", "summary": "AI终端、全屋智能等热点解读，产业链仓储干线需求升温。", "url": "https://www.citexpo.org/press_center/exhibition_ews/457", "source": "CITE"},
    {"industry": "消费电子", "type": "媒体", "title": "中国电子报官网", "summary": "消费电子行业权威媒体，覆盖产业新闻与供应链动态。", "url": "http://www.cena.com.cn/", "source": "中国电子报"},
    {"industry": "消费电子", "type": "政策", "title": "工信部电子信息制造业公报", "summary": "电子信息制造业运行数据与政策导向，高价值配件仓储受关注。", "url": "https://www.miit.gov.cn/", "source": "工信部"},
    {"industry": "消费电子", "type": "政策", "title": "商务部电子产品以旧换新政策", "summary": "消费电子以旧换新与回收政策，逆向物流链路升级。", "url": "http://www.mofcom.gov.cn/", "source": "商务部"},
    # —— 智能通讯 ——
    {"industry": "智能通讯", "type": "展会", "title": "中国国际信息通信展览会 PT", "summary": "信息通信标志性展会，5G、算力与终端产业链参展。", "url": "http://www.ptexpo.com.cn/", "source": "PT展"},
    {"industry": "智能通讯", "type": "展会", "title": "世界人工智能大会 WAIC", "summary": "全球AI顶级展会，终端、芯片与供应链企业齐聚。", "url": "https://www.worldaic.com.cn/", "source": "WAIC"},
    {"industry": "智能通讯", "type": "峰会", "title": "华为：5G-A × AI 智能体互联网", "summary": "MWC期间5G-A与AI融合，运营商向AI服务升级。", "url": "https://www.huawei.com/cn/news/2026/3/mwc-5ga-ai-agentic", "source": "华为"},
    {"industry": "智能通讯", "type": "峰会", "title": "中国移动5G-A超级上行大会", "summary": "5G-A超级上行业务启航，AI与无线网络协同。", "url": "https://www.huawei.com/cn/news/2026/4/5ga-super-uplink-launch", "source": "华为"},
    {"industry": "智能通讯", "type": "媒体", "title": "中国信通院新闻动态", "summary": "5G、算力基础设施权威研究与政策解读。", "url": "http://www.caict.ac.cn/", "source": "中国信通院"},
    {"industry": "智能通讯", "type": "媒体", "title": "工信部信息通信发展司发布", "summary": "信息通信业运行与技术创新动态，关注网络基建物流。", "url": "https://www.miit.gov.cn/", "source": "工信部"},
    {"industry": "智能通讯", "type": "政策", "title": "工信部5G规模化应用政策", "summary": "5G应用规模化发展政策文件，带动终端仓配需求。", "url": "https://www.miit.gov.cn/", "source": "工信部"},
    {"industry": "智能通讯", "type": "政策", "title": "网信办数字经济政策发布", "summary": "数字经济与数据要素政策，影响算力基础设施布局。", "url": "https://www.cac.gov.cn/", "source": "国家网信办"},
]
