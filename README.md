# Dust Storm Monitoring in Oman — Project Website

Graduation project website (University of Technology and Applied Sciences). The site is in Arabic and shows daily dust and air-quality readings for Omani cities and Gulf capitals, protection tips, NASA data, the project infographic and video, a QR code, a quiz game for students, and a supervisor panel.

## What's inside

| Path | Purpose |
| --- | --- |
| `index.html` | Home page: today's reading, 3-day dust forecast, city grid, NASA POWER data, tips, media, survey, QR code |
| `game.html` | "Dust Storm Challenge" quiz game (10 questions, timer, streaks, local leaderboard) |
| `admin.html` | Supervisor panel: edit announcement, survey link, extra tips, game questions; trigger a data update; QR maker |
| `data/config.json` | Site settings edited from the supervisor panel |
| `data/questions.json` | Game question bank |
| `data/latest.json` | Daily data snapshot (written by GitHub Actions; fallback if live APIs fail) |
| `data/history.csv` | Daily archive, one row per city per day — grows automatically and can be used for the project analysis |
| `scripts/fetch_data.py` | Daily data script (Python standard library only) |
| `.github/workflows/update-data.yml` | Runs the script every day at 07:17 Oman time, on manual trigger, and on each push |

## Publish on GitHub Pages

1. Create a new public repository on GitHub, for example `dust-oman`.
2. Upload **all** files and folders from this package, keeping the structure (including the hidden `.github` folder and `.nojekyll`). The easiest way is GitHub Desktop or `git push`; the web uploader may skip hidden folders.
3. In the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / root → Save**.
4. In **Settings → Actions → General → Workflow permissions**, choose **Read and write permissions** and save.
5. Open the **Actions** tab and run **Update dust data** once (or it runs automatically after the first push).
6. The site will be at `https://hilalqassabi2.github.io/dust-oman/`.

## Supervisor panel

Open `admin.html`. It saves changes directly to the repository through the GitHub API.

Create a token at **GitHub → Settings → Developer settings → Fine-grained tokens**:

- Repository access: only this repository
- Permissions: **Contents: Read and write**, **Actions: Read and write**

The token is kept only in the browser session and is never written into the site. Without a valid token the panel can view status but cannot change anything.

## Data sources

1. Dust, PM10, PM2.5, aerosol optical depth and US AQI: Copernicus Atmosphere Monitoring Service (CAMS) forecasts via the Open-Meteo Air Quality API — https://open-meteo.com/en/docs/air-quality-api
2. Temperature, humidity and wind: Open-Meteo Forecast API — https://open-meteo.com/en/docs
3. Daily Muscat data and 2001–2025 climatology: NASA POWER (MERRA-2) — https://power.larc.nasa.gov
4. Air-quality categories (PM10 breakpoints): US EPA AirNow — https://www.airnow.gov/aqi/aqi-basics/
5. Health background: WHO sand and dust storms fact sheet — https://www.who.int/news-room/fact-sheets/detail/sand-and-dust-storms ; WMO Airborne Dust Bulletin 2025 — https://wmo.int/news/media-centre/wmo-highlights-hotspots-health-hazards-and-economic-cost-of-sand-and-dust-storms

Readings are model estimates, not ground-station measurements. For official warnings follow the Oman Meteorology service.

## Credits

Fonts: IBM Plex Sans Arabic and Readex Pro (SIL Open Font License), self-hosted from Fontsource. QR codes: qrcode-generator by Kazuhiko Arase (MIT).
