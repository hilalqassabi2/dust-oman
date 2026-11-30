(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const ROUNDS = 10, SECS = 15;
  let bank = [], qs = [], i = 0, score = 0, streak = 0, right = 0, dust = 0.85, timer = null, left = SECS, locked = false;

  function show(id) { ['start', 'play', 'end'].forEach(s => $(s).classList.toggle('hidden', s !== id)); }
  function setDust(v) {
    dust = Math.max(0, Math.min(0.95, v));
    $('dust').style.opacity = dust.toFixed(2);
    $('clean').textContent = `الزجاج نظيف بنسبة ${Math.round((1 - dust) * 100)}٪`;
  }
  function shuffle(a) { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; }

  function board() {
    let b = []; try { b = JSON.parse(localStorage.getItem('dust-board') || '[]'); } catch (e) {}
    return b;
  }
  function renderBoard(el) {
    const b = board();
    el.innerHTML = b.length ? `<h3 style="margin-top:10px">لوحة الأبطال على هذا الجهاز</h3><table class="board"><tbody>${b.map((r, k) =>
      `<tr><td>${k + 1}</td><td>${esc(r.name)}</td><td class="ltr">${r.score}</td></tr>`).join('')}</tbody></table>` : '';
  }

  function start() {
    try { localStorage.setItem('dust-name', $('pname').value.trim()); } catch (e) {}
    qs = shuffle(bank.slice()).slice(0, ROUNDS).map(q => {
      const order = shuffle(q.a.map((t, k) => k));
      return { q: q.q, a: order.map(k => q.a[k]), c: order.indexOf(q.c), why: q.why };
    });
    i = 0; score = 0; streak = 0; right = 0; setDust(0.85);
    show('play'); ask();
  }

  function ask() {
    const q = qs[i]; locked = false;
    $('qn').textContent = i + 1; $('score').textContent = score; $('streak').textContent = streak;
    $('q').textContent = q.q;
    $('answers').innerHTML = q.a.map((t, k) => `<button class="answer" type="button" data-k="${k}">${esc(t)}</button>`).join('');
    $('answers').querySelectorAll('.answer').forEach(b => b.addEventListener('click', () => pick(+b.dataset.k)));
    $('why').classList.add('hidden'); $('next-wrap').classList.add('hidden');
    left = SECS; $('bar').style.width = '100%';
    clearInterval(timer);
    timer = setInterval(() => {
      left -= 0.25; $('bar').style.width = Math.max(0, left / SECS * 100) + '%';
      if (left <= 0) pick(-1);
    }, 250);
    $('answers').querySelector('.answer').focus({ preventScroll: true });
  }

  function pick(k) {
    if (locked) return; locked = true; clearInterval(timer);
    const q = qs[i], btns = $('answers').querySelectorAll('.answer');
    btns.forEach((b, n) => { b.disabled = true; if (n === q.c) b.classList.add('right'); if (n === k && k !== q.c) b.classList.add('wrong'); });
    let msg;
    if (k === q.c) {
      streak++; right++;
      const mult = Math.min(1 + 0.5 * (streak - 1), 3);
      const pts = Math.round((100 + Math.ceil(left) * 10) * mult);
      score += pts; setDust(dust - 0.085 - Math.min(streak, 4) * 0.01);
      msg = `صحيح! +${pts} نقطة${streak > 1 ? ` (سلسلة ×${mult})` : ''}. `;
    } else {
      streak = 0; setDust(dust + 0.06);
      msg = k === -1 ? 'انتهى الوقت! ' : 'إجابة غير صحيحة. ';
    }
    $('score').textContent = score; $('streak').textContent = streak;
    $('why').textContent = msg + q.why; $('why').classList.remove('hidden');
    $('next-wrap').classList.remove('hidden'); $('next').textContent = i === ROUNDS - 1 ? 'النتيجة' : 'التالي';
    $('next').focus({ preventScroll: true });
  }

  function next() { i++; if (i < ROUNDS) ask(); else end(); }

  function end() {
    show('end');
    const clean = Math.round((1 - dust) * 100);
    $('final').textContent = score;
    $('title').textContent = clean >= 85 ? 'زجاج لامع! أنت خبير غبار' : clean >= 55 ? 'عمل جيد، الرؤية أوضح' : 'العاصفة انتصرت هذه المرة';
    $('summary').textContent = `أجبت ${right} من ${ROUNDS} إجابات صحيحة، والزجاج نظيف بنسبة ${clean}٪.`;
    const name = ($('pname').value.trim() || 'لاعب');
    const b = board(); b.push({ name, score }); b.sort((x, y) => y.score - x.score);
    try { localStorage.setItem('dust-board', JSON.stringify(b.slice(0, 5))); } catch (e) {}
    renderBoard($('board-end'));
  }

  async function share() {
    const text = `حصلت على ${score} نقطة في تحدي العاصفة الترابية! جرّب أنت:`;
    const url = location.href;
    if (navigator.share) { try { await navigator.share({ title: 'تحدي العاصفة الترابية', text, url }); } catch (e) {} }
    else { try { await navigator.clipboard.writeText(text + ' ' + url); $('share').textContent = 'تم نسخ الرابط'; } catch (e) {} }
  }

  $('go').addEventListener('click', start);
  $('next').addEventListener('click', next);
  $('again').addEventListener('click', start);
  $('share').addEventListener('click', share);
  try { $('pname').value = localStorage.getItem('dust-name') || ''; } catch (e) {}
  renderBoard($('board-wrap'));
  fetch('data/questions.json', { cache: 'no-store' }).then(r => r.json()).then(j => { bank = j; })
    .catch(() => { $('go').disabled = true; $('go').textContent = 'تعذر تحميل الأسئلة'; });
})();
