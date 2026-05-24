"""Marketing module: activities, sales hub, industry intel."""
import json
import threading
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Header, HTTPException, Query
from pydantic import BaseModel

from constants import (
    ACTIVITY_CATEGORIES,
    ACTIVITY_STATUSES,
    BUSINESS_UNITS,
    CHANNELS,
    INTEL_INDUSTRIES,
    USERS,
)

router = APIRouter(prefix="/api/marketing", tags=["marketing"])

DATA_FILE = Path(__file__).parent / "data" / "marketing.json"
marketing_store: dict = {
    "activities": [],
    "participations": [],
    "suggestions": [],
    "intel_news": [],
    "intel_board": None,
}
leads_ref: list = []


def bind_leads(leads: list):
    global leads_ref
    leads_ref = leads


def now_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")


def get_user(user_id: Optional[str]):
    if not user_id:
        return None
    return next((u for u in USERS if u["id"] == user_id), None)


def load_marketing():
    global marketing_store
    if DATA_FILE.exists():
        with open(DATA_FILE, encoding="utf-8") as f:
            marketing_store = json.load(f)
    return marketing_store


def save_marketing():
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(marketing_store, f, ensure_ascii=False, indent=2)


def refresh_activity_stats(activity: dict):
    ids = set(activity.get("lead_ids") or [])
    for p in marketing_store["participations"]:
        if p["activity_id"] == activity["id"]:
            ids.update(p.get("lead_ids") or [])
    act_leads = [l for l in leads_ref if l["id"] in ids]
    if not act_leads:
        act_leads = [
            l
            for l in leads_ref
            if l.get("channel") == activity.get("channel_key")
        ][: activity.get("lead_count", 0) or 20]
    converted = sum(1 for l in act_leads if l.get("status") == "已录入CRM（转为商机）")
    activity["lead_count"] = len(act_leads) if act_leads else activity.get("lead_count", 0)
    activity["conversion_rate"] = (
        round(converted / len(act_leads) * 100, 1) if act_leads else activity.get("conversion_rate", 0)
    )


def sales_rating(lead_count: int, conv_rate: float, yellow: int, banned: bool) -> dict:
    if banned:
        level = "限制参与"
        touch = "—"
        resource = "—"
    elif yellow >= 2:
        level = "待观察"
        touch = "一般"
        resource = "一般"
    elif lead_count >= 8 and conv_rate >= 25:
        level = "优秀"
        touch = "强"
        resource = "强"
    elif lead_count >= 4:
        level = "良好"
        touch = "较强"
        resource = "中等"
    elif lead_count >= 1:
        level = "合格"
        touch = "中等"
        resource = "中等"
    else:
        level = "待提升"
        touch = "弱"
        resource = "弱"
    return {
        "level": level,
        "touch_ability": touch,
        "resource_ability": resource,
        "summary": f"触达能力{touch}，市场资源运用{resource}",
    }


def build_sales_profiles():
    parts = marketing_store["participations"]
    profiles = {}
    for p in parts:
        sid = p["sales_id"]
        if sid not in profiles:
            profiles[sid] = {
                "sales_id": sid,
                "sales_name": p["sales_name"],
                "unit": p["unit"],
                "activities": [],
                "total_leads": 0,
                "converted": 0,
                "yellow_count": p.get("yellow_count", 0),
                "banned": p.get("banned", False),
            }
        prof = profiles[sid]
        prof["activities"].append(
            {
                "activity_id": p["activity_id"],
                "activity_name": p["activity_name"],
                "lead_count": p["lead_count"],
                "converted_count": p["converted_count"],
                "participated_at": p.get("participated_at"),
                "zero_lead": p["lead_count"] == 0,
            }
        )
        prof["total_leads"] += p["lead_count"]
        prof["converted"] += p["converted_count"]
        prof["yellow_count"] = max(prof["yellow_count"], p.get("yellow_count", 0))
        prof["banned"] = prof["banned"] or p.get("banned", False)

    for prof in profiles.values():
        rate = round(prof["converted"] / prof["total_leads"] * 100, 1) if prof["total_leads"] else 0
        prof["conversion_rate"] = rate
        prof["rating"] = sales_rating(
            prof["total_leads"], rate, prof["yellow_count"], prof["banned"]
        )
    return list(profiles.values())


