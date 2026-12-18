"""Check the public dashboard and its weather and warning feeds."""
import json
import math
import sys
from datetime import datetime
from http.client import HTTPException
from time import time_ns
from urllib.request import urlopen
from sources import PH, ROOT, CITIES


# Fetch a public file without reusing the last deployment's cached response.
def read(url):
    with urlopen(url + '?check=' + str(time_ns()), timeout=20) as response:
        return response.read()


# Check the public site and optionally compare it with the current build.
def check(base, published=False):
    url = base.rstrip('/') + '/'
    if b'id="dashboard"' not in read(url) or b'data/health.json' not in read(url + 'health.html'):
        raise ValueError('Unexpected home or status page')
    health = json.loads(read(url + 'data/health.json'))
    print(health)
    for field in ['updated', 'oldest']:
        age = datetime.now(PH) - datetime.fromisoformat(health[field])
        if not -900 <= age.total_seconds() < 10800:
            raise ValueError('Stale or invalid ' + field)
    if health['missing'] or health['cyclone'] not in ('none', 'bulletin'):
        raise ValueError('Incomplete feed')
    index = json.loads(read(url + 'data/index.json'))
    if index['health'] != health or len(index['places']) != health['total'] or health['total'] != len(CITIES):
        raise ValueError('Incomplete or inconsistent location index')
    if published and health != json.loads((ROOT/'web/data/health.json').read_text()):
        raise ValueError('The new deployment has not reached Pages yet')
    for i in (0, 1, 2):
        path = f'data/{i}.json'
        report = json.loads(read(url + path))
        place = index['places'][i]
        if report['time'] != place['time'] or place['city'] != CITIES[i]['city']:
            raise ValueError('Inconsistent city data')
        if len(report['hours']) != 72 or len(report['past']) != 168:
            raise ValueError('Missing hourly data')
        for temp, chance, code, day in report['hours']:
            if not math.isfinite(temp) or not 0 <= chance <= 100:
                raise ValueError('Invalid prediction')
        for key in ('rain', 'wind', 'flood'):
            value = report['alerts'][key]
            if not math.isfinite(value) or value < 0:
                raise ValueError('Invalid alert indicator')
        if published and report != json.loads((ROOT/'web'/path).read_text()):
            raise ValueError('The public report differs from the new build')
        print(place['city'], '72 predictions and 3 local indicators verified')


if __name__ == '__main__':
    try:
        check(sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8000/', '--published' in sys.argv)
    except (OSError, HTTPException, ValueError, TypeError, KeyError, IndexError) as error:
        sys.exit(str(error))
