"""Generate marketing activities, participations, intel news from leads."""
import json
import random
from datetime import datetime, timezone
from pathlib import Path

from constants import (
    ACTIVITY_CATEGORIES,
    ACTIVITY_STATUSES,
    BUSINESS_UNITS,
    CHANNELS,
    INTEL_INDUSTRIES,
    INDUSTRY_ALIAS,
    USERS,
)
from intel_news_data import REAL_INTEL_NEWS

random.seed(2026)

DATA_DIR = Path(__file__).parent / "data"


def load_leads():
    with open(DATA_DIR / "leads.json", encoding="utf-8") as f:
        return json.load(f)


def main():
    leads = load_leads()
    sales = [u for u in USERS if u["role"] == "sales"]

    activities = []
    participations = []
    act_id = 1
    part_id = 1

    templates = [
        ("智链神州大会2026", "自办旗舰IP活动", "旗舰活动-智链神州大会", 85),
        ("生态伙伴大会春季场", "自办旗舰IP活动", "生态伙伴大会", 72),
        ("CBE美妆展上海站", "行业专业展会", "行业展会-CBE美妆展", 68),
        ("CITE消费电子展", "行业专业展会", "行业展会-CITE电子展", 55),
        ("WAIC人工智能大会", "行业交流峰会", "行业展会-WAIC世界人工智能大会", 48),
        ("跨境物流行业峰会", "行业交流峰会", "生态势能-行业协会联动", 42),
        ("中国供应链博览会", "外部参会活动", "生态势能-创新中心到访", 38),
        ("智慧物流白皮书发布", "自办旗舰IP活动", "知识资产-白皮书下载", 35),
        ("标杆案例集路演", "外部参会活动", "知识资产-标杆案例集", 30),
        ("AAAA物流企业评级申报", "奖项资质申报", "生态引入-伙伴推荐", 28),
        ("伙伴交叉销售沙龙", "行业交流峰会", "生态引入-交叉销售", 40),
        ("美妆品牌私享会", "自办旗舰IP活动", "生态引入-伙伴推荐", 45),
        ("鞋服快反供应链论坛", "行业交流峰会", "生态势能-行业协会联动", 36),
        ("3C出海物流闭门会", "外部参会活动", "行业展会-CITE电子展", 32),
        ("通信设备仓配研讨会", "行业专业展会", "行业展会-WAIC世界人工智能大会", 26),
        ("进出口通关合规论坛", "外部参会活动", "生态引入-交叉销售", 24),
        ("海外仓运营公开课", "自办旗舰IP活动", "知识资产-白皮书下载", 22),
        ("商流一体化方案发布会", "自办旗舰IP活动", "旗舰活动-智链神州大会", 50),
        ("行业营销部客户日", "自办旗舰IP活动", "生态伙伴大会", 44),
        ("供应链数智化峰会", "行业交流峰会", "生态势能-创新中心到访", 38),
    ]

    months = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"]

    for i, (name, cat, channel_key, progress) in enumerate(templates):
        status = ACTIVITY_STATUSES[min(4, i % 5)]
        if progress >= 80:
            status = "已完结"
        elif progress >= 50:
            status = "进行中"
        elif progress >= 30:
            status = "筹备中"
        month = months[i % len(months)]
        activities.append(
            {
                "id": act_id,
                "name": name,
                "category": cat,
                "status": status,
                "period": month,
                "channel_key": channel_key,
                "progress": progress,
                "description": f"{name}——{cat}，覆盖重点行业客户触达与线索沉淀。",
                "materials": {
                    "news_links": [],
                    "album_links": [],
                    "sop_links": [],
                    "docs": [],
                },
                "retrospectives": [],
                "surveys": [],
            }
        )
        act_id += 1

    channel_to_activity = {a["channel_key"]: a["id"] for a in activities}
    for a in activities:
        alts = [
            x
            for x in activities
            if x["category"] == a["category"] and x["id"] != a["id"]
        ][:2]
        a["alternative_ids"] = [x["id"] for x in alts]

    lead_activity_map = {}
    for lead in leads:
        aid = channel_to_activity.get(lead.get("channel"))
        if not aid:
            aid = random.choice(activities)["id"]
        lead_activity_map[lead["id"]] = aid

    for act in activities:
        act_leads = [l for l in leads if lead_activity_map.get(l["id"]) == act["id"]]
        converted = sum(1 for l in act_leads if l.get("status") == "已录入CRM（转为商机）")
        act["lead_count"] = len(act_leads)
        act["conversion_rate"] = round(converted / len(act_leads) * 100, 1) if act_leads else 0
        act["lead_ids"] = [l["id"] for l in act_leads]

        unit_sales = {}
        for s in sales:
            unit_sales.setdefault(s["unit"], []).append(s)

        for unit, team in unit_sales.items():
            for s in random.sample(team, min(len(team), random.randint(1, len(team)))):
                s_leads = [
                    l
                    for l in act_leads
                    if l.get("owner_id") == s["id"] or l.get("assigned_to") == s["id"]
                ]
                if random.random() < 0.35 and not s_leads:
                    s_leads = []
                elif not s_leads and act_leads:
                    s_leads = random.sample(act_leads, min(2, len(act_leads)))

                conv = sum(1 for l in s_leads if l.get("status") == "已录入CRM（转为商机）")
                participations.append(
                    {
                        "id": part_id,
                        "activity_id": act["id"],
                        "activity_name": act["name"],
                        "sales_id": s["id"],
                        "sales_name": s["name"],
                        "unit": unit,
                        "lead_count": len(s_leads),
                        "converted_count": conv,
                        "lead_ids": [l["id"] for l in s_leads],
                        "participated_at": act["period"] + "-15",
                    }
                )
                part_id += 1

    yellow_cards = {}
    for p in participations:
        if p["lead_count"] == 0:
            yellow_cards[p["sales_id"]] = yellow_cards.get(p["sales_id"], 0) + 1

    for p in participations:
        p["yellow_count"] = yellow_cards.get(p["sales_id"], 0)
        p["banned"] = p["yellow_count"] >= 3

    intel_news = []
    for news_id, item in enumerate(REAL_INTEL_NEWS, start=1):
        intel_news.append(
            {
                "id": news_id,
                "industry": item["industry"],
                "type": item["type"],
                "title": item["title"],
                "summary": item["summary"],
                "url": item["url"],
                "source": item["source"],
                "activity_hint": item.get("activity_hint", ""),
                "date": f"2026-0{(news_id % 5) + 1}-{(news_id % 20) + 5:02d}",
                "heat": random.randint(72, 98),
            }
        )

    out = {
        "activities": activities,
        "participations": participations,
        "suggestions": [],
        "intel_news": intel_news,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }
    for a in activities:
        del a["lead_ids"]

    path = DATA_DIR / "marketing.json"
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(f"Saved {len(activities)} activities, {len(participations)} participations, {len(intel_news)} news -> {path}")


if __name__ == "__main__":
    main()
