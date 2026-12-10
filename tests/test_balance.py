"""Verify Sweden's reported generation, load, interval matching and coverage."""

from copy import deepcopy
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "custom_components" / "nordic_power_flow"))
from balance import read_balance


START = datetime(2026, 12, 9, tzinfo=timezone.utc)
STEP = timedelta(minutes=15)
VALUES = {"nuclear": 4509.0, "fossil_gas": 1.2, "hydro_water_reservoir": 8342.3,
          "others": 1489.8, "wind_onshore": 5381.2, "solar": 0.6, "load": 20089.0,
          "cross_border_electricity_trading": -3460.8, "residual_load": 14707.2,
          "renewable_share_of_load": 68.3, "renewable_share_of_generation": 69.6}


def fixture(count=1):
    return {"endpoint": "public_power", "country": "se", "unit": "MW",
            "interval_minutes": 15, "series": [{"id": key} for key in VALUES],
            "data": [{"timestamp": (START + n * STEP).isoformat(), "values": VALUES.copy()}
                     for n in range(count)]}


class BalanceTest(unittest.TestCase):
    def test_swedish_values_and_ignored_trading_shares_and_residual(self):
        b = read_balance(fixture(), START + STEP)
        self.assertEqual((b.generation, b.consumption, b.power_balance), (19724.1, 20089, -364.9))
        self.assertEqual((b.start, b.end, b.deficit_minutes_24h, b.covered_minutes_24h),
                         (START, START + STEP, 15, 15))

    def test_rolling_absolute_day_ending_at_latest_completed_interval(self):
        data = fixture(102)
        # Latest completed row is 99. Slots 0–3 fall outside its trailing day.
        data["data"][4]["values"]["load"] = 0
        data["data"][5]["values"]["load"] = 19724.1
        data["data"][6]["values"]["solar"] = None
        del data["data"][7]
        b = read_balance(data, START + 100 * STEP + timedelta(seconds=3))
        self.assertEqual(b.end, START + 100 * STEP)
        self.assertEqual((b.covered_minutes_24h, b.deficit_minutes_24h), (1410, 1380))

    def test_duplicate_conflict_overlap_missing_stale_and_future(self):
        data = fixture(5)
        data["data"].append(deepcopy(data["data"][0]))  # Identical reading counts once.
        conflict = deepcopy(data["data"][1])
        conflict["values"]["load"] += 1
        data["data"].append(conflict)
        data["data"].append({"timestamp": (START + 2 * STEP + timedelta(minutes=3)).isoformat(),
                             "values": VALUES.copy()})  # Overlaps slots 2 and 3.
        data["data"][4]["values"] = None
        b = read_balance(data, START + 6 * STEP)
        self.assertEqual((b.start, b.covered_minutes_24h), (START, 15))
        self.assertIsNone(read_balance(data, START))
        self.assertIsNone(read_balance(data, START + timedelta(hours=9)))

    def test_incomplete_measurements_are_unavailable_but_zero_is_valid(self):
        for value in (None, float("nan"), -1, True):
            with self.subTest(value=value):
                data = fixture()
                data["data"][0]["values"]["others"] = value
                self.assertIsNone(read_balance(data, START + STEP))
        data = fixture()
        data["data"][0]["values"] = dict.fromkeys(VALUES, 0)
        b = read_balance(data, START + STEP)
        self.assertEqual((b.generation, b.power_balance, b.deficit_minutes_24h), (0, 0, 0))

    def test_schema_or_coverage_change_requires_review(self):
        for key, value in (("unit", "GW"), ("country", "de"), ("interval_minutes", 0),
                           ("endpoint", "public_power_forecast"),
                           ("series", [{"id": "load"}]),
                           ("series", fixture()["series"] + [{"id": "new_generation_type"}])):
            with self.subTest(key=key):
                data = fixture()
                data[key] = value
                with self.assertRaises(ValueError):
                    read_balance(data, START + STEP)

    def test_swedish_dst_repeated_local_hour_remains_two_distinct_instants(self):
        data = fixture(2)
        data["data"][0]["timestamp"] = "2026-10-25T02:00:00+02:00"
        data["data"][1]["timestamp"] = "2026-10-25T02:00:00+01:00"
        b = read_balance(data, datetime(2026, 10, 25, 2, tzinfo=timezone.utc))
        self.assertEqual((b.start.hour, b.covered_minutes_24h), (1, 30))


if __name__ == "__main__":
    unittest.main()
