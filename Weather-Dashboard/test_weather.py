"""Offline checks for the actual fitted model and the update code."""
import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch, MagicMock

import sources
import update
from train import MODEL, predict


class TestWeather(unittest.TestCase):
    # Generate a provider response with exact hourly timestamps for boundary tests.
    def fixture(self):
        now = datetime.now(sources.PH).replace(minute=0, second=0, microsecond=0)
        current = dict(zip(update.CURRENT, [26, 29, 78, 1, 14, 1013, 1]))
        current['time'] = now.strftime('%Y-%m-%dT%H:%M')
        times = [(now+timedelta(hours=i)).strftime('%Y-%m-%dT%H:%M') for i in range(-168, 74)]
        hourly = dict(zip(update.HOURLY, [[v]*len(times) for v in [26, 0, 78, 14, 1, 1]]))
        return dict(current=current, hourly=dict(time=times, **hourly))

    # Verify sample counts and the metrics recorded for each fixed lead.
    def test_model(self):
        data = json.loads(MODEL.read_text())
        for w, m in zip(data['weights'], data['scores'], strict=True):
            self.assertEqual(m['trained'], 65520)
            self.assertEqual(m['tested'], (92*24-m['hours'])*10)
            for metric in ['mae', 'baseMae', 'brier', 'baseBrier']:
                self.assertGreaterEqual(m[metric], 0)
            temp, prob = predict(w, '2026-01-01T14:00', 28, 0, 76)
            self.assertTrue(0 <= prob <= 1 and 15 < temp < 45)

    # Confirm the forecast is complete, and alert indicators stop at 24 hours.
    def test_horizons(self):
        sample = self.fixture()
        sample['hourly']['precipitation'][169:175] = [10]*6
        sample['hourly']['wind_speed_10m'][192:194] = [40, 90]
        report = update.forecast(update.prepare(sample), json.loads(MODEL.read_text()))
        self.assertEqual(len(report['past']), 168)
        self.assertEqual(len(report['hours']), 72)
        self.assertEqual(report['alerts'], dict(rain=10, wind=40, flood=60))

    # Reject incomplete and stale input instead of treating gaps as dry weather.
    def test_invalid(self):
        sample = self.fixture()
        sample['hourly']['precipitation'][170] = None
        with self.assertRaises((ValueError, TypeError)):
            update.prepare(sample)
        sample['current']['time'] = '2020-01-01T00:00'
        with self.assertRaises(ValueError):
            update.prepare(sample)

    # Ensure an unknown page or an outage is never interpreted as an all-clear.
    def test_bulletin(self):
        self.assertEqual(update.cyclone_status('<h3>No Active Tropical Cyclone within the Philippine Area of Responsibility</h3>'), 'none')
        self.assertEqual(update.cyclone_status('<h3>Tropical Cyclone Bulletin No. 3</h3>'), 'bulletin')
        self.assertEqual(update.cyclone_status('Typhoon <b>Example</b> Issued at noon'), 'bulletin')
        self.assertEqual(update.cyclone_status('unavailable'), 'unknown')

    # Check that two failed requests are retried before succeeding.
    def test_retries(self):
        response = MagicMock()
        response.__enter__.return_value.read.return_value = b'{"ok":true}'
        with patch('sources.urlopen', side_effect=[TimeoutError(), OSError(), response]), patch('sources.time.sleep') as sleep:
            self.assertTrue(sources.fetch('https://example.org')['ok'])
            self.assertEqual(sleep.call_count, 2)

    # Simulate a provider outage following a successful update in a clean database.
    def test_recovery(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(update, 'STATE', Path(folder)), \
             patch.object(update, 'WEB', Path(folder)/'data'), patch.object(update, 'CITIES', sources.CITIES[:1]), \
             patch.object(update, 'batch', side_effect=[{0:update.prepare(self.fixture())}, {}]), \
             patch.object(update, 'cyclone', side_effect=['none','unknown']):
            self.assertTrue(update.run())
            with closing(sqlite3.connect(update.STATE/'weather.sqlite3')) as db, db:
                db.execute("UPDATE reports SET checked='previous'")
            saved=(update.WEB/'0.json').read_bytes()
            self.assertFalse(update.run())
            self.assertEqual((update.WEB/'0.json').read_bytes(), saved)
            health=json.loads((update.WEB/'health.json').read_text())
            self.assertEqual(health['missing'], ['Manila'])
            self.assertEqual(health['cyclone'], 'unknown')
