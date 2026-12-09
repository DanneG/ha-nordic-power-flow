"""Serve the bundled dashboard card as a Home Assistant frontend module."""

import asyncio
from dataclasses import dataclass, field
import logging
from pathlib import Path

from aiohttp.web import HTTPTemporaryRedirect
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

_LOGGER = logging.getLogger(__name__)
_CARD = "nordic-flow-card.js"


@dataclass
class _CardRegistration:
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    directory_url: str | None = None
    redirect_ready: bool = False
    announced: bool = False


async def async_register_card(hass: HomeAssistant, domain: str) -> None:
    """Register the bundled card while keeping sensors independent of the UI."""
    state = hass.data.setdefault(f"{domain}.frontend", _CardRegistration())
    async with state.lock:
        if state.directory_url is None:
            try:
                integration = await async_get_integration(hass, domain)
                directory_url = f"/{domain}/{integration.version}"
                assets = Path(__file__).parent / "www"
                await hass.http.async_register_static_paths([
                    StaticPathConfig(directory_url, str(assets), True)
                ])
                state.directory_url = directory_url
            except Exception:
                _LOGGER.exception("Kunde inte registrera effektkartans webbadress")
                return
        if not state.announced:
            try:
                add_extra_js_url(hass, f"{state.directory_url}/load-card.js")
                state.announced = True
            except Exception:
                _LOGGER.exception("Kunde inte ladda Effektkarta som extra frontendmodul")
        if not state.redirect_ready:
            try:
                # The final URL also versions the module's relative imports.
                hass.http.register_redirect(
                    f"/{domain}/{_CARD}", f"{state.directory_url}/{_CARD}",
                    redirect_exc=HTTPTemporaryRedirect,
                )
                state.redirect_ready = True
            except Exception:
                _LOGGER.exception("Kunde inte registrera effektkartans fasta resursadress")
