"""Serve the bundled dashboard card as a Home Assistant frontend module."""

import asyncio
from dataclasses import dataclass, field
from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration


@dataclass
class _CardRegistration:
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    module_url: str | None = None
    announced: bool = False


async def async_register_card(hass: HomeAssistant, domain: str) -> None:
    """Keep the route and the module registered for the life of this HA instance."""
    state = hass.data.setdefault(f"{domain}.frontend", _CardRegistration())
    async with state.lock:
        if state.announced:
            return
        if state.module_url is None:
            integration = await async_get_integration(hass, domain)
            # Version the directory so relative module imports are refreshed too.
            prefix = f"/{domain}/{integration.version}"
            assets = Path(__file__).parent / "www"
            await hass.http.async_register_static_paths([
                StaticPathConfig(prefix, str(assets), True)
            ])
            state.module_url = f"{prefix}/load-card.js"
        add_extra_js_url(hass, state.module_url)
        state.announced = True
