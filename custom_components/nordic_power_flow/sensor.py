"""Expose physical flows, Swedish power balance and area spot prices."""

from homeassistant.components.sensor import (
    PLATFORM_SCHEMA as SENSOR_PLATFORM_SCHEMA,
    SensorDeviceClass, SensorEntity, SensorStateClass,
)
from homeassistant.config_entries import SOURCE_IMPORT, ConfigEntry
from homeassistant.const import UnitOfPower
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.typing import ConfigType, DiscoveryInfoType
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from . import DOMAIN
from .balance_sensor import async_setup_balance
from .flows import BORDERS, TOTAL, border_key
from .price_sensor import async_setup_price_sensors

try:
    from probatio import Required, Secret
except ImportError:  # Older Home Assistant versions validate YAML with voluptuous.
    from voluptuous import Required
    TOKEN_KEY = Required("token")
else:
    TOKEN_KEY = Required(Secret("token"))

PLATFORM_SCHEMA = SENSOR_PLATFORM_SCHEMA.extend({TOKEN_KEY: cv.string})


async def async_setup_platform(
    hass: HomeAssistant, config: ConfigType, async_add_entities: AddEntitiesCallback,
    discovery_info: DiscoveryInfoType | None = None,
) -> None:
    """Import legacy YAML into the same single config entry as UI setup."""
    hass.async_create_task(
        hass.config_entries.flow.async_init(
            DOMAIN, context={"source": SOURCE_IMPORT}, data={"token": config["token"]}
        )
    )


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    coordinator = entry.runtime_data
    sensors = [
        FlowSensor(coordinator, border_key(a, b), f"Elflöde {a.replace('_', '-')} → {b}")
        for a, b in BORDERS
    ]
    sensors.append(FlowSensor(coordinator, TOTAL, "Sveriges nettoimport"))
    async_add_entities(sensors)
    async_setup_balance(hass, entry, async_add_entities)
    async_setup_price_sensors(hass, entry, async_add_entities)


class FlowSensor(CoordinatorEntity, SensorEntity):
    _attr_device_class = SensorDeviceClass.POWER
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = UnitOfPower.MEGA_WATT
    _attr_suggested_display_precision = 0
    _attr_attribution = "ENTSO-E Transparency Platform"

    def __init__(self, coordinator, key: str, name: str):
        super().__init__(coordinator)
        self._key = key
        self._attr_name = name
        self._attr_unique_id = f"{DOMAIN}_{key}"
        self.entity_id = f"sensor.{DOMAIN}_{key}"

    @property
    def available(self) -> bool:
        return super().available and self._key in self.coordinator.data

    @property
    def native_value(self) -> float | None:
        reading = self.coordinator.data.get(self._key)
        return reading.mw if reading else None

    @property
    def extra_state_attributes(self) -> dict[str, str | float]:
        reading = self.coordinator.data.get(self._key)
        if reading is None:
            return {}
        attributes: dict[str, str | float] = {
            "interval_start": reading.start.isoformat(),
            "interval_end": reading.end.isoformat(),
        }
        if reading.gross_import_mw is not None and reading.gross_export_mw is not None:
            attributes["gross_import_mw"] = reading.gross_import_mw
            attributes["gross_export_mw"] = reading.gross_export_mw
        return attributes
