"""Fit lead-specific regression models against hourly ERA5 estimates."""
import json
import math
from sources import ROOT, STATE, CITIES, FIELDS, save, weather

SITES = CITIES[:10]
START, SPLIT, END = '2025-10-01', '2026-07-01', '2026-09-30'
MODEL = ROOT / 'model.json'


# Cache the original historical responses to make retraining inexpensive.
def download(city, past):
    endpoint = 'previous-runs-api' if past else 'archive-api'
    path = STATE / 'training' / f"{city['city']}-{endpoint}-{START}-{END}.json"
    if not path.exists():
        print(city['city'], endpoint, flush=True)
        fields = [f'{v}_previous_day{d}' for d in (1, 2, 3) for v in FIELDS] if past else FIELDS[:2]
        data = weather(endpoint, [city], start_date=START, end_date=END,
                       hourly=','.join(fields), models='gfs_seamless' if past else 'era5')
        save(path, data[0]['hourly'])
    return json.loads(path.read_text())


# Turn GFS predictions and local time into inputs for both regressions.
def features(stamp, temp, rain, humidity):
    hour = int(stamp[11:13]) * math.pi / 12
    month = int(stamp[5:7]) * math.pi / 6
    return [1, (temp-27)/4, math.log1p(rain), int(rain >= .1), (humidity-80)/15,
            math.sin(hour), math.cos(hour), math.sin(month), math.cos(month)]


# Keep very large or very small odds in a safe numerical range.
def logistic(x):
    return 1 / (1 + math.exp(-max(-35, min(35, x))))


# Calculate the weighted sum of the weather inputs.
def dot(x, w):
    return sum(a*b for a, b in zip(x, w))


# Fit a linear temperature correction and a logistic rain model by batch gradient descent.
def fit(rows):
    n = len(rows[0][0])
    t, r = [0.] * n, [0.] * n
    for _ in range(65):
        dt, dr = [0.] * n, [0.] * n
        for x, delta, wet in rows:
            et, er = dot(x, t) - delta, logistic(dot(x, r)) - wet
            for j, value in enumerate(x):
                dt[j] += et * value
                dr[j] += er * value
        for j in range(n):
            t[j] -= .24 * dt[j] / len(rows)
            r[j] -= 1.8 * dr[j] / len(rows)
    return {'temperature': t, 'rain': r}


# Apply the model for this forecast day to a new hourly prediction.
def predict(weights, stamp, temp, rain, humidity):
    x = features(stamp, temp, rain, humidity)
    return temp + dot(x, weights['temperature']), logistic(dot(x, weights['rain']))


# Compare future predictions with a baseline that repeats conditions at issue time.
def train_day(history, day):
    rows, tests = [], []
    for forecasts, truth in history:
        if truth['time'] != forecasts['time']:
            raise ValueError('Weather timestamps do not align')
        for i, stamp in enumerate(truth['time']):
            values = [forecasts[f'{k}_previous_day{day}'][i] for k in FIELDS]
            temp, rain = [truth[k][i] for k in FIELDS[:2]]
            if None in values + [temp, rain]:
                continue
            if stamp[:10] < SPLIT:
                rows.append((features(stamp, *values), temp-values[0], int(rain >= .1)))
            elif truth['time'][i-day*24][:10] >= SPLIT:
                old_t, old_r = [truth[k][i-day*24] for k in FIELDS[:2]]
                if old_t is not None and old_r is not None:
                    tests.append((stamp, values, temp, int(rain >= .1), old_t, old_r))
    if len(rows) < 40000 or len(tests) < 12000:
        raise ValueError('Incomplete historical data')
    weights = fit(rows)
    totals = [0.] * 4
    for stamp, values, temp, wet, old_t, old_r in tests:
        estimate, chance = predict(weights, stamp, *values)
        totals[0] += abs(estimate - temp)
        totals[1] += abs(old_t - temp)
        totals[2] += (chance - wet)**2
        totals[3] += (int(old_r >= .1) - wet)**2
    metrics = dict(zip(('mae', 'baseMae', 'brier', 'baseBrier'), [round(v/len(tests), 4) for v in totals]))
    metrics.update(hours=day*24, trained=len(rows), tested=len(tests))
    print(metrics, flush=True)
    return weights, metrics


# Train each lead separately and save the fitted parameters and their scores.
def main():
    history = [(download(c, True), download(c, False)) for c in SITES]
    weights, scores = zip(*(train_day(history, d) for d in (1, 2, 3)))
    save(MODEL, dict(weights=weights, scores=scores, cities=[c['city'] for c in SITES],
                     start=START, split=SPLIT, end=END))


if __name__ == '__main__':
    main()
