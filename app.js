/* MenteWiki — wiki con Firebase (Authentication + Firestore).
   El contenido se guarda en la nube y lo ve cualquier visitante.
   Solo el usuario administrador creado en Firebase puede editarlo. */
(function () {
  'use strict';

  const fbOK = typeof firebase !== 'undefined'
    && typeof firebaseConfig !== 'undefined'
    && !!firebaseConfig.apiKey
    && !/PEGA/i.test(firebaseConfig.apiKey);
  let auth = null, docRef = null;
  let currentUser = null;
  let ready = !fbOK; // sin Firebase configurado se muestra el contenido de ejemplo
  if (fbOK) {
    firebase.initializeApp(firebaseConfig);
    auth = firebase.auth();
    docRef = firebase.firestore().collection('wiki').doc('main');
  }

  /* ---------- Datos por defecto (placeholders) ---------- */
  const defaults = {
    site: {
      name: 'MenteWiki',
      heroTitle: 'Encuentra el contenido psicológico más claro y confiable',
      heroText: 'Artículos, guías y recursos sobre psicología, neurociencias y bienestar. Texto de ejemplo: reemplázalo desde el panel de administrador.',
      searchPlaceholder: 'Busca un tema, por ejemplo: ansiedad',
      footer: '© 2026 MenteWiki · Contenido de ejemplo con fines informativos. No sustituye la atención profesional.'
    },
    menu: {
      links: [
        { label: 'Todos los artículos', href: '#/all', badge: '' },
        { label: 'Centro de recursos', href: '#/cat/Recursos', badge: 'Nuevo' },
        { label: 'Guía para colaborar', href: '#/article/a5', badge: '' }
      ],
      categories: [
        { name: 'Psicología', items: ['Psicología clínica', 'Psicología social y relaciones personales', 'Cognición e inteligencia', 'Personalidad', 'Psicología educativa y del desarrollo'] },
        { name: 'Neurociencias', items: ['Cerebro y conducta', 'Memoria y aprendizaje', 'Sueño'] },
        { name: 'Salud y bienestar', items: ['Manejo del estrés', 'Hábitos saludables', 'Mindfulness'] },
        { name: 'Recursos', items: ['Guías descargables', 'Lecturas recomendadas'] }
      ]
    },
    sections: [
      {
        id: 's1', title: 'Sobre este proyecto',
        text: 'Este es un bloque de texto de ejemplo. Describe aquí la misión de tu wiki, a quién va dirigida y cómo pueden participar los lectores.',
        bullets: ['Contenido revisado y ordenado por categorías', 'Búsqueda rápida de artículos', 'Recursos para estudiantes y profesionales']
      },
      {
        id: 's2', title: 'Cómo usar la wiki',
        text: '',
        bullets: ['Abre el menú lateral para explorar categorías', 'Usa el buscador para encontrar temas concretos', 'Inicia sesión como administrador para editar el contenido']
      }
    ],
    articles: [
      { id: 'a1', title: 'Introducción a la psicología clínica', category: 'Psicología', sub: 'Psicología clínica', summary: 'Un recorrido general por los objetivos, métodos y áreas de trabajo de la psicología clínica.', body: '## ¿Qué es?\nTexto de ejemplo sobre la definición de la disciplina y su campo de acción.\n\n## Áreas principales\n- Evaluación y diagnóstico\n- Intervención psicoterapéutica\n- Investigación y prevención\n\n## Para seguir leyendo\nAquí puedes añadir referencias y lecturas recomendadas.', author: 'Equipo editorial', date: '2026-11-01' },
      { id: 'a2', title: 'Cómo funciona la memoria de trabajo', category: 'Neurociencias', sub: 'Memoria y aprendizaje', summary: 'Resumen de ejemplo sobre los componentes de la memoria a corto plazo y su relación con el aprendizaje.', body: '## Idea central\nPárrafo de ejemplo que explica el concepto con lenguaje sencillo.\n\n## Puntos clave\n- Capacidad limitada\n- Se entrena con práctica\n- Influye en la comprensión lectora', author: 'Equipo editorial', date: '2026-11-05' },
      { id: 'a3', title: 'Cinco hábitos para manejar el estrés', category: 'Salud y bienestar', sub: 'Manejo del estrés', summary: 'Estrategias cotidianas, descritas con texto de ejemplo, para reducir la tensión del día a día.', body: '## Hábitos\n- Respiración diafragmática\n- Pausas activas\n- Higiene del sueño\n- Actividad física regular\n- Tiempo para el ocio\n\n## Nota\nSi el malestar es intenso o persistente, consulta a un profesional de la salud.', author: 'Equipo editorial', date: '2026-11-09' },
      { id: 'a4', title: 'Rasgos de personalidad: el modelo de los cinco grandes', category: 'Psicología', sub: 'Personalidad', summary: 'Descripción de ejemplo de los cinco factores y cómo se evalúan.', body: '## Los cinco factores\n- Apertura a la experiencia\n- Responsabilidad\n- Extraversión\n- Amabilidad\n- Neuroticismo\n\n## Comentarios\nEspacio para ampliar cada rasgo con ejemplos.', author: 'Equipo editorial', date: '2026-11-12' },
      { id: 'a5', title: 'Guía para colaborar con la wiki', category: 'Recursos', sub: 'Guías descargables', summary: 'Pasos de ejemplo para proponer, redactar y publicar nuevos artículos.', body: '## Antes de escribir\n- Elige un tema y una categoría\n- Define un resumen de dos líneas\n\n## Formato\nUsa subtítulos con ## y viñetas con un guion al inicio de la línea. Para negritas usa **doble asterisco**.', author: 'Administración', date: '2026-11-15' }
    ]
  };

  /* ---------- Persistencia (Firestore) ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  let db = clone(defaults);
  function save() {
    if (!fbOK) {
      alert('Firebase no está configurado: los cambios no se guardarán. Revisa firebase-config.js.');
      return Promise.resolve();
    }
    return docRef.set(clone(db)).catch(e => {
      console.error(e);
      alert('No se pudo guardar. ' + (e.code === 'permission-denied'
        ? 'Tu usuario no tiene permiso de escritura (revisa las reglas de Firestore).'
        : 'Revisa tu conexión.'));
    });
  }
  function isAdmin() { return !!currentUser; }

  /* ---------- Utilidades ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const uid = () => 'x' + Math.random().toString(36).slice(2, 9);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeHref = h => /^(#|https?:\/\/)/i.test(h) ? h : '#/';
  const inline = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  function renderBody(text) {
    const lines = String(text || '').split('\n');
    let html = '', inList = false;
    const closeList = () => { if (inList) { html += '</ul>'; inList = false; } };
    lines.forEach(raw => {
      const l = raw.trimEnd();
      if (/^##\s+/.test(l)) { closeList(); html += '<h2>' + inline(l.replace(/^##\s+/, '')) + '</h2>'; }
      else if (/^[-•*]\s+/.test(l)) { if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + inline(l.replace(/^[-•*]\s+/, '')) + '</li>'; }
      else if (l.trim() === '') { closeList(); }
      else { closeList(); html += '<p>' + inline(l) + '</p>'; }
    });
    closeList();
    return html;
  }

  /* ---------- Modal genérico ---------- */
  function modal(opts) {
    const root = $('#modalRoot');
    const ov = document.createElement('div');
    ov.className = 'modal-ov';
    const fieldHTML = f => {
      let input;
      const v = esc(f.value == null ? '' : f.value);
      if (f.type === 'textarea') input = `<textarea name="${f.name}" rows="${f.rows || 5}" ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''}>${v}</textarea>`;
      else if (f.type === 'select') input = `<select name="${f.name}">${f.options.map(o => `<option value="${esc(o)}" ${o === f.value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
      else input = `<input name="${f.name}" type="${f.type || 'text'}" value="${v}" ${f.required ? 'required' : ''} ${f.autocomplete ? `autocomplete="${f.autocomplete}"` : ''}>`;
      const tools = f.tools ? `<div class="tools" data-for="${f.name}"><button type="button" data-ins="bullet">• Viñeta</button><button type="button" data-ins="h2">Subtítulo</button><button type="button" data-ins="bold">Negrita</button></div>` : '';
      return `<div class="field"><label>${esc(f.label)}</label>${tools}${input}${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}</div>`;
    };
    ov.innerHTML = `<form class="modal" autocomplete="off"><h2>${esc(opts.title)}</h2><p class="err" hidden></p>${opts.fields.map(fieldHTML).join('')}<div class="modal-actions"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn">${esc(opts.saveLabel || 'Guardar')}</button></div></form>`;
    root.appendChild(ov);
    const form = $('form', ov);
    const close = () => ov.remove();
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    $('[data-close]', ov).onclick = close;
    form.addEventListener('click', e => {
      const b = e.target.closest('[data-ins]');
      if (!b) return;
      const name = b.parentElement.dataset.for;
      const ta = form.elements[name];
      const s = ta.selectionStart, en = ta.selectionEnd, sel = ta.value.slice(s, en);
      const nl = (s > 0 && ta.value[s - 1] !== '\n') ? '\n' : '';
      let ins;
      if (b.dataset.ins === 'bullet') ins = nl + '- ' + sel;
      else if (b.dataset.ins === 'h2') ins = nl + '## ' + sel;
      else ins = '**' + (sel || 'texto') + '**';
      ta.setRangeText(ins, s, en, 'end');
      ta.focus();
    });
    form.onsubmit = e => {
      e.preventDefault();
      const vals = {};
      opts.fields.forEach(f => vals[f.name] = form.elements[f.name].value);
      const submitBtn = form.querySelector('.modal-actions .btn:not(.ghost)');
      submitBtn.disabled = true;
      const showErr = msg => { const er = $('.err', ov); er.textContent = msg; er.hidden = false; submitBtn.disabled = false; };
      new Promise(r => r(opts.save(vals))).then(res => {
        if (typeof res === 'string') showErr(res); else close();
      }).catch(err => { console.error(err); showErr('Ocurrió un error inesperado.'); });
    };
    const first = form.querySelector('input,textarea,select');
    if (first) first.focus();
  }

  /* ---------- Menú lateral ---------- */
  function renderMenu() {
    const m = db.menu;
    let h = '<div class="menu-label">Directorio</div>';
    h += m.links.map(l => `<a class="menu-link" href="${esc(safeHref(l.href))}">${esc(l.label)}${l.badge ? `<span class="badge">${esc(l.badge)}</span>` : ''}</a>`).join('');
    h += '<hr class="menu-sep"><div class="menu-label">Artículos</div>';
    h += m.categories.map((c, i) => `
      <div class="acc">
        <button class="acc-btn" data-acc="${i}" aria-expanded="false"><span>${esc(c.name)}</span><span class="chev">⌄</span></button>
        <div class="acc-panel" id="acc${i}">
          <a href="#/cat/${encodeURIComponent(c.name)}">Ver todo en ${esc(c.name)}</a>
          ${c.items.map(it => `<a href="#/cat/${encodeURIComponent(c.name)}/${encodeURIComponent(it)}">${esc(it)}</a>`).join('')}
        </div>
      </div>`).join('');
    $('#menu').innerHTML = h;
  }

  function openDrawer(open) {
    const d = $('#drawer'), o = $('#overlay');
    if (open) {
      o.hidden = false; requestAnimationFrame(() => o.classList.add('show'));
      d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
    } else {
      o.classList.remove('show'); setTimeout(() => { o.hidden = true; }, 250);
      d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
    }
    $('#menuBtn').setAttribute('aria-expanded', String(open));
  }

  /* ---------- Vistas ---------- */
  function articleCard(a) {
    return `<article class="card">
      <span class="tag">${esc(a.category)}${a.sub ? ' · ' + esc(a.sub) : ''}</span>
      <h3><a href="#/article/${a.id}">${esc(a.title)}</a></h3>
      <p>${esc(a.summary)}</p>
      <span class="meta">${esc(a.author || '')} · ${esc(a.date || '')}</span>
    </article>`;
  }
  const byDate = (a, b) => String(b.date).localeCompare(String(a.date));

  function viewHome() {
    const s = db.site;
    const adm = isAdmin();
    const latest = [...db.articles].sort(byDate).slice(0, 6);
    const sections = db.sections.map((sec, i) => `
      <section class="block">
        <h2>${esc(sec.title)}</h2>
        ${sec.text ? `<p>${inline(sec.text)}</p>` : ''}
        ${sec.bullets && sec.bullets.length ? `<ul>${sec.bullets.map(b => `<li>${inline(b)}</li>`).join('')}</ul>` : ''}
        ${adm ? `<div class="block-tools">
          <button class="btn small ghost" data-act="edit-sec" data-i="${i}">Editar sección</button>
          <button class="btn small ghost" data-act="up-sec" data-i="${i}">↑</button>
          <button class="btn small ghost" data-act="down-sec" data-i="${i}">↓</button>
          <button class="btn small danger" data-act="del-sec" data-i="${i}">Eliminar</button>
        </div>` : ''}
      </section>`).join('');
    return `
      <section class="hero">
        <h1>${esc(s.heroTitle)}</h1>
        <p>${esc(s.heroText)}</p>
        <form class="search-card" id="heroSearch">
          <input type="search" id="heroInput" placeholder="${esc(s.searchPlaceholder)}" aria-label="Buscar">
          <button class="btn">Buscar</button>
        </form>
      </section>
      <div class="wrap">
        <div class="section-title"><h2>Artículos recientes</h2><a href="#/all">Ver todos →</a></div>
        <div class="grid">${latest.map(articleCard).join('') || '<p class="empty">Aún no hay artículos.</p>'}</div>
      </div>
      <div class="wrap" style="padding-top:0">
        ${sections}
        ${adm ? `<button class="btn" data-act="add-sec">+ Añadir sección</button>` : ''}
      </div>`;
  }

  function viewList(title, list, crumb) {
    return `<div class="wrap">
      ${crumb ? `<div class="crumbs">${crumb}</div>` : ''}
      <div class="section-title"><h1 style="margin:0">${esc(title)}</h1>${isAdmin() ? '<button class="btn small" data-act="new-article">+ Nuevo artículo</button>' : ''}</div>
      ${list.length ? `<div class="grid">${list.sort(byDate).map(articleCard).join('')}</div>` : '<p class="empty">No hay artículos en esta sección todavía.</p>'}
    </div>`;
  }

  function viewArticle(id) {
    const a = db.articles.find(x => x.id === id);
    if (!a) return '<div class="wrap"><p class="empty">Artículo no encontrado.</p></div>';
    return `<article class="article">
      <div class="crumbs"><a href="#/">Inicio</a> › <a href="#/cat/${encodeURIComponent(a.category)}">${esc(a.category)}</a>${a.sub ? ` › <a href="#/cat/${encodeURIComponent(a.category)}/${encodeURIComponent(a.sub)}">${esc(a.sub)}</a>` : ''}</div>
      <h1>${esc(a.title)}</h1>
      <div class="byline">Por ${esc(a.author || 'Anónimo')} · ${esc(a.date || '')}</div>
      ${a.summary ? `<p class="lead">${inline(a.summary)}</p>` : ''}
      ${renderBody(a.body)}
      ${isAdmin() ? `<div class="inline-tools" style="margin-top:30px">
        <button class="btn small ghost" data-act="edit-article" data-id="${a.id}">Editar artículo</button>
        <button class="btn small danger" data-act="del-article" data-id="${a.id}">Eliminar</button>
      </div>` : ''}
    </article>`;
  }

  /* ---------- Router ---------- */
  function route(keepScroll) {
    const parts = (location.hash.replace(/^#\/?/, '') || '').split('/').map(decodeURIComponent);
    const app = $('#app');
    let html;
    if (!ready) html = '<div class="wrap"><p class="empty">Cargando…</p></div>';
    else if (parts[0] === 'article' && parts[1]) html = viewArticle(parts[1]);
    else if (parts[0] === 'all') html = viewList('Todos los artículos', [...db.articles]);
    else if (parts[0] === 'cat' && parts[1]) {
      const cat = parts[1], sub = parts[2];
      const list = db.articles.filter(a => a.category === cat && (!sub || a.sub === sub));
      html = viewList(sub || cat, list, `<a href="#/">Inicio</a> › <a href="#/cat/${encodeURIComponent(cat)}">${esc(cat)}</a>${sub ? ' › ' + esc(sub) : ''}`);
    } else if (parts[0] === 'search') {
      const q = (parts[1] || '').toLowerCase();
      const list = db.articles.filter(a => (a.title + ' ' + a.summary + ' ' + a.body + ' ' + a.category + ' ' + a.sub).toLowerCase().includes(q));
      html = viewList('Resultados para «' + (parts[1] || '') + '»', list);
    } else html = viewHome();
    const y = window.scrollY;
    app.innerHTML = html;
    const hs = $('#heroSearch');
    if (hs) hs.onsubmit = e => { e.preventDefault(); goSearch($('#heroInput').value); };
    if (keepScroll === true) window.scrollTo(0, y);
    else { window.scrollTo(0, 0); openDrawer(false); }
  }
  function goSearch(q) {
    q = q.trim(); if (!q) return;
    location.hash = '#/search/' + encodeURIComponent(q);
  }

  /* ---------- Chrome (marca, pie, barra admin) ---------- */
  function renderChrome() {
    $('#brandName').textContent = db.site.name;
    $('#drawerBrand').textContent = db.site.name;
    $('#footerText').textContent = db.site.footer;
    document.title = db.site.name + ' · Wiki de psicología y bienestar';
    const bar = $('#adminBar'), btn = $('#loginBtn');
    if (isAdmin()) {
      bar.hidden = false;
      bar.innerHTML = `<strong>Modo administrador</strong>
        <button class="btn" data-act="new-article">+ Artículo</button>
        <button class="btn ghost" data-act="add-sec">+ Sección / viñetas</button>
        <button class="btn ghost" data-act="edit-site">Textos del sitio</button>
        <button class="btn ghost" data-act="edit-menu">Menú</button>
        <button class="btn ghost" data-act="export">Exportar</button>
        <button class="btn ghost" data-act="import">Importar</button>
        <button class="btn danger" data-act="reset">Restablecer</button>`;
      btn.textContent = 'Cerrar sesión';
    } else {
      bar.hidden = true; bar.innerHTML = '';
      btn.textContent = 'Iniciar sesión';
    }
  }
  function refresh() { renderChrome(); renderMenu(); route(true); }

  /* ---------- Acciones de administrador ---------- */
  function sectionModal(i) {
    const sec = i != null ? db.sections[i] : { title: '', text: '', bullets: [] };
    modal({
      title: i != null ? 'Editar sección' : 'Nueva sección',
      fields: [
        { name: 'title', label: 'Título', value: sec.title, required: true },
        { name: 'text', label: 'Texto (opcional)', type: 'textarea', value: sec.text, rows: 4, tools: false },
        { name: 'bullets', label: 'Viñetas (una por línea)', type: 'textarea', value: (sec.bullets || []).join('\n'), rows: 6, hint: 'Cada línea será una viñeta. Déjalo vacío si no quieres lista.' }
      ],
      save: v => {
        const obj = { id: sec.id || uid(), title: v.title.trim(), text: v.text.trim(), bullets: v.bullets.split('\n').map(x => x.replace(/^[-•*]\s*/, '').trim()).filter(Boolean) };
        if (i != null) db.sections[i] = obj; else db.sections.push(obj);
        save(); refresh();
      }
    });
  }

  function articleModal(id) {
    const a = id ? db.articles.find(x => x.id === id) : null;
    const cats = db.menu.categories.map(c => c.name);
    if (!cats.length) { alert('Primero crea al menos una categoría en "Menú".'); return; }
    const cur = a || { title: '', category: cats[0], sub: '', summary: '', body: '', author: 'Administración', date: new Date().toISOString().slice(0, 10) };
    if (!cats.includes(cur.category)) cats.push(cur.category);
    modal({
      title: a ? 'Editar artículo' : 'Nuevo artículo',
      fields: [
        { name: 'title', label: 'Título', value: cur.title, required: true },
        { name: 'category', label: 'Categoría', type: 'select', options: cats, value: cur.category },
        { name: 'sub', label: 'Subcategoría (opcional)', value: cur.sub, hint: 'Debe coincidir con una subcategoría del menú para aparecer ahí.' },
        { name: 'summary', label: 'Resumen', type: 'textarea', rows: 2, value: cur.summary },
        { name: 'body', label: 'Contenido', type: 'textarea', rows: 12, value: cur.body, tools: true, hint: 'Usa ## para subtítulos, "- " para viñetas y **texto** para negritas.' },
        { name: 'author', label: 'Autor', value: cur.author },
        { name: 'date', label: 'Fecha', type: 'date', value: cur.date }
      ],
      saveLabel: a ? 'Guardar cambios' : 'Publicar',
      save: v => {
        const obj = { id: cur.id || uid(), title: v.title.trim(), category: v.category, sub: v.sub.trim(), summary: v.summary.trim(), body: v.body, author: v.author.trim(), date: v.date };
        if (a) Object.assign(a, obj); else db.articles.push(obj);
        save();
        if (location.hash === '#/article/' + obj.id) refresh(); else { location.hash = '#/article/' + obj.id; renderChrome(); }
      }
    });
  }

  function siteModal() {
    const s = db.site;
    modal({
      title: 'Textos del sitio',
      fields: [
        { name: 'name', label: 'Nombre del sitio', value: s.name, required: true },
        { name: 'heroTitle', label: 'Título principal', type: 'textarea', rows: 2, value: s.heroTitle },
        { name: 'heroText', label: 'Subtítulo', type: 'textarea', rows: 3, value: s.heroText },
        { name: 'searchPlaceholder', label: 'Texto del buscador', value: s.searchPlaceholder },
        { name: 'footer', label: 'Pie de página', type: 'textarea', rows: 2, value: s.footer }
      ],
      save: v => {
        ['name', 'heroTitle', 'heroText', 'searchPlaceholder', 'footer'].forEach(k => s[k] = v[k]);
        save(); refresh();
      }
    });
  }

  function menuModal() {
    const m = db.menu;
    const linksTxt = m.links.map(l => `${l.label} | ${l.href}${l.badge ? ' | ' + l.badge : ''}`).join('\n');
    const catsTxt = m.categories.map(c => c.name + '\n' + c.items.map(i => '- ' + i).join('\n')).join('\n\n');
    modal({
      title: 'Editar menú',
      fields: [
        { name: 'links', label: 'Enlaces rápidos', type: 'textarea', rows: 5, value: linksTxt, hint: 'Formato por línea: Texto | enlace | etiqueta opcional. Enlaces internos: #/all, #/cat/Nombre, #/article/ID' },
        { name: 'cats', label: 'Categorías y subcategorías', type: 'textarea', rows: 14, value: catsTxt, hint: 'Una línea con el nombre de la categoría; debajo, sus subcategorías con "- ". Separa categorías con una línea en blanco.' }
      ],
      save: v => {
        const links = v.links.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
          const p = l.split('|').map(x => x.trim());
          return { label: p[0], href: p[1] || '#/', badge: p[2] || '' };
        });
        const cats = v.cats.split(/\n\s*\n/).map(b => b.split('\n').map(x => x.trim()).filter(Boolean)).filter(b => b.length).map(b => ({
          name: b[0].replace(/^[-•*]\s*/, ''),
          items: b.slice(1).map(x => x.replace(/^[-•*]\s*/, ''))
        }));
        if (!cats.length) return 'Debe existir al menos una categoría.';
        m.links = links; m.categories = cats;
        save(); refresh();
      }
    });
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mentewiki-respaldo.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function importData() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const d = JSON.parse(r.result);
          if (!d.site || !d.menu || !Array.isArray(d.articles) || !Array.isArray(d.sections)) throw new Error('formato');
          db = d; save(); refresh();
          alert('Respaldo importado correctamente.');
        } catch (e) { alert('El archivo no es un respaldo válido.'); }
      };
      r.readAsText(f);
    };
    inp.click();
  }

  /* ---------- Login ---------- */
  function loginModal() {
    modal({
      title: 'Iniciar sesión',
      saveLabel: 'Entrar',
      fields: [
        { name: 'user', label: 'Correo', type: 'email', required: true, autocomplete: 'username' },
        { name: 'pass', label: 'Contraseña', type: 'password', required: true, autocomplete: 'current-password' }
      ],
      save: v => {
        if (!fbOK) return 'Firebase no está configurado. Revisa firebase-config.js.';
        return auth.signInWithEmailAndPassword(v.user.trim(), v.pass)
          .then(() => undefined)
          .catch(e => {
            const bad = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'];
            if (bad.includes(e.code)) return 'Correo o contraseña incorrectos.';
            if (e.code === 'auth/invalid-email') return 'El correo no es válido.';
            if (e.code === 'auth/too-many-requests') return 'Demasiados intentos. Espera unos minutos.';
            if (e.code === 'auth/network-request-failed') return 'Sin conexión. Intenta de nuevo.';
            return 'No se pudo iniciar sesión (' + e.code + ').';
          });
      }
    });
  }
  function logout() { if (fbOK) auth.signOut(); }

  /* ---------- Eventos ---------- */
  document.addEventListener('click', e => {
    const acc = e.target.closest('[data-acc]');
    if (acc) {
      const open = !acc.classList.contains('open');
      acc.classList.toggle('open', open);
      acc.setAttribute('aria-expanded', String(open));
      $('#acc' + acc.dataset.acc).classList.toggle('open', open);
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b || !isAdmin()) return;
    const i = b.dataset.i != null ? +b.dataset.i : null;
    switch (b.dataset.act) {
      case 'add-sec': sectionModal(null); break;
      case 'edit-sec': sectionModal(i); break;
      case 'del-sec': if (confirm('¿Eliminar esta sección?')) { db.sections.splice(i, 1); save(); refresh(); } break;
      case 'up-sec': if (i > 0) { [db.sections[i - 1], db.sections[i]] = [db.sections[i], db.sections[i - 1]]; save(); refresh(); } break;
      case 'down-sec': if (i < db.sections.length - 1) { [db.sections[i + 1], db.sections[i]] = [db.sections[i], db.sections[i + 1]]; save(); refresh(); } break;
      case 'new-article': articleModal(null); break;
      case 'edit-article': articleModal(b.dataset.id); break;
      case 'del-article': if (confirm('¿Eliminar este artículo?')) { db.articles = db.articles.filter(a => a.id !== b.dataset.id); save(); location.hash = '#/'; refresh(); } break;
      case 'edit-site': siteModal(); break;
      case 'edit-menu': menuModal(); break;
      case 'export': exportData(); break;
      case 'import': importData(); break;
      case 'reset': if (confirm('Esto borrará todo lo editado y restaurará el contenido de ejemplo. ¿Continuar?')) { db = clone(defaults); save(); refresh(); } break;
    }
  });

  $('#menuBtn').onclick = () => openDrawer(true);
  $('#closeMenu').onclick = () => openDrawer(false);
  $('#overlay').onclick = () => openDrawer(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') openDrawer(false); });
  $('#loginBtn').onclick = () => (isAdmin() ? logout() : loginModal());
  $('#topSearch').onsubmit = e => { e.preventDefault(); goSearch($('#topSearchInput').value); };
  window.addEventListener('hashchange', () => route());

  /* ---------- Inicio ---------- */
  renderChrome();
  renderMenu();
  route();

  if (fbOK) {
    // Sesión del administrador
    auth.onAuthStateChanged(user => {
      currentUser = user;
      renderChrome();
      route(true);
    });
    // Contenido en tiempo real: lo ven todos los visitantes
    docRef.onSnapshot(snap => {
      if (snap.metadata.hasPendingWrites) return; // cambio propio aún sin confirmar
      db = snap.exists ? snap.data() : clone(defaults);
      ready = true;
      renderChrome(); renderMenu(); route(true);
    }, err => {
      console.error(err);
      ready = true;
      renderChrome(); renderMenu(); route(true);
    });
  }
})();
