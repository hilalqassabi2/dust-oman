(function () {
  const $ = id => document.getElementById(id);
  const fmt = (v, d = 0) => (v == null || isNaN(v)) ? '--' : Number(v).toFixed(d);
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  let DATA = null, selected = localStorage.getItem('dust-city') || 'muscat';

  function gaugePos(pm) {
    const seg = [[0, 54, 0, 12], [55, 154, 12, 36], [155, 254, 36, 60], [255, 354, 60, 83], [355, 424, 83, 100]];
    if (pm > 424) return 100;
    for (const [a, b, p, q] of seg) if (pm <= b) return p + (Math.max(pm, a) - a) / (b - a) * (q - p);
    return 0;
  }

  function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

  async function load() {
    let saved = null;
    try { saved = await fetch('data/latest.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null); } catch (e) {}
    try {
      DATA = await Promise.race([fetchLiveData(), timeout(15000)]);
      if (!DATA.power && saved) DATA.power = saved.power;
    } catch (e) {
      console.warn('Live fetch failed, using saved snapshot', e);
      DATA = (saved && saved.cities && saved.cities.length) ? { ...saved, mode: 'saved' } : null;
    }
    if (!DATA) { $('h-tip').textContent = 'تعذر تحميل البيانات الآن. حاول لاحقاً.'; return; }
    renderChips(); renderGrids(); select(selected); renderSparks();
  }

  function renderChips() {
    const g = { oman: 'عُمان', gulf: 'الخليج' };
    let html = '';
    for (const grp of ['oman', 'gulf']) {
      html += `<span class="group">${g[grp]}</span>`;
      DATA.cities.filter(c => c.group === grp).forEach(c => {
        html += `<button class="chip" type="button" data-id="${c.id}" aria-pressed="false">${c.name}</button>`;
      });
    }
    $('chips').innerHTML = html;
    $('chips').querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => select(b.dataset.id)));
  }

  function renderGrids() {
    for (const grp of ['oman', 'gulf']) {
      $('grid-' + grp).innerHTML = DATA.cities.filter(c => c.group === grp).map(c => {
        const L = DUST.levelFor(c.current.pm10);
        return `<button class="city-card" type="button" data-id="${c.id}">
          <div class="n">${c.name}</div>
          <div class="v">${fmt(c.current.pm10)}</div>
          <div class="l"><span class="dot" style="background:${L ? L.color : '#999'}"></span>${L ? L.name : '—'}</div>
        </button>`;
      }).join('');
      $('grid-' + grp).querySelectorAll('.city-card').forEach(b => b.addEventListener('click', () => {
        select(b.dataset.id); document.getElementById('today').scrollIntoView({ behavior: 'smooth' });
      }));
    }
  }

  function select(id) {
    const c = DATA.cities.find(x => x.id === id) || DATA.cities[0];
    selected = c.id; try { localStorage.setItem('dust-city', c.id); } catch (e) {}
    document.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === c.id));
    const cur = c.current, L = DUST.levelFor(cur.pm10);
    $('h-city').textContent = c.name;
    $('h-pm10').textContent = fmt(cur.pm10);
    $('h-level').textContent = L ? L.name : '—';
    if (L) { $('h-level').style.background = L.color; $('h-level').style.color = L.text; }
    $('h-dust').textContent = fmt(cur.dust);
    $('h-aod').textContent = fmt(cur.aod, 2);
    $('h-aqi').textContent = fmt(cur.aqi);
    $('h-temp').textContent = fmt(cur.temp, 1);
    $('h-wind').textContent = fmt(cur.wind);
    $('h-rh').textContent = fmt(cur.rh);
    $('h-tip').textContent = L ? L.tip : '';
    $('h-dot').style.insetInlineStart = gaugePos(cur.pm10 || 0) + '%';
    $('glass').style.setProperty('--dust', Math.min(0.15 + (cur.pm10 || 0) / 300, 0.6).toFixed(2));
    const live = DATA.mode === 'live';
    $('h-mode').textContent = live ? 'مباشر' : 'آخر نسخة محفوظة';
    $('h-mode').className = 'src-badge' + (live ? ' live' : '');
    $('h-time').textContent = (cur.time || DATA.updated || '').replace('T', ' ').slice(0, 16);
    $('f-city').textContent = c.name;
    drawForecast(c);
  }

  function drawForecast(c) {
    const h = c.hourly; if (!h || !h.time) { $('forecast').innerHTML = ''; return; }
    const W = 1000, H = 260, P = { t: 16, b: 34, l: 16, r: 50 };
    const n = h.time.length;
    const vals = h.pm10.concat(h.dust).filter(v => v != null);
    const max = Math.max(60, ...vals) * 1.15;
    const x = i => W - P.r - i * (W - P.l - P.r) / (n - 1);   // time flows right to left
    const y = v => H - P.b - (v / max) * (H - P.t - P.b);
    const line = arr => arr.map((v, i) => v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`).filter(Boolean).join(' ');
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="منحنى توقعات الغبار لمدة ثلاثة أيام في ${c.name}" style="min-width:640px;width:100%;height:auto">`;
    s += `<rect x="${P.l}" y="${y(Math.min(54, max))}" width="${W - P.l - P.r}" height="${y(0) - y(Math.min(54, max))}" fill="#E6D6BA" opacity=".55"/>`;
    [0, Math.round(max / 2), Math.round(max)].forEach(v => {
      s += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="#D9C8A9" stroke-dasharray="3 5"/>`;
      s += `<text x="${W - P.r + 8}" y="${y(v) + 5}" font-size="13" fill="#5B6474" text-anchor="start" direction="ltr">${v}</text>`;
    });
    const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    h.time.forEach((t, i) => {
      if (t.endsWith('T00:00')) {
        const d = new Date(t + ':00');
        s += `<line x1="${x(i)}" x2="${x(i)}" y1="${P.t}" y2="${H - P.b}" stroke="#D9C8A9"/>`;
      }
      if (t.endsWith('T12:00')) {
        const d = new Date(t + ':00');
        s += `<text x="${x(i)}" y="${H - 10}" font-size="14" fill="#3A4556" text-anchor="middle">${days[d.getDay()]}</text>`;
      }
    });
    s += `<polyline points="${line(h.dust)}" fill="none" stroke="#1F6F78" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<polyline points="${line(h.pm10)}" fill="none" stroke="#9A4F12" stroke-width="3.5" stroke-linejoin="round"/>`;
    const nowKey = (c.current.time || '').slice(0, 13);
    const ni = h.time.findIndex(t => t.slice(0, 13) === nowKey);
    if (ni >= 0 && h.pm10[ni] != null) {
      s += `<line x1="${x(ni)}" x2="${x(ni)}" y1="${P.t}" y2="${H - P.b}" stroke="#1B2433" stroke-width="1.5"/>`;
      s += `<circle cx="${x(ni)}" cy="${y(h.pm10[ni])}" r="6" fill="#9A4F12" stroke="#fff" stroke-width="2"/>`;
      s += `<text x="${x(ni) - 8}" y="${P.t + 14}" font-size="14" font-weight="700" fill="#1B2433" text-anchor="end">الآن</text>`;
    }
    $('forecast').innerHTML = s + '</svg>';
  }

  function spark(label, unit, dates, arr, color, digits) {
    const W = 300, H = 90, n = arr.length;
    if (!n) return '';
    const mn = Math.min(...arr), mx = Math.max(...arr), rg = (mx - mn) || 1;
    const pts = arr.map((v, i) => `${(W - 4 - i * (W - 8) / (n - 1)).toFixed(1)},${(H - 6 - (v - mn) / rg * (H - 12)).toFixed(1)}`).join(' ');
    const last = arr[n - 1], d = dates[n - 1];
    const dd = `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
    return `<div class="panel spark"><div class="k">${label}</div>
      <div class="v">${fmt(last, digits)} <span class="small muted">${unit}</span></div>
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label} خلال آخر ${n} يوماً" style="width:100%;height:auto"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/></svg>
      <div class="small muted">آخر يوم متاح: <span class="ltr">${dd}</span> · أعلى ${fmt(mx, digits)} · أدنى ${fmt(mn, digits)}</div></div>`;
  }

  function renderSparks() {
    const p = DATA.power;
    if (!p || !p.dates || !p.dates.length) { $('sparks').innerHTML = '<p class="muted">بيانات ناسا اليومية غير متاحة حالياً.</p>'; return; }
    $('sparks').innerHTML =
      spark('الحرارة العظمى', '°م', p.dates, p.tmax, '#9A4F12', 1) +
      spark('سرعة الرياح', 'م/ث', p.dates, p.wind, '#1F6F78', 1) +
      spark('الرطوبة النسبية', '٪', p.dates, p.rh, '#3A4556', 0) +
      spark('الأمطار', 'مم/يوم', p.dates, p.rain, '#2E7D4F', 2);
  }

  function renderClimate() {
    $('clim-bars').innerHTML = DUST.climatology.map(r =>
      `<div class="bar-row${r.me ? ' me' : ''}"><span>${r.name}</span><div class="bar-track"><div class="bar-fill" style="width:${(r.aod / 0.6 * 100).toFixed(0)}%"></div></div><b class="ltr">${r.aod.toFixed(2)}</b></div>`).join('');
    const mx = Math.max(...DUST.muscatMonthly);
    $('clim-months').innerHTML = DUST.muscatMonthly.map((v, i) => {
      const cls = v === mx ? 'peak' : (v >= 0.44 ? 'hot' : '');
      return `<div class="mcol ${cls}"><span>${v.toFixed(2)}</span><i style="height:${(v / mx * 150).toFixed(0)}px"></i><span>${DUST.months[i].slice(0, 3)}</span></div>`;
    }).join('');
  }

  function renderLevels() {
    const ranges = ['0–54', '55–154', '155–254', '255–354', '355–424', '425+'];
    $('levels').innerHTML = DUST.levels.map((l, i) =>
      `<div class="lv" style="background:${l.color};color:${l.text}"><b>${l.name}</b><span class="ltr">PM10 ${ranges[i]}</span><br><span>${l.tip}</span></div>`).join('');
  }

  async function loadConfig() {
    let cfg = {};
    try { cfg = await fetch('data/config.json', { cache: 'no-store' }).then(r => r.json()); } catch (e) {}
    const a = cfg.announcement || {};
    if (a.show && a.text) {
      $('banner').className = 'banner show ' + (a.level || 'info');
      $('banner-text').textContent = a.text;
    }
    if (cfg.surveyUrl) { $('survey-btn').href = cfg.surveyUrl; }
    else { $('survey-btn').removeAttribute('href'); $('survey-btn').setAttribute('aria-disabled', 'true'); $('survey-btn').textContent = 'الاستبيان قريباً'; }
    if (cfg.surveyText) $('survey-text').textContent = cfg.surveyText;
    if (Array.isArray(cfg.extraTips) && cfg.extraTips.length) {
      $('extra-tips').innerHTML = `<div class="panel" style="margin-top:16px"><h3>نصائح إضافية من فريق المشروع</h3><ul>${cfg.extraTips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
    }
    if (cfg.defaultCity && !localStorage.getItem('dust-city')) selected = cfg.defaultCity;
    renderQR(cfg.siteUrl || location.href.split('#')[0]);
  }

  function renderQR(url) {
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    $('qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    $('qr-url').textContent = url;
    $('qr-dl').onclick = () => {
      const a = document.createElement('a');
      a.href = q.createDataURL(12, 4); a.download = 'dust-site-qr.gif'; a.click();
    };
  }

  renderClimate(); renderLevels();
  loadConfig().then(load);
})();
