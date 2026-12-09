"""Physical power flows between Sweden and its neighbours."""

from datetime import timedelta
import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.typing import ConfigType
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import async_read_flows
from .flows import Reading
from .frontend import async_register_card

DOMAIN = "nordic_power_flow"
PLATFORMS = [Platform.SENSOR]
_LOGGER = logging.getLogger(__name__)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Load the card during component setup, before config entries fetch data."""
    await async_register_card(hass, DOMAIN)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    session = async_get_clientsession(hass)

    async def update() -> dict[str, Reading]:
        # A manual entity refresh can arrive while HA is still starting.
        if coordinator.update_interval is None:
            return {}
        try:
            return await async_read_flows(session, entry.data["token"])
        except PermissionError as exc:
            raise ConfigEntryAuthFailed(str(exc)) from None
        except ConnectionError as exc:
            raise UpdateFailed(str(exc)) from None

    coordinator = DataUpdateCoordinator(
        hass, _LOGGER, config_entry=entry, name=DOMAIN, update_method=update,
        always_update=False,
    )
    # Register entities immediately. An empty snapshot makes them unavailable.
    coordinator.async_set_updated_data({})
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    @callback
    def start_polling(started_hass: HomeAssistant) -> None:
        coordinator.update_interval = timedelta(minutes=15)
        entry.async_create_background_task(
            started_hass,
            coordinator.async_request_refresh(),
            "Nordic Power Flow initial refresh",
            eager_start=False,
        )

    entry.async_on_unload(async_at_started(hass, start_polling))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
