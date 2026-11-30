(function () {
  const $ = id => document.getElementById(id);
  const S = sessionStorage;
  const API = 'https://api.github.com';

  // UTF-8 safe base64
  const b64enc = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), c => c.charCodeAt(0)));

  function msg(id, text, ok) { const m = $(id); m.textContent = text; m.className = 'msg ' + (ok ? 'ok' : 'err'); }
  function cfgRepo() { return { owner: $('owner').value.trim(), repo: $('repo').value.trim(), branch: $('branch').value.trim() || 'main', token: $('token').value.trim() }; }
  function headers(t) { return { 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + t, 'X-GitHub-Api-Version': '2022-11-28' }; }

  async function getFile(path) {
    const r = cfgRepo();
    const res = await fetch(`${API}/repos/${r.owner}/${r.repo}/contents/${path}?ref=${encodeURIComponent(r.branch)}`, { headers: headers(r.token), cache: 'no-store' });
    if (!res.ok) throw new Error(`${res.status} ${(await res.json().catch(() => ({}))).message || ''}`);
    const j = await res.json();
    return { text: b64dec(j.content), sha: j.sha };
  }
  async function putFile(path, text, message) {
    const r = cfgRepo();
    let sha;
    try { sha = (await getFile(path)).sha; } catch (e) {}
    const res = await fetch(`${API}/repos/${r.owner}/${r.repo}/contents/${path}`, {
      method: 'PUT', headers: headers(r.token),
      body: JSON.stringify({ message, content: b64enc(text), sha, branch: r.branch })
    });
    if (!res.ok) throw new Error(`${res.status} ${(await res.json().catch(() => ({}))).message || ''}`);
  }

  // auto-detect owner/repo from a github.io address
  (function detect() {
    const host = location.hostname, seg = location.pathname.split('/').filter(Boolean);
    $('owner').value = S.getItem('gh-owner') || (host.endsWith('.github.io') ? host.split('.')[0] : '');
    $('repo').value = S.getItem('gh-repo') || (host.endsWith('.github.io') ? (seg[0] && !seg[0].endsWith('.html') ? seg[0] : host) : '');
    $('branch').value = S.getItem('gh-branch') || 'main';
    $('token').value = S.getItem('gh-token') || '';
  })();

  $('def-city').innerHTML = DUST.cities.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

  async function connect() {
    const r = cfgRepo();
    if (!r.owner || !r.repo || !r.token) return msg('m-auth', 'أكمل الحقول الأربعة أولاً.', false);
    try {
      const cfg = JSON.parse((await getFile('data/config.json')).text);
      const qs = (await getFile('data/questions.json')).text;
      S.setItem('gh-owner', r.owner); S.setItem('gh-repo', r.repo); S.setItem('gh-branch', r.branch); S.setItem('gh-token', r.token);
      fillForm(cfg); $('qjson').value = qs;
      $('editor').classList.remove('locked');
      msg('m-auth', 'تم الاتصال وتحميل الإعدادات من المستودع.', true);
    } catch (e) {
      msg('m-auth', 'تعذر الاتصال: ' + e.message + ' — تحقق من الاسم والمستودع وصلاحيات الرمز.', false);
    }
  }

  function fillForm(c) {
    const a = c.announcement || {};
    $('a-show').checked = !!a.show; $('a-level').value = a.level || 'info'; $('a-text').value = a.text || '';
    $('s-url').value = c.surveyUrl || ''; $('s-text').value = c.surveyText || '';
    $('tips').value = (c.extraTips || []).join('\n');
    $('def-city').value = c.defaultCity || 'muscat';
    $('site-url').value = c.siteUrl || '';
  }

  async function saveCfg() {
    const url = $('s-url').value.trim();
    if (url && !/^https:\/\//.test(url)) return msg('m-cfg', 'رابط الاستبيان يجب أن يبدأ بـ https://', false);
    const cfg = {
      announcement: { show: $('a-show').checked, level: $('a-level').value, text: $('a-text').value.trim() },
      surveyUrl: url, surveyText: $('s-text').value.trim(),
      extraTips: $('tips').value.split('\n').map(s => s.trim()).filter(Boolean),
      defaultCity: $('def-city').value, siteUrl: $('site-url').value.trim()
    };
    try { await putFile('data/config.json', JSON.stringify(cfg, null, 2) + '\n', 'Update site settings from supervisor panel'); msg('m-cfg', 'تم الحفظ. يظهر التغيير في الموقع خلال دقيقة أو دقيقتين.', true); }
    catch (e) { msg('m-cfg', 'لم يتم الحفظ: ' + e.message, false); }
  }

  async function saveQ() {
    let arr;
    try {
      arr = JSON.parse($('qjson').value);
      if (!Array.isArray(arr) || arr.length < 10) throw new Error('يلزم 10 أسئلة على الأقل');
      arr.forEach((q, n) => {
        if (!q.q || !Array.isArray(q.a) || q.a.length < 2 || typeof q.c !== 'number' || q.c < 0 || q.c >= q.a.length)
          throw new Error('خطأ في السؤال رقم ' + (n + 1));
      });
    } catch (e) { return msg('m-q', 'الملف غير صالح: ' + e.message, false); }
    try { await putFile('data/questions.json', JSON.stringify(arr, null, 2) + '\n', 'Update game questions from supervisor panel'); msg('m-q', `تم حفظ ${arr.length} سؤالاً.`, true); }
    catch (e) { msg('m-q', 'لم يتم الحفظ: ' + e.message, false); }
  }

  async function run() {
    const r = cfgRepo();
    try {
      const res = await fetch(`${API}/repos/${r.owner}/${r.repo}/actions/workflows/update-data.yml/dispatches`, {
        method: 'POST', headers: headers(r.token), body: JSON.stringify({ ref: r.branch })
      });
      if (res.status !== 204) throw new Error(res.status + ' ' + ((await res.json().catch(() => ({}))).message || ''));
      msg('m-run', 'بدأ التحديث. تظهر البيانات الجديدة خلال دقائق.', true);
    } catch (e) { msg('m-run', 'تعذر التشغيل: ' + e.message + ' — تأكد من صلاحية Actions في الرمز.', false); }
  }

  async function status() {
    try {
      const j = await fetch('data/latest.json', { cache: 'no-store' }).then(r => r.json());
      $('k-upd').textContent = (j.updated || '').replace('T', ' ').slice(0, 16) + ' UTC';
      $('k-cities').textContent = (j.cities || []).length;
    } catch (e) {}
    try {
      const t = await fetch('data/history.csv', { cache: 'no-store' }).then(r => r.text());
      const days = new Set(t.trim().split('\n').slice(1).map(l => l.split(',')[0]).filter(Boolean));
      $('k-days').textContent = days.size;
    } catch (e) {}
  }

  let qr = null;
  function makeQR() {
    const url = $('qr-url').value.trim() || location.href.replace(/admin\.html.*$/, '');
    $('qr-url').value = url;
    qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    $('qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }

  $('connect').addEventListener('click', connect);
  $('logout').addEventListener('click', () => { S.removeItem('gh-token'); $('token').value = ''; $('editor').classList.add('locked'); msg('m-auth', 'تم تسجيل الخروج.', true); });
  $('save-cfg').addEventListener('click', saveCfg);
  $('save-q').addEventListener('click', saveQ);
  $('run').addEventListener('click', run);
  $('qr-make').addEventListener('click', makeQR);
  $('qr-dl').addEventListener('click', () => { if (!qr) makeQR(); const a = document.createElement('a'); a.href = qr.createDataURL(12, 4); a.download = 'qr.gif'; a.click(); });
  status(); makeQR();
  if ($('token').value) connect();
})();
