"""Configure the ENTSO-E connection in Home Assistant."""

try:
    import probatio as vol
except ImportError:  # Older Home Assistant versions use voluptuous.
    import voluptuous as vol
    TOKEN_FIELD = "token"
else:
    TOKEN_FIELD = vol.Secret("token") if hasattr(vol, "Secret") else "token"

from homeassistant import config_entries
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import TextSelector, TextSelectorConfig, TextSelectorType

from . import DOMAIN
from .api import async_validate_token

TOKEN_SCHEMA = vol.Schema({
    vol.Required(TOKEN_FIELD): TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD)),
})


class NordicPowerFlowConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Keep a single ENTSO-E connection for all area boundaries."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        return await self._token_form("user", user_input)

    async def async_step_import(self, import_data):
        entry = await self.async_set_unique_id(DOMAIN)
        data = {"token": import_data["token"].strip()}
        if entry and entry.source == config_entries.SOURCE_IMPORT:
            return self.async_update_reload_and_abort(
                entry, data_updates=data, reload_even_if_entry_is_unchanged=False,
                reason="already_configured",
            )
        self._abort_if_unique_id_configured()
        return self.async_create_entry(title="Nordic Power Flow", data=data)

    async def async_step_reconfigure(self, user_input=None):
        return await self._token_form("reconfigure", user_input, self._get_reconfigure_entry())

    async def async_step_reauth(self, entry_data):
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input=None):
        return await self._token_form("reauth_confirm", user_input, self._get_reauth_entry())

    async def _token_form(self, step_id, user_input, entry=None):
        if entry and entry.source == config_entries.SOURCE_IMPORT:
            return self.async_abort(reason="managed_by_yaml")
        errors = {}
        if user_input is not None:
            token = user_input["token"].strip()
            try:
                if not token:
                    raise PermissionError
                await async_validate_token(async_get_clientsession(self.hass), token)
            except PermissionError:
                errors["token"] = "invalid_auth"
            except ConnectionError:
                errors["base"] = "cannot_connect"
            else:
                data = {"token": token}
                if entry:
                    return self.async_update_reload_and_abort(entry, data_updates=data)
                return self.async_create_entry(title="Nordic Power Flow", data=data)
        return self.async_show_form(step_id=step_id, data_schema=TOKEN_SCHEMA, errors=errors)