class ActivityCreate(BaseModel):
    name: str
    category: str
    status: str = "规划中"
    period: str = "2026-06"
    description: str = ""


class SurveySubmit(BaseModel):
    rating: int = 5
    feedback: str = ""
    author: str = ""


class RetroCreate(BaseModel):
    title: str = "活动复盘"
    content: str = ""
    feishu_link: str = ""
    attachments: list = []


class MaterialsUpdate(BaseModel):
    news_links: list = []
    album_links: list = []
    sop_links: list = []
    docs: list = []


class SuggestionCreate(BaseModel):
    unit: str = ""
    author: str = ""
    desired_activity: str = ""
    problems: str = ""
    optimization: str = ""
    requests: str = ""


@router.get("/activities/overview")
def activities_overview(
    category: Optional[str] = None,
    status: Optional[str] = None,
    x_user_id: Optional[str] = Header(None),
):
    get_user(x_user_id)
    acts = marketing_store["activities"]
    if category:
        acts = [a for a in acts if a["category"] == category]
    if status:
        acts = [a for a in acts if a["status"] == status]
    for a in acts:
        refresh_activity_stats(a)
    total = len(marketing_store["activities"])
    ongoing = sum(1 for a in marketing_store["activities"] if a["status"] in ("进行中", "筹备中"))
    done = sum(1 for a in marketing_store["activities"] if a["status"] in ("已落地", "已完结"))
    avg_conv = round(
        sum(a.get("conversion_rate", 0) for a in marketing_store["activities"]) / total, 1
    ) if total else 0
    by_cat = {c: 0 for c in ACTIVITY_CATEGORIES}
    for a in marketing_store["activities"]:
        by_cat[a["category"]] = by_cat.get(a["category"], 0) + 1
    cat_leads = [
        {
            "name": c,
            "leads": sum(a.get("lead_count", 0) for a in marketing_store["activities"] if a["category"] == c),
            "conv": round(
                sum(a.get("conversion_rate", 0) for a in marketing_store["activities"] if a["category"] == c)
                / max(1, by_cat[c]),
                1,
            ),
        }
        for c in ACTIVITY_CATEGORIES
    ]
    trend = {}
    for a in marketing_store["activities"]:
        trend[a["period"]] = trend.get(a["period"], 0) + a.get("lead_count", 0)
    trend_data = [{"period": k, "leads": v} for k, v in sorted(trend.items())]
    progress_data = [
        {"name": a["name"][:10], "progress": a.get("progress", 0), "status": a["status"]}
        for a in marketing_store["activities"][:12]
    ]
    intel = marketing_store["intel_news"]
    for a in acts:
        alts = [
            next((n for n in intel if n["industry"] == INTEL_INDUSTRIES[i % 5]), None)
            for i, aid in enumerate(a.get("alternative_ids", []))
        ]
        a["alternatives"] = [
            {"id": x["id"], "title": x["title"], "industry": x["industry"]}
            for x in alts
            if x
        ]
    return {
        "summary": {
            "total": total,
            "ongoing": ongoing,
            "done": done,
            "avg_conversion": avg_conv,
        },
        "by_category": [{"name": k, "value": v} for k, v in by_cat.items()],
        "cat_leads": cat_leads,
        "trend": trend_data,
        "progress": progress_data,
        "items": acts,
        "categories": ACTIVITY_CATEGORIES,
        "statuses": ACTIVITY_STATUSES,
    }


