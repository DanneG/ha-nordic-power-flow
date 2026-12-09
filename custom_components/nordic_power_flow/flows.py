"""Read A11 documents and reconcile measured MW over complete UTC intervals."""

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import math
import re
from xml.etree import ElementTree as ET

ZONES = {
    "SE1": "10Y1001A1001A44P",
    "SE2": "10Y1001A1001A45N",
    "SE3": "10Y1001A1001A46L",
    "SE4": "10Y1001A1001A47J",
    "NO1": "10YNO-1--------2",
    "NO3": "10YNO-3--------J",
    "NO4": "10YNO-4--------9",
    "FI": "10YFI-1--------U",
    "DK1": "10YDK-1--------W",
    "DK2": "10YDK-2--------M",
    "DE_LU": "10Y1001A1001A82H",
    "PL": "10YPL-AREA-----S",
    "LT": "10YLT-1001A0008Q",
}

# All international borders point towards Sweden, so positive MW means import.
BORDERS = (
    ("SE1", "SE2"), ("SE2", "SE3"), ("SE3", "SE4"),
    ("NO4", "SE1"), ("NO4", "SE2"), ("NO3", "SE2"), ("NO1", "SE3"),
    ("FI", "SE1"), ("FI", "SE3"), ("DK1", "SE3"), ("DK2", "SE4"),
    ("DE_LU", "SE4"), ("PL", "SE4"), ("LT", "SE4"),
)
TOTAL = "sweden_net_import"
MAX_AGE = timedelta(hours=2)
Interval = tuple[datetime, datetime]
Series = dict[Interval, float | None]


@dataclass(frozen=True)
class Reading:
    start: datetime
    end: datetime
    mw: float
    gross_import_mw: float | None = None
    gross_export_mw: float | None = None


def border_key(source: str, target: str) -> str:
    return f"{source}_{target}".lower()


def _utc(text: str) -> datetime:
    parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError("Tidszon saknas i ENTSO-E-svaret")
    return parsed.astimezone(timezone.utc)


def _period_values(period: ET.Element, curve: str) -> Series:
    start = _utc(period.findtext("{*}timeInterval/{*}start", ""))
    end = _utc(period.findtext("{*}timeInterval/{*}end", ""))
    match = re.fullmatch(r"PT(?:(\d+)H)?(?:(\d+)M)?", period.findtext("{*}resolution", ""))
    if not match:
        raise ValueError("Okänd tidsupplösning")
    step = timedelta(hours=int(match[1] or 0), minutes=int(match[2] or 0))
    if step <= timedelta(0) or end <= start or (end - start) % step:
        raise ValueError("Ogiltigt tidsintervall")
    count = (end - start) // step
    if count > 2880:
        raise ValueError("Oväntat lång mätperiod")

    changes = {}
    for point in period.findall("{*}Point"):
        position = int(point.findtext("{*}position", "0"))
        if not 1 <= position <= count or position in changes:
            raise ValueError("Ogiltig punktposition")
        raw = point.findtext("{*}quantity")
        value = float(raw) if raw else None
        if value is not None and (not math.isfinite(value) or value < 0):
            raise ValueError("Ogiltigt riktat MW-värde")
        changes[position] = value

    values = {}
    value = None
    for position in range(1, count + 1):
        if position in changes:
            value = changes[position]
        elif curve == "A01" or position == 1:
            value = None
        t = start + (position - 1) * step
        values[t, t + step] = value
    return values


def parse_document(xml: bytes, source: str, target: str) -> Series:
    """Return one verified direction. A documented no-data reply is empty."""
    root = ET.fromstring(xml)
    if root.tag.rsplit("}", 1)[-1] == "Acknowledgement_MarketDocument":
        reasons = root.findall("{*}Reason")
        if reasons and all(
            reason.findtext("{*}code") == "999"
            and reason.findtext("{*}text", "").strip().lower().startswith("no matching data")
            for reason in reasons
        ):
            return {}
        raise ValueError("ENTSO-E avvisade frågan")
    if root.findtext("{*}type") != "A11":
        raise ValueError("Svaret innehåller inget A11-dokument")
    series = root.findall("{*}TimeSeries")
    if not series:
        raise ValueError("Tidsserier saknas")
    result = {}
    for item in series:
        if (
            item.findtext("{*}out_Domain.mRID") != ZONES[source]
            or item.findtext("{*}in_Domain.mRID") != ZONES[target]
            or item.findtext("{*}quantity_Measure_Unit.name") != "MAW"
        ):
            raise ValueError("Oväntade elområden eller enheter")
        curve = item.findtext("{*}curveType", "A01")
        if curve not in {"A01", "A03"}:
            raise ValueError("Okänd typ av tidsserie")
        periods = item.findall("{*}Period")
        if not periods:
            raise ValueError("Mätperiod saknas")
        for period in periods:
            for interval, mw in _period_values(period, curve).items():
                if interval in result and result[interval] != mw:
                    raise ValueError("Motstridiga mätningar för samma intervall")
                result[interval] = mw
    return result


def _mean(values: Series, interval: Interval) -> float | None:
    """Average only complete finer observations within the requested interval."""
    if interval in values:
        return values[interval]
    start, end = interval
    cursor = start
    weighted = 0.0
    for (a, b), mw in sorted(values.items()):
        if b <= start or a >= end:
            continue
        if mw is None or a != cursor or b > end:
            return None
        weighted += mw * (b - a).total_seconds()
        cursor = b
    if cursor == end:
        return weighted / (end - start).total_seconds()
    return None


def _absent(values: Series, interval: Interval) -> bool:
    return not any(a < interval[1] and interval[0] < b for a, b in values)


def net_series(forward: Series, reverse: Series, now: datetime) -> Series:
    """Only callers with two successful API responses may net a border."""
    values = {}
    for interval in forward.keys() | reverse.keys():
        if not now - MAX_AGE <= interval[1] <= now:
            continue
        outgoing = _mean(forward, interval)
        incoming = _mean(reverse, interval)
        if outgoing is not None and incoming is not None:
            values[interval] = outgoing - incoming
        # A11 publishes netted directional values. A positive measured flow
        # can stand on its own when a successful opposite query has no MTU.
        # A lone zero, or a gap/failed measurement in an existing MTU, cannot.
        elif outgoing is not None and outgoing > 0 and _absent(reverse, interval):
            values[interval] = outgoing
        elif incoming is not None and incoming > 0 and _absent(forward, interval):
            values[interval] = -incoming
    return values


def _latest(values: Series) -> Reading | None:
    good = [Reading(a, b, mw) for (a, b), mw in values.items() if mw is not None]
    return max(good, key=lambda x: (x.end, x.start), default=None)


def make_snapshot(borders: dict[tuple[str, str], Series]) -> dict[str, Reading]:
    result = {}
    external = []
    for source, target in BORDERS:
        values = borders.get((source, target), {})
        latest = _latest(values)
        if latest:
            result[border_key(source, target)] = latest
        if not source.startswith("SE"):
            external.append(values)

    # A border with 15-minute data can supply an hourly mean if all four
    # quarters exist. Never present an hourly measurement as a quarter-hour.
    if all(external):
        candidates = set.union(*(set(series) for series in external))
        for interval in sorted(candidates, key=lambda x: (x[1], x[0]), reverse=True):
            observations = [mw for series in external if (mw := _mean(series, interval)) is not None]
            if len(observations) == len(external):
                imported = sum(mw for mw in observations if mw > 0)
                exported = -sum(mw for mw in observations if mw < 0)
                result[TOTAL] = Reading(*interval, imported - exported, imported, exported)
                break
    return result
