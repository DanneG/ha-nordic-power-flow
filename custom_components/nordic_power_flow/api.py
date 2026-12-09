"""Fetch directional physical flows without exposing the API token in errors."""

import asyncio
from datetime import datetime, timedelta, timezone
import logging
from xml.etree import ElementTree as ET

from aiohttp import (
    ClientConnectionError, ClientError, ClientPayloadError, ClientSession,
    ClientSSLError, ClientTimeout, ServerFingerprintMismatch,
)

from .flows import BORDERS, ZONES, Reading, Series, make_snapshot, net_series, parse_document

_LOGGER = logging.getLogger(__name__)
URL = "https://web-api.tp.entsoe.eu/api"
POLL_TIMEOUT = 45
VALIDATION_TIMEOUT = 15


class RateLimited(ConnectionError):
    """ENTSO-E has temporarily limited the requests from this connection."""


class _TemporaryFetchError(ConnectionError):
    """A failed direction can be tried once more in the same polling cycle."""


async def _direction(
    session: ClientSession, token: str, source: str, target: str, now: datetime,
    *, timeout: int = POLL_TIMEOUT,
) -> Series:
    hour = now.replace(minute=0, second=0, microsecond=0)
    params = {
        "securityToken": token,
        "documentType": "A11",
        "out_Domain": ZONES[source],
        "in_Domain": ZONES[target],
        "periodStart": (hour - timedelta(hours=4)).strftime("%Y%m%d%H%M"),
        "periodEnd": (hour + timedelta(hours=1)).strftime("%Y%m%d%H%M"),
    }
    try:
        async with session.get(
            URL, params=params, timeout=ClientTimeout(total=timeout), allow_redirects=False
        ) as response:
            if response.status in (401, 403):
                raise PermissionError("ENTSO-E nekade API-nyckeln")
            if response.status == 429:
                raise RateLimited("ENTSO-E begränsar för tillfället antalet anrop")
            if 500 <= response.status < 600:
                raise _TemporaryFetchError(f"ENTSO-E svarade med HTTP {response.status}")
            if response.status not in (200, 400):
                raise ConnectionError(f"ENTSO-E svarade med HTTP {response.status}")
            payload = await response.read()
            status = response.status
    # aiohttp exceptions may include the URL and its securityToken parameter.
    except (ClientSSLError, ServerFingerprintMismatch):
        raise ConnectionError("Kunde inte verifiera TLS-anslutningen till ENTSO-E") from None
    except TimeoutError:
        raise _TemporaryFetchError(f"ENTSO-E svarade inte inom {timeout} sekunder") from None
    except (ClientConnectionError, ClientPayloadError):
        raise _TemporaryFetchError("Anslutningen till ENTSO-E misslyckades") from None
    except ClientError:
        raise ConnectionError("Kunde inte nå ENTSO-E") from None
    try:
        result = parse_document(payload, source, target)
    except (ValueError, ET.ParseError, OverflowError):
        # Some gateways return an XML acknowledgement in place of HTTP 401.
        description = payload.lower()
        if b"token" in description and any(
            message in description
            for message in (b"invalid security token", b"invalid token", b"unauthori",
                            b"security token is invalid", b"access denied")
        ):
            raise PermissionError("ENTSO-E nekade API-nyckeln") from None
        raise ConnectionError("Kunde inte läsa ENTSO-E:s flödessvar") from None
    if status == 400 and result:
        raise ConnectionError("ENTSO-E avvisade flödesfrågan")
    return result


async def async_validate_token(session: ClientSession, token: str) -> None:
    """A valid A11 or explicit no-data response confirms access."""
    await _direction(
        session, token, "SE3", "SE4", datetime.now(timezone.utc), timeout=VALIDATION_TIMEOUT
    )


async def async_read_flows(session: ClientSession, token: str) -> dict[str, Reading]:
    now = datetime.now(timezone.utc)
    slots = asyncio.Semaphore(4)
    directed = {}
    stop = None
    errors = {}

    async def fetch(source: str, target: str) -> None:
        nonlocal stop
        async with slots:
            if stop is not None:
                return
            try:
                directed[source, target] = await _direction(session, token, source, target, now)
            except (PermissionError, RateLimited) as exc:
                stop = exc
            except ConnectionError as exc:
                errors[source, target] = exc
            else:
                errors.pop((source, target), None)

    await asyncio.gather(*(
        fetch(source, target)
        for a, b in BORDERS
        for source, target in ((a, b), (b, a))
    ))
    retry = [pair for pair, error in errors.items() if isinstance(error, _TemporaryFetchError)]
    if retry and stop is None:
        await asyncio.sleep(2)
        await asyncio.gather(*(fetch(*pair) for pair in retry))
    if stop is not None:
        raise stop
    borders = {
        (a, b): net_series(directed[a, b], directed[b, a], now)
        for a, b in BORDERS if (a, b) in directed and (b, a) in directed
    }
    if errors:
        messages = [f"{source} → {target}: {exc}" for (source, target), exc in errors.items()]
        if not borders:
            raise ConnectionError(messages[0])
        _LOGGER.warning("Flödesdata saknas för %s", ", ".join(messages))
    return make_snapshot(borders)
