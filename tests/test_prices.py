"""Exercise market-day boundaries, area coverage and price conversion offline."""

import unittest
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
import sys
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "custom_components" / "nordic_power_flow"))
from prices import read_price_day


TZ = ZoneInfo("Europe/Stockholm")
DAY = date(2026, 12, 10)


def fixture(day, currency="SEK", weighted=False):
    a = datetime.combine(day, time.min, TZ).astimezone(timezone.utc)
    stop = datetime.combine(day + timedelta(days=1), time.min, TZ).astimezone(timezone.utc)
    areas = ["SE3"] if currency == "SEK" else ["GER", "PL"]
    rows = []
    while a < stop:
        minutes = 60 if weighted and len(rows) == 1 else 15
        b = a + timedelta(minutes=minutes)
        value = (-100 if not rows else 0 if len(rows) == 1 else 100)
        rows.append({"deliveryStart": a.isoformat(), "deliveryEnd": b.isoformat(),
                     "entryPerArea": {zone: value for zone in areas}})
        a = b
    return {
        "deliveryDateCET": day.isoformat(), "market": "DayAhead", "currency": currency,
        "exchangeRate": 11.5 if currency == "SEK" else 1,
        "areaStates": [{"state": "Final", "areas": areas}], "multiAreaEntries": rows,
    }


class SpotPricesTest(unittest.TestCase):
    def test_negative_zero_fx_and_end_exclusive(self):
        book = read_price_day(DAY, TZ, fixture(DAY), fixture(DAY, "EUR"))
        start = book["PL"].periods[0].start
        self.assertAlmostEqual(book["SE3"].at(start).price, -.1)
        self.assertAlmostEqual(book["PL"].at(start).price, -1.15)
        self.assertEqual(book["DE_LU"].at(start + timedelta(minutes=15)).price, 0)
        self.assertIsNone(book["PL"].at(start + timedelta(days=1)))

    def test_market_day_and_time_weighted_mean(self):
        for day, size in ((date(2026, 3, 29), 92), (DAY, 96), (date(2026, 10, 25), 100)):
            with self.subTest(day=day):
                book = read_price_day(day, TZ, fixture(day, weighted=True), None)["SE3"]
                self.assertEqual(len(book.periods), size - 3)
                self.assertAlmostEqual(book.summary.mean, (size - 6) * .1 / size)
                self.assertEqual(book.summary.lowest, book.periods[0])
                self.assertEqual(book.summary.highest, book.periods[2])

    def test_missing_prices_leave_partial_day(self):
        sek = fixture(DAY)
        sek["multiAreaEntries"][6]["entryPerArea"]["SE3"] = None
        eur = fixture(DAY, "EUR")
        eur["multiAreaEntries"][7]["entryPerArea"]["PL"] = float("nan")
        book = read_price_day(DAY, TZ, sek, eur)
        self.assertIsNone(book["SE3"].summary)
        self.assertIsNone(book["PL"].summary)
        self.assertIsNotNone(book["DE_LU"].summary)
        self.assertIsNone(book["SE3"].at(book["SE3"].periods[5].end))

    def test_unpublished_areas_unavailable_and_invalid_metadata_rejected(self):
        sek, eur = fixture(DAY), fixture(DAY, "EUR")
        sek["exchangeRate"] = None
        self.assertEqual(set(read_price_day(DAY, TZ, sek, eur)), {"SE3"})
        sek["areaStates"][0]["state"] = "Preliminary"
        self.assertEqual(read_price_day(DAY, TZ, sek, None), {})
        eur["currency"] = "SEK"
        with self.assertRaises(ValueError):
            read_price_day(DAY, TZ, sek, eur)

    def test_overlapping_intervals_rejected_for_that_area(self):
        sek = fixture(DAY)
        sek["multiAreaEntries"].append(sek["multiAreaEntries"][0])
        self.assertNotIn("SE3", read_price_day(DAY, TZ, sek, None))


if __name__ == "__main__":
    unittest.main()
