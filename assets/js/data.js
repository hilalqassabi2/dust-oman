/* Shared data: cities, PM10 levels, NASA POWER climatology (2001–2025). */
window.DUST = {
  cities: [
    { id: 'muscat',   name: 'مسقط',   country: 'عُمان', group: 'oman', lat: 23.59, lon: 58.41 },
    { id: 'salalah',  name: 'صلالة',  country: 'عُمان', group: 'oman', lat: 17.02, lon: 54.09 },
    { id: 'sohar',    name: 'صحار',   country: 'عُمان', group: 'oman', lat: 24.36, lon: 56.75 },
    { id: 'nizwa',    name: 'نزوى',   country: 'عُمان', group: 'oman', lat: 22.93, lon: 57.53 },
    { id: 'sur',      name: 'صور',    country: 'عُمان', group: 'oman', lat: 22.57, lon: 59.53 },
    { id: 'duqm',     name: 'الدقم',  country: 'عُمان', group: 'oman', lat: 19.66, lon: 57.70 },
    { id: 'buraimi',  name: 'البريمي', country: 'عُمان', group: 'oman', lat: 24.25, lon: 55.79 },
    { id: 'ibri',     name: 'عبري',   country: 'عُمان', group: 'oman', lat: 23.23, lon: 56.52 },
    { id: 'riyadh',   name: 'الرياض', country: 'السعودية', group: 'gulf', lat: 24.71, lon: 46.68 },
    { id: 'abudhabi', name: 'أبوظبي', country: 'الإمارات', group: 'gulf', lat: 24.45, lon: 54.38 },
    { id: 'doha',     name: 'الدوحة', country: 'قطر', group: 'gulf', lat: 25.29, lon: 51.53 },
    { id: 'kuwait',   name: 'الكويت', country: 'الكويت', group: 'gulf', lat: 29.38, lon: 47.99 },
    { id: 'manama',   name: 'المنامة', country: 'البحرين', group: 'gulf', lat: 26.23, lon: 50.59 }
  ],
  // US EPA AQI breakpoints for PM10 (µg/m³)
  levels: [
    { max: 54,  key: 'good', name: 'جيد', color: '#2E7D4F', text: '#fff',
      tip: 'الهواء جيد. وقت مناسب للأنشطة في الخارج.' },
    { max: 154, key: 'moderate', name: 'متوسط', color: '#C9A400', text: '#1B2433',
      tip: 'مقبول لمعظم الناس. من لديهم حساسية في التنفس يخففون المجهود الطويل في الخارج.' },
    { max: 254, key: 'usg', name: 'غير صحي للحساسين', color: '#B35418', text: '#fff',
      tip: 'مرضى الربو والأطفال وكبار السن يقللون البقاء في الخارج ويحملون أدويتهم.' },
    { max: 354, key: 'bad', name: 'غير صحي', color: '#B3261E', text: '#fff',
      tip: 'قلّل الخروج، وأغلق النوافذ، وارتدِ كمامة مناسبة إن اضطررت للخروج.' },
    { max: 424, key: 'vbad', name: 'غير صحي جداً', color: '#6A2C91', text: '#fff',
      tip: 'ابقَ في الداخل قدر الإمكان، وتجنّب أي نشاط بدني في الخارج.' },
    { max: Infinity, key: 'haz', name: 'خطِر', color: '#6B1D1D', text: '#fff',
      tip: 'خطر على الجميع. ابقَ في الداخل واتبع تعليمات الجهات الرسمية.' }
  ],
  levelFor(pm10) {
    if (pm10 == null || isNaN(pm10)) return null;
    return this.levels.find(l => pm10 <= l.max);
  },
  // NASA POWER climatology 2001–2025 (MERRA-2 AOD at 550 nm)
  climatology: [
    { name: 'الدوحة', aod: 0.56 }, { name: 'المنامة', aod: 0.56 }, { name: 'الكويت', aod: 0.51 },
    { name: 'الرياض', aod: 0.48 }, { name: 'أبوظبي', aod: 0.45 }, { name: 'مسقط', aod: 0.41, me: true }
  ],
  muscatMonthly: [0.23, 0.30, 0.37, 0.44, 0.46, 0.55, 0.77, 0.59, 0.44, 0.28, 0.22, 0.22],
  months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
};

/* Fetch live data straight from the APIs (CORS enabled). Same shape as data/latest.json. */
window.fetchLiveData = async function () {
  const C = DUST.cities;
  const lat = C.map(c => c.lat).join(','), lon = C.map(c => c.lon).join(',');
  const aqURL = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
    `&current=dust,pm10,pm2_5,aerosol_optical_depth,us_aqi&hourly=dust,pm10&timezone=Asia%2FMuscat&forecast_days=3`;
  const wxURL = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=Asia%2FMuscat`;
  const [aq, wx] = await Promise.all([fetch(aqURL).then(r => r.json()), fetch(wxURL).then(r => r.json())]);
  const AQ = Array.isArray(aq) ? aq : [aq], WX = Array.isArray(wx) ? wx : [wx];
  const cities = C.map((c, i) => ({
    ...c,
    current: {
      time: AQ[i].current.time,
      dust: AQ[i].current.dust, pm10: AQ[i].current.pm10, pm2_5: AQ[i].current.pm2_5,
      aod: AQ[i].current.aerosol_optical_depth, aqi: AQ[i].current.us_aqi,
      temp: WX[i].current.temperature_2m, rh: WX[i].current.relative_humidity_2m, wind: WX[i].current.wind_speed_10m
    },
    hourly: { time: AQ[i].hourly.time, dust: AQ[i].hourly.dust, pm10: AQ[i].hourly.pm10 }
  }));
  let power = null;
  try { power = await fetchPower(); } catch (e) { console.warn('NASA POWER unavailable', e); }
  return { updated: new Date().toISOString(), mode: 'live', cities, power };
};

window.fetchPower = async function () {
  const end = new Date(), start = new Date(Date.now() - 45 * 864e5);
  const f = d => d.toISOString().slice(0, 10).replace(/-/g, '');
  const url = `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M_MAX,WS10M,PRECTOTCORR,RH2M` +
    `&community=RE&longitude=58.41&latitude=23.59&start=${f(start)}&end=${f(end)}&format=JSON`;
  const j = await fetch(url).then(r => r.json());
  const P = j.properties.parameter;
  const dates = Object.keys(P.T2M_MAX).filter(d => P.T2M_MAX[d] > -900);
  return {
    city: 'مسقط', dates,
    tmax: dates.map(d => P.T2M_MAX[d]), wind: dates.map(d => P.WS10M[d]),
    rain: dates.map(d => P.PRECTOTCORR[d]), rh: dates.map(d => P.RH2M[d])
  };
};
