"""Publish current spot prices independently of the physical-flow requests."""

import asyncio
from dataclasses import dataclass
from datetime import date, datetime, timedelta, tzinfo
import logging

from aiohttp import ClientError, ClientTimeout

from homeassistant.components.sensor import SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.event import async_track_utc_time_change
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.update_coordinator import CoordinatorEntity, DataUpdateCoordinator
from homeassistant.util import dt as dt_util

from .prices import (
    EUR_AREAS, PRICE_ZONES, SEK_AREAS, AreaPrices, DaySummary, PricePeriod, read_price_day,
)

_LOGGER = logging.getLogger(__name__)
ENDPOINT = "https://dataportal-api.nordpoolgroup.com/api/DayAheadPrices"


@dataclass(frozen=True)
class CurrentPrice:
    day: date
    period: PricePeriod
    summary: DaySummary | None


class PriceCoordinator(DataUpdateCoordinator[dict[str, CurrentPrice]]):
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        super().__init__(hass, _LOGGER, config_entry=entry, name="Nord Pool spotpris", always_update=False)
        self.entry = entry
        self.session = async_get_clientsession(hass)
        self.tz: tzinfo | None = None
        self.books: dict[date, dict[str, AreaPrices]] = {}
        self.retry_after: dict[date, datetime] = {}
        self.lock = asyncio.Lock()
        self.pending: asyncio.Task | None = None
        self.reported_unavailable = False
        self.async_set_updated_data({})

    def _snapshot(self, now: datetime) -> dict[str, CurrentPrice]:
        if self.tz is None:
            return {}
        day = now.astimezone(self.tz).date()
        return {
            zone: CurrentPrice(day, period, book.summary)
            for zone, book in self.books.get(day, {}).items()
            if (period := book.at(now)) is not None
        }

    def _days_to_fetch(self, now: datetime) -> list[date]:
        local = now.astimezone(self.tz)
        days = [local.date()]
        if local.hour >= 15:
            days.append(local.date() + timedelta(days=1))
        return [
            day for day in days if self.retry_after.get(day, now) <= now and
            not all((book := self.books.get(day, {}).get(zone)) and book.summary for zone in PRICE_ZONES)
        ]

    async def _fetch(self, day: date, currency: str, areas) -> dict:
        params = {
            "date": day.isoformat(), "market": "DayAhead", "currency": currency,
            "deliveryArea": ",".join(areas),
        }
        async with self.session.get(ENDPOINT, params=params, timeout=ClientTimeout(total=15)) as response:
            response.raise_for_status()
            payload = await response.json()
        if not isinstance(payload, dict):
            raise ValueError("Invalid Nord Pool response")
        return payload

    async def _load_day(self, day: date) -> None:
        results = await asyncio.gather(
            self._fetch(day, "SEK", SEK_AREAS), self._fetch(day, "EUR", EUR_AREAS),
            return_exceptions=True,
        )
        sek, eur = results
        if isinstance(sek, BaseException):
            raise sek
        # A failed EUR request affects only Germany-Luxembourg and Poland.
        if isinstance(eur, asyncio.CancelledError):
            raise eur
        try:
            incoming = read_price_day(day, self.tz, sek, eur if isinstance(eur, dict) else None)
        except (KeyError, TypeError, ValueError):
            incoming = read_price_day(day, self.tz, sek, None)
        books = self.books.setdefault(day, {})
        for zone, candidate in incoming.items():
            previous = books.get(zone)
            if previous is None or len(candidate.periods) >= len(previous.periods):
                books[zone] = candidate
        if isinstance(eur, Exception):
            raise eur

    async def _async_update_data(self) -> dict[str, CurrentPrice]:
        async with self.lock:
            if self.tz is None:
                self.tz = await dt_util.async_get_time_zone("Europe/Stockholm")
                if self.tz is None:
                    raise ValueError("Market time zone Europe/Stockholm is unavailable")
            now = dt_util.utcnow()
            today = now.astimezone(self.tz).date()
            self.books = {day: book for day, book in self.books.items() if day >= today}
            self.retry_after = {day: value for day, value in self.retry_after.items() if day >= today}
            days = self._days_to_fetch(now)
            for day in days:
                self.retry_after[day] = now + timedelta(minutes=4)
                try:
                    await self._load_day(day)
                except (ClientError, TimeoutError, ValueError, TypeError, KeyError) as err:
                    _LOGGER.debug("Spotpriser för %s kunde inte hämtas: %s", day, err)
                # Publish today before a slow or unpublished tomorrow response.
                if day == today and len(days) > 1:
                    snapshot = self._snapshot(dt_util.utcnow())
                    if snapshot != self.data:
                        self.async_set_updated_data(snapshot)
            snapshot = self._snapshot(dt_util.utcnow())
            if not snapshot and not self.reported_unavailable:
                _LOGGER.warning("Nord Pool saknar tillgängliga spotpriser för aktuell leveransperiod")
            self.reported_unavailable = not snapshot
            return snapshot

    @callback
    def tick(self, now: datetime) -> None:
        snapshot = self._snapshot(now)
        if snapshot != self.data:
            self.async_set_updated_data(snapshot)
        if self.tz and not self._days_to_fetch(now):
            return
        if self.pending is None or self.pending.done():
            self.pending = self.entry.async_create_background_task(
                self.hass, self.async_request_refresh(), "Nordic Power Flow spotpriser", eager_start=False,
            )

    @callback
    def start(self, hass: HomeAssistant) -> None:
        self.entry.async_on_unload(async_track_utc_time_change(
            hass, self.tick, minute=(0, 15, 30, 45), second=0,
        ))
        self.tick(dt_util.utcnow())


@callback
def async_setup_price_sensors(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback,
) -> None:
    coordinator = PriceCoordinator(hass, entry)
    async_add_entities([SpotPriceSensor(coordinator, zone) for zone in PRICE_ZONES])
    entry.async_on_unload(async_at_started(hass, coordinator.start))


class SpotPriceSensor(CoordinatorEntity, SensorEntity):
    _attr_native_unit_of_measurement = "SEK/kWh"
    _attr_suggested_display_precision = 4
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_attribution = "Nord Pool day-ahead market"
    _attr_icon = "mdi:cash"

    def __init__(self, coordinator: PriceCoordinator, zone: str) -> None:
        super().__init__(coordinator)
        self.zone = zone
        self._attr_name = f"Spotpris {zone.replace('_', '-')}"
        self._attr_unique_id = f"nordic_power_flow_price_{zone.lower()}"
        self.entity_id = f"sensor.{self._attr_unique_id}"

    @property
    def available(self) -> bool:
        return super().available and self.zone in self.coordinator.data

    @property
    def native_value(self) -> float | None:
        item = self.coordinator.data.get(self.zone)
        return item.period.price if item else None

    @property
    def extra_state_attributes(self) -> dict:
        item = self.coordinator.data.get(self.zone)
        if item is None:
            return {}
        attrs = {
            "interval_start": item.period.start.isoformat(), "interval_end": item.period.end.isoformat(),
            "market_date": item.day.isoformat(), "day_complete": item.summary is not None,
        }
        if summary := item.summary:
            attrs.update(
                day_min=summary.lowest.price, day_max=summary.highest.price, day_mean=summary.mean,
                day_min_start=summary.lowest.start.isoformat(), day_max_start=summary.highest.start.isoformat(),
            )
        return attrs
