# Amihan · Philippine weather

[Live dashboard](https://renzmaxs.github.io/Amihan-WeatherDashboard/) · [Feed status](https://renzmaxs.github.io/Amihan-WeatherDashboard/health.html) · [Hourly deployments](https://github.com/RenzMaxs/Amihan-WeatherDashboard/actions/workflows/weather.yml)

Amihan opens in Manila. Search 95 places by city, municipality or province, or select a label on the map. The city name identifies the point sampled. Coverage includes a point for each of the 82 provinces and Metro Manila. Province searches do not estimate province-wide averages.

**This is an unofficial forecasting project. Follow [PAGASA](https://www.pagasa.dost.gov.ph/) and local authorities for official warnings.** The landscape is an illustration of Mayon. Weather symbols and figures come from the data pipeline.

## Run locally

Use Python 3.11 or newer with SQLite, internet access and a modern browser. The app, updater, trainer and offline tests use only the Python standard library. There are no API keys or frontend build steps. From the extracted project folder run

```sh
python3 run.py
```

On Windows use `py -3 run.py`. The first start fetches weather before serving the page. Allow a minute or longer if providers retry. Visit [Amihan](http://127.0.0.1:8000/) and [feed status](http://127.0.0.1:8000/health.html). Keep the process running for hourly updates. Ctrl+C stops it. Use only one updater per database. The loopback HTTP server is for local use.

- Press **/** to search, use the arrow keys and Enter to choose a result, and Escape to dismiss. The browser remembers your place and language. Use `?city=0&lang=en` to return to Manila in English.
- Use the map menu to change the measurement. Zoom in and drag for more places. 3D loads on demand and needs WebGL 2. Land heights are exaggerated. The static 2D map uses the same data and stays usable without WebGL.
- Choose **24h**, **48h** or **72h** and **View all hours** to see each hourly estimate. Trends use rolling four-hour or 24-hour intervals. Dates are in Philippine time (UTC+8).
- **Alerts** shows local indicators for the next day and a national tropical cyclone check. **Accuracy** shows the historical comparison. Click the update time for the health check.

## Publish free on GitHub Pages

Keep the app in its own public repository. The workflow must be in the repository root under `.github/workflows/`. A workflow nested inside another project's subfolder will not run. Only the contents of `web/` are deployed.

1. Create an empty **public** GitHub repository, for example `amihan-weather`. Use the standalone ZIP or a copy of this project outside any existing Git checkout. Keep the hidden `.github` and `.gitignore` files. Do not upload the local environment, screenshots or SQLite state.
2. In the extracted directory, replace YOUR_ACCOUNT below with your GitHub username. Push the code using Git credentials configured on your machine.

```sh
git init -b main
git add .
git commit -m "Publish Amihan weather dashboard"
git remote add origin https://github.com/YOUR_ACCOUNT/amihan-weather.git
git push -u origin main
```

3. In **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**. Allow Actions in repository settings. The workflow requests read-only repository contents, Pages write and OIDC identity permissions. If the first push runs before setup, rerun after enabling Pages.
4. In **Actions → Refresh weather and publish**, select **Run workflow** on main. Confirm the tests, refresh and deploy steps finish. Open the Pages URL on the deployment job. No secrets or domain purchase are required.
5. Confirm the time changes on the next run. Check `health.html` and `data/health.json`. Run the external check from another machine, using the real URL.

```sh
python3 monitor.py https://YOUR_ACCOUNT.github.io/amihan-weather/
```

After a complete refresh, the workflow checks the public dashboard, health page, location index and feed timestamps. It compares the live Manila, Cebu City and Davao City reports with the build, including all 72 predictions and three local indicators per city. It retries while Pages propagates the new files. A failed verification marks the run as failed.

The workflow also runs on pushes to main and at minute 17 every hour UTC. It fetches weather and generates new predictions using the checked-in weights. GitHub Pages serves the last deployment between runs. Visitors never call the weather API. Open tabs recheck data every five minutes and on return to the tab.

### Availability, storage and costs

[Pages with a custom workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and [standard GitHub-hosted Actions runners](https://docs.github.com/en/billing/concepts/product-billing/github-actions) can be free for this public, noncommercial project. Pages has a [1 GB published-site limit and a soft 100 GB/month bandwidth limit](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). A private repository may require a paid plan for Pages. A custom domain, larger runners, dedicated compute and managed storage may cost extra.

**Free scheduling has no uptime guarantee.** [GitHub may delay or drop scheduled jobs and disables schedules after 60 days without repository activity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Check Actions regularly and re-enable a disabled schedule. Enable failed-workflow notifications. To detect a site that cannot load at all, run `monitor.py` independently every 10–15 minutes and alert on a nonzero exit. A status page on the same host cannot notify you during a complete outage.

SQLite stores each location's latest complete report, 168 hourly historical estimates, 72 hourly predictions and alert indicators. Each refresh replaces that rolling window. The workflow restores and saves the SQLite file through [Actions cache](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching), which can evict entries after seven days without access or when storage fills. A cache miss rebuilds the database from the providers. This setup does not keep a permanent forecast archive.

For an independent continuous worker, use an always-on machine with a persistent volume. Set `WEATHER_STATE` to a writable directory outside the web root. Run `python3 update.py --loop` under a process supervisor and serve only `web/` through a production HTTPS server. Disable the Pages schedule if switching to this setup. Budget for compute and storage if you don't have a machine already.

### Failures

Network and JSON failures get three attempts with 3 and 6 second delays, each with a 50 second socket timeout. The updater checks time, location, hourly continuity and finite values. If a batch fails it keeps the preceding complete city records when available. Unknown cyclone wording stays unconfirmed. When part of the feed fails, the workflow publishes available data if Manila is present and at least one location refreshed, then flags the run. A completely failed refresh leaves the last site online.

Run `python3 update.py` once for diagnosis. Exit 0 means all feeds succeeded, 2 means degraded data and another nonzero exit indicates a failure. `python3 monitor.py` defaults to localhost and checks the home page, completeness, cyclone check and freshness of the oldest report and refresh time. The site marks data more than three hours old. On a failed first run with no cached reports, check connectivity and rerun.

## Data and limits

- [Open-Meteo Forecast API](https://open-meteo.com/en/docs) supplies GFS seamless model estimates of current conditions, hourly history and forecast inputs. These are gridded estimates. Temperature is at 2 m, wind at 10 m, pressure at mean sea level, and rainfall is the preceding whole hour. Weather symbols use WMO codes. All weather data are attributed to Open-Meteo under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This app groups, rounds and models the original values.
- [Open-Meteo pricing](https://open-meteo.com/en/pricing) lists a noncommercial free API with ceilings of 600 calls/minute, 5,000/hour, 10,000/day and 300,000/month. Large requests count fractionally by location, duration and variable count. We make ten HTTP requests per regular run for 95 points. At a conservative 1.3 units per point that is about 2,964 units/day before retries, retraining or manual runs. Monitor usage if adding locations. A commercial deployment needs appropriate paid API access and endpoint changes.
- [PAGASA Tropical Cyclone Bulletin](https://www.pagasa.dost.gov.ph/tropical-cyclone/severe-weather-bulletin) is a public HTML page. No published automated quota or stable API contract was verified. We check once per refresh plus retries and link to the official source. A change in page layout may require updating `cyclone_status`. The check covers tropical cyclones in the Philippine Area of Responsibility, including typhoons. It does not assign local wind signals or predict tracks.
- Local indicators flag any hourly rain estimate ≥10 mm, sustained wind estimate ≥40 km/h or total rain ≥60 mm in the next 24 hours. These are project thresholds. Flood risk is a rainfall proxy with no river, tide, drainage or soil information. Below threshold does not mean safe. No push notification service is included.
- [Mapzen terrain tiles](https://registry.opendata.aws/terrain-tiles/) supply the relief and elevation data, with global SRTM and GMTED2010 courtesy of USGS and ETOPO1 from NOAA. See [provider credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Both maps use locally packaged data. There are no runtime tile calls.

## Machine learning and evidence

Run `python3 train.py` to reproduce the fit. Original responses are cached in `state/training/`. Training uses the first ten coordinates in `cities.csv` from October 1, 2025 through June 30, 2026. A separate July 1 through September 30, 2026 test period excludes any prediction whose issue time precedes the split. Each lead has 65,520 training examples. The ten places are Manila, Cebu City, Davao City, Baguio, Legazpi, Iloilo City, Puerto Princesa, Zamboanga City, Tuguegarao and Tacloban.

[Historical GFS forecasts](https://open-meteo.com/en/docs/previous-runs-api) at fixed 24, 48 and 72 hour leads are paired by valid hour and location with [ERA5 reanalysis](https://open-meteo.com/en/docs/historical-weather-api). For each lead, linear regression learns temperature residuals and logistic regression learns the probability of at least 0.1 mm in one hour. Inputs include GFS temperature, humidity, log precipitation, a rain indicator and cyclic local hour and month. Batch gradient descent is deterministic for a fixed dataset.

| Lead | Held-out hours across sites | ML temperature MAE | Baseline MAE | ML rain Brier | Baseline Brier |
|---|---:|---:|---:|---:|---:|
| 24 h | 21,840 | 1.0309°C | 0.6558°C | 0.2077 | 0.2831 |
| 48 h | 21,600 | 1.0647°C | 0.8159°C | 0.2096 | 0.3174 |
| 72 h | 21,360 | 1.0861°C | 0.8842°C | 0.2111 | 0.3449 |

Lower is better for both. The persistence baseline repeats ERA5 temperature and the binary wet/dry outcome at the forecast issue hour. Mean absolute error averages the absolute temperature difference. Brier score averages squared probability error against 0 or 1. The rain model beat this simple baseline. Temperature persistence won at every tested lead. This comparison does not establish improvement over raw GFS or station accuracy.

Live predictions use the 24-hour model for hours 1–24, the 48-hour model for 25–48 and the 72-hour model for 49–72. Validation covers the three fixed leads at those ten locations only. Hourly jobs refresh predictions. Retraining is separate. When changing training dates or sites, update the accuracy explanation, test expectations, cached files and table along with the fitted weights.

## Files and tests

| Path | Purpose |
|---|---|
| `run.py` | Local HTTP server and hourly worker |
| `sources.py` | Paths, time zone, city loading, Open-Meteo requests, retries and atomic JSON writes |
| `cities.csv` | City or locality, province and approximate latitude and longitude. Keep row order stable because IDs are row positions |
| `train.py`, `model.json` | Historical download, fitting, scoring and inference code, then learned parameters and measured scores |
| `update.py` | Cyclone parsing, batch updates, SQLite writes and JSON publication |
| `monitor.py` | External availability and freshness check |
| `test_weather.py` | Six offline model, data quality, bulletin and recovery tests |
| `browser_check.py` | Optional browser interaction suite using Python Playwright |
| `.github/workflows/weather.yml` | Scheduled and manual Pages workflow |
| `web/index.html`, `web/style.css` | Dashboard markup, responsive layout, visual states and motion rules |
| `web/app.js` | English and Filipino labels, current readings, charts, alerts, search, map projection, controls and polling |
| `web/terrain.js` | Lazy WebGL terrain, shaders, lighting and cleanup |
| `web/health.html` | Browser health check with a one-minute refresh |
| `web/assets/mark.svg`, `mayon.webp` | Custom sunrise mark and original AI-generated decorative Mayon illustration |
| `web/assets/relief.webp`, `elevation.png` | Hillshaded Web Mercator texture and 12 m per grayscale level height field. Both cover Mapzen zoom 7 tiles x 103–111, y 55–63 |
| `web/assets/icons.svg` | Selected [Solar](https://www.figma.com/community/file/1166831539721848736) line icons from 480 Design, adapted as symbols under CC BY 4.0 |
| Other weather SVGs and `MIT.txt` | Day, night, cloud, rain, fog and thunder symbols from [Bas Milius](https://github.com/basmilius/weather-icons), with motion removed |
| `host.woff2`, `OFL.txt` | Host Grotesk variable font and license |
| `gsap.min.js` | Local GSAP 3.15.1 bundle under the [GSAP standard license](https://gsap.com/standard-license/) |
| `three/three.module.js`, `three/three.core.js`, `three/LICENSE` | Local Three.js r187 renderer, core and MIT license |
| `state/weather.sqlite3`, `state/training/*.json` | Generated local rolling database and optional training cache |
| `web/data/index.json`, `web/data/<id>.json`, `web/data/health.json` | Generated national index, per-place forecasts and feed status |
| `CHECKS.md` | Release checks, open visual findings, testing limits and skills used |
| `PRODUCT.md`, `DESIGN.md`, `.impeccable/` | Product requirements, visual system and design records |
| `.gitignore` | Keeps local caches, generated weather files and testing outputs outside Git |

Run `python3 -m unittest -v` without network access. With the server running, use `python3 monitor.py` and optionally `.venv/bin/python browser_check.py` in a test environment with Playwright, Chromium and WebKit. Test dependencies are separate from production. The authored functions carry short comments. Third-party bundles retain upstream source and license notices.
