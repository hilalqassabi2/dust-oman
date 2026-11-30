"""Daily data update for the dust monitoring site.

Fetches current dust / air quality (Copernicus CAMS via Open-Meteo), weather (Open-Meteo)
and recent daily data for Muscat (NASA POWER). Writes data/latest.json and appends one row
per city per day to data/history.csv. Standard library only.
"""
import csv, json, os, urllib.request, datetime as dt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

CITIES = [
    ("muscat", "مسقط", "عُمان", "oman", 23.59, 58.41), ("salalah", "صلالة", "عُمان", "oman", 17.02, 54.09),
    ("sohar", "صحار", "عُمان", "oman", 24.36, 56.75), ("nizwa", "نزوى", "عُمان", "oman", 22.93, 57.53),
    ("sur", "صور", "عُمان", "oman", 22.57, 59.53), ("duqm", "الدقم", "عُمان", "oman", 19.66, 57.70),
    ("buraimi", "البريمي", "عُمان", "oman", 24.25, 55.79), ("ibri", "عبري", "عُمان", "oman", 23.23, 56.52),
    ("riyadh", "الرياض", "السعودية", "gulf", 24.71, 46.68), ("abudhabi", "أبوظبي", "الإمارات", "gulf", 24.45, 54.38),
    ("doha", "الدوحة", "قطر", "gulf", 25.29, 51.53), ("kuwait", "الكويت", "الكويت", "gulf", 29.38, 47.99),
    ("manama", "المنامة", "البحرين", "gulf", 26.23, 50.59),
]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "dust-monitor-oman/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))


def main():
    lat = ",".join(str(c[4]) for c in CITIES)
    lon = ",".join(str(c[5]) for c in CITIES)
    aq = get(f"https://air-quality-api.open-meteo.com/v1/air-quality?latitude={lat}&longitude={lon}"
             "&current=dust,pm10,pm2_5,aerosol_optical_depth,us_aqi&hourly=dust,pm10"
             "&timezone=Asia%2FMuscat&forecast_days=3")
    wx = get(f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
             "&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=Asia%2FMuscat")
    aq = aq if isinstance(aq, list) else [aq]
    wx = wx if isinstance(wx, list) else [wx]

    cities = []
    for c, a, w in zip(CITIES, aq, wx):
        cur = a["current"]
        cities.append({
            "id": c[0], "name": c[1], "country": c[2], "group": c[3], "lat": c[4], "lon": c[5],
            "current": {
                "time": cur["time"], "dust": cur.get("dust"), "pm10": cur.get("pm10"), "pm2_5": cur.get("pm2_5"),
                "aod": cur.get("aerosol_optical_depth"), "aqi": cur.get("us_aqi"),
                "temp": w["current"].get("temperature_2m"), "rh": w["current"].get("relative_humidity_2m"),
                "wind": w["current"].get("wind_speed_10m"),
            },
            "hourly": {"time": a["hourly"]["time"], "dust": a["hourly"]["dust"], "pm10": a["hourly"]["pm10"]},
        })

    power = None
    try:
        end = dt.date.today()
        start = end - dt.timedelta(days=45)
        p = get("https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M_MAX,WS10M,PRECTOTCORR,RH2M"
                f"&community=RE&longitude=58.41&latitude=23.59&start={start:%Y%m%d}&end={end:%Y%m%d}&format=JSON")
        P = p["properties"]["parameter"]
        dates = [d for d in P["T2M_MAX"] if P["T2M_MAX"][d] > -900]
        power = {"city": "مسقط", "dates": dates,
                 "tmax": [P["T2M_MAX"][d] for d in dates], "wind": [P["WS10M"][d] for d in dates],
                 "rain": [P["PRECTOTCORR"][d] for d in dates], "rh": [P["RH2M"][d] for d in dates]}
    except Exception as e:  # keep the previous NASA block if POWER is down
        print("NASA POWER failed:", e)
        try:
            with open(os.path.join(DATA, "latest.json"), encoding="utf-8") as f:
                power = json.load(f).get("power")
        except Exception:
            pass

    latest = {"updated": dt.datetime.utcnow().replace(microsecond=0).isoformat() + "Z",
              "mode": "saved", "cities": cities, "power": power}
    with open(os.path.join(DATA, "latest.json"), "w", encoding="utf-8") as f:
        json.dump(latest, f, ensure_ascii=False, separators=(",", ":"))

    # append today's row per city (Oman local date)
    hist = os.path.join(DATA, "history.csv")
    header = ["date", "city_id", "city", "pm10_now", "dust_now", "aod_now", "us_aqi_now",
              "pm10_max_today", "dust_max_today", "temp_c", "wind_kmh", "rh_pct"]
    existing = set()
    if os.path.exists(hist):
        with open(hist, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                existing.add((row["date"], row["city_id"]))
    new_file = not os.path.exists(hist) or os.path.getsize(hist) == 0
    with open(hist, "a", encoding="utf-8", newline="") as f:
        wtr = csv.writer(f)
        if new_file:
            wtr.writerow(header)
        for c in cities:
            today = c["current"]["time"][:10]
            if (today, c["id"]) in existing:
                continue
            idx = [i for i, t in enumerate(c["hourly"]["time"]) if t.startswith(today)]
            pm = [c["hourly"]["pm10"][i] for i in idx if c["hourly"]["pm10"][i] is not None]
            du = [c["hourly"]["dust"][i] for i in idx if c["hourly"]["dust"][i] is not None]
            cur = c["current"]
            wtr.writerow([today, c["id"], c["name"], cur["pm10"], cur["dust"], cur["aod"], cur["aqi"],
                          max(pm) if pm else "", max(du) if du else "", cur["temp"], cur["wind"], cur["rh"]])
    print("Updated", len(cities), "cities")


if __name__ == "__main__":
    main()
