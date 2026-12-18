"""Shared network and file handling. All dates in provider responses use Philippine time."""
import csv
import json
import os
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from http.client import HTTPException
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
STATE = Path(os.getenv('WEATHER_STATE', ROOT / 'state'))
PH = timezone(timedelta(hours=8))
with (ROOT / 'cities.csv').open(encoding='utf8') as f:
    CITIES = list(csv.DictReader(f))
FIELDS = ['temperature_2m', 'precipitation', 'relative_humidity_2m']


# Write a complete file before making it visible to readers.
def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(value, allow_nan=False, separators=(',', ':')))
    temp.replace(path)


# Retry transient connection or response problems with increasing delays.
def fetch(url, html=False):
    for attempt in range(3):
        try:
            req = Request(url, headers={'User-Agent': 'AmihanPH/1.0 (weather dashboard)'})
            with urlopen(req, timeout=50) as reply:
                raw = reply.read().decode('utf8')
            return raw if html else json.loads(raw)
        except (OSError, ValueError, HTTPException) as error:
            if attempt == 2:
                raise
            print('Retrying', type(error).__name__, flush=True)
            time.sleep(3 * 2**attempt)


# Request the same variables for a group of locations in one round trip.
def weather(endpoint, cities, **params):
    coords = {k: ','.join(c[k] for c in cities) for k in ('lat', 'lon')}
    url = f'https://{endpoint}.open-meteo.com/v1/' + ('archive' if endpoint == 'archive-api' else 'forecast')
    data = fetch(url + '?' + urlencode(dict(latitude=coords['lat'], longitude=coords['lon'],
                 timezone='Asia/Manila', **params), safe=',/'))
    if isinstance(data, dict):
        data = [data]
    if len(data) != len(cities):
        raise ValueError('Wrong number of locations')
    for city, item in zip(cities, data):
        if abs(item['latitude'] - float(city['lat'])) > .5 or abs(item['longitude'] - float(city['lon'])) > .5:
            raise ValueError('Location mismatch')
    return data
