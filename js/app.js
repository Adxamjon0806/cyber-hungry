/* ==========================================================================
   CyberPath — приложение (роутер, прогресс, поиск, квизы)
   ========================================================================== */
(function () {
  'use strict';

  const COURSE = window.COURSE || [];
  const EXTRAS = window.EXTRAS || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------------- Хранилище прогресса ---------------- */
  const KEY = 'cyberpath.progress.v1';
  const THEME_KEY = 'cyberpath.theme';
  let progress = load();

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch (e) { /* приватный режим */ }
  }
  const lessonKey = (mid, i) => mid + ':' + i;
  const isDone = (mid, i) => !!progress[lessonKey(mid, i)];
  function setDone(mid, i, v) {
    if (v) progress[lessonKey(mid, i)] = Date.now(); else delete progress[lessonKey(mid, i)];
    save(); renderSidebar(); updateGlobal();
  }

  /* ---------------- Индексы ---------------- */
  const allModules = [];
  const moduleById = {};
  const partOfModule = {};
  COURSE.forEach(p => p.modules.forEach(m => {
    allModules.push(m); moduleById[m.id] = m; partOfModule[m.id] = p;
  }));
  const totalLessons = allModules.reduce((n, m) => n + m.lessons.length, 0);
  const totalHours = allModules.reduce((n, m) => n + (parseFloat(m.hours) || 0), 0);

  function modStats(m) {
    const done = m.lessons.filter((_, i) => isDone(m.id, i)).length;
    return { done, total: m.lessons.length, pct: m.lessons.length ? Math.round(done / m.lessons.length * 100) : 0 };
  }
  function globalPct() {
    const done = allModules.reduce((n, m) => n + modStats(m).done, 0);
    return { done, total: totalLessons, pct: totalLessons ? Math.round(done / totalLessons * 100) : 0 };
  }

  /* ---------------- Подсветка кода ---------------- */
  const KW = /\b(sudo|apt|apt-get|yum|dnf|pacman|systemctl|service|docker|kubectl|python3?|pip3?|go|gcc|make|git|curl|wget|ssh|scp|nc|ncat|socat|nmap|masscan|gobuster|ffuf|dirb|nikto|hydra|john|hashcat|sqlmap|burpsuite|msfconsole|msfvenom|metasploit|responder|impacket|crackmapexec|nxc|bloodhound|mimikatz|volatility|wireshark|tshark|tcpdump|openssl|gpg|iptables|nft|chmod|chown|grep|awk|sed|find|cat|less|tail|head|sort|uniq|xxd|strings|file|ldd|objdump|readelf|gdb|radare2|r2|strace|ltrace|ps|top|netstat|ss|ip|ifconfig|dig|nslookup|whois|host|echo|export|source|alias|for|while|if|then|fi|do|done|in|function|return|def|class|import|from|as|try|except|with|print|Get-|Set-|New-|Invoke-|Select-)\b/;
  const TOKEN = new RegExp(
    ['(#[^\\n]*)',                         // 1 комментарий
      '(\\/\\/[^\\n]*)',                    // 2 комментарий //
      '("[^"\\n]*"|\'[^\'\\n]*\')',         // 3 строка
      KW.source,                            // 4 ключевое слово
      '(\\b0x[0-9a-fA-F]+\\b|\\b\\d+\\.\\d+\\.\\d+\\.\\d+\\b|\\b\\d+\\b)' // 5 число/IP
    ].join('|'), 'g');

  function highlight(raw) {
    return raw.split('\n').map(line => {
      let prefix = '';
      const pm = line.match(/^(\s*)(\$|#|PS[^>]*>|>>>|C:\\[^>]*>)\s/);
      if (pm && pm[2] !== '#') {
        prefix = pm[1] + '<span class="tok-p">' + esc(pm[2]) + '</span> ';
        line = line.slice(pm[0].length);
      }
      const body = esc(line).replace(TOKEN, (m, c1, c2, str, kw, num) => {
        if (c1 || c2) return '<span class="tok-c">' + (c1 || c2) + '</span>';
        if (str) return '<span class="tok-s">' + str + '</span>';
        if (kw) return '<span class="tok-k">' + kw + '</span>';
        if (num) return '<span class="tok-n">' + num + '</span>';
        return m;
      });
      return prefix + body;
    }).join('\n');
  }

  function enhanceCode(root) {
    $$('pre > code', root).forEach(code => {
      const raw = code.textContent.replace(/\n$/, '');
      code.innerHTML = highlight(raw);
      const pre = code.parentElement;
      if ($('.copy-btn', pre)) return;
      const btn = document.createElement('button');
      btn.className = 'copy-btn'; btn.type = 'button'; btn.textContent = 'copy';
      btn.addEventListener('click', () => {
        const clean = raw.split('\n').map(l => l.replace(/^\s*(\$|PS[^>]*>|>>>|C:\\[^>]*>)\s/, '')).join('\n');
        navigator.clipboard.writeText(clean).then(() => {
          btn.textContent = 'ok'; btn.classList.add('ok');
          setTimeout(() => { btn.textContent = 'copy'; btn.classList.remove('ok'); }, 1400);
        }).catch(() => { btn.textContent = 'err'; });
      });
      pre.appendChild(btn);
    });
  }

  /* ---------------- Сайдбар ---------------- */
  const sideTree = $('#side-tree');
  const openParts = new Set(JSON.parse(localStorage.getItem('cyberpath.open') || '[]'));

  function renderSidebar() {
    const cur = parseHash();
    const curMod = cur.name === 'module' || cur.name === 'lesson' ? cur.args[0] : null;
    if (curMod && partOfModule[curMod]) openParts.add(partOfModule[curMod].id);

    sideTree.innerHTML = COURSE.map(p => {
      const open = openParts.has(p.id) ? ' open' : '';
      const mods = p.modules.map(m => {
        const st = modStats(m);
        const cls = st.pct === 100 ? ' done' : (st.done > 0 ? ' partial' : '');
        const act = m.id === curMod ? ' active' : '';
        return `<a class="side-mod${cls}${act}" href="#/module/${m.id}"><span class="mod-dot"></span><span>${esc(m.title)}</span></a>`;
      }).join('');
      return `<div class="side-part${open}" data-part="${p.id}">
        <button class="side-part-head" type="button">
          <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>
          <span class="side-part-num">${p.num}</span>
          <span>${esc(p.title)}</span>
        </button>
        <div class="side-mods">${mods}</div>
      </div>`;
    }).join('');

    $$('.side-part-head', sideTree).forEach(b => b.addEventListener('click', () => {
      const el = b.parentElement, id = el.dataset.part;
      el.classList.toggle('open');
      if (el.classList.contains('open')) openParts.add(id); else openParts.delete(id);
      try { localStorage.setItem('cyberpath.open', JSON.stringify(Array.from(openParts))); } catch (e) { }
    }));

    $$('.side-link').forEach(a => {
      const r = a.getAttribute('href').replace('#/', '') || 'home';
      a.classList.toggle('active', (cur.name === 'home' && r === '') || cur.name === r || (cur.name === 'home' && r === 'home'));
    });
  }

  function updateGlobal() {
    const g = globalPct();
    $('#global-pct').textContent = g.pct + '%';
    $('#ring-fg').style.strokeDashoffset = String(100 - g.pct);
  }

  /* ---------------- Роутер ---------------- */
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    if (!h) return { name: 'home', args: [] };
    const parts = h.split('/').filter(Boolean);
    const map = { module: 'module', lesson: 'lesson', roadmap: 'roadmap', cheatsheets: 'cheatsheets', glossary: 'glossary', tools: 'tools', progress: 'progress' };
    const name = map[parts[0]] || 'home';
    return { name, args: parts.slice(1) };
  }

  const content = $('#content');

  function route() {
    const r = parseHash();
    const views = {
      home: viewHome, module: viewModule, lesson: viewLesson, roadmap: viewRoadmap,
      cheatsheets: viewCheats, glossary: viewGlossary, tools: viewTools, progress: viewProgress
    };
    const html = (views[r.name] || viewHome)(r.args);
    content.innerHTML = `<div class="fade-in">${html}</div>`;
    window.scrollTo(0, 0);
    enhanceCode(content);
    bindAccordions(content);
    if (r.name === 'lesson') bindLesson(r.args);
    if (r.name === 'module') bindQuiz(r.args[0]);
    if (r.name === 'glossary') bindFilter();
    renderSidebar(); updateGlobal(); closeSidebar();
  }

  /* ---------------- Вьюхи ---------------- */
  function levelBadge(l) {
    const names = { 1: 'новичок', 2: 'средний', 3: 'продвинутый', 4: 'эксперт' };
    return `<span class="badge lvl${l}">${names[l] || 'средний'}</span>`;
  }

  function viewHome() {
    const g = globalPct();
    const next = findNextLesson();
    const parts = COURSE.map(p => {
      const cards = p.modules.map(m => {
        const st = modStats(m);
        return `<a class="card" href="#/module/${m.id}">
          <div class="card-top"><span class="card-ico">${m.icon}</span>${levelBadge(m.level)}</div>
          <h3>${esc(m.title)}</h3>
          <p>${esc(m.summary)}</p>
          <div class="card-meta"><span>${m.lessons.length} уроков</span><span>${m.hours} ч</span><span>${st.pct}%</span></div>
          <div class="mini-bar"><i style="width:${st.pct}%"></i></div>
        </a>`;
      }).join('');
      return `<section class="part-block">
        <div class="part-head"><span class="part-tag">ЧАСТЬ ${p.num}</span><h2>${p.icon} ${esc(p.title)}</h2></div>
        <p class="part-desc">${esc(p.desc)}</p>
        <div class="cards">${cards}</div>
      </section>`;
    }).join('');

    return `
    <div class="hero">
      <span class="pill">// от нуля до гуру</span>
      <h1>Полный курс по кибербезопасности</h1>
      <p class="lead">${COURSE.length} частей, ${allModules.length} модулей, ${totalLessons} уроков, десятки лабораторных и квизов.
      Сеть, Linux, Windows/AD, криптография, веб-эксплуатация, реверс-инжиниринг, малварь, SOC/DFIR, облака и AppSec —
      всё в одном месте, с практикой на каждом шаге.</p>
      <div class="hero-actions">
        <a class="btn" href="${next.href}">${next.label}</a>
        <a class="btn-ghost" href="#/roadmap">Посмотреть роадмап</a>
      </div>
    </div>
    <div class="stats">
      <div class="stat"><div class="stat-n">${allModules.length}</div><div class="stat-l">модулей</div></div>
      <div class="stat"><div class="stat-n">${totalLessons}</div><div class="stat-l">уроков</div></div>
      <div class="stat"><div class="stat-n">~${Math.round(totalHours)}</div><div class="stat-l">часов теории</div></div>
      <div class="stat"><div class="stat-n">${g.pct}%</div><div class="stat-l">пройдено тобой</div></div>
    </div>
    <div class="warn"><strong>Правило номер один.</strong> Всё, что здесь есть, применяется только на своих системах,
    в своей лаборатории или там, где у тебя есть письменное разрешение. Сканирование и эксплуатация чужой
    инфраструктуры без разрешения — уголовная статья почти в любой стране. Начни с модуля по этике и праву.</div>
    ${parts}`;
  }

  function findNextLesson() {
    for (const m of allModules) {
      for (let i = 0; i < m.lessons.length; i++) {
        if (!isDone(m.id, i)) {
          const first = m.id === allModules[0].id && i === 0;
          return { href: `#/lesson/${m.id}/${i}`, label: first ? 'Начать курс →' : 'Продолжить: ' + m.lessons[i].title };
        }
      }
    }
    return { href: '#/progress', label: 'Курс пройден — посмотреть статистику' };
  }

  function viewModule(args) {
    const m = moduleById[args[0]];
    if (!m) return `<h1>Модуль не найден</h1><p><a href="#/">На главную</a></p>`;
    const p = partOfModule[m.id];
    const st = modStats(m);

    const lessons = m.lessons.map((l, i) => `
      <a class="lesson-item${isDone(m.id, i) ? ' done' : ''}" href="#/lesson/${m.id}/${i}">
        <span class="lesson-n">${isDone(m.id, i) ? '&#10003;' : i + 1}</span>
        <span class="lesson-t">${esc(l.title)}</span>
        <span class="lesson-time">${esc(l.time)}</span>
      </a>`).join('');

    const labs = (m.labs || []).map((lab, i) => `
      <div class="lab">
        <div class="lab-title">Лаборатория ${i + 1}: ${esc(lab.title)}</div>
        ${lab.html}
      </div>`).join('');

    const res = (m.resources || []).length ? `<h2>Что почитать и потрогать</h2><ul>${m.resources.map(r =>
      `<li><strong>${esc(r.name)}</strong> — ${esc(r.note)}${r.url ? ` <a href="${r.url}" target="_blank" rel="noopener">↗</a>` : ''}</li>`).join('')}</ul>` : '';

    return `
    <div class="crumbs"><a href="#/">Курс</a> / ЧАСТЬ ${p.num} — ${esc(p.title)}</div>
    <div class="mod-header">
      <div class="mod-meta">${levelBadge(m.level)}<span class="tag">${m.lessons.length} уроков</span><span class="tag">${m.hours} ч</span><span class="tag">${st.pct}% пройдено</span></div>
      <h1>${m.icon} ${esc(m.title)}</h1>
      <p class="lead">${esc(m.summary)}</p>
      <div class="tags">${(m.tags || []).map(t => `<span class="tag">#${esc(t)}</span>`).join('')}</div>
    </div>
    <div class="objectives"><h4>После модуля ты умеешь</h4><ul>${m.objectives.map(o => `<li>${o}</li>`).join('')}</ul></div>
    <h2>Уроки</h2>
    <div class="lesson-list">${lessons}</div>
    ${labs ? '<h2>Практика</h2>' + labs : ''}
    ${res}
    ${m.quiz && m.quiz.length ? renderQuiz(m) : ''}
    <div class="lesson-nav">
      ${prevNextModule(m)}
    </div>`;
  }

  function prevNextModule(m) {
    const idx = allModules.indexOf(m);
    const prev = allModules[idx - 1], next = allModules[idx + 1];
    return (prev ? `<a class="btn-ghost" href="#/module/${prev.id}">← ${esc(prev.title)}</a>` : '<span></span>') +
      (next ? `<a class="btn-ghost" href="#/module/${next.id}">${esc(next.title)} →</a>` : '<span></span>');
  }

  function viewLesson(args) {
    const m = moduleById[args[0]];
    const i = parseInt(args[1], 10);
    if (!m || !m.lessons[i]) return `<h1>Урок не найден</h1><p><a href="#/">На главную</a></p>`;
    const l = m.lessons[i];
    const p = partOfModule[m.id];
    const done = isDone(m.id, i);

    const prev = i > 0 ? `#/lesson/${m.id}/${i - 1}` : `#/module/${m.id}`;
    const nextIdx = i + 1;
    const hasNext = nextIdx < m.lessons.length;
    const nextHref = hasNext ? `#/lesson/${m.id}/${nextIdx}` : `#/module/${m.id}`;

    return `
    <div class="crumbs"><a href="#/">Курс</a> / <a href="#/module/${m.id}">${esc(m.title)}</a> / Урок ${i + 1} из ${m.lessons.length}</div>
    <h1>${esc(l.title)}</h1>
    <div class="tags"><span class="tag">${esc(l.time)} чтения</span>${levelBadge(m.level)}</div>
    <hr>
    <article class="lesson-body">${l.html}</article>
    <div class="done-bar${done ? ' is-done' : ''}" id="done-bar">
      <div>${done ? '<strong>Урок отмечен пройденным.</strong> Отличная работа.' : 'Разобрался с материалом? Отметь урок пройденным — прогресс сохранится в браузере.'}</div>
      <button class="btn${done ? '-ghost' : ''}" id="done-btn" type="button">${done ? 'Снять отметку' : 'Отметить пройденным'}</button>
    </div>
    <div class="lesson-nav">
      <a class="btn-ghost" href="${prev}">← Назад</a>
      <a class="btn-ghost" href="${nextHref}" id="next-btn">${hasNext ? 'Следующий урок →' : 'К модулю и квизу →'}</a>
    </div>`;
  }

  function bindLesson(args) {
    const mid = args[0], i = parseInt(args[1], 10);
    const btn = $('#done-btn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const now = !isDone(mid, i);
      setDone(mid, i, now);
      const bar = $('#done-bar');
      bar.classList.toggle('is-done', now);
      bar.firstElementChild.innerHTML = now
        ? '<strong>Урок отмечен пройденным.</strong> Отличная работа.'
        : 'Разобрался с материалом? Отметь урок пройденным — прогресс сохранится в браузере.';
      btn.textContent = now ? 'Снять отметку' : 'Отметить пройденным';
      btn.className = now ? 'btn-ghost' : 'btn';
      if (now) { const n = $('#next-btn'); if (n) setTimeout(() => { location.hash = n.getAttribute('href'); }, 350); }
    });
  }

  /* ---------------- Квиз ---------------- */
  function renderQuiz(m) {
    const qs = m.quiz.map((q, qi) => `
      <div class="q-item" data-q="${qi}">
        <div class="q-text">${qi + 1}. ${esc(q.q)}</div>
        <div class="q-opts">
          ${q.opts.map((o, oi) => `<label class="q-opt" data-o="${oi}"><input type="radio" name="q${m.id}_${qi}" value="${oi}"><span>${esc(o)}</span></label>`).join('')}
        </div>
        <div class="q-expl" hidden>${esc(q.e)}</div>
      </div>`).join('');
    return `<div class="quiz" id="quiz">
      <h2 class="mt0" style="border:none;padding:0;margin:0 0 6px">Проверка знаний</h2>
      <p style="font-size:14px">${m.quiz.length} вопросов. Проходной балл — 80%.</p>
      ${qs}
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px">
        <button class="btn" id="quiz-check" type="button">Проверить</button>
        <button class="btn-ghost" id="quiz-reset" type="button">Сбросить</button>
      </div>
      <div class="quiz-result" id="quiz-result"></div>
    </div>`;
  }

  function bindQuiz(mid) {
    const m = moduleById[mid];
    if (!m || !m.quiz || !m.quiz.length) return;
    const box = $('#quiz'); if (!box) return;

    $('#quiz-check').addEventListener('click', () => {
      let right = 0, answered = 0;
      $$('.q-item', box).forEach((item, qi) => {
        const q = m.quiz[qi];
        const sel = $('input:checked', item);
        $$('.q-opt', item).forEach(o => o.classList.remove('correct', 'wrong'));
        $$('.q-opt', item)[q.a].classList.add('correct');
        if (sel) {
          answered++;
          const v = parseInt(sel.value, 10);
          if (v === q.a) right++; else $$('.q-opt', item)[v].classList.add('wrong');
        }
        $('.q-expl', item).hidden = false;
      });
      const pct = Math.round(right / m.quiz.length * 100);
      const res = $('#quiz-result');
      res.classList.add('show');
      res.innerHTML = pct >= 80
        ? `Результат: <span style="color:var(--ok)">${right}/${m.quiz.length} (${pct}%)</span> — зачёт. Можно двигаться дальше.`
        : `Результат: <span style="color:var(--warn)">${right}/${m.quiz.length} (${pct}%)</span> — перечитай объяснения ниже вопросов и уроки модуля, потом попробуй снова.${answered < m.quiz.length ? ' Часть вопросов осталась без ответа.' : ''}`;
    });

    $('#quiz-reset').addEventListener('click', () => {
      $$('input[type=radio]', box).forEach(r => r.checked = false);
      $$('.q-opt', box).forEach(o => o.classList.remove('correct', 'wrong'));
      $$('.q-expl', box).forEach(e => e.hidden = true);
      $('#quiz-result').classList.remove('show');
    });
  }

  /* ---------------- Служебные страницы ---------------- */
  function viewRoadmap() {
    const steps = (EXTRAS.roadmap || []).map(s => `
      <div class="rm-step">
        <div class="rm-lvl">${esc(s.level)} · ${esc(s.time)}</div>
        <h3>${esc(s.title)}</h3>
        <p>${s.desc}</p>
        ${s.mods && s.mods.length ? `<div class="tags">${s.mods.map(id => moduleById[id]
      ? `<a class="tag" href="#/module/${id}" style="color:var(--accent-2)">${esc(moduleById[id].title)}</a>` : '').join('')}</div>` : ''}
        ${s.skills ? `<ul>${s.skills.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
      </div>`).join('');
    return `<h1>🗺️ Роадмап: путь от нуля до гуру</h1>
    <p class="lead">Порядок важнее скорости. Ниже — маршрут, по которому реально доходят до уровня, когда тебя берут в
    сильную команду. Ориентиры по времени даны для 10–15 часов практики в неделю.</p>
    <div class="rm">${steps}</div>`;
  }

  function viewCheats() {
    const items = (EXTRAS.cheatsheets || []).map((c, i) => `
      <div class="acc${i === 0 ? ' open' : ''}">
        <button class="acc-head" type="button">${c.icon} ${esc(c.title)}<svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
        <div class="acc-body">${c.html}</div>
      </div>`).join('');
    return `<h1>⚡ Шпаргалки</h1>
    <p class="lead">Команды, которые ты будешь набирать каждый день. Наведи на блок кода — появится кнопка копирования.</p>
    ${items}`;
  }

  function viewGlossary() {
    const items = (EXTRAS.glossary || []).slice().sort((a, b) => a.t.localeCompare(b.t, 'ru'))
      .map(g => `<div class="gl-item" data-term="${esc((g.t + ' ' + g.d).toLowerCase())}">
        <div class="gl-term">${esc(g.t)}</div><div class="gl-def">${g.d}</div></div>`).join('');
    return `<h1>📖 Глоссарий</h1>
    <p class="lead">${(EXTRAS.glossary || []).length} терминов, которые обязан знать любой безопасник.</p>
    <input class="filter-input" id="gl-filter" placeholder="Фильтр: например, XSS, Kerberos, EDR…">
    <div id="gl-list">${items}</div>`;
  }

  function bindFilter() {
    const inp = $('#gl-filter'); if (!inp) return;
    inp.addEventListener('input', () => {
      const q = inp.value.trim().toLowerCase();
      $$('#gl-list .gl-item').forEach(it => {
        it.style.display = !q || it.dataset.term.includes(q) ? '' : 'none';
      });
    });
  }

  function viewTools() {
    const groups = (EXTRAS.tools || []).map(g => `
      <h2>${g.icon} ${esc(g.group)}</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Инструмент</th><th>Зачем</th><th>Типовой запуск</th></tr></thead>
        <tbody>${g.items.map(t => `<tr><td><strong>${esc(t.name)}</strong></td><td>${esc(t.what)}</td><td><code>${esc(t.cmd)}</code></td></tr>`).join('')}</tbody>
      </table></div>`).join('');
    return `<h1>🧰 Арсенал безопасника</h1>
    <p class="lead">Инструменты, сгруппированные по этапам работы. Всё это ставится на Kali/Parrot одной командой или
    уже предустановлено.</p>${groups}`;
  }

  function viewProgress() {
    const g = globalPct();
    const rows = COURSE.map(p => {
      const mods = p.modules.map(m => {
        const st = modStats(m);
        return `<div class="prog-row">
          <span class="prog-name"><a href="#/module/${m.id}">${m.icon} ${esc(m.title)}</a></span>
          <span class="prog-bar"><i style="width:${st.pct}%"></i></span>
          <span class="prog-pct">${st.done}/${st.total}</span>
        </div>`;
      }).join('');
      return `<h2>ЧАСТЬ ${p.num} — ${esc(p.title)}</h2>${mods}`;
    }).join('');
    const doneMods = allModules.filter(m => modStats(m).pct === 100).length;
    return `<h1>📊 Мой прогресс</h1>
    <div class="stats">
      <div class="stat"><div class="stat-n">${g.pct}%</div><div class="stat-l">курс пройден</div></div>
      <div class="stat"><div class="stat-n">${g.done}/${g.total}</div><div class="stat-l">уроков</div></div>
      <div class="stat"><div class="stat-n">${doneMods}/${allModules.length}</div><div class="stat-l">модулей закрыто</div></div>
      <div class="stat"><div class="stat-n">${Math.round(totalHours * g.pct / 100)}</div><div class="stat-l">часов пройдено</div></div>
    </div>
    <div class="note">Прогресс хранится в localStorage этого браузера. Почистишь данные сайта — прогресс уйдёт.
    Экспортируй его кнопкой ниже, если это важно.</div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:24px">
      <button class="btn-ghost" id="exp-btn" type="button">Экспорт прогресса (JSON)</button>
      <label class="btn-ghost" style="cursor:pointer">Импорт<input type="file" id="imp-inp" accept="application/json" hidden></label>
    </div>
    ${rows}`;
  }

  /* ---------------- Аккордеоны ---------------- */
  function bindAccordions(root) {
    $$('.acc-head', root).forEach(h => h.addEventListener('click', () => h.parentElement.classList.toggle('open')));
    const exp = $('#exp-btn', root);
    if (exp) exp.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'cyberpath-progress.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    const imp = $('#imp-inp', root);
    if (imp) imp.addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try { progress = JSON.parse(rd.result); save(); route(); } catch (err) { alert('Не похоже на файл прогресса.'); }
      };
      rd.readAsText(f);
    });
  }

  /* ---------------- Поиск ---------------- */
  const index = [];
  (function buildIndex() {
    const tmp = document.createElement('div');
    COURSE.forEach(p => p.modules.forEach(m => {
      index.push({ title: m.title, path: `ЧАСТЬ ${p.num} · модуль`, href: `#/module/${m.id}`, text: (m.summary + ' ' + (m.tags || []).join(' ')).toLowerCase() });
      m.lessons.forEach((l, i) => {
        tmp.innerHTML = l.html;
        index.push({
          title: l.title, path: `${m.title} · урок ${i + 1}`, href: `#/lesson/${m.id}/${i}`,
          text: (l.title + ' ' + tmp.textContent).toLowerCase().slice(0, 6000)
        });
      });
    }));
    (EXTRAS.glossary || []).forEach(g => index.push({ title: g.t, path: 'Глоссарий', href: '#/glossary', text: (g.t + ' ' + g.d).toLowerCase() }));
    (EXTRAS.cheatsheets || []).forEach(c => index.push({ title: c.title, path: 'Шпаргалки', href: '#/cheatsheets', text: (c.title + ' ' + c.html).toLowerCase() }));
  })();

  const searchInput = $('#search'), searchBox = $('#search-results');

  function doSearch() {
    const q = searchInput.value.trim().toLowerCase();
    if (q.length < 2) { searchBox.hidden = true; return; }
    const words = q.split(/\s+/);
    const hits = index.map(it => {
      let score = 0;
      words.forEach(w => {
        if (it.title.toLowerCase().includes(w)) score += 10;
        const n = it.text.split(w).length - 1;
        score += Math.min(n, 6);
      });
      return { it, score };
    }).filter(h => h.score > 0).sort((a, b) => b.score - a.score).slice(0, 12);

    searchBox.hidden = false;
    searchBox.innerHTML = hits.length
      ? hits.map(h => `<a class="sr-item" href="${h.it.href}"><b>${esc(h.it.title)}</b><span class="sr-path">${esc(h.it.path)}</span></a>`).join('')
      : '<div class="sr-empty">Ничего не найдено</div>';
  }

  searchInput.addEventListener('input', doSearch);
  searchInput.addEventListener('focus', doSearch);
  searchInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') { searchBox.hidden = true; searchInput.blur(); }
    if (e.key === 'Enter') { const f = $('.sr-item', searchBox); if (f) { location.hash = f.getAttribute('href'); searchBox.hidden = true; searchInput.blur(); } }
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('.search-wrap')) searchBox.hidden = true;
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== searchInput && !/input|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault(); searchInput.focus();
    }
  });
  searchBox.addEventListener('click', () => { searchBox.hidden = true; searchInput.value = ''; });

  /* ---------------- Тема / бургер / сброс ---------------- */
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;
  $('#theme-toggle').addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { }
  });

  const sidebar = $('#sidebar'), scrim = $('#scrim');
  function closeSidebar() { sidebar.classList.remove('open'); scrim.classList.remove('show'); }
  $('#burger').addEventListener('click', () => {
    sidebar.classList.toggle('open');
    scrim.classList.toggle('show', sidebar.classList.contains('open'));
  });
  scrim.addEventListener('click', closeSidebar);

  $('#reset-progress').addEventListener('click', () => {
    if (confirm('Точно сбросить весь прогресс по курсу? Это необратимо.')) {
      progress = {}; save(); route();
    }
  });

  /* ---------------- Старт ---------------- */
  window.addEventListener('hashchange', route);
  route();
  setTimeout(() => $('#loader').classList.add('hide'), 220);
})();
