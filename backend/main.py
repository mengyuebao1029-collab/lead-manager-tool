"""FastAPI backend for Marketing Lead Intelligence MVP."""
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

import csv
import io

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel

from constants import (
    BUSINESS_UNITS,
    CHANNELS,
    CITIES,
    INDUSTRIES,
    PROGRESS_CATEGORIES,
    STATUS_OPTIONS,
    USERS,
)
from marketing import bind_leads, load_marketing, router as marketing_router

app = FastAPI(title="科捷营销线索智能管理系统 MVP")
app.include_router(marketing_router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_FILE = Path(__file__).parent / "data" / "leads.json"
leads_store: list[dict] = []


def now_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")


LEGACY_CREATED_AT = "2026-01-15 09:00"


def infer_created_at(lead: dict) -> str:
    ca = lead.get("created_at")
    if ca and ca != LEGACY_CREATED_AT:
        return ca
    lid = int(lead.get("id") or 1)
    base = datetime(2025, 6, 1, tzinfo=timezone.utc)
    return (base + timedelta(hours=lid * 22)).strftime("%Y-%m-%d %H:%M")


def lead_sort_key(lead: dict) -> tuple:
    return (infer_created_at(lead), int(lead.get("id") or 0))


def normalize_lead(lead: dict) -> dict:
    if "follow_up_records" not in lead or not lead["follow_up_records"]:
        text = lead.get("follow_up") or "新录入线索，待首次跟进"
        lead["follow_up_records"] = [
            {
                "id": 1,
                "content": text,
                "created_at": "2026-01-15 09:00",
                "created_by": lead.get("owner_name", "系统"),
            }
        ]
    if "activity_log" not in lead or not lead["activity_log"]:
        lead["activity_log"] = [
            {
                "at": "2026-01-15 09:00",
                "user_name": "系统",
                "action": "线索初始化",
                "detail": "历史数据载入",
            }
        ]
    lead["created_at"] = infer_created_at(lead)
    return lead


def append_activity(lead: dict, user: dict, action: str, detail: str):
    lead.setdefault("activity_log", []).insert(
        0,
        {"at": now_str(), "user_name": user["name"], "action": action, "detail": detail},
    )


def sync_follow_up_field(lead: dict):
    records = lead.get("follow_up_records") or []
    if records:
        lead["follow_up"] = records[-1]["content"]


def load_leads():
    global leads_store
    if DATA_FILE.exists():
        with open(DATA_FILE, encoding="utf-8") as f:
            raw = json.load(f)
        needs_save = any(
            "created_at" not in l or l.get("created_at") == LEGACY_CREATED_AT for l in raw
        )
        leads_store = [normalize_lead(l) for l in raw]
        if needs_save:
            save_leads()
    return leads_store


def save_leads():
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(leads_store, f, ensure_ascii=False, indent=2)


def get_user(user_id: Optional[str]):
    if not user_id:
        return None
    return next((u for u in USERS if u["id"] == user_id), None)


def resolve_status_from_owner(owner_name: Optional[str]) -> str:
    return "待指派" if not (owner_name or "").strip() else "销售跟进中"


def validate_required_fields(
    channel: str,
    contact_name: str,
    company: str,
    industry: str,
    need_description: str,
    phone: str,
):
    checks = [
        (channel, "获取渠道"),
        (contact_name, "联系人"),
        (company, "客户公司"),
        (industry, "行业"),
        (need_description, "合作需求"),
        (phone, "联系方式"),
    ]
    missing = [label for val, label in checks if not (val or "").strip()]
    if missing:
        raise HTTPException(400, f"请填写必填项：{'、'.join(missing)}")


def validate_status_transition(old: str, new: str):
    if new == "待指派" and old != "待指派":
        raise HTTPException(400, "销售跟进中的线索不能改回待指派")
    if new not in STATUS_OPTIONS:
        raise HTTPException(400, f"无效的转化状态：{new}")


def filter_leads_for_user(user: dict) -> list[dict]:
    role = user["role"]
    if role == "admin":
        return leads_store
    if role == "sales_assistant":
        return leads_store
    if role == "sales":
        return [
            l
            for l in leads_store
            if l.get("assigned_to") == user["id"] and l.get("status") != "待指派"
        ]
    return []


def mask_phone(phone: str) -> str:
    digits = re.sub(r"\D", "", phone)
    if len(digits) >= 11:
        return digits[:3] + "****" + digits[-4:]
    return phone[:2] + "****" if len(phone) > 4 else "****"


class ParseRequest(BaseModel):
    text: str


class LeadCreate(BaseModel):
    channel: str
    owner_name: str
    owner_id: Optional[str] = None
    contact_name: str
    contact_title: str
    company: str
    city: str
    industry: str
    business_unit: str
    need_description: str
    phone: str
    follow_up: str = "新录入线索，待首次跟进"
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    created_by: Optional[str] = None


class LeadUpdate(BaseModel):
    follow_up: Optional[str] = None
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    owner_name: Optional[str] = None


class AssignRequest(BaseModel):
    assigned_to: str
    owner_name: str


class FollowUpCreate(BaseModel):
    content: str


class BatchRemindRequest(BaseModel):
    lead_ids: list[int]


def can_use_remind(user: dict) -> bool:
    return user.get("role") in ("admin", "sales_assistant")


def can_remind_lead(lead: dict) -> bool:
    return lead.get("status") == "销售跟进中"


def _remind_lead(lead: dict, user: dict) -> dict:
    if not can_remind_lead(lead):
        raise HTTPException(400, "仅「销售跟进中」状态的线索可发送提醒")
    target = lead.get("owner_name") or "负责销售"
    detail = f"已向 {target} 发送跟进提醒（线索 #{lead['id']} {lead['company']}）"
    append_activity(lead, user, "跟进提醒", detail)
    return {
        "ok": True,
        "lead_id": lead["id"],
        "notify_target": target,
        "message": "已在飞书提醒。",
    }


IMPORT_HEADERS = [
    "获取渠道",
    "负责同事",
    "联系人",
    "职务",
    "客户公司",
    "城市",
    "行业",
    "业务部门",
    "合作需求",
    "联系方式",
    "跟进情况",
]


@app.on_event("startup")
def startup():
    load_leads()
    mpath = Path(__file__).parent / "data" / "marketing.json"
    if not mpath.exists():
        import generate_marketing_data

        generate_marketing_data.main()
    load_marketing()
    bind_leads(leads_store)
    from marketing import _ensure_intel_board, start_intel_midnight_scheduler

    _ensure_intel_board()
    start_intel_midnight_scheduler()


@app.get("/api/users")
def list_users():
    return [{"id": u["id"], "name": u["name"], "role": u["role"], "unit": u.get("unit")} for u in USERS]


@app.get("/api/meta")
def meta():
    return {
        "industries": INDUSTRIES,
        "business_units": BUSINESS_UNITS,
        "channels": CHANNELS,
        "cities": CITIES,
        "status_options": STATUS_OPTIONS,
        "progress_categories": list(PROGRESS_CATEGORIES.keys()),
    }


@app.get("/api/leads")
def get_leads(x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")
    items = filter_leads_for_user(user)
    items = sorted(items, key=lead_sort_key, reverse=True)
    return {"total": len(items), "items": items, "role": user["role"]}


def _get_lead_if_visible(lead_id: int, user: dict) -> dict:
    lead = next((l for l in leads_store if l["id"] == lead_id), None)
    if not lead:
        raise HTTPException(404, "线索不存在")
    visible = filter_leads_for_user(user)
    if not any(l["id"] == lead_id for l in visible):
        raise HTTPException(403, "无权查看此线索")
    return lead


@app.get("/api/leads/{lead_id}")
def get_lead(lead_id: int, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")
    return _get_lead_if_visible(lead_id, user)


@app.get("/api/dashboard")
def dashboard(x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")
    items = filter_leads_for_user(user) if user["role"] != "admin" else leads_store
    # Admin dashboard uses full pool per spec
    pool = leads_store if user["role"] == "admin" else items

    total = len(pool)
    converted = sum(1 for l in pool if l["status"] == "已录入CRM（转为商机）")
    rate = round(converted / total * 100, 1) if total else 0

    industry_counts = {ind: 0 for ind in INDUSTRIES}
    for l in pool:
        ind = l.get("industry", "其他行业")
        industry_counts[ind] = industry_counts.get(ind, 0) + 1

    unit_counts = {u: 0 for u in BUSINESS_UNITS}
    for l in pool:
        bu = l.get("business_unit")
        if bu in unit_counts:
            unit_counts[bu] += 1

    progress = {}
    for cat, channels in PROGRESS_CATEGORIES.items():
        matched = [l for l in pool if l["channel"] in channels]
        total_cat = len(matched)
        if not matched:
            progress[cat] = {"percent": 0, "count": 0, "status": "筹备中"}
            continue
        converted_cat = sum(1 for l in matched if l["status"] == "已录入CRM（转为商机）")
        pct = round(converted_cat / total_cat * 100)
        if pct >= 70:
            status = "已复盘"
        elif pct >= 30:
            status = "执行中"
        else:
            status = "筹备中"
        progress[cat] = {"percent": pct, "count": total_cat, "status": status}

    return {
        "total_leads": total,
        "converted": converted,
        "conversion_rate": rate,
        "industry_breakdown": industry_counts,
        "unit_matrix": unit_counts,
        "progress": progress,
    }


@app.post("/api/leads/parse")
def parse_lead_text(req: ParseRequest, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")
    text = req.text.strip()
    if not text:
        raise HTTPException(400, "请输入待解析文本")

    # Mock AI semantic parsing
    company_match = re.search(r"([\u4e00-\u9fa5]{2,12}(?:科技|贸易|电子|美妆|服饰|供应链|商贸|实业|集团|有限公司))", text)
    phone_match = re.search(r"1[3-9]\d{9}", text)
    name_match = re.search(r"([\u4e00-\u9fa5]{2,4})(?:总|经理|总监|负责人)", text)

    industry = "其他行业"
    for ind in ["美妆", "鞋服", "消费电子", "智能通讯"]:
        if ind in text:
            industry = ind
            break

    unit = "行业营销部"
    if "跨境" in text or "海外" in text:
        unit = "海外仓产品营销部"
    elif "进出口" in text or "清关" in text:
        unit = "进出口产品营销部"
    elif "供应链" in text or "WMS" in text:
        unit = "供应链数智中心"
    elif "商流" in text:
        unit = "商流产品营销部"
    elif "仓配" in text or "自营" in text:
        unit = "自营物流产品营销部"

    city = "上海"
    for c in ["北京", "上海", "广州", "深圳", "杭州", "成都", "武汉", "南京"]:
        if c in text:
            city = c
            break

    return {
        "company": company_match.group(1) if company_match else "待确认客户公司",
        "contact_name": name_match.group(1) if name_match else "待确认",
        "contact_title": "业务负责人",
        "city": city,
        "industry": industry,
        "business_unit": unit,
        "need_description": text[:120] + ("..." if len(text) > 120 else ""),
        "phone": mask_phone(phone_match.group()) if phone_match else "138****0000",
        "channel": "生态引入-伙伴推荐" if "推荐" in text else "旗舰活动-智链神州大会",
        "owner_name": user["name"] if user["role"] == "sales" else "待分配",
    }


@app.post("/api/leads")
def create_lead(body: LeadCreate, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")

    validate_required_fields(
        body.channel,
        body.contact_name,
        body.company,
        body.industry,
        body.need_description,
        body.phone,
    )

    owner_name = (body.owner_name or "").strip()
    status = resolve_status_from_owner(owner_name)
    if user["role"] == "sales" and not owner_name:
        owner_name = user["name"]
        status = "销售跟进中"

    new_id = max((l["id"] for l in leads_store), default=0) + 1
    if status == "待指派":
        assigned = None
        owner_id = None
    else:
        assigned = body.assigned_to or (
            user["id"] if user["role"] == "sales" else body.owner_id
        )
        owner_id = assigned

    lead = normalize_lead(
        {
            "id": new_id,
            "channel": body.channel.strip(),
            "owner_name": owner_name,
            "owner_id": owner_id,
            "contact_name": body.contact_name.strip(),
            "contact_title": body.contact_title,
            "company": body.company.strip(),
            "city": body.city,
            "industry": body.industry,
            "business_unit": body.business_unit,
            "need_description": body.need_description.strip(),
            "phone": mask_phone(body.phone.strip()),
            "follow_up": body.follow_up,
            "status": status,
            "assigned_to": assigned,
            "created_by": body.created_by or user["id"],
            "created_at": now_str(),
            "follow_up_records": [
                {
                    "id": 1,
                    "content": body.follow_up,
                    "created_at": now_str(),
                    "created_by": user["name"],
                }
            ],
            "activity_log": [],
        }
    )
    append_activity(lead, user, "创建线索", f"新建线索：{body.company}")
    leads_store.append(lead)
    save_leads()
    return lead


@app.patch("/api/leads/{lead_id}")
def update_lead(lead_id: int, body: LeadUpdate, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")
    lead = next((l for l in leads_store if l["id"] == lead_id), None)
    if not lead:
        raise HTTPException(404, "线索不存在")
    visible = filter_leads_for_user(user)
    if not any(l["id"] == lead_id for l in visible):
        raise HTTPException(403, "无权操作此线索")

    changes = body.model_dump(exclude_none=True)
    if "status" in changes:
        new_status = changes["status"]
        if new_status != "终止":
            raise HTTPException(400, "详情页仅可将转化状态修改为「终止」")
        validate_status_transition(lead.get("status", ""), new_status)
    for k, v in changes.items():
        if k == "follow_up":
            continue
        if k == "status":
            old = lead.get("status")
            if old != v:
                lead["status"] = v
                append_activity(lead, user, "转化状态变更", f"{old} → {v}")
            continue
        old = lead.get(k)
        if old != v:
            lead[k] = v
            append_activity(lead, user, "字段更新", f"{k}: {old} → {v}")
    if "follow_up" in changes:
        lead["follow_up"] = changes["follow_up"]
        append_activity(lead, user, "更新跟进摘要", changes["follow_up"])
    save_leads()
    return lead


@app.post("/api/leads/{lead_id}/follow-ups")
def add_follow_up(lead_id: int, body: FollowUpCreate, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")
    lead = _get_lead_if_visible(lead_id, user)
    content = body.content.strip()
    if not content:
        raise HTTPException(400, "跟进内容不能为空")
    records = lead.setdefault("follow_up_records", [])
    next_id = max((r["id"] for r in records), default=0) + 1
    records.append(
        {
            "id": next_id,
            "content": content,
            "created_at": now_str(),
            "created_by": user["name"],
        }
    )
    sync_follow_up_field(lead)
    append_activity(lead, user, "新增跟进", content)
    save_leads()
    return lead


@app.post("/api/leads/{lead_id}/remind")
def remind_lead(lead_id: int, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")
    if not can_use_remind(user):
        raise HTTPException(403, "仅管理员/销售助理可发送线索提醒")
    lead = _get_lead_if_visible(lead_id, user)
    result = _remind_lead(lead, user)
    save_leads()
    return result


@app.post("/api/leads/batch-remind")
def batch_remind_leads(body: BatchRemindRequest, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")
    if not can_use_remind(user):
        raise HTTPException(403, "仅管理员/销售助理可一键提醒")
    if not body.lead_ids:
        raise HTTPException(400, "请先勾选需要提醒的线索")
    visible_ids = {l["id"] for l in filter_leads_for_user(user)}
    results = []
    for lid in body.lead_ids:
        if lid not in visible_ids:
            continue
        lead = next((l for l in leads_store if l["id"] == lid), None)
        if not lead:
            continue
        try:
            results.append(_remind_lead(lead, user))
        except HTTPException:
            continue
    if not results:
        raise HTTPException(400, "没有可提醒的线索（需为销售跟进中状态）")
    save_leads()
    return {
        "ok": True,
        "count": len(results),
        "items": results,
        "message": "已在飞书提醒。",
    }


@app.post("/api/leads/{lead_id}/assign")
def assign_lead(lead_id: int, body: AssignRequest, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user or user["role"] != "sales_assistant":
        raise HTTPException(403, "仅销售助理可指派线索")
    lead = next((l for l in leads_store if l["id"] == lead_id), None)
    if not lead:
        raise HTTPException(404, "线索不存在")
    if lead.get("status") != "待指派":
        raise HTTPException(400, "仅「待指派」状态的线索可分配")
    lead["assigned_to"] = body.assigned_to
    lead["owner_name"] = body.owner_name
    lead["owner_id"] = body.assigned_to
    lead["status"] = "销售跟进中"
    append_activity(lead, user, "线索指派", f"指派给 {body.owner_name}，状态转为销售跟进中")
    save_leads()
    return lead


@app.get("/api/leads/import-template")
def download_import_template():
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(IMPORT_HEADERS)
    writer.writerow(
        [
            "生态引入-伙伴推荐",
            "示例销售",
            "张总",
            "业务负责人",
            "上海云创科技有限公司",
            "上海",
            "美妆",
            "行业营销部",
            "华东保税仓+干线运输",
            "13812345678",
            "新录入线索，待首次跟进",
        ]
    )
    content = buf.getvalue().encode("utf-8-sig")
    return Response(
        content=content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="线索导入模板.csv"'},
    )


def _row_to_lead(row: dict, user: dict) -> dict:
    new_id = max((l["id"] for l in leads_store), default=0) + 1
    owner_name = (row.get("负责同事") or "").strip()
    if user["role"] == "sales" and not owner_name:
        owner_name = user["name"]
    channel = row.get("获取渠道") or ""
    contact = row.get("联系人") or ""
    company = row.get("客户公司") or ""
    industry_val = row.get("行业") or ""
    need = row.get("合作需求") or ""
    phone = row.get("联系方式") or row.get("手机号") or ""
    validate_required_fields(channel, contact, company, industry_val, need, phone)
    status = resolve_status_from_owner(owner_name)
    if status == "待指派":
        assigned = None
        owner_id = None
    else:
        assigned = user["id"] if user["role"] == "sales" else user["id"]
        owner_id = assigned
    industry = row.get("行业") or "其他行业"
    if industry not in INDUSTRIES:
        industry = "其他行业"
    unit = row.get("业务部门") or "行业营销部"
    if unit not in BUSINESS_UNITS:
        unit = "行业营销部"
    if channel not in CHANNELS:
        channel = CHANNELS[0]
    fu = row.get("跟进情况") or "新录入线索，待首次跟进"
    lead = normalize_lead(
        {
            "id": new_id,
            "channel": channel,
            "owner_name": owner_name,
            "owner_id": owner_id,
            "contact_name": contact.strip(),
            "contact_title": row.get("职务") or "业务负责人",
            "company": company.strip(),
            "city": row.get("城市") or "上海",
            "industry": industry,
            "business_unit": unit,
            "need_description": need.strip(),
            "phone": mask_phone(phone.strip()),
            "follow_up": fu,
            "status": status,
            "assigned_to": assigned,
            "created_by": user["id"],
            "created_at": now_str(),
            "follow_up_records": [
                {
                    "id": 1,
                    "content": fu,
                    "created_at": now_str(),
                    "created_by": user["name"],
                }
            ],
            "activity_log": [],
        }
    )
    append_activity(lead, user, "批量导入", f"导入线索：{lead['company']}")
    return lead


@app.post("/api/leads/batch-import")
async def batch_import_leads(
    file: UploadFile = File(...),
    x_user_id: Optional[str] = Header(None),
):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")
    raw = await file.read()
    if not raw:
        raise HTTPException(400, "文件为空")
    text = raw.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise HTTPException(400, "无法识别表头")
    missing = [h for h in IMPORT_HEADERS if h not in reader.fieldnames]
    if missing:
        raise HTTPException(400, f"表头缺少字段: {', '.join(missing)}")
    created = []
    for row in reader:
        if not any(str(v).strip() for v in row.values()):
            continue
        lead = _row_to_lead(row, user)
        leads_store.append(lead)
        created.append(lead)
    if not created:
        raise HTTPException(400, "未解析到有效数据行")
    save_leads()
    return {"imported": len(created), "items": created}


@app.post("/api/crm/mock-sync/{lead_id}")
def mock_crm_sync(lead_id: int):
    """模拟 CRM 录入成功，触发状态实时变更。"""
    lead = next((l for l in leads_store if l["id"] == lead_id), None)
    if not lead:
        raise HTTPException(404, "线索不存在")
    lead["status"] = "已录入CRM（转为商机）"
    append_activity(lead, {"id": "system", "name": "系统", "role": "admin"}, "CRM录入", "模拟录入 CRM，状态转为商机")
    save_leads()
    return {"ok": True, "lead": lead}


NEWS_MOCK = [
    {
        "id": 1,
        "industry": "美妆",
        "title": "2026国货美妆出海增速达35%，跨境仓需求激增",
        "summary": "头部美妆品牌加速东南亚、中东市场布局，保税仓+本地履约成标配。",
    },
    {
        "id": 2,
        "industry": "鞋服",
        "title": "运动鞋服品牌DTC转型，柔性供应链成竞争焦点",
        "summary": "快反补货模式推动区域前置仓网络扩张，库存周转要求提升至15天内。",
    },
    {
        "id": 3,
        "industry": "消费电子",
        "title": "3C数码以旧换新政策延续，逆向物流链路升级",
        "summary": "回收检测、翻新、二次销售一体化服务需求快速增长。",
    },
    {
        "id": 4,
        "industry": "智能通讯",
        "title": "AI手机换机潮来临，高价值配件仓配安全等级提升",
        "summary": "芯片级元器件仓储需恒温恒湿+防静电，全程可视化追溯成刚需。",
    },
    {
        "id": 5,
        "industry": "美妆",
        "title": "纯净美妆法规趋严，冷链质检溯源能力受关注",
        "summary": "原料到成品全链路温控仓储需求上升，第三方质检报告需系统对接。",
    },
    {
        "id": 6,
        "industry": "鞋服",
        "title": "国潮服饰直播带货峰值仓配挑战",
        "summary": "大促期间订单波峰达平日8倍，柔性仓储与分拣产能成关键。",
    },
    {
        "id": 7,
        "industry": "消费电子",
        "type": "展会",
        "title": "CITE 2026：TCL、海信、海尔等龙头集结亮相",
        "summary": "第十四届中国电子信息博览会在深圳举办，AI电视、折叠笔电等热点集中展示。",
        "url": "https://www.citexpo.org/press_center/exhibition_ews/551",
        "source": "CITE中国电子信息博览会",
    },
    {
        "id": 8,
        "industry": "消费电子",
        "type": "媒体",
        "title": "CITE2026：八大前沿热点引爆电子信息产业新机遇",
        "summary": "AI终端、新型显示、全屋智能等方向成为展会焦点，产业链仓配需求升温。",
        "url": "https://www.citexpo.org/press_center/exhibition_ews/457",
        "source": "CITE中国电子信息博览会",
    },
    {
        "id": 9,
        "industry": "智能通讯",
        "type": "峰会",
        "title": "华为：5G-A × AI，加速迈入智能体互联网时代",
        "summary": "MWC 2026 期间 5G-A 与 AI 深度融合，智能体互联网带来万亿级产业空间。",
        "url": "https://www.huawei.com/cn/news/2026/3/mwc-5ga-ai-agentic",
        "source": "华为",
    },
    {
        "id": 10,
        "industry": "智能通讯",
        "type": "媒体",
        "title": "中国移动 5G-A 超级上行启航，智赋 AI 产业",
        "summary": "5G-A 超级上行峰值可达 1Gbps，AI 与无线网络协同对仓配时效提出更高要求。",
        "url": "https://www.huawei.com/cn/news/2026/4/5ga-super-uplink-launch",
        "source": "华为",
    },
]

FOCUS_INTEL_INDUSTRIES = ["美妆", "鞋服", "消费电子", "智能通讯"]
INTEL_INDUSTRY_ALIAS = {"电子": "消费电子"}


def _normalize_intel_industry(industry: str) -> str:
    return INTEL_INDUSTRY_ALIAS.get(industry, industry)


def pick_dashboard_intel_news(items: list) -> list:
    """每重点行业 2 条，共 8 条，列对齐展示。"""
    picked: list = []
    for focus in FOCUS_INTEL_INDUSTRIES:
        matched = [
            x
            for x in items
            if _normalize_intel_industry(x.get("industry", "")) == focus
        ]
        picked.extend(matched[:2])
    return picked


def get_intel_news_by_id(news_id: int) -> Optional[dict]:
    from marketing import load_marketing, marketing_store

    load_marketing()
    news = next((n for n in marketing_store.get("intel_news", []) if n["id"] == news_id), None)
    if news:
        return news
    return next((n for n in NEWS_MOCK if n["id"] == news_id), None)


def match_activity_for_news(news: dict) -> dict:
    from marketing import load_marketing, marketing_store

    load_marketing()
    activities = marketing_store.get("activities", [])
    if not activities:
        return {"name": "行业市场活动", "category": "行业专业展会", "description": ""}

    hint = (news.get("activity_hint") or "").lower()
    typ = news.get("type") or ""
    ind = news.get("industry") or ""

    type_cat_map = {
        "展会": "行业专业展会",
        "峰会": "行业交流峰会",
        "政策": "外部参会活动",
        "媒体": "自办旗舰IP活动",
    }
    preferred_cat = type_cat_map.get(typ, "")

    best = activities[0]
    best_score = -1
    for act in activities:
        score = 0
        blob = f"{act['name']}{act.get('description', '')}{act.get('category', '')}".lower()
        if hint and hint in blob:
            score += 5
        if ind == "美妆" and ("美妆" in blob or "cbe" in blob):
            score += 3
        if ind == "鞋服" and ("鞋服" in blob or "服饰" in blob or "纺织" in blob):
            score += 3
        if ind in ("电子", "消费电子") and ("电子" in blob or "cite" in blob or "3c" in blob or "消费" in blob):
            score += 3
        if ind == "智能通讯" and ("通讯" in blob or "waic" in blob or "智能" in blob or "人工智能" in blob):
            score += 3
        if preferred_cat and act.get("category") == preferred_cat:
            score += 4
        if typ == "展会" and "展会" in act.get("category", ""):
            score += 2
        if typ == "峰会" and ("峰会" in act.get("category", "") or "交流" in act.get("category", "")):
            score += 2
        if score > best_score:
            best_score = score
            best = act
    return best


def build_icebreaker_script(news: dict, activity: dict) -> str:
    typ = news.get("type") or "资讯"
    typ_label = {"展会": "行业展会", "峰会": "行业峰会", "政策": "政策动向", "媒体": "行业资讯"}.get(
        typ, typ
    )
    return f"""【微信破冰话术 · {news['industry']} · {typ_label}】

您好！关注到近期「{news['title']}」({typ_label})，与咱们正在推进的「{activity['name']}」({activity['category']}) 高度相关。

结合本次活动场景，我们科捷物流在{news['industry']}赛道可提供：
✅ 活动期临时仓与峰值订单弹性履约
✅ {activity['category']}场景下的仓配一体化与干线协同
✅ 展会/峰会客户集中触达后的线索跟进仓网支撑

{activity.get('description', '')[:80]}

如方便，想约您 15 分钟电话，围绕本次活动与{news['industry']}行业案例做简要交流，看是否有合作切入点。

—— 科捷物流 · 一线销售"""


@app.get("/api/intelligence/news")
def industry_news():
    from marketing import load_marketing, marketing_store

    load_marketing()
    items = [
        {
            "id": n["id"],
            "industry": _normalize_intel_industry(n.get("industry", "")),
            "title": n["title"],
            "summary": n["summary"],
            "type": n.get("type", ""),
            "url": n.get("url", ""),
            "source": n.get("source", ""),
        }
        for n in marketing_store.get("intel_news", [])
    ]
    if not items:
        items = NEWS_MOCK
    return pick_dashboard_intel_news(items) or NEWS_MOCK[:8]


class ScriptRequest(BaseModel):
    news_id: int


@app.post("/api/intelligence/generate-script")
def generate_script(req: ScriptRequest):
    news = get_intel_news_by_id(req.news_id)
    if not news:
        raise HTTPException(404, "新闻不存在")
    activity = match_activity_for_news(news)
    script = build_icebreaker_script(news, activity)
    return {
        "script": script,
        "news": news,
        "activity": {"id": activity.get("id"), "name": activity["name"], "category": activity["category"]},
    }
