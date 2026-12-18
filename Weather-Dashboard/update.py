"""Fetch live weather, save each complete city in SQLite and publish static data."""
import argparse
import json
import math
import re
import sqlite3
import time
from contextlib import closing
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from sources import PH, ROOT, STATE, CITIES, FIELDS, weather, save, fetch
from train import MODEL, predict

BULLETIN = 'https://www.pagasa.dost.gov.ph/tropical-cyclone/severe-weather-bulletin'
WEB = ROOT / 'web' / 'data'
HOURLY = FIELDS + ['wind_speed_10m', 'weather_code', 'is_day']
CURRENT = ['temperature_2m', 'apparent_temperature', 'relative_humidity_2m',
           'weather_code', 'wind_speed_10m', 'pressure_msl', 'is_day']


# Recognize clear bulletin wording and leave all other responses unconfirmed.
def cyclone_status(html):
    body = re.sub(r'<!--.*?-->|<script.*?</script>', '', html, flags=re.S | re.I)
    text = ' '.join(re.sub(r'<[^>]+>', ' ', body).lower().split())
    if re.search(r'tropical cyclone bulletin (?:no\.?\s*\d+|#\s*\d+)', text) or re.search(
            r'(?:tropical depression|tropical storm|typhoon) .{1,90}issued at', text):
        return 'bulletin'
    if 'no active tropical cyclone within the philippine area of responsibility' in text:
        return 'none'
    return 'unknown'


# Check the national bulletin independently of the city forecasts.
def cyclone():
    try:
        return cyclone_status(fetch(BULLETIN, html=True))
    except Exception as exc:
        print('PAGASA unavailable:', exc)
        return 'unknown'


# Calculate local indicators from the next 24 hours of hourly GFS output.
def indicators(hours):
    rain = [row[1] for row in hours[:24]]
    wind = max(row[3] for row in hours[:24])
    peak = max(rain)
    total = sum(rain)
    return dict(rain=round(peak, 1), wind=round(wind, 1), flood=round(total, 1))


# Reject incomplete or stale responses before replacing a working snapshot.
def prepare(item):
    now, hours = item['current'], item['hourly']
    stamp = datetime.fromisoformat(now['time']).replace(tzinfo=PH)
    if not -900 <= (datetime.now(PH) - stamp).total_seconds() <= 7200:
        raise ValueError('Stale weather time')
    idx = hours['time'].index(stamp.strftime('%Y-%m-%dT%H:00'))
    past, future = [], []
    for i in range(idx-167, idx+73):
        expected = stamp.timestamp()//3600 + i-idx
        if i < 0 or datetime.fromisoformat(hours['time'][i]).replace(tzinfo=PH).timestamp() != expected*3600:
            raise ValueError('Wrong hourly sequence')
        row = [hours[k][i] for k in HOURLY]
        if not all(map(math.isfinite, row)):
            raise ValueError('Missing weather variable')
        if i <= idx:
            past.append(row[:2])
        else:
            future.append(row)
    if not all(math.isfinite(now[k]) for k in CURRENT):
        raise ValueError('Missing current conditions')
    return dict(time=stamp.isoformat(), current=[now[k] for k in CURRENT], past=past, raw=future)


# Fetch a batch while letting other locations finish if one fails.
def batch(start):
    group = CITIES[start:start+10]
    try:
        items = weather('api', group, current=','.join(CURRENT), hourly=','.join(HOURLY),
                        past_days=7, forecast_days=4, models='gfs_seamless')
    except Exception as exc:
        print('Batch unavailable:', start, exc)
        return {}
    result = {}
    for i, item in enumerate(items, start):
        try:
            result[i] = prepare(item)
        except (KeyError, ValueError, IndexError, TypeError) as exc:
            print('Skipped', CITIES[i]['city'], exc)
    print('Received', start, len(result), flush=True)
    return result


# Produce all 72 adjusted temperatures and rain probabilities for a city.
def forecast(data, model):
    current = datetime.fromisoformat(data['time']).timestamp()
    data['alerts'] = indicators(data['raw'])
    data['hours'] = []
    for i, row in enumerate(data.pop('raw')):
        stamp = datetime.fromtimestamp(current + (i+1)*3600, PH).isoformat()
        temp, chance = predict(model['weights'][i//24], stamp, *row[:3])
        data['hours'].append([round(temp, 1), round(chance*100), *row[4:]])
    return data


# Save city data and predictions together so interrupted jobs can resume.
def refresh(db, model):
    checked = datetime.now(PH).isoformat()
    with ThreadPoolExecutor(3) as pool:
        storm = pool.submit(cyclone)
        for result in pool.map(batch, range(0, len(CITIES), 10)):
            with db:
                for i, data in result.items():
                    report = forecast(data, model)
                    db.execute('INSERT OR REPLACE INTO reports VALUES (?, ?, ?)',
                               (i, checked, json.dumps(report, separators=(',', ':'))))
        with db:
            db.execute('INSERT OR REPLACE INTO cyclone VALUES (1, ?, ?)', (checked, storm.result()))


# Export only public data and report gaps to the scheduler.
def publish(db, model):
    rows = {i: (checked, json.loads(data)) for i, checked, data in db.execute('SELECT * FROM reports')}
    status = db.execute('SELECT checked, status FROM cyclone').fetchone()
    if not rows or not status:
        raise RuntimeError('No valid snapshot. Check provider connectivity.')
    places, missing = [], []
    for i, city in enumerate(CITIES):
        place = dict(city)
        if i in rows:
            checked, report = rows[i]
            save(WEB / f'{i}.json', report)
            place.update(time=report['time'], current=report['current'], rain=report['past'][-1][1])
        if i not in rows or rows[i][0] != status[0]:
            missing.append(city['city'])
        places.append(place)
    health = dict(updated=status[0], cyclone=status[1], missing=missing, total=len(places),
                  oldest=min(v[1]['time'] for v in rows.values()))
    save(WEB / 'index.json', dict(places=places, health=health, scores=model['scores'], sites=model['cities']))
    save(WEB / 'health.json', health)
    print(health)
    return not missing and status[1] != 'unknown'


# Open the local database and update all locations.
def run():
    STATE.mkdir(parents=True, exist_ok=True)
    model = json.loads(MODEL.read_text())
    with closing(sqlite3.connect(STATE / 'weather.sqlite3')) as db:
        db.executescript('''
            CREATE TABLE IF NOT EXISTS reports (city INTEGER PRIMARY KEY, checked TEXT, data TEXT);
            CREATE TABLE IF NOT EXISTS cyclone (id INTEGER PRIMARY KEY, checked TEXT, status TEXT);
        ''')
        refresh(db, model)
        return publish(db, model)


# Run once for cron or keep refreshing on an hourly schedule.
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--loop', action='store_true')
    args = parser.parse_args()
    if not args.loop:
        raise SystemExit(0 if run() else 2)
    loop()


# Keep serving the last saved weather through network outages.
def loop(delay=0):
    time.sleep(delay)
    while True:
        started = time.monotonic()
        try:
            run()
        except Exception as exc:
            print('Update failed:', exc, flush=True)
        time.sleep(max(60, 3600 - (time.monotonic() - started)))


if __name__ == '__main__':
    main()
