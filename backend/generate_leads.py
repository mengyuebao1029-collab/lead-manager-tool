"""Generate 200 mock leads for MVP demo."""
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

from constants import (
    BUSINESS_UNITS,
    CHANNELS,
    CITIES,
    INDUSTRIES,
    TITLES,
    USERS,
)

random.seed(42)

INDUSTRY_QUOTAS = [
    ("美妆", 78),
    ("鞋服", 48),
    ("消费电子", 32),
    ("智能通讯", 24),
    ("其他行业", 18),
]

UNIT_QUOTAS = [
    ("自营物流产品营销部", 58),
    ("行业营销部", 44),
    ("供应链数智中心", 26),
    ("商流产品营销部", 20),
    ("海外仓产品营销部", 34),
    ("进出口产品营销部", 18),
]

STATUS_QUOTAS = [
    ("待指派", 28),
    ("已录入CRM（转为商机）", 38),
    ("终止", 14),
    ("销售跟进中", 120),
]

COMPANY_PREFIX = ["华", "美", "智", "云", "星", "联", "创", "优", "盛", "达"]
COMPANY_SUFFIX = ["科技", "贸易", "电子", "美妆", "服饰", "供应链", "商贸", "实业"]

NEEDS = [
    "需要华东区域B2C仓配一体化方案，月发货量约5万单",
    "寻求跨境保税仓+干线运输组合服务，覆盖日韩市场",
    "希望搭建智能仓储WMS对接，实现库存实时可视",
    "需要冷链仓配服务，覆盖一二线城市次日达",
    "寻求进出口清关+海外仓一件代发全链路方案",
    "需要商流+物流一体化解决方案，降低综合履约成本",
]

ECO_CHANNELS = ["生态引入-伙伴推荐", "生态引入-交叉销售"]


def mask_phone(phone: str) -> str:
    return phone[:3] + "****" + phone[-4:]


def gen_company() -> str:
    return (
        random.choice(COMPANY_PREFIX)
        + random.choice(COMPANY_PREFIX)
        + random.choice(COMPANY_SUFFIX)
        + "有限公司"
    )


def build_pool(quotas: list[tuple[str, int]], valid: list[str]) -> list[str]:
    pool: list[str] = []
    for name, count in quotas:
        if name not in valid:
            raise ValueError(f"Unknown value: {name}")
        pool.extend([name] * count)
    if len(pool) != 200:
        raise ValueError(f"Quotas must sum to 200, got {len(pool)}")
    random.shuffle(pool)
    return pool


def created_at_for_id(lead_id: int) -> str:
    base = datetime(2025, 6, 1, tzinfo=timezone.utc)
    return (base + timedelta(hours=lead_id * 22)).strftime("%Y-%m-%d %H:%M")


def main():
    sales_users = [u for u in USERS if u["role"] == "sales"]
    industry_pool = build_pool(INDUSTRY_QUOTAS, INDUSTRIES)
    unit_pool = build_pool(UNIT_QUOTAS, BUSINESS_UNITS)
    status_pool = build_pool(STATUS_QUOTAS, [
        "待指派",
        "销售跟进中",
        "终止",
        "已录入CRM（转为商机）",
    ])
    leads = []
    eco_count = 0

    for i in range(1, 201):
        industry = industry_pool[i - 1]
        unit = unit_pool[i - 1]
        status = status_pool[i - 1]

        if eco_count < 30 and (i <= 30 or random.random() < 0.2):
            channel = random.choice(ECO_CHANNELS)
            eco_count += 1
        else:
            channel = random.choice(CHANNELS)

        if status == "待指派":
            owner = None
            assigned = None
            owner_id = None
            owner_name = ""
        else:
            owner = next(u for u in sales_users if u["unit"] == unit)
            assigned = owner["id"]
            owner_id = owner["id"]
            owner_name = owner["name"]

        created_by = owner["id"] if owner and random.random() > 0.3 else "admin"

        phone = f"1{random.choice(['3', '5', '7', '8', '9'])}{random.randint(100000000, 999999999)}"
        fu = random.choice([
            "已初步沟通，待安排方案演示",
            "客户对仓配方案感兴趣，下周回访",
            "已发送公司介绍资料，等待反馈",
            "需求明确，正在准备报价",
            "首次接触，需进一步了解业务规模",
        ])
        created = created_at_for_id(i)
        creator_name = owner_name or "系统"

        leads.append({
            "id": i,
            "channel": channel,
            "owner_name": owner_name,
            "owner_id": owner_id,
            "contact_name": random.choice(
                ["张伟", "李娜", "王磊", "刘洋", "陈晨", "杨帆", "赵敏", "孙浩"]
            ),
            "contact_title": random.choice(TITLES),
            "company": gen_company(),
            "city": random.choice(CITIES),
            "industry": industry,
            "business_unit": unit,
            "need_description": random.choice(NEEDS),
            "phone": mask_phone(phone),
            "phone_raw": phone,
            "follow_up": fu,
            "status": status,
            "assigned_to": assigned,
            "created_by": created_by,
            "created_at": created,
            "follow_up_records": [
                {
                    "id": 1,
                    "content": fu,
                    "created_at": created,
                    "created_by": creator_name,
                }
            ],
            "activity_log": [
                {
                    "at": created,
                    "user_name": "系统",
                    "action": "线索初始化",
                    "detail": "批量生成线索数据",
                }
            ],
        })

    assert eco_count >= 30, f"Eco leads only {eco_count}"
    assert len(leads) == 200

    print("Industry:", {ind: sum(1 for l in leads if l["industry"] == ind) for ind in INDUSTRIES})
    print("Unit:", {u: sum(1 for l in leads if l["business_unit"] == u) for u in BUSINESS_UNITS})
    print("Status:", {s: sum(1 for l in leads if l["status"] == s) for s, _ in STATUS_QUOTAS})

    out = Path(__file__).parent / "data" / "leads.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        json.dump(leads, f, ensure_ascii=False, indent=2)
    print(f"Generated {len(leads)} leads, eco={eco_count}, saved to {out}")


if __name__ == "__main__":
    main()
