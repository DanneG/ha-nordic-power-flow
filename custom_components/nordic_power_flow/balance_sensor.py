"""Independent polling of Swedish production, load and their difference."""

from datetime import datetime, timedelta, timezone
import logging

from aiohttp import ClientError, ClientTimeout
from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfPower
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.update_coordinator import (
    CoordinatorEntity, DataUpdateCoordinator, UpdateFailed,
)

from . import DOMAIN
from .balance import API_URL, HISTORY, MAX_REPORT_AGE, SOURCE_URL, BalanceSnapshot, read_balance

_LOGGER = logging.getLogger(__name__)
_ENTITIES = {
    "generation": "Sveriges elproduktion",
    "consumption": "Sveriges elförbrukning",
    "power_balance": "Sveriges produktionsbalans",
}


@callback
def async_setup_balance(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    """Add entities immediately and start an independent poll after HA startup."""
    session = async_get_clientsession(hass)

    async def update() -> BalanceSnapshot | None:
        if coordinator.update_interval is None:
            return None
        now = datetime.now(timezone.utc)
        # A delayed latest result still needs 24 full hours of source history.
        start = now - HISTORY - MAX_REPORT_AGE
        params = {"country": "se", "start": int(start.timestamp()), "end": int(now.timestamp())}
        try:
            async with session.get(API_URL, params=params, timeout=ClientTimeout(total=20)) as response:
                response.raise_for_status()
                payload = await response.json()
            return read_balance(payload, now)
        except (ClientError, TimeoutError, ValueError, KeyError, TypeError, AttributeError) as exc:
            raise UpdateFailed(f"Kunde inte läsa Sveriges elbalans från Energy-Charts: {exc}") from exc

    coordinator = DataUpdateCoordinator(
        hass, _LOGGER, config_entry=entry, name=f"{DOMAIN}_sweden_balance",
        update_method=update, always_update=False,
    )
    async_add_entities(BalanceSensor(coordinator, key, name) for key, name in _ENTITIES.items())

    @callback
    def start_polling(started_hass: HomeAssistant) -> None:
        coordinator.update_interval = timedelta(minutes=15)
        entry.async_create_background_task(
            started_hass, coordinator.async_request_refresh(), "Nordic Power Flow Swedish balance",
            eager_start=False,
        )

    entry.async_on_unload(async_at_started(hass, start_polling))


class BalanceSensor(CoordinatorEntity, SensorEntity):
    _attr_device_class = SensorDeviceClass.POWER
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = UnitOfPower.MEGA_WATT
    _attr_suggested_display_precision = 0
    _attr_attribution = "© Fraunhofer ISE, Energy-Charts.info (CC BY 4.0)"

    def __init__(self, coordinator, key: str, name: str):
        super().__init__(coordinator)
        self._key = key
        self._attr_name = name
        self._attr_unique_id = f"{DOMAIN}_sweden_{key}"
        self.entity_id = f"sensor.{self._attr_unique_id}"

    @property
    def available(self) -> bool:
        return super().available and self.coordinator.data is not None

    @property
    def native_value(self) -> float | None:
        data = self.coordinator.data
        return getattr(data, self._key) if data is not None else None

    @property
    def extra_state_attributes(self) -> dict[str, str | int]:
        data = self.coordinator.data
        if data is None:
            return {}
        attrs: dict[str, str | int] = {
            "interval_start": data.start.isoformat(), "interval_end": data.end.isoformat(),
            "source_url": SOURCE_URL,
        }
        if self._key == "power_balance":
            attrs.update(deficit_minutes_24h=data.deficit_minutes_24h,
                         covered_minutes_24h=data.covered_minutes_24h)
        return attrs
