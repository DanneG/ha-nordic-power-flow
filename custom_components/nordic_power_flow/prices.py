"""Nord Pool delivery periods and time-weighted daily day-ahead prices."""

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone, tzinfo
from math import fsum, isfinite

SEK_AREAS = ("SE1", "SE2", "SE3", "SE4", "NO1", "NO3", "NO4", "FI", "DK1", "DK2", "LT")
EUR_AREAS = {"GER": "DE_LU", "PL": "PL"}
PRICE_ZONES = (*SEK_AREAS, *EUR_AREAS.values())
UTC = timezone.utc


@dataclass(frozen=True)
class PricePeriod:
    start: datetime
    end: datetime
    price: float  # SEK per kWh, excluding VAT.


@dataclass(frozen=True)
class DaySummary:
    lowest: PricePeriod
    highest: PricePeriod
    mean: float


@dataclass(frozen=True)
class AreaPrices:
    periods: tuple[PricePeriod, ...]
    summary: DaySummary | None

    def at(self, instant: datetime) -> PricePeriod | None:
        return next((p for p in self.periods if p.start <= instant < p.end), None)


def _number(value: object) -> bool:
    return type(value) in (float, int) and isfinite(value)


def _utc(text: str) -> datetime:
    value = datetime.fromisoformat(text)
    if value.tzinfo is None:
        raise ValueError("Missing timezone on Nord Pool delivery period")
    return value.astimezone(UTC)


def _parse_areas(
    payload: dict, aliases: dict[str, str], factor: float,
    start: datetime, end: datetime,
) -> dict[str, AreaPrices]:
    # Nord Pool echoes requested area names even when it has no prices there.
    final = {
        area for state in payload["areaStates"] if state["state"] == "Final"
        for area in state["areas"] if area in aliases
    }
    rows = {area: [] for area in final}
    for row in payload["multiAreaEntries"]:
        a, b = _utc(row["deliveryStart"]), _utc(row["deliveryEnd"])
        if not start <= a < b <= end:
            raise ValueError("Unexpected Nord Pool delivery interval")
        for area in final:
            value = row["entryPerArea"].get(area)
            if _number(value):
                rows[area].append(PricePeriod(a, b, value * factor / 1000))

    result = {}
    for area, values in rows.items():
        if not values:
            continue
        values.sort(key=lambda p: p.start)
        if any(previous.end > following.start for previous, following in zip(values, values[1:])):
            continue
        complete = (values[0].start == start and values[-1].end == end
                    and all(a.end == b.start for a, b in zip(values, values[1:])))
        summary = None
        if complete:
            weighted = fsum(p.price * (p.end - p.start).total_seconds() for p in values)
            summary = DaySummary(
                min(values, key=lambda p: p.price), max(values, key=lambda p: p.price),
                weighted / (end - start).total_seconds(),
            )
        result[aliases[area]] = AreaPrices(tuple(values), summary)
    return result


def read_price_day(day: date, tz: tzinfo, sek: dict, eur: dict | None) -> dict[str, AreaPrices]:
    """Combine the Nordic SEK quotes with PL and DE-LU in EUR at the published fixing."""
    for payload, currency in ((sek, "SEK"), (eur, "EUR")):
        if payload is not None and (
            payload.get("deliveryDateCET") != day.isoformat()
            or payload.get("market") != "DayAhead" or payload.get("currency") != currency
        ):
            raise ValueError("Unexpected Nord Pool market, delivery date or currency")
    start = datetime.combine(day, time.min, tz).astimezone(UTC)
    end = datetime.combine(day + timedelta(days=1), time.min, tz).astimezone(UTC)
    areas = _parse_areas(sek, {key: key for key in SEK_AREAS}, 1, start, end)
    rate = sek.get("exchangeRate")
    if eur is not None and _number(rate) and rate > 0:
        areas.update(_parse_areas(eur, EUR_AREAS, rate, start, end))
    return areas