@router.post("/activities")
def create_activity(body: ActivityCreate, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    if not user:
        raise HTTPException(401, "请先登录")
    if body.category not in ACTIVITY_CATEGORIES:
        raise HTTPException(400, "无效活动类目")
    new_id = max((a["id"] for a in marketing_store["activities"]), default=0) + 1
    act = {
        "id": new_id,
        "name": body.name.strip(),
        "category": body.category,
        "status": body.status if body.status in ACTIVITY_STATUSES else "规划中",
        "period": body.period,
        "channel_key": CHANNELS[0],
        "progress": 10,
        "description": body.description or body.name,
        "lead_count": 0,
        "conversion_rate": 0,
        "materials": {"news_links": [], "album_links": [], "sop_links": [], "docs": []},
        "retrospectives": [],
        "surveys": [],
        "alternative_ids": [],
    }
    marketing_store["activities"].append(act)
    save_marketing()
    return act


@router.get("/activities/{activity_id}")
def get_activity(activity_id: int):
    act = next((a for a in marketing_store["activities"] if a["id"] == activity_id), None)
    if not act:
        raise HTTPException(404, "活动不存在")
    refresh_activity_stats(act)
    return act


@router.post("/activities/{activity_id}/survey")
def submit_survey(activity_id: int, body: SurveySubmit, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    act = next((a for a in marketing_store["activities"] if a["id"] == activity_id), None)
    if not act:
        raise HTTPException(404, "活动不存在")
    entry = {
        "id": len(act.setdefault("surveys", [])) + 1,
        "rating": body.rating,
        "feedback": body.feedback,
        "author": body.author or (user["name"] if user else "匿名"),
        "at": now_str(),
    }
    act["surveys"].append(entry)
    save_marketing()
    return {"ok": True}


@router.post("/activities/{activity_id}/retrospectives")
def add_retrospective(activity_id: int, body: RetroCreate, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    act = next((a for a in marketing_store["activities"] if a["id"] == activity_id), None)
    if not act:
        raise HTTPException(404, "活动不存在")
    entry = {
        "id": len(act.setdefault("retrospectives", [])) + 1,
        "title": body.title,
        "content": body.content,
        "feishu_link": body.feishu_link,
        "attachments": body.attachments,
        "author": user["name"] if user else "系统",
        "at": now_str(),
    }
    act["retrospectives"].append(entry)
    save_marketing()
    return entry


@router.patch("/activities/{activity_id}/materials")
def update_materials(activity_id: int, body: MaterialsUpdate, x_user_id: Optional[str] = Header(None)):
    get_user(x_user_id)
    act = next((a for a in marketing_store["activities"] if a["id"] == activity_id), None)
    if not act:
        raise HTTPException(404, "活动不存在")
    act["materials"] = {
        "news_links": body.news_links,
        "album_links": body.album_links,
        "sop_links": body.sop_links,
        "docs": body.docs,
    }
    save_marketing()
    return act["materials"]


@router.get("/sales-hub/overview")
def sales_hub_overview(
    unit: Optional[str] = None,
    sales_id: Optional[str] = None,
    activity_id: Optional[int] = None,
    yellow_only: bool = Query(False),
    x_user_id: Optional[str] = Header(None),
):
    get_user(x_user_id)
    profiles = build_sales_profiles()
    parts = marketing_store["participations"]
    if unit:
        profiles = [p for p in profiles if p["unit"] == unit]
        parts = [p for p in parts if p["unit"] == unit]
    if sales_id:
        profiles = [p for p in profiles if p["sales_id"] == sales_id]
        parts = [p for p in parts if p["sales_id"] == sales_id]
    if activity_id:
        parts = [p for p in parts if p["activity_id"] == activity_id]
    if yellow_only:
        profiles = [p for p in profiles if p["yellow_count"] > 0]

    dept_stats = []
    for bu in BUSINESS_UNITS:
        team = [p for p in profiles if p["unit"] == bu]
        if not team:
            team_profiles = [p for p in build_sales_profiles() if p["unit"] == bu]
        else:
            team_profiles = team
        participants = len(team_profiles)
        total_leads = sum(p["total_leads"] for p in team_profiles)
        avg_leads = round(total_leads / participants, 1) if participants else 0
        conv = round(
            sum(p["converted"] for p in team_profiles) / total_leads * 100, 1
        ) if total_leads else 0
        dept_stats.append(
            {
                "unit": bu,
                "participants": participants,
                "total_leads": total_leads,
                "avg_leads": avg_leads,
                "conversion_rate": conv,
            }
        )

    dept_leads_bar = [
        {"name": d["unit"][:6], "leads": d["total_leads"], "conv": d["conversion_rate"]}
        for d in dept_stats
    ]
    dept_people_pie = [
        {"name": d["unit"][:6], "value": d["participants"]} for d in dept_stats if d["participants"]
    ]
    trend = {}
    for p in parts:
        key = p.get("participated_at", "2026-01")[:7]
        trend[key] = trend.get(key, 0) + p["lead_count"]
    trend_line = [{"period": k, "leads": v} for k, v in sorted(trend.items())]

    return {
        "departments": dept_stats,
        "profiles": profiles,
        "participations": parts,
        "dept_leads_bar": dept_leads_bar,
        "dept_people_pie": dept_people_pie,
        "trend_line": trend_line,
        "suggestions": marketing_store["suggestions"],
        "units": BUSINESS_UNITS,
    }


@router.get("/sales-hub/department/{unit_name}")
def sales_hub_department(unit_name: str):
    profiles = [p for p in build_sales_profiles() if p["unit"] == unit_name]
    parts = [p for p in marketing_store["participations"] if p["unit"] == unit_name]
    return {"unit": unit_name, "profiles": profiles, "participations": parts}


@router.post("/suggestions")
def create_suggestion(body: SuggestionCreate, x_user_id: Optional[str] = Header(None)):
    user = get_user(x_user_id)
    entry = {
        "id": len(marketing_store["suggestions"]) + 1,
        "unit": body.unit,
        "author": body.author or (user["name"] if user else ""),
        "desired_activity": body.desired_activity,
        "problems": body.problems,
        "optimization": body.optimization,
        "requests": body.requests,
        "at": now_str(),
    }
    marketing_store["suggestions"].insert(0, entry)
    save_marketing()
    return entry


def _intel_board_today() -> str:
    from intel_board import INTEL_TZ

    return datetime.now(INTEL_TZ).strftime("%Y-%m-%d")


def _intel_board_stored_date(board: Optional[dict]) -> str:
    if not board:
        return ""
    refreshed = board.get("refreshed_at") or ""
    return refreshed[:10] if len(refreshed) >= 10 else ""


def _daily_intel_seed() -> int:
    return int(_intel_board_today().replace("-", "")) % 2_147_483_647


def _save_intel_board(board: dict) -> dict:
    marketing_store["intel_board"] = board
    save_marketing()
    return board


def refresh_intel_board(*, manual: bool = False) -> dict:
    from intel_board import build_intel_board

    seed = (
        int(time.time() * 1000) % 2_147_483_647
        if manual
        else _daily_intel_seed()
    )
    return _save_intel_board(build_intel_board(seed=seed, manual=manual))


def _ensure_intel_board() -> dict:
    load_marketing()
    board = marketing_store.get("intel_board")
    if not board or not board.get("columns"):
        return refresh_intel_board(manual=False)
    if _intel_board_stored_date(board) != _intel_board_today():
        return refresh_intel_board(manual=False)
    return board


def _seconds_until_next_intel_midnight() -> float:
    from intel_board import INTEL_TZ

    now = datetime.now(INTEL_TZ)
    next_midnight = (now + timedelta(days=1)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    return max(1.0, (next_midnight - now).total_seconds())


def _intel_midnight_refresh_loop() -> None:
    while True:
        time.sleep(_seconds_until_next_intel_midnight())
        try:
            load_marketing()
            refresh_intel_board(manual=False)
        except Exception:
            pass


def start_intel_midnight_scheduler() -> None:
    thread = threading.Thread(
        target=_intel_midnight_refresh_loop,
        name="intel-midnight-refresh",
        daemon=True,
    )
    thread.start()


@router.get("/intel/board")
def intel_board():
    return _ensure_intel_board()


@router.post("/intel/refresh")
def intel_refresh():
    load_marketing()
    return refresh_intel_board(manual=True)


@router.get("/intel/overview")
def intel_overview(industry: Optional[str] = None):
    news = marketing_store["intel_news"]
    if industry:
        news = [n for n in news if n["industry"] == industry]
    heat = {ind: 0 for ind in INTEL_INDUSTRIES}
    active = {ind: 0 for ind in INTEL_INDUSTRIES}
    for n in marketing_store["intel_news"]:
        ind = n["industry"]
        if n.get("type") == "展会":
            heat[ind] = heat.get(ind, 0) + 1
        active[ind] = active.get(ind, 0) + (n.get("heat", 50))
    heat_bar = [{"name": k, "expo": heat[k], "heat": active[k]} for k in INTEL_INDUSTRIES]
    return {
        "items": news,
        "industries": INTEL_INDUSTRIES,
        "heat_bar": heat_bar,
        "total": len(marketing_store["intel_news"]),
    }

