"""Reconcile Swedish public net generation and total load from Energy-Charts."""

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from math import fsum, isfinite

HISTORY = timedelta(days=1)
MAX_REPORT_AGE = timedelta(hours=8)
API_URL = "https://api.energy-charts.info/v2/public_power"
SOURCE_URL = "https://energy-charts.info/charts/power/chart.htm?l=en&c=SE"

# All six production types published for Sweden. The remaining fields describe
# trading, load or shares. An unrecognised series requires checking whether it
# contributes production before a national total can be published again.
GENERATION = (
    "nuclear", "fossil_gas", "hydro_water_reservoir", "others", "wind_onshore", "solar",
)
INDICATORS = {
    "cross_border_electricity_trading", "residual_load",
    "renewable_share_of_load", "renewable_share_of_generation",
}


@dataclass(frozen=True)
class BalanceSnapshot:
    start: datetime
    end: datetime
    generation: float
    consumption: float
    deficit_minutes_24h: int
    covered_minutes_24h: int

    @property
    def power_balance(self) -> float:
        return round(self.generation - self.consumption, 6)


def _readings(values: object) -> tuple[float, float] | None:
    if not isinstance(values, dict):
        return None
    readings = [values.get(name) for name in (*GENERATION, "load")]
    if not all(type(v) in (float, int) and isfinite(v) and v >= 0 for v in readings):
        return None
    return round(fsum(readings[:-1]), 6), round(readings[-1], 6)


def read_balance(payload: dict, now: datetime) -> BalanceSnapshot | None:
    """Use complete, nonoverlapping reported intervals; count only covered minutes."""
    minutes = payload.get("interval_minutes")
    if (payload.get("endpoint") != "public_power" or payload.get("country") != "se"
            or payload.get("unit") != "MW" or type(minutes) is not int
            or minutes not in (15, 30, 60)):
        raise ValueError("Oväntat land, enhet eller tidsupplösning från Energy-Charts")

    required = {*GENERATION, "load"}
    series = {item["id"]: item.get("unit", "MW") for item in payload["series"]}
    if (len(series) != len(payload["series"]) or not required <= series.keys()
            or series.keys() - required - INDICATORS
            or any(series[name] != "MW" for name in required)):
        raise ValueError("Uppsättningen svenska produktions- eller lastserier har ändrats")

    step = timedelta(minutes=minutes)
    periods: dict[datetime, tuple[float, float] | None] = {}
    for row in payload["data"]:
        start = datetime.fromisoformat(row["timestamp"])
        if start.tzinfo is None:
            raise ValueError("Tidszon saknas i mätperioden")
        start = start.astimezone(timezone.utc)
        if start + step > now:
            continue
        powers = _readings(row.get("values"))
        if start in periods and periods[start] != powers:
            powers = None
        periods[start] = powers

    starts = sorted(periods)
    for previous, following in zip(starts, starts[1:]):
        if previous + step > following:
            periods[previous] = periods[following] = None

    valid = {
        start: powers for start in starts
        if (powers := periods[start]) is not None and not start.second
        and not start.microsecond and start.minute % minutes == 0
    }
    if not valid:
        return None
    latest = max(valid)
    end = latest + step
    if now - end > MAX_REPORT_AGE:
        return None

    history = [powers for start, powers in valid.items() if start >= end - HISTORY]
    deficit_minutes = minutes * sum(generation < load for generation, load in history)
    return BalanceSnapshot(latest, end, *valid[latest], deficit_minutes, minutes * len(history))
