"""Build and refresh 行业资讯台 four-column board."""
import random
import time
from datetime import datetime, timedelta, timezone
from typing import Optional

try:
    from zoneinfo import ZoneInfo
except ImportError:  # pragma: no cover
    ZoneInfo = None  # type: ignore

from intel_feed_pool import INTEL_BOARD_INDUSTRIES, INTEL_FEED_POOL, INDUSTRY_ALIAS

INTEL_TZ = (
    ZoneInfo("Asia/Shanghai")
    if ZoneInfo is not None
    else timezone(timedelta(hours=8))
)


def _intel_dt(when: Optional[datetime] = None) -> datetime:
    dt = when or datetime.now(INTEL_TZ)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=INTEL_TZ)
    return dt.astimezone(INTEL_TZ)


def intel_refreshed_at_midnight(when: Optional[datetime] = None) -> str:
    """Daily auto refresh: midnight on the update day (Asia/Shanghai)."""
    dt = _intel_dt(when)
    return f"{dt.date().strftime('%Y-%m-%d')} 00:00:00"


def intel_refreshed_at_now(when: Optional[datetime] = None) -> str:
    """Manual refresh: actual click time (Asia/Shanghai)."""
    return _intel_dt(when).strftime("%Y-%m-%d %H:%M")

TYPE_SLOTS = [
    ("展会", 1),
    ("峰会", 1),
    ("媒体", 2),
    ("政策", 2),
]


def normalize_industry(industry: str) -> str:
    return INDUSTRY_ALIAS.get(industry, industry)


def _pool_for_industry(industry: str) -> dict[str, list[dict]]:
    grouped: dict[str, list[dict]] = {"展会": [], "峰会": [], "媒体": [], "政策": []}
    for item in INTEL_FEED_POOL:
        if normalize_industry(item["industry"]) != industry:
            continue
        typ = item.get("type") or "媒体"
        if typ in grouped:
            grouped[typ].append(dict(item))
    return grouped


def _pick_unique(rng: random.Random, pool: list[dict], n: int) -> list[dict]:
    if not pool:
        return []
    if len(pool) >= n:
        return rng.sample(pool, n)
    return [rng.choice(pool) for _ in range(n)]


def build_column(industry: str, rng: random.Random, id_start: int) -> tuple[list[dict], int]:
    grouped = _pool_for_industry(industry)
    items: list[dict] = []
    next_id = id_start
    for typ, count in TYPE_SLOTS:
        picked = _pick_unique(rng, grouped[typ], count)
        for raw in picked:
            next_id += 1
            items.append(
                {
                    "id": next_id,
                    "industry": industry,
                    "type": typ,
                    "title": raw["title"],
                    "summary": raw["summary"],
                    "url": raw["url"],
                    "source": raw.get("source", ""),
                    "date": datetime.now(INTEL_TZ).strftime("%Y-%m-%d"),
                }
            )
    return items, next_id


def build_intel_board(seed: Optional[int] = None, *, manual: bool = False) -> dict:
    rng = random.Random(seed if seed is not None else int(time.time() * 1000))
    columns = []
    nid = 0
    for industry in INTEL_BOARD_INDUSTRIES:
        col_items, nid = build_column(industry, rng, nid)
        columns.append({"industry": industry, "items": col_items})
    refreshed_at = intel_refreshed_at_now() if manual else intel_refreshed_at_midnight()
    return {
        "columns": columns,
        "refreshed_at": refreshed_at,
        "total": sum(len(c["items"]) for c in columns),
    }
