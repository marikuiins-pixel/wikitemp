/* MenteWiiiiiki — wiki con Firebase (Authentication + Firestore)
   Roles: usuario, moderador, administrador.
   Colecciones: site/main, users, articles, comments, images, pdfs. */
(function () {
  'use strict';

  const SUPER_UID = 'uH1GzTbY3yTj2U0Szn4xO0w3qfV2'; // cuenta marikuiins (siempre administradora)
  const ROLE_LABEL = { admin: 'Administrador', moderator: 'Moderador', user: 'Usuario' };
  const MAX_IMG = 900000;     // tamaño máximo (caracteres) de una imagen guardada
  const MAX_AVATAR = 55000;
  const MAX_PDF = 5 * 1024 * 1024;  // tamaño máximo de un PDF subido (5 MB). Para más, usa un enlace.
  const PDF_CHUNK = 800000;         // caracteres base64 por documento de Firestore (múltiplo de 4, límite de Firestore ~1 MB)
  const MAX_FEATURED = 5;
  const BADGE_MAX = 5;
  const BADGE_PRESETS = [
    { e: '✅', t: 'Autor verificado', c: '#1d9bf0' },
    { e: '⭐', t: 'Poster famoso', c: '#d98a04' },
    { e: '🎓', t: 'Experto', c: '#7c3aed' },
    { e: '🧠', t: 'Colaborador estrella', c: '#e8305f' },
    { e: '🤝', t: 'Colaborador', c: '#059669' },
    { e: '👑', t: 'Fundador', c: '#b45309' },
    { e: '🔥', t: 'Muy activo', c: '#ea580c' },
    { e: '💬', t: 'Comentarista destacado', c: '#0891b2' },
    { e: '🏅', t: 'Veterano', c: '#6b7280' },
    { e: '🌱', t: 'Miembro nuevo', c: '#65a30d' }
  ];

  const fbOK = typeof firebase !== 'undefined' && typeof firebaseConfig !== 'undefined'
    && !!firebaseConfig.apiKey && !/PEGA/i.test(firebaseConfig.apiKey);
  let auth = null, fs = null;
  if (fbOK) { firebase.initializeApp(firebaseConfig); auth = firebase.auth(); fs = firebase.firestore(); }
  const col = n => fs.collection(n);

  /* ---------- Contenido por defecto ---------- */
  const defaultSite = {
    name: 'MenteWiki',
    logo: '',
    theme: { primary: '#261a66', accent: '#e8305f' },
    hero: {
      title: 'Conocimiento de psicología, claro y confiable',
      text: 'Artículos, guías y recursos sobre psicología, neurociencias y bienestar. Texto de ejemplo: personalízalo desde el modo administrador.',
      searchPlaceholder: 'Busca un tema, por ejemplo: ansiedad',
      image: '',
      height: 'normal'
    },
    // Distribución de la portada: a = bloque grande, b = pequeño arriba, c = pequeño abajo
    // Bloques posibles: 'hero' (buscador), 'pin' (imagen tipo anuncio), 'latest' (post más reciente), 'none'
    layout: { a: 'hero', b: 'pin', c: 'latest', split: '1', side: 'left' },
    pin: { image: '', link: '', alt: '' },
    featured: [],
    menu: {
      links: [
        { label: 'Todos los artículos', href: '#/all', badge: '' },
        { label: 'Centro de recursos', href: '#/cat/Recursos', badge: 'Nuevo' }
      ],
      categories: [
        { name: 'Psicología', items: ['Psicología clínica', 'Psicología social y relaciones personales', 'Cognición e inteligencia', 'Personalidad', 'Psicología educativa y del desarrollo'] },
        { name: 'Neurociencias', items: ['Cerebro y conducta', 'Memoria y aprendizaje', 'Sueño'] },
        { name: 'Salud y bienestar', items: ['Manejo del estrés', 'Hábitos saludables', 'Mindfulness'] },
        { name: 'Recursos', items: ['Guías descargables', 'Lecturas recomendadas'] }
      ]
    },
    sections: [
      { id: 's1', title: 'Sobre este proyecto', image: '', text: 'Bloque de texto de ejemplo. Describe aquí la misión de tu wiki, a quién va dirigida y cómo pueden participar los lectores.', bullets: ['Contenido ordenado por categorías', 'Búsqueda rápida de artículos', 'Recursos para estudiantes y profesionales'] },
      { id: 's2', title: 'Cómo participar', image: '', text: '', bullets: ['Crea una cuenta para comentar los artículos', 'Los moderadores publican y revisan el contenido', 'Consulta el perfil de cada autor'] }
    ],
    footer: '© 2026 MenteWiki · Contenido de ejemplo con fines informativos. No sustituye la atención profesional.'
  };

  const sampleArticles = [
    { title: 'Introducción a la psicología clínica', category: 'Psicología', sub: 'Psicología clínica', summary: 'Un recorrido general por los objetivos, métodos y áreas de trabajo de la psicología clínica.', body: '## ¿Qué es?\nTexto de ejemplo sobre la definición de la disciplina y su campo de acción.\n\n## Áreas principales\n- Evaluación y diagnóstico\n- Intervención psicoterapéutica\n- Investigación y prevención\n\n## Para seguir leyendo\nAquí puedes añadir referencias y lecturas recomendadas.' },
    { title: 'Cómo funciona la memoria de trabajo', category: 'Neurociencias', sub: 'Memoria y aprendizaje', summary: 'Resumen de ejemplo sobre los componentes de la memoria a corto plazo y su relación con el aprendizaje.', body: '## Idea central\nPárrafo de ejemplo que explica el concepto con lenguaje sencillo.\n\n## Puntos clave\n- Capacidad limitada\n- Se entrena con práctica\n- Influye en la comprensión lectora' },
    { title: 'Cinco hábitos para manejar el estrés', category: 'Salud y bienestar', sub: 'Manejo del estrés', summary: 'Estrategias cotidianas, descritas con texto de ejemplo, para reducir la tensión del día a día.', body: '## Hábitos\n- Respiración diafragmática\n- Pausas activas\n- Higiene del sueño\n- Actividad física regular\n- Tiempo para el ocio\n\n## Nota\nSi el malestar es intenso o persistente, consulta a un profesional de la salud.' },
    { title: 'El modelo de los cinco grandes rasgos', category: 'Psicología', sub: 'Personalidad', summary: 'Descripción de ejemplo de los cinco factores de personalidad y cómo se evalúan.', body: '## Los cinco factores\n- Apertura a la experiencia\n- Responsabilidad\n- Extraversión\n- Amabilidad\n- Neuroticismo\n\n## Comentarios\nEspacio para ampliar cada rasgo con ejemplos.' },
    { title: 'Guía para colaborar con la wiki', category: 'Recursos', sub: 'Guías descargables', summary: 'Pasos de ejemplo para proponer, redactar y publicar nuevos artículos.', body: '## Antes de escribir\n- Elige un tema y una categoría\n- Define un resumen de dos líneas\n\n## Formato\nUsa ## para subtítulos, "- " para viñetas, **doble asterisco** para negritas e inserta imágenes con el botón Imagen.' }
  ];

  /* ---------- Estado ---------- */
  const clone = o => JSON.parse(JSON.stringify(o));
  let site = mergeSite({});
  let articles = [];
  let authUser = null;
  let me = null;
  let readySite = !fbOK, readyArts = !fbOK;
  let registering = false;
  let unsubMe = null, unsubComments = null;
  const userCache = {};
  const imgCache = {};

  function mergeSite(d) {
    d = d || {};
    const base = clone(defaultSite);
    return Object.assign(base, d, {
      theme: Object.assign({}, defaultSite.theme, d.theme),
      hero: Object.assign({}, defaultSite.hero, d.hero),
      layout: Object.assign({}, defaultSite.layout, d.layout),
      pin: Object.assign({}, defaultSite.pin, d.pin),
      menu: Object.assign({}, clone(defaultSite.menu), d.menu),
      featured: Array.isArray(d.featured) ? d.featured : [],
      sections: Array.isArray(d.sections) ? d.sections : clone(defaultSite.sections)
    });
  }

  /* ---------- Roles ---------- */
  const myRole = () => !authUser ? null : (authUser.uid === SUPER_UID ? 'admin' : ((me && me.role) || 'user'));
  const roleOf = p => !p ? 'user' : (p.uid === SUPER_UID ? 'admin' : (p.role || 'user'));
  const isLogged = () => !!authUser;
  const isAdmin = () => myRole() === 'admin';
  const isStaff = () => myRole() === 'admin' || myRole() === 'moderator';
  const canEdit = a => isAdmin() || (isStaff() && a.authorUid === (authUser && authUser.uid));
  // Solo un administrador da insignias; las de la cuenta principal solo las edita ella misma
  const canBadge = id => isAdmin() && (id !== SUPER_UID || (authUser && authUser.uid === SUPER_UID));

  /* ---------- Utilidades ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const uid = () => 'x' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeHref = h => /^(#|https?:\/\/)/i.test(h || '') ? h : '#/';
  const validImg = s => typeof s === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s);
  const hex = c => /^#[0-9a-f]{6}$/i.test(c || '');
  const initial = n => (String(n || '?').trim().charAt(0) || '?').toUpperCase();
  const byTs = (a, b) => (b.ts || 0) - (a.ts || 0);
  const fmtDate = ts => ts ? new Date(ts).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const fmtDateTime = ts => ts ? new Date(ts).toLocaleString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const readTime = t => Math.max(1, Math.round(String(t || '').split(/\s+/).length / 200));

  function inline(t) {
    return esc(t)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  }
  // Devuelve el ID de 11 caracteres de un enlace de YouTube (watch, youtu.be, shorts, embed, live) o null
  function ytId(url) {
    const m = String(url || '').trim().match(/^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i);
    return m ? m[1] : null;
  }
  const ytEmbed = id => `<div class="yt-wrap"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}" title="Video de YouTube" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;

  function renderBody(text) {
    let html = '', inList = false;
    const closeList = () => { if (inList) { html += '</ul>'; inList = false; } };
    String(text || '').split('\n').forEach(raw => {
      const l = raw.trimEnd();
      let m;
      if ((m = l.match(/^!\[([^\]]*)\]\((img:([A-Za-z0-9]+)|https?:\/\/[^\s)]+)\)$/))) {
        closeList();
        html += m[3]
          ? `<figure><img data-img="${esc(m[3])}" alt="${esc(m[1])}">${m[1] ? `<figcaption>${esc(m[1])}</figcaption>` : ''}</figure>`
          : `<figure><img src="${esc(m[2])}" alt="${esc(m[1])}" loading="lazy">${m[1] ? `<figcaption>${esc(m[1])}</figcaption>` : ''}</figure>`;
      }
      else if (ytId(l) && /^https?:\/\/\S+$/.test(l.trim())) { closeList(); html += ytEmbed(ytId(l)); }
      else if (/^###\s+/.test(l)) { closeList(); html += '<h3>' + inline(l.replace(/^###\s+/, '')) + '</h3>'; }
      else if (/^##\s+/.test(l)) { closeList(); html += '<h2>' + inline(l.replace(/^##\s+/, '')) + '</h2>'; }
      else if (/^[-•*]\s+/.test(l)) { if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + inline(l.replace(/^[-•*]\s+/, '')) + '</li>'; }
      else if (l.trim() === '') closeList();
      else { closeList(); html += '<p>' + inline(l) + '</p>'; }
    });
    closeList();
    return html;
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
  }
  function errMsg(e, fallback) {
    if (e && e.code === 'permission-denied') return 'No tienes permiso para hacer esto (o las reglas de Firestore no están actualizadas).';
    if (e && e.message === 'big') return 'La imagen es demasiado grande. Prueba con otra más pequeña.';
    if (e && e.message === 'img') return 'No se pudo leer la imagen.';
    if (e && e.message === 'pdfbig') return 'El PDF pesa más de 5 MB. Súbelo a Google Drive o Dropbox y pega el enlace.';
    if (e && e.message === 'pdftype') return 'El archivo no es un PDF válido.';
    if (e && e.message === 'pdfread') return 'No se pudo leer el archivo PDF.';
    if (e && e.message === 'pdfmissing') return 'Faltan partes del PDF en la base de datos.';
    return fallback || 'No se pudo completar la acción. Revisa tu conexión.';
  }
  const fail = e => { console.error(e); alert(errMsg(e)); };

  /* ---------- Imágenes ---------- */
  function fileToDataURL(file, maxDim, quality, maxLen) {
    maxLen = maxLen || MAX_IMG;
    return new Promise((res, rej) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let dim = maxDim, q = quality || 0.82, out;
        for (let i = 0; i < 8; i++) {
          const k = Math.min(1, dim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          out = c.toDataURL('image/jpeg', q);
          if (out.length <= maxLen) return res(out);
          q = Math.max(0.5, q - 0.1); dim = Math.round(dim * 0.82);
        }
        rej(new Error('big'));
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
      img.src = url;
    });
  }
  async function uploadImage(file, maxDim) {
    const data = await fileToDataURL(file, maxDim || 1600, 0.82);
    const id = uid();
    await col('images').doc(id).set({ data, uid: authUser.uid, ts: Date.now() });
    imgCache[id] = Promise.resolve(data);
    return id;
  }
  function getImage(id) {
    if (!id) return Promise.resolve('');
    if (!imgCache[id]) {
      imgCache[id] = col('images').doc(id).get()
        .then(s => (s.exists && validImg(s.data().data)) ? s.data().data : '')
        .catch(() => '');
    }
    return imgCache[id];
  }
  /* ---------- PDF (subido a Firestore en trozos, o enlace externo) ---------- */
  const pdfCache = {};
  const PDF_LINK_RE = /^(https:\/\/\S+|(?!\/)(?!.*\.\.)[A-Za-z0-9_.\/%-]+\.pdf)$/i;
  const fmtSize = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace(/\.0$/, '') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const pdfHref = h => PDF_LINK_RE.test(h || '') ? h : '#/';

  function normalizePdfLink(raw) {
    const url = String(raw || '').trim();
    if (!PDF_LINK_RE.test(url) || url.length > 1000) return null;
    let name = '';
    try { name = decodeURIComponent(url.split(/[?#]/)[0].split('/').pop() || ''); } catch (e) { /* nombre por defecto */ }
    if (!/\.pdf$/i.test(name)) name = 'Documento PDF';
    return { kind: 'link', url, name: name.slice(0, 200) };
  }
  // Convierte enlaces de Google Drive / Dropbox en enlaces para ver y descargar
  function pdfLinkInfo(url) {
    const g = url.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/i) || url.match(/^https:\/\/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([\w-]+)/i);
    if (g) return { open: `https://drive.google.com/file/d/${g[1]}/view`, embed: `https://drive.google.com/file/d/${g[1]}/preview`, download: `https://drive.google.com/uc?export=download&id=${g[1]}` };
    if (/^https:\/\/(www\.)?dropbox\.com\//i.test(url)) {
      const dl = /([?&])dl=\d/.test(url) ? url.replace(/([?&])dl=\d/, '$1dl=1') : url + (url.includes('?') ? '&' : '?') + 'dl=1';
      return { open: url, embed: '', download: dl };
    }
    return { open: url, embed: url, download: '' };
  }

  async function uploadPdf(file, onProgress) {
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') throw new Error('pdftype');
    if (file.size > MAX_PDF) throw new Error('pdfbig');
    const b64 = await new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(',')[1] || '');
      r.onerror = () => rej(new Error('pdfread'));
      r.readAsDataURL(file);
    });
    if (!b64.startsWith('JVBER')) throw new Error('pdftype'); // "%PDF" en base64
    const fid = uid(), n = Math.ceil(b64.length / PDF_CHUNK), now = Date.now();
    const meta = { kind: 'file', fid, name: file.name.slice(0, 200), size: file.size, chunks: n };
    try {
      for (let i = 0; i < n; i++) {
        if (onProgress) onProgress(i + 1, n);
        await col('pdfs').doc(fid + '_' + i).set({ fid, i, data: b64.slice(i * PDF_CHUNK, (i + 1) * PDF_CHUNK), uid: authUser.uid, ts: now });
      }
    } catch (e) { await deletePdfFile(meta); throw e; }
    return meta;
  }
  function deletePdfFile(p) {
    if (!p || p.kind !== 'file' || !p.fid) return Promise.resolve();
    return Promise.all(Array.from({ length: p.chunks || 0 }, (_, i) => col('pdfs').doc(p.fid + '_' + i).delete().catch(() => {})));
  }
  // Reúne los trozos y devuelve una URL blob del PDF (en caché)
  function getPdfUrl(p) {
    if (!pdfCache[p.fid]) {
      pdfCache[p.fid] = Promise.all(Array.from({ length: p.chunks }, (_, i) => col('pdfs').doc(p.fid + '_' + i).get()))
        .then(snaps => {
          const parts = snaps.map(sn => {
            if (!sn.exists) throw new Error('pdfmissing');
            const bin = atob(sn.data().data), u = new Uint8Array(bin.length);
            for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
            return u;
          });
          return URL.createObjectURL(new Blob(parts, { type: 'application/pdf' }));
        })
        .catch(e => { delete pdfCache[p.fid]; throw e; });
    }
    return pdfCache[p.fid];
  }
  async function togglePdf(id, btn) {
    const a = articles.find(x => x.id === id);
    if (!a || !a.pdf) return;
    const view = $('.pdf-viewer', btn.closest('.pdf-box'));
    if (!view.hidden) { view.hidden = true; view.innerHTML = ''; btn.textContent = 'Ver aquí'; return; }
    const p = a.pdf;
    let src;
    if (p.kind === 'file') {
      btn.disabled = true; btn.textContent = 'Cargando…';
      try { src = await getPdfUrl(p); }
      catch (e) { console.error(e); btn.disabled = false; btn.textContent = 'Ver aquí'; alert(errMsg(e, 'No se pudo cargar el PDF.')); return; }
      btn.disabled = false;
    } else src = pdfLinkInfo(pdfHref(p.url)).embed;
    if (!src) return;
    view.innerHTML = `<iframe class="pdf-frame" src="${esc(src)}" title="${esc(p.name || 'PDF')}"></iframe><p class="muted small pdf-note">¿No se ve el documento? Usa el botón de descarga o ábrelo en otra pestaña.</p>`;
    view.hidden = false; btn.textContent = 'Ocultar';
  }
  async function downloadPdf(id, btn) {
    const a = articles.find(x => x.id === id);
    if (!a || !a.pdf || a.pdf.kind !== 'file') return;
    const txt = btn.textContent; btn.disabled = true; btn.textContent = 'Preparando…';
    try {
      const url = await getPdfUrl(a.pdf);
      const an = document.createElement('a');
      an.href = url; an.download = a.pdf.name || 'documento.pdf';
      document.body.appendChild(an); an.click(); an.remove();
    } catch (e) { console.error(e); alert(errMsg(e, 'No se pudo descargar el PDF.')); }
    btn.disabled = false; btn.textContent = txt;
  }
  function pdfBlock(a) {
    const p = a.pdf;
    if (!p) return '';
    let actions, meta;
    if (p.kind === 'file' && p.fid && p.chunks) {
      meta = 'PDF · ' + fmtSize(p.size || 0);
      actions = `<button class="btn small" data-act="pdf-view" data-id="${esc(a.id)}">Ver aquí</button><button class="btn small ghost" data-act="pdf-dl" data-id="${esc(a.id)}">⬇ Descargar</button>`;
    } else if (p.kind === 'link' && PDF_LINK_RE.test(p.url || '')) {
      const info = pdfLinkInfo(p.url);
      meta = 'PDF · enlace externo';
      actions = (info.embed ? `<button class="btn small" data-act="pdf-view" data-id="${esc(a.id)}">Ver aquí</button>` : '')
        + `<a class="btn small ghost" href="${esc(info.open)}" target="_blank" rel="noopener noreferrer">Abrir PDF ↗</a>`
        + (info.download ? `<a class="btn small ghost" href="${esc(info.download)}" target="_blank" rel="noopener noreferrer">⬇ Descargar</a>` : '');
    } else return '';
    return `<section class="pdf-box"><div class="pdf-head"><span class="pdf-ico" aria-hidden="true">📄</span>
      <div class="pdf-info"><strong>${esc(p.name || 'Documento PDF')}</strong><span class="muted small">${meta}</span></div>
      <div class="pdf-actions">${actions}</div></div><div class="pdf-viewer" hidden></div></section>`;
  }
  function getUser(id) {
    if (!id) return Promise.resolve(null);
    if (authUser && id === authUser.uid && me) return Promise.resolve(Object.assign({ uid: id }, me));
    if (!userCache[id]) {
      userCache[id] = col('users').doc(id).get()
        .then(s => s.exists ? Object.assign({ uid: id }, s.data()) : null)
        .catch(() => null);
    }
    return userCache[id];
  }
  const avatarInner = p => (p && validImg(p.avatar)) ? `<img src="${p.avatar}" alt="">` : esc(initial(p && p.displayName));

  function hydrate(root) {
    root = root || document;
    $$('[data-img]', root).forEach(el => { getImage(el.dataset.img).then(src => { if (src) { el.src = src; el.classList.add('loaded'); } }); });
    $$('[data-bg]', root).forEach(el => { getImage(el.dataset.bg).then(src => { if (src) { el.style.backgroundImage = `url("${src}")`; el.classList.add('loaded'); } }); });
    $$('[data-user]', root).forEach(el => {
      getUser(el.dataset.user).then(p => {
        if (!p) return;
        const av = $('.av', el); if (av) av.innerHTML = avatarInner(p);
        $$('.nm', el).forEach(n => { n.textContent = p.displayName; });
        const rb = $('.role', el); if (rb) { const r = roleOf(p); rb.textContent = ROLE_LABEL[r]; rb.className = 'role r-' + r; }
        const bx = $('.badges', el); if (bx) bx.innerHTML = badgesHTML(p.badges);
        const bio = $('.bio', el); if (bio) bio.textContent = p.bio || '';
      });
    });
  }
  function cleanBadges(a) { return (Array.isArray(a) ? a : []).filter(b => b && typeof b.t === 'string').slice(0, BADGE_MAX); }
  function badgesHTML(a) {
    return cleanBadges(a).map(b => `<span class="ubadge" style="--bc:${hex(b.c) ? b.c : '#6a4fd8'}" title="${esc(b.t)}">${b.e ? `<span class="be">${esc(b.e)}</span>` : ''}${esc(b.t)}</span>`).join('');
  }
  function userChip(id, name, opts) {
    opts = opts || {};
    return `<a class="uchip" href="#/user/${esc(id)}" data-user="${esc(id)}"><span class="av">${esc(initial(name))}</span><span class="nm">${esc(name || 'Usuario')}</span>${opts.badge ? '<span class="role r-user">Usuario</span><span class="badges"></span>' : ''}</a>`;
  }

  /* ---------- Modal ---------- */
  function modal(opts) {
    const root = $('#modalRoot');
    const ov = document.createElement('div');
    ov.className = 'modal-ov';
    let busy = 0;
    const fieldHTML = f => {
      const v = esc(f.value == null ? '' : f.value);
      let input;
      switch (f.type) {
        case 'textarea': input = `<textarea name="${f.name}" rows="${f.rows || 5}" ${f.maxlength ? `maxlength="${f.maxlength}"` : ''}>${v}</textarea>`; break;
        case 'select': input = `<select name="${f.name}">${f.options.map(o => { const val = typeof o === 'object' ? o.value : o, lab = typeof o === 'object' ? o.label : o; return `<option value="${esc(val)}" ${val === f.value ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`; break;
        case 'check': input = `<label class="check"><input type="checkbox" name="${f.name}" ${f.value ? 'checked' : ''}> ${esc(f.checkLabel || '')}</label>`; break;
        case 'color': input = `<input type="color" name="${f.name}" value="${v}">`; break;
        case 'badges':
          input = `<div class="badgeedit" data-f="${f.name}"><div class="be-cur"></div>
            <div class="be-label">Predeterminadas (clic para añadir)</div>
            <div class="be-presets">${BADGE_PRESETS.map((p, i) => `<button type="button" class="ubadge pick" style="--bc:${p.c}" data-preset="${i}">${p.e} ${esc(p.t)}</button>`).join('')}</div>
            <div class="be-label">Personalizada: elige emoji, texto y color</div>
            <div class="be-custom"><input class="be-e" maxlength="8" placeholder="😀" aria-label="Emoji"><input class="be-t" maxlength="24" placeholder="Texto de la insignia" aria-label="Texto"><input type="color" class="be-c" value="#6a4fd8" aria-label="Color"><button type="button" class="btn small" data-be-add>Añadir</button></div>
            <div class="hint be-msg"></div>
            <input type="hidden" name="${f.name}" value="${esc(JSON.stringify(cleanBadges(f.value)))}"></div>`;
          break;
        case 'pdf':
          input = `<div class="pdffield" data-f="${f.name}"><div class="pdfcur"></div>
            <div class="imgbtns"><button type="button" class="btn small ghost" data-pdfpick>📄 Subir PDF</button><button type="button" class="btn small danger" data-pdfclear>Quitar</button><span class="imgstat"></span></div>
            <input type="file" accept="application/pdf,.pdf" hidden>
            <div class="pdf-or">o pega el enlace a un PDF</div>
            <input type="text" class="pdf-url" inputmode="url" maxlength="1000" placeholder="https://drive.google.com/… · https://…/archivo.pdf · pdfs/archivo.pdf"></div>`;
          break;
        case 'image': case 'avatar':
          input = `<div class="imgfield" data-f="${f.name}"><div class="imgprev ${f.type === 'avatar' ? 'round' : ''}"></div><div class="imgbtns"><button type="button" class="btn small ghost" data-pick>Elegir imagen</button><button type="button" class="btn small danger" data-clear>Quitar</button><span class="imgstat"></span></div><input type="file" accept="image/*" hidden><input type="hidden" name="${f.name}" value="${v}"></div>`;
          break;
        default: input = `<input name="${f.name}" type="${f.type || 'text'}" value="${v}" ${f.required ? 'required' : ''} ${f.minlength ? `minlength="${f.minlength}"` : ''} ${f.maxlength ? `maxlength="${f.maxlength}"` : ''} ${f.autocomplete ? `autocomplete="${f.autocomplete}"` : ''}>`;
      }
      const tools = f.tools ? `<div class="tools" data-for="${f.name}"><button type="button" data-ins="bullet">• Viñeta</button><button type="button" data-ins="h2">Subtítulo</button><button type="button" data-ins="bold">Negrita</button><button type="button" data-ins="image">🖼 Imagen</button><span class="imgstat"></span></div>` : '';
      return `<div class="field"><label>${esc(f.label)}</label>${tools}${input}${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}</div>`;
    };
    ov.innerHTML = `<form class="modal" autocomplete="off"><h2>${esc(opts.title)}</h2><p class="err" hidden></p>${opts.fields.map(fieldHTML).join('')}<div class="modal-actions"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn" data-submit>${esc(opts.saveLabel || 'Guardar')}</button></div>${opts.footer ? `<p class="modal-foot">${opts.footer}</p>` : ''}</form><input type="file" accept="image/*" hidden data-bodyfile>`;
    root.appendChild(ov);
    const form = $('form', ov);
    const close = () => ov.remove();
    const showErr = m => { const er = $('.err', ov); er.textContent = m; er.hidden = false; $('[data-submit]', ov).disabled = false; };
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    $('[data-close]', ov).onclick = close;

    // Campos de imagen
    const preview = (prev, val, type) => {
      prev.style.backgroundImage = '';
      if (!val) return;
      if (type === 'avatar') { if (validImg(val)) prev.style.backgroundImage = `url("${val}")`; }
      else getImage(val).then(s => { if (s) prev.style.backgroundImage = `url("${s}")`; });
    };
    $$('.imgfield', ov).forEach(box => {
      const f = opts.fields.find(x => x.name === box.dataset.f);
      const hid = $('input[type=hidden]', box), file = $('input[type=file]', box), prev = $('.imgprev', box), stat = $('.imgstat', box);
      const show = () => preview(prev, hid.value, f.type);
      show();
      $('[data-pick]', box).onclick = () => file.click();
      $('[data-clear]', box).onclick = () => { hid.value = ''; show(); };
      file.onchange = async () => {
        const fl = file.files[0]; if (!fl) return;
        stat.textContent = 'Subiendo…'; busy++;
        try {
          hid.value = f.type === 'avatar' ? await fileToDataURL(fl, 256, 0.85, MAX_AVATAR) : await uploadImage(fl, f.maxDim || 1600);
          stat.textContent = ''; show();
        } catch (e) { stat.textContent = errMsg(e, 'No se pudo subir la imagen.'); }
        busy--; file.value = '';
      };
    });

    // Campos de PDF
    $$('.pdffield', ov).forEach(box => {
      const f = opts.fields.find(x => x.name === box.dataset.f);
      const file = $('input[type=file]', box), url = $('.pdf-url', box), cur = $('.pdfcur', box), stat = $('.imgstat', box);
      const st = { keep: f.value || null, file: null };
      if (st.keep && st.keep.kind === 'link') { url.value = st.keep.url || ''; st.keep = null; }
      const draw = () => {
        cur.textContent = st.file ? '📄 Nuevo: ' + st.file.name + ' (' + fmtSize(st.file.size) + ')'
          : (url.value.trim() ? '🔗 Se usará el enlace de abajo' : (st.keep ? '📄 Actual: ' + st.keep.name : 'Sin PDF adjunto'));
      };
      $('[data-pdfpick]', box).onclick = () => file.click();
      $('[data-pdfclear]', box).onclick = () => { st.file = null; st.keep = null; url.value = ''; stat.textContent = ''; draw(); };
      file.onchange = () => {
        const fl = file.files[0]; file.value = '';
        if (!fl) return;
        if (!/\.pdf$/i.test(fl.name) && fl.type !== 'application/pdf') { stat.textContent = 'Elige un archivo PDF.'; return; }
        if (fl.size > MAX_PDF) { stat.textContent = 'Pesa ' + fmtSize(fl.size) + ' (máximo ' + fmtSize(MAX_PDF) + '). Usa un enlace.'; return; }
        stat.textContent = ''; st.file = fl; url.value = ''; draw();
      };
      url.addEventListener('input', () => { if (url.value.trim()) st.file = null; draw(); });
      url.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
      box.__val = () => st.file ? { file: st.file } : (url.value.trim() ? { url: url.value.trim() } : { keep: st.keep });
      draw();
    });

    // Editor de insignias
    $$('.badgeedit', ov).forEach(box => {
      const hid = $('input[type=hidden]', box), cur = $('.be-cur', box), msg = $('.be-msg', box);
      let list = [];
      try { list = cleanBadges(JSON.parse(hid.value || '[]')); } catch (e) { /* vacío */ }
      const draw = () => {
        hid.value = JSON.stringify(list);
        cur.innerHTML = list.length
          ? list.map((b, i) => `<span class="ubadge" style="--bc:${hex(b.c) ? b.c : '#6a4fd8'}">${esc(b.e)} ${esc(b.t)}<button type="button" class="be-x" data-rm="${i}" aria-label="Quitar">×</button></span>`).join('')
          : '<span class="muted small">Sin insignias</span>';
      };
      const add = b => {
        const t = b.t.trim();
        if (!t) { msg.textContent = 'Escribe un texto para la insignia.'; return false; }
        if (list.length >= BADGE_MAX) { msg.textContent = 'Máximo ' + BADGE_MAX + ' insignias por usuario.'; return false; }
        if (list.some(x => x.t.toLowerCase() === t.toLowerCase())) { msg.textContent = 'Esa insignia ya está asignada.'; return false; }
        msg.textContent = '';
        list.push({ e: b.e.trim(), t: t.slice(0, 24), c: hex(b.c) ? b.c : '#6a4fd8' });
        draw();
        return true;
      };
      box.addEventListener('click', e => {
        const p = e.target.closest('[data-preset]');
        if (p) { const pr = BADGE_PRESETS[+p.dataset.preset]; add({ e: pr.e, t: pr.t, c: pr.c }); return; }
        const r = e.target.closest('[data-rm]');
        if (r) { list.splice(+r.dataset.rm, 1); msg.textContent = ''; draw(); return; }
        if (e.target.closest('[data-be-add]')) {
          if (add({ e: $('.be-e', box).value, t: $('.be-t', box).value, c: $('.be-c', box).value })) { $('.be-e', box).value = ''; $('.be-t', box).value = ''; }
        }
      });
      $('.be-t', box).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-be-add]', box).click(); } });
      $('.be-e', box).addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
      draw();
    });

    // Barra de formato del contenido
    const bodyFile = $('[data-bodyfile]', ov);
    let bodyTarget = null;
    form.addEventListener('click', e => {
      const b = e.target.closest('[data-ins]');
      if (!b) return;
      const name = b.parentElement.dataset.for;
      const ta = form.elements[name];
      const s = ta.selectionStart, en = ta.selectionEnd, sel = ta.value.slice(s, en);
      const nl = (s > 0 && ta.value[s - 1] !== '\n') ? '\n' : '';
      if (b.dataset.ins === 'image') { bodyTarget = ta; bodyFile.click(); return; }
      let ins;
      if (b.dataset.ins === 'bullet') ins = nl + '- ' + sel;
      else if (b.dataset.ins === 'h2') ins = nl + '## ' + sel;
      else ins = '**' + (sel || 'texto') + '**';
      ta.setRangeText(ins, s, en, 'end');
      ta.focus();
    });
    bodyFile.onchange = async () => {
      const fl = bodyFile.files[0]; if (!fl || !bodyTarget) return;
      const stat = $('.tools .imgstat', ov);
      stat.textContent = 'Subiendo…'; busy++;
      try {
        const id = await uploadImage(fl, 1400);
        const ta = bodyTarget, s = ta.selectionStart;
        const nl = (s > 0 && ta.value[s - 1] !== '\n') ? '\n' : '';
        ta.setRangeText(nl + `![](img:${id})\n`, s, ta.selectionEnd, 'end');
        stat.textContent = '';
      } catch (e) { stat.textContent = errMsg(e, 'No se pudo subir la imagen.'); }
      busy--; bodyFile.value = '';
    };

    form.onsubmit = e => {
      e.preventDefault();
      if (busy) { showErr('Espera a que termine la subida de la imagen.'); return; }
      const vals = {};
      opts.fields.forEach(f => {
        if (f.type === 'pdf') { vals[f.name] = $('.pdffield[data-f="' + f.name + '"]', ov).__val(); return; }
        const el = form.elements[f.name];
        vals[f.name] = f.type === 'check' ? el.checked : el.value;
      });
      const btn = $('[data-submit]', ov);
      btn.disabled = true;
      new Promise(r => r(opts.save(vals)))
        .then(res => { if (typeof res === 'string') showErr(res); else close(); })
        .catch(err => { console.error(err); showErr(errMsg(err)); });
    };
    const first = form.querySelector('input:not([type=hidden]):not([type=file]),textarea,select');
    if (first) first.focus();
    return ov;
  }
  const closeModals = () => { $('#modalRoot').innerHTML = ''; };

  /* ---------- Escritura en Firestore ---------- */
  const saveSite = patch => col('site').doc('main').set(patch, { merge: true });

  /* ---------- Encabezado, menú y pie ---------- */
  function applyTheme() {
    const r = document.documentElement.style;
    if (hex(site.theme.primary)) r.setProperty('--deep', site.theme.primary);
    if (hex(site.theme.accent)) r.setProperty('--accent', site.theme.accent);
  }
  const brandHTML = () => (site.logo ? `<img class="logo-img" data-img="${esc(site.logo)}" alt="">` : '<span class="logo-mark">◆</span>') + `<span>${esc(site.name)}</span>`;

  function renderAuth() {
    const box = $('#authArea');
    if (!authUser) {
      box.innerHTML = '<button class="btn small ghost-light" data-act="login">Iniciar sesión</button><button class="btn small" data-act="register">Registrarse</button>';
      return;
    }
    const p = me ? Object.assign({ uid: authUser.uid }, me) : { uid: authUser.uid, displayName: authUser.displayName || 'Usuario' };
    const r = myRole();
    box.innerHTML = `<div class="usermenu"><button class="usermenu-btn" data-act="toggle-um" aria-haspopup="true"><span class="av">${avatarInner(p)}</span><span class="um-name">${esc(p.displayName)}</span><span class="chev">⌄</span></button>
      <div class="um-pop" hidden>
        <div class="um-head"><strong>${esc(p.displayName)}</strong><span class="role r-${r}">${ROLE_LABEL[r]}</span></div>
        <a href="#/user/${esc(authUser.uid)}">Mi perfil</a>
        <button data-act="edit-profile">Editar perfil</button>
        ${isAdmin() ? '<a href="#/users">Usuarios e insignias</a>' : ''}
        <button data-act="logout">Cerrar sesión</button>
      </div></div>`;
  }

  function renderChrome() {
    applyTheme();
    $('#brandTop').innerHTML = brandHTML();
    $('#brandDrawer').innerHTML = brandHTML();
    $('#footerText').textContent = site.footer;
    document.title = site.name + ' · Wiki de psicología y bienestar';
    renderAuth();
    const bar = $('#adminBar');
    if (isStaff()) {
      bar.hidden = false;
      bar.innerHTML = `<strong>${isAdmin() ? 'Modo administrador' : 'Modo moderador'}</strong>
        <button class="btn" data-act="new-article">+ Artículo</button>` + (isAdmin() ? `
        <button class="btn ghost" data-act="add-sec">+ Sección</button>
        <button class="btn ghost" data-act="edit-layout">Distribución</button>
        <button class="btn ghost" data-act="edit-pin">Anuncio</button>
        <button class="btn ghost" data-act="edit-look">Apariencia e imágenes</button>
        <button class="btn ghost" data-act="edit-site">Textos</button>
        <button class="btn ghost" data-act="edit-menu">Menú</button>
        <a class="btn ghost" href="#/users">Usuarios e insignias</a>
        <button class="btn ghost" data-act="export">Exportar</button>` : '');
    } else { bar.hidden = true; bar.innerHTML = ''; }
    hydrate($('.topbar'));
    hydrate($('#drawer'));
  }

  function renderMenu() {
    const m = site.menu;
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
    if (open) { o.hidden = false; requestAnimationFrame(() => o.classList.add('show')); d.classList.add('open'); d.setAttribute('aria-hidden', 'false'); }
    else { o.classList.remove('show'); setTimeout(() => { if (!d.classList.contains('open')) o.hidden = true; }, 260); d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); }
    $('#menuBtn').setAttribute('aria-expanded', String(open));
  }

  /* ---------- Vistas ---------- */
  const tagLine = a => `${esc(a.category)}${a.sub ? ' · ' + esc(a.sub) : ''}`;
  function articleCard(a) {
    return `<article class="card">
      <a class="card-cover" href="#/article/${esc(a.id)}"><div class="cover" ${a.cover ? `data-bg="${esc(a.cover)}"` : ''}></div></a>
      <div class="card-body">
        <span class="tag">${tagLine(a)}${a.video ? ' · ▶ Video' : ''}${a.pdf ? ' · 📄 PDF' : ''}</span>
        <h3><a href="#/article/${esc(a.id)}">${esc(a.title)}</a></h3>
        <p>${esc(a.summary)}</p>
        <span class="meta">${esc(a.authorName || '')} · ${fmtDate(a.ts)}</span>
      </div></article>`;
  }

  function featCard(a, i, n) {
    const adm = isAdmin();
    return `<article class="feat ${i === 0 ? 'big' : ''}">
      <div class="cover" ${a.cover ? `data-bg="${esc(a.cover)}"` : ''}></div>
      <a class="feat-link" href="#/article/${esc(a.id)}" aria-label="${esc(a.title)}"></a>
      <div class="feat-body">
        <span class="tag">${tagLine(a)}</span>
        <h3>${esc(a.title)}</h3>
        ${i === 0 ? `<p>${esc(a.summary)}</p>` : ''}
        <span class="meta">${esc(a.authorName || '')} · ${fmtDate(a.ts)}</span>
      </div>
      ${adm ? `<div class="feat-tools">
        <button data-act="feat-left" data-id="${esc(a.id)}" ${i === 0 ? 'disabled' : ''} title="Mover antes">◀</button>
        <button data-act="feat-right" data-id="${esc(a.id)}" ${i === n - 1 ? 'disabled' : ''} title="Mover después">▶</button>
        <button data-act="feat-remove" data-id="${esc(a.id)}" title="Quitar de la portada">✕</button></div>` : ''}
    </article>`;
  }

  /* ---- Bloques de la portada ---- */
  const LAYOUT_BLOCKS = [
    { value: 'hero', label: 'Buscador (¿Qué quieres saber hoy?)' },
    { value: 'pin', label: 'Imagen fija tipo anuncio' },
    { value: 'latest', label: 'Post más reciente' },
    { value: 'none', label: 'Vacío (sin bloque)' }
  ];
  function heroBlock(h) {
    return `<section class="hero tile">
        <div class="hero-bg" ${h.image ? `data-bg="${esc(h.image)}"` : ''}></div>
        <div class="hero-in">
          <h1>${esc(h.title)}</h1>
          ${h.text ? `<p>${esc(h.text)}</p>` : ''}
          <form class="search-card" id="heroSearch">
            <input type="search" id="heroInput" placeholder="${esc(h.searchPlaceholder)}" aria-label="Buscar">
            <button class="btn">Buscar</button>
          </form>
        </div>
      </section>`;
  }
  const pinLinkOK = l => /^(#|https?:\/\/)/i.test(l || '');
  function pinBlock(adm) {
    const p = site.pin;
    const tools = adm ? '<button class="btn small tile-edit" data-act="edit-pin">Editar anuncio</button>' : '';
    if (!p.image) return `<div class="tile pin empty-pin"><p>Aquí va tu anuncio.<br><span class="muted small">Sube una imagen para mostrarla.</span></p>${tools}</div>`;
    const img = `<div class="pin-img" role="img" aria-label="${esc(p.alt || 'Anuncio')}" data-bg="${esc(p.image)}"></div>`;
    const ext = /^https?:/i.test(p.link || '');
    const inner = pinLinkOK(p.link)
      ? `<a class="pin-link" href="${esc(p.link)}" ${ext ? 'target="_blank" rel="noopener noreferrer"' : ''} aria-label="${esc(p.alt || 'Anuncio')}">${img}</a>`
      : img;
    return `<div class="tile pin">${inner}${tools}</div>`;
  }
  function latestBlock(a, adm) {
    if (!a) return adm ? '<div class="tile pin empty-pin"><p>Aquí se mostrará el post más reciente.<br><span class="muted small">Aún no hay artículos.</span></p></div>' : '';
    return `<article class="feat big latest tile">
      <div class="cover" ${a.cover ? `data-bg="${esc(a.cover)}"` : ''}></div>
      <a class="feat-link" href="#/article/${esc(a.id)}" aria-label="${esc(a.title)}"></a>
      <div class="feat-body">
        <span class="tag">Más reciente · ${tagLine(a)}</span>
        <h3>${esc(a.title)}</h3>
        ${a.summary ? `<p>${esc(a.summary)}</p>` : ''}
        <span class="meta">${esc(a.authorName || '')} · ${fmtDate(a.ts)}</span>
      </div></article>`;
  }
  // Arma la cuadrícula superior según site.layout. Devuelve {html, usesLatest}
  function topGrid(latest, adm) {
    const L = site.layout, h = site.hero;
    const render = k => k === 'hero' ? heroBlock(h)
      : k === 'pin' ? ((site.pin.image || adm) ? pinBlock(adm) : '')
      : k === 'latest' ? latestBlock(latest, adm) : '';
    const seen = {};
    const slot = k => { const v = L[k]; if (!['hero', 'pin', 'latest'].includes(v) || seen[v]) return ''; seen[v] = 1; return render(v); };
    const A = slot('a'), B = slot('b'), C = slot('c');
    if (!A && !B && !C) return { html: '', usesLatest: false };
    const hasA = !!A, hasB = !!B, hasC = !!C, right = hasB || hasC;
    const mirror = L.side === 'right';
    const ratio = { '1': '1fr 1fr', '2': '3fr 2fr', '3': '2fr 3fr' }[L.split] || '1fr 1fr';
    let cols, areas, mob = [];
    if (hasA && right) {
      const r = hasB && hasC ? ['b', 'c'] : (hasB ? ['b', 'b'] : ['c', 'c']);
      cols = mirror ? ratio.split(' ').reverse().join(' ') : ratio;
      areas = mirror ? `"${r[0]} a" "${r[1]} a"` : `"a ${r[0]}" "a ${r[1]}"`;
    } else if (hasA) { cols = '1fr'; areas = '"a"'; }
    else { cols = '1fr'; areas = hasB && hasC ? '"b" "c"' : (hasB ? '"b"' : '"c"'); }
    if (hasA) mob.push('"a"'); if (hasB) mob.push('"b"'); if (hasC) mob.push('"c"');
    const cell = (n, html) => html ? `<div class="tg-cell" style="grid-area:${n}">${html}</div>` : '';
    return {
      usesLatest: Object.keys(seen).includes('latest'),
      html: `<div class="wrap top-wrap"><div class="top-grid h-${esc(h.height)}" style="--cols:${cols};--areas:${areas};--areas-m:${mob.join(' ')}">
        ${cell('a', A)}${cell('b', B)}${cell('c', C)}</div></div>`
    };
  }

  function viewHome() {
    const h = site.hero, adm = isAdmin();
    const sorted = [...articles].sort(byTs);
    const feats = site.featured.map(id => articles.find(a => a.id === id)).filter(Boolean).slice(0, MAX_FEATURED);
    const counts = {};
    articles.forEach(a => { counts[a.category] = (counts[a.category] || 0) + 1; });

    const sections = site.sections.map((sec, i) => `
      <section class="block ${sec.image ? 'has-img' : ''}">
        ${sec.image ? `<div class="block-img" data-bg="${esc(sec.image)}"></div>` : ''}
        <div class="block-txt">
          <h2>${esc(sec.title)}</h2>
          ${sec.text ? `<p>${inline(sec.text)}</p>` : ''}
          ${sec.bullets && sec.bullets.length ? `<ul>${sec.bullets.map(b => `<li>${inline(b)}</li>`).join('')}</ul>` : ''}
          ${adm ? `<div class="inline-tools">
            <button class="btn small ghost" data-act="edit-sec" data-i="${i}">Editar</button>
            <button class="btn small ghost" data-act="up-sec" data-i="${i}">↑</button>
            <button class="btn small ghost" data-act="down-sec" data-i="${i}">↓</button>
            <button class="btn small danger" data-act="del-sec" data-i="${i}">Eliminar</button></div>` : ''}
        </div>
      </section>`).join('');

    const seed = (!articles.length && adm) ? '<div class="empty-box"><p>Aún no hay artículos.</p><button class="btn" data-act="seed">Cargar artículos de ejemplo</button></div>' : '';

    const top = topGrid(sorted[0], adm);
    const recent = top.usesLatest ? sorted.slice(1, 7) : sorted.slice(0, 6);

    return `
      ${top.html}
      <div class="wrap">
        ${(feats.length || adm) ? `<div class="section-title"><h2>Destacados</h2>${adm ? `<button class="btn small ghost" data-act="add-feat">+ Fijar artículo</button>` : ''}</div>` : ''}
        ${feats.length ? `<div class="feat-grid" data-n="${feats.length}">${feats.map((a, i) => featCard(a, i, feats.length)).join('')}</div>` : (adm ? '<p class="muted">Ningún artículo fijado. Usa «Fijar artículo» para mostrarlo en la portada.</p>' : '')}

        ${site.menu.categories.length ? `<div class="chips">${site.menu.categories.map(c => `<a class="chip" href="#/cat/${encodeURIComponent(c.name)}">${esc(c.name)}<span>${counts[c.name] || 0}</span></a>`).join('')}</div>` : ''}

        <div class="section-title"><h2>Artículos recientes</h2><a href="#/all">Ver todos →</a></div>
        ${recent.length ? `<div class="grid">${recent.map(articleCard).join('')}</div>` : (seed || '<p class="empty">Aún no hay artículos.</p>')}
      </div>
      <div class="wrap tight">
        ${sections}
        ${adm ? '<button class="btn" data-act="add-sec">+ Añadir sección</button>' : ''}
      </div>`;
  }

  function viewList(title, list, crumb) {
    return `<div class="wrap">
      ${crumb ? `<div class="crumbs">${crumb}</div>` : ''}
      <div class="section-title"><h1>${esc(title)}</h1>${isStaff() ? '<button class="btn small" data-act="new-article">+ Nuevo artículo</button>' : ''}</div>
      ${list.length ? `<div class="grid">${list.sort(byTs).map(articleCard).join('')}</div>` : '<p class="empty">No hay artículos en esta sección todavía.</p>'}
    </div>`;
  }

  function viewArticle(id) {
    const a = articles.find(x => x.id === id);
    if (!a) return '<div class="wrap"><p class="empty">Artículo no encontrado.</p></div>';
    const related = articles.filter(x => x.id !== a.id && x.category === a.category).sort(byTs).slice(0, 3);
    const pinned = site.featured.includes(a.id);
    return `<article class="article">
      ${a.cover ? `<div class="a-cover" data-bg="${esc(a.cover)}"></div>` : ''}
      <div class="crumbs"><a href="#/">Inicio</a> › <a href="#/cat/${encodeURIComponent(a.category)}">${esc(a.category)}</a>${a.sub ? ` › <a href="#/cat/${encodeURIComponent(a.category)}/${encodeURIComponent(a.sub)}">${esc(a.sub)}</a>` : ''}</div>
      <h1>${esc(a.title)}</h1>
      <div class="byline">${userChip(a.authorUid, a.authorName, { badge: true })}<span class="by-meta">${fmtDate(a.ts)} · ${readTime(a.body)} min de lectura</span></div>
      ${a.summary ? `<p class="lead">${inline(a.summary)}</p>` : ''}
      ${a.video && ytId('https://youtu.be/' + a.video) ? ytEmbed(a.video) : ''}
      ${pdfBlock(a)}
      <div class="prose">${renderBody(a.body)}</div>
      ${canEdit(a) || isAdmin() ? `<div class="inline-tools">
        ${canEdit(a) ? `<button class="btn small ghost" data-act="edit-article" data-id="${esc(a.id)}">Editar artículo</button>` : ''}
        ${isAdmin() ? `<button class="btn small ghost" data-act="${pinned ? 'feat-remove' : 'feat-add'}" data-id="${esc(a.id)}">${pinned ? 'Quitar de la portada' : 'Fijar en la portada'}</button>` : ''}
        ${canEdit(a) ? `<button class="btn small danger" data-act="del-article" data-id="${esc(a.id)}">Eliminar</button>` : ''}
      </div>` : ''}
      <div class="author-box" data-user="${esc(a.authorUid)}">
        <a class="av big" href="#/user/${esc(a.authorUid)}">${esc(initial(a.authorName))}</a>
        <div><span class="muted small">Escrito por</span>
          <div class="ab-line"><a class="nm" href="#/user/${esc(a.authorUid)}">${esc(a.authorName || 'Usuario')}</a> <span class="role r-user">Usuario</span><span class="badges"></span></div>
          <p class="bio"></p></div>
      </div>
      <section class="comments" id="comments">
        <h2>Comentarios <span class="count" id="ccount">0</span></h2>
        ${isLogged() ? `<form id="commentForm" class="comment-form">
            <textarea maxlength="2000" placeholder="Escribe un comentario…" required></textarea>
            <button class="btn">Publicar comentario</button></form>`
        : '<p class="login-hint"><button class="link-btn" data-act="login">Inicia sesión</button> o <button class="link-btn" data-act="register">crea una cuenta</button> para comentar.</p>'}
        <div id="clist"><p class="muted">Cargando comentarios…</p></div>
      </section>
    </article>
    ${related.length ? `<div class="wrap"><div class="section-title"><h2>Más en ${esc(a.category)}</h2></div><div class="grid">${related.map(articleCard).join('')}</div></div>` : ''}`;
  }

  async function viewProfile(id) {
    const p = await getUser(id);
    if (!p) return '<div class="wrap"><p class="empty">Perfil no encontrado.</p></div>';
    const r = roleOf(p);
    const mine = articles.filter(a => a.authorUid === id).sort(byTs);
    let comments = [];
    try { comments = (await col('comments').where('uid', '==', id).get()).docs.map(d => Object.assign({ id: d.id }, d.data())).sort(byTs); } catch (e) { /* sin permiso */ }
    const own = authUser && authUser.uid === id;
    return `<div class="profile-banner"></div>
      <div class="wrap profile">
        <div class="profile-card">
          <span class="av xl">${avatarInner(p)}</span>
          <div class="profile-info">
            <h1>${esc(p.displayName)} <span class="role r-${r}">${ROLE_LABEL[r]}</span></h1>
            ${cleanBadges(p.badges).length ? `<div class="badges big">${badgesHTML(p.badges)}</div>` : ''}
            <p class="bio-text">${p.bio ? esc(p.bio) : '<span class="muted">Este usuario aún no ha escrito una descripción.</span>'}</p>
            <div class="stats">
              <div><b>${mine.length}</b><span>Publicaciones</span></div>
              <div><b>${comments.length}</b><span>Comentarios</span></div>
              <div><b>${p.ts ? new Date(p.ts).toLocaleDateString('es-MX', { month: 'short', year: 'numeric' }) : '—'}</b><span>Miembro desde</span></div>
            </div>
            <div class="inline-tools">
              ${own ? '<button class="btn small" data-act="edit-profile">Editar perfil</button>' : ''}
              ${(isAdmin() && !own && id !== SUPER_UID) ? `<button class="btn small ghost" data-act="set-role" data-id="${esc(id)}">Cambiar rol</button>` : ''}
              ${canBadge(id) ? `<button class="btn small ghost" data-act="edit-badges" data-id="${esc(id)}">Insignias</button>` : ''}
            </div>
          </div>
        </div>
        <div class="tabs"><button class="tab active" data-act="tab" data-tab="t-art">Artículos (${mine.length})</button><button class="tab" data-act="tab" data-tab="t-com">Comentarios (${comments.length})</button></div>
        <div class="tabpanel" id="t-art">${mine.length ? `<div class="grid">${mine.map(articleCard).join('')}</div>` : '<p class="empty">Todavía no ha publicado artículos.</p>'}</div>
        <div class="tabpanel" id="t-com" hidden>${comments.length ? comments.map(c => {
      const art = articles.find(a => a.id === c.articleId);
      return `<div class="comment"><div class="c-head"><span class="muted">${art ? `En <a href="#/article/${esc(art.id)}">${esc(art.title)}</a>` : 'En un artículo eliminado'}</span><span class="c-date">${fmtDateTime(c.ts)}</span></div><p class="c-text">${esc(c.text)}</p></div>`;
    }).join('') : '<p class="empty">Todavía no ha comentado.</p>'}</div>
      </div>`;
  }

  async function viewUsers() {
    if (!isAdmin()) return '<div class="wrap"><p class="empty">Acceso restringido a administradores.</p></div>';
    const snap = await col('users').get();
    const users = snap.docs.map(d => Object.assign({ uid: d.id }, d.data())).sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));
    const rows = users.map(u => {
      const r = roleOf(u);
      const n = articles.filter(a => a.authorUid === u.uid).length;
      return `<tr>
        <td><a class="uchip" href="#/user/${esc(u.uid)}"><span class="av">${avatarInner(u)}</span><span class="nm">${esc(u.displayName)}</span></a></td>
        <td><div class="badges">${badgesHTML(u.badges)}</div>${canBadge(u.uid) ? `<button class="link-btn small" data-act="edit-badges" data-id="${esc(u.uid)}">${cleanBadges(u.badges).length ? 'Editar' : '+ Añadir'}</button>` : ''}</td>
        <td class="hide-sm">${n}</td>
        <td><select data-role-uid="${esc(u.uid)}" ${u.uid === SUPER_UID ? 'disabled' : ''}>
          ${['user', 'moderator', 'admin'].map(x => `<option value="${x}" ${x === r ? 'selected' : ''}>${ROLE_LABEL[x]}</option>`).join('')}
        </select></td></tr>`;
    }).join('');
    return `<div class="wrap">
      <div class="crumbs"><a href="#/">Inicio</a> › Usuarios</div>
      <div class="section-title"><h1>Usuarios e insignias</h1></div>
      <p class="muted">Los moderadores pueden publicar y editar sus propios artículos y borrar comentarios. Los administradores pueden además personalizar todo el sitio, cambiar roles y dar insignias. El rol de la cuenta principal no se puede modificar. Solo aparecen quienes ya han iniciado sesión al menos una vez.</p>
      <div class="table-wrap"><table class="table"><thead><tr><th>Usuario</th><th>Insignias</th><th class="hide-sm">Publicaciones</th><th>Rol</th></tr></thead><tbody>${rows}</tbody></table></div>
    </div>`;
  }

  /* ---------- Router ---------- */
  let routeTok = 0;
  const parseHash = () => (location.hash.replace(/^#\/?/, '') || '').split('/').map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } });

  async function renderView(p) {
    if (!fbOK) return '<div class="wrap"><p class="empty"><strong>Firebase no está configurado.</strong><br>Revisa el archivo firebase-config.js.</p></div>';
    if (!readySite || !readyArts) return '<div class="wrap"><p class="empty">Cargando…</p></div>';
    switch (p[0]) {
      case 'article': return viewArticle(p[1]);
      case 'all': return viewList('Todos los artículos', [...articles], '<a href="#/">Inicio</a> › Todos');
      case 'cat': {
        const cat = p[1], sub = p[2];
        return viewList(sub || cat, articles.filter(a => a.category === cat && (!sub || a.sub === sub)),
          `<a href="#/">Inicio</a> › <a href="#/cat/${encodeURIComponent(cat)}">${esc(cat)}</a>${sub ? ' › ' + esc(sub) : ''}`);
      }
      case 'search': {
        const q = (p[1] || '').toLowerCase();
        return viewList('Resultados para «' + (p[1] || '') + '»', articles.filter(a => [a.title, a.summary, a.body, a.category, a.sub, a.authorName].join(' ').toLowerCase().includes(q)));
      }
      case 'user': return viewProfile(p[1]);
      case 'users': return viewUsers();
      default: return viewHome();
    }
  }

  async function route(keep) {
    const tok = ++routeTok;
    const p = parseHash();
    if (unsubComments) { unsubComments(); unsubComments = null; }
    let html;
    try { html = await renderView(p); }
    catch (e) { console.error(e); html = '<div class="wrap"><p class="empty">No se pudo cargar esta página.</p></div>'; }
    if (tok !== routeTok) return;
    const y = window.scrollY;
    const app = $('#app');
    app.innerHTML = html;
    const hs = $('#heroSearch');
    if (hs) hs.onsubmit = e => { e.preventDefault(); goSearch($('#heroInput').value); };
    if (p[0] === 'article' && readySite && readyArts) startComments(p[1]);
    hydrate(app);
    if (keep === true) window.scrollTo(0, y); else { window.scrollTo(0, 0); openDrawer(false); }
  }
  function goSearch(q) { q = q.trim(); if (q) location.hash = '#/search/' + encodeURIComponent(q); }

  let pend = 0;
  function refresh(keep) {
    clearTimeout(pend);
    pend = setTimeout(() => { renderChrome(); renderMenu(); route(keep !== false); }, 0);
  }

  /* ---------- Comentarios ---------- */
  function startComments(articleId) {
    if (!$('#clist')) return;
    unsubComments = col('comments').where('articleId', '==', articleId).onSnapshot(snap => {
      const list = snap.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => (a.ts || 0) - (b.ts || 0));
      const box = $('#clist'); if (!box) return;
      const cc = $('#ccount'); if (cc) cc.textContent = list.length;
      box.innerHTML = list.length ? list.map(c => `<div class="comment">
          <div class="c-head">${userChip(c.uid, c.name, { badge: true })}<span class="c-date">${fmtDateTime(c.ts)}</span>
          ${(authUser && (c.uid === authUser.uid || isStaff())) ? `<button class="link-btn danger-text" data-act="del-comment" data-id="${esc(c.id)}">Eliminar</button>` : ''}</div>
          <p class="c-text">${esc(c.text)}</p></div>`).join('')
        : '<p class="muted">Aún no hay comentarios. ¡Sé la primera persona en comentar!</p>';
      hydrate(box);
    }, err => { console.error(err); const box = $('#clist'); if (box) box.innerHTML = '<p class="muted">No se pudieron cargar los comentarios.</p>'; });
    const f = $('#commentForm');
    if (f) f.onsubmit = e => {
      e.preventDefault();
      const ta = $('textarea', f), text = ta.value.trim();
      if (!text) return;
      const btn = $('button', f); btn.disabled = true;
      col('comments').add({ articleId, uid: authUser.uid, name: (me && me.displayName) || authUser.displayName || 'Usuario', text, ts: Date.now() })
        .then(() => { ta.value = ''; })
        .catch(fail)
        .then(() => { btn.disabled = false; });
    };
  }

  /* ---------- Sesión y perfil ---------- */
  function authErr(e) {
    const c = e && e.code;
    if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'].includes(c)) return 'Correo o contraseña incorrectos.';
    if (c === 'auth/invalid-email') return 'El correo no es válido.';
    if (c === 'auth/email-already-in-use') return 'Ya existe una cuenta con ese correo.';
    if (c === 'auth/weak-password') return 'La contraseña debe tener al menos 6 caracteres.';
    if (c === 'auth/too-many-requests') return 'Demasiados intentos. Espera unos minutos.';
    if (c === 'auth/network-request-failed') return 'Sin conexión. Intenta de nuevo.';
    return 'No se pudo completar (' + (c || 'error') + ').';
  }

  async function ensureProfile(user) {
    const ref = col('users').doc(user.uid);
    const s = await ref.get();
    if (s.exists) return;
    const name = user.uid === SUPER_UID ? 'marikuiins' : (user.displayName || (user.email || 'usuario').split('@')[0]);
    await ref.set({ displayName: name.slice(0, 40), bio: '', avatar: '', role: user.uid === SUPER_UID ? 'admin' : 'user', ts: Date.now() });
  }
  function attachMe(user) {
    if (unsubMe) unsubMe();
    unsubMe = col('users').doc(user.uid).onSnapshot(s => {
      me = s.exists ? s.data() : null;
      delete userCache[user.uid];
      refresh();
    }, err => console.error(err));
  }

  function loginModal() {
    closeModals();
    modal({
      title: 'Iniciar sesión', saveLabel: 'Entrar',
      fields: [
        { name: 'email', label: 'Correo', type: 'email', required: true, autocomplete: 'username' },
        { name: 'pass', label: 'Contraseña', type: 'password', required: true, autocomplete: 'current-password' }
      ],
      footer: '¿No tienes cuenta? <a href="#" data-act="register">Regístrate</a>',
      save: v => {
        if (!fbOK) return 'Firebase no está configurado.';
        return auth.signInWithEmailAndPassword(v.email.trim(), v.pass).then(() => undefined).catch(authErr);
      }
    });
  }
  function registerModal() {
    closeModals();
    modal({
      title: 'Crear cuenta', saveLabel: 'Registrarme',
      fields: [
        { name: 'name', label: 'Nombre de usuario', required: true, minlength: 2, maxlength: 40, autocomplete: 'nickname' },
        { name: 'email', label: 'Correo', type: 'email', required: true, autocomplete: 'email' },
        { name: 'pass', label: 'Contraseña', type: 'password', required: true, minlength: 6, autocomplete: 'new-password', hint: 'Mínimo 6 caracteres.' }
      ],
      footer: '¿Ya tienes cuenta? <a href="#" data-act="login">Inicia sesión</a>',
      save: async v => {
        if (!fbOK) return 'Firebase no está configurado.';
        const name = v.name.trim();
        if (name.length < 2) return 'El nombre debe tener al menos 2 caracteres.';
        registering = true;
        try {
          const cred = await auth.createUserWithEmailAndPassword(v.email.trim(), v.pass);
          try { await cred.user.updateProfile({ displayName: name }); } catch (e) { /* no crítico */ }
          await col('users').doc(cred.user.uid).set({ displayName: name, bio: '', avatar: '', role: cred.user.uid === SUPER_UID ? 'admin' : 'user', ts: Date.now() });
        } catch (e) { registering = false; return authErr(e); }
        registering = false;
        const u = auth.currentUser;
        if (u) { await ensureProfile(u).catch(() => {}); attachMe(u); }
      }
    });
  }
  function profileModal() {
    if (!authUser) return;
    const p = me || { displayName: authUser.displayName || '', bio: '', avatar: '' };
    modal({
      title: 'Editar perfil',
      fields: [
        { name: 'avatar', label: 'Foto de perfil', type: 'avatar', value: p.avatar },
        { name: 'displayName', label: 'Nombre de usuario', value: p.displayName, required: true, minlength: 2, maxlength: 40 },
        { name: 'bio', label: 'Sobre ti', type: 'textarea', rows: 4, value: p.bio, maxlength: 400, hint: 'Hasta 400 caracteres.' }
      ],
      save: v => {
        const name = v.displayName.trim();
        if (name.length < 2) return 'El nombre debe tener al menos 2 caracteres.';
        return col('users').doc(authUser.uid).set({ displayName: name, bio: v.bio.trim(), avatar: v.avatar || '' }, { merge: true })
          .then(() => { delete userCache[authUser.uid]; toast('Perfil actualizado'); });
      }
    });
  }
  function roleModal(id) {
    getUser(id).then(p => {
      if (!p) return;
      modal({
        title: 'Cambiar rol de ' + p.displayName,
        fields: [{ name: 'role', label: 'Rol', type: 'select', options: [{ value: 'user', label: 'Usuario' }, { value: 'moderator', label: 'Moderador (publica artículos)' }, { value: 'admin', label: 'Administrador (control total)' }], value: roleOf(p) }],
        save: v => setRole(id, v.role)
      });
    });
  }
  function badgesModal(id) {
    if (!canBadge(id)) return;
    getUser(id).then(p => {
      if (!p) return;
      modal({
        title: 'Insignias de ' + p.displayName,
        fields: [{ name: 'badges', label: 'Insignias', type: 'badges', value: p.badges || [], hint: 'Se muestran junto al nombre en el perfil, los artículos y los comentarios (máximo ' + BADGE_MAX + ').' }],
        save: v => {
          let arr = [];
          try { arr = cleanBadges(JSON.parse(v.badges)); } catch (e) { return 'No se pudo leer la lista de insignias.'; }
          return col('users').doc(id).update({ badges: arr }).then(() => { delete userCache[id]; toast('Insignias actualizadas'); route(true); });
        }
      });
    });
  }
  function setRole(id, role) {
    if (id === SUPER_UID) return Promise.resolve();
    return col('users').doc(id).update({ role }).then(() => { delete userCache[id]; toast('Rol actualizado'); });
  }

  /* ---------- Editores (administración) ---------- */
  function articleModal(id) {
    if (!isStaff()) return;
    const a = id ? articles.find(x => x.id === id) : null;
    if (a && !canEdit(a)) return;
    const cats = site.menu.categories.map(c => c.name);
    if (!cats.length) { alert('Primero crea al menos una categoría en "Menú".'); return; }
    const cur = a || { title: '', category: cats[0], sub: '', summary: '', body: '', cover: '' };
    if (!cats.includes(cur.category)) cats.push(cur.category);
    const fields = [
      { name: 'title', label: 'Título', value: cur.title, required: true, maxlength: 200 },
      { name: 'cover', label: 'Imagen de portada', type: 'image', value: cur.cover || '', hint: 'Se muestra en las tarjetas y al inicio del artículo.' },
      { name: 'category', label: 'Categoría', type: 'select', options: cats, value: cur.category },
      { name: 'sub', label: 'Subcategoría (opcional)', value: cur.sub, hint: 'Escríbela igual que en el menú para que aparezca ahí.' },
      { name: 'summary', label: 'Resumen', type: 'textarea', rows: 2, value: cur.summary },
      { name: 'video', label: 'Video de YouTube (opcional)', value: cur.video ? 'https://youtu.be/' + cur.video : '', maxlength: 300, hint: 'Pega el enlace del video. También puedes pegar un enlace de YouTube solo en una línea dentro del contenido y se mostrará como video.' },
      { name: 'pdf', label: 'Archivo PDF (opcional)', type: 'pdf', value: cur.pdf || null },
      { name: 'body', label: 'Contenido', type: 'textarea', rows: 12, value: cur.body, tools: true, hint: 'Usa ## para subtítulos, "- " para viñetas, **texto** para negritas y [texto](https://…) para enlaces. El botón 🖼 inserta imágenes.' }
    ];
    if (isAdmin()) fields.push({ name: 'pin', label: 'Portada', type: 'check', checkLabel: 'Fijar en la portada', value: a ? site.featured.includes(a.id) : false });
    modal({
      title: a ? 'Editar artículo' : 'Nuevo artículo', saveLabel: a ? 'Guardar cambios' : 'Publicar', fields,
      save: async v => {
        const pv = v.pdf || {};
        const oldPdf = a && a.pdf ? a.pdf : null;
        const video = v.video.trim() ? ytId(v.video) : '';
        if (video === null) return 'El enlace de YouTube no es válido. Ejemplo: https://www.youtube.com/watch?v=XXXXXXXXXXX';
        const btn = $('#modalRoot [data-submit]'), btnLabel = btn.textContent;
        let pdf = null, uploaded = null;
        const obj = {
          title: v.title.trim(), category: v.category, sub: v.sub.trim(), summary: v.summary.trim(), body: v.body, cover: v.cover || '', video,
          authorUid: a ? a.authorUid : authUser.uid,
          authorName: a ? a.authorName : ((me && me.displayName) || authUser.displayName || 'Usuario'),
          ts: a ? a.ts : Date.now(), updated: Date.now()
        };
        const ref = a ? col('articles').doc(a.id) : col('articles').doc(uid());
        try {
          if (pv.file) { uploaded = pdf = await uploadPdf(pv.file, (i, n) => { btn.textContent = 'Subiendo PDF ' + i + '/' + n + '…'; }); }
          else if (pv.url) {
            pdf = normalizePdfLink(pv.url);
            if (!pdf) return 'El enlace del PDF no es válido: debe empezar con https:// o ser una ruta como pdfs/archivo.pdf.';
          } else pdf = pv.keep || null;
          obj.pdf = pdf;
          await ref.set(obj);
        } catch (e) { if (uploaded) await deletePdfFile(uploaded); throw e; }
        finally { btn.textContent = btnLabel; }
        // Si el PDF anterior era un archivo y ya no se usa, borrar sus trozos
        if (oldPdf && oldPdf.kind === 'file' && !(pdf && pdf.kind === 'file' && pdf.fid === oldPdf.fid)) deletePdfFile(oldPdf);
        if (isAdmin()) {
          const has = site.featured.includes(ref.id);
          if (v.pin && !has) {
            if (site.featured.length >= MAX_FEATURED) { toast('Máximo ' + MAX_FEATURED + ' artículos en portada: no se fijó'); }
            else await saveSite({ featured: [...site.featured, ref.id] });
          } else if (!v.pin && has) await saveSite({ featured: site.featured.filter(x => x !== ref.id) });
        }
        toast(a ? 'Cambios guardados' : 'Artículo publicado');
        if (!a) location.hash = '#/article/' + ref.id;
      }
    });
  }

  function sectionModal(i) {
    if (!isAdmin()) return;
    const sec = i != null ? site.sections[i] : { title: '', text: '', bullets: [], image: '' };
    modal({
      title: i != null ? 'Editar sección' : 'Nueva sección',
      fields: [
        { name: 'title', label: 'Título', value: sec.title, required: true },
        { name: 'image', label: 'Imagen (opcional)', type: 'image', value: sec.image || '', maxDim: 1200 },
        { name: 'text', label: 'Texto (opcional)', type: 'textarea', value: sec.text, rows: 4 },
        { name: 'bullets', label: 'Viñetas (una por línea)', type: 'textarea', value: (sec.bullets || []).join('\n'), rows: 6, hint: 'Cada línea será una viñeta. Déjalo vacío si no quieres lista.' }
      ],
      save: v => {
        const obj = { id: sec.id || uid(), title: v.title.trim(), image: v.image || '', text: v.text.trim(), bullets: v.bullets.split('\n').map(x => x.replace(/^[-•*]\s*/, '').trim()).filter(Boolean) };
        const arr = clone(site.sections);
        if (i != null) arr[i] = obj; else arr.push(obj);
        return saveSite({ sections: arr });
      }
    });
  }

  function layoutModal() {
    if (!isAdmin()) return;
    const L = site.layout;
    modal({
      title: 'Distribución de la portada',
      fields: [
        { name: 'a', label: 'Bloque grande', type: 'select', options: LAYOUT_BLOCKS, value: L.a, hint: 'Ocupa toda la altura de un lado.' },
        { name: 'b', label: 'Bloque pequeño de arriba', type: 'select', options: LAYOUT_BLOCKS, value: L.b },
        { name: 'c', label: 'Bloque pequeño de abajo', type: 'select', options: LAYOUT_BLOCKS, value: L.c },
        { name: 'side', label: 'Lado del bloque grande', type: 'select', options: [{ value: 'left', label: 'Izquierda' }, { value: 'right', label: 'Derecha' }], value: L.side },
        { name: 'split', label: 'Ancho de las columnas', type: 'select', options: [{ value: '1', label: 'Iguales (50 / 50)' }, { value: '2', label: 'Bloque grande más ancho (60 / 40)' }, { value: '3', label: 'Bloque grande más angosto (40 / 60)' }], value: L.split, hint: 'La altura se cambia en «Apariencia e imágenes». En celular los bloques se apilan.' }
      ],
      save: v => {
        const used = [v.a, v.b, v.c].filter(x => x !== 'none');
        if (new Set(used).size !== used.length) return 'Cada bloque solo se puede usar una vez. Pon «Vacío» en los que sobren.';
        return saveSite({ layout: { a: v.a, b: v.b, c: v.c, side: v.side, split: v.split } }).then(() => toast('Distribución guardada'));
      }
    });
  }

  function pinModal() {
    if (!isAdmin()) return;
    const p = site.pin;
    modal({
      title: 'Imagen fija (anuncio)',
      fields: [
        { name: 'image', label: 'Imagen', type: 'image', value: p.image || '', maxDim: 1400, hint: 'Se recorta para llenar el bloque. Usa una imagen horizontal (por ejemplo 1200×600).' },
        { name: 'link', label: 'Enlace al hacer clic (opcional)', value: p.link || '', maxlength: 500, hint: 'https://… o un enlace interno como #/article/ID' },
        { name: 'alt', label: 'Descripción de la imagen (accesibilidad)', value: p.alt || '', maxlength: 120 }
      ],
      save: v => {
        const link = v.link.trim();
        if (link && !pinLinkOK(link)) return 'El enlace debe empezar con https:// o con #/';
        return saveSite({ pin: { image: v.image || '', link, alt: v.alt.trim() } }).then(() => toast('Anuncio actualizado'));
      }
    });
  }

  function siteModal() {
    if (!isAdmin()) return;
    const h = site.hero;
    modal({
      title: 'Textos del sitio',
      fields: [
        { name: 'name', label: 'Nombre del sitio', value: site.name, required: true },
        { name: 'title', label: 'Título principal (portada)', type: 'textarea', rows: 2, value: h.title },
        { name: 'text', label: 'Subtítulo (portada)', type: 'textarea', rows: 3, value: h.text },
        { name: 'ph', label: 'Texto del buscador', value: h.searchPlaceholder },
        { name: 'footer', label: 'Pie de página', type: 'textarea', rows: 2, value: site.footer }
      ],
      save: v => saveSite({ name: v.name.trim(), footer: v.footer, hero: { title: v.title, text: v.text, searchPlaceholder: v.ph } })
    });
  }

  function lookModal() {
    if (!isAdmin()) return;
    modal({
      title: 'Apariencia e imágenes',
      fields: [
        { name: 'image', label: 'Imagen de fondo de la portada', type: 'image', value: site.hero.image || '', maxDim: 1920, hint: 'Se recomienda una imagen horizontal, mínimo 1600 px de ancho.' },
        { name: 'height', label: 'Altura de la portada', type: 'select', options: [{ value: 'compact', label: 'Compacta' }, { value: 'normal', label: 'Normal' }, { value: 'tall', label: 'Grande' }], value: site.hero.height },
        { name: 'logo', label: 'Logotipo (opcional)', type: 'image', value: site.logo || '', maxDim: 300 },
        { name: 'primary', label: 'Color principal', type: 'color', value: hex(site.theme.primary) ? site.theme.primary : '#261a66' },
        { name: 'accent', label: 'Color de acento (botones)', type: 'color', value: hex(site.theme.accent) ? site.theme.accent : '#e8305f' }
      ],
      save: v => saveSite({ logo: v.logo || '', theme: { primary: v.primary, accent: v.accent }, hero: { image: v.image || '', height: v.height } })
    });
  }

  function menuModal() {
    if (!isAdmin()) return;
    const m = site.menu;
    modal({
      title: 'Editar menú',
      fields: [
        { name: 'links', label: 'Enlaces rápidos', type: 'textarea', rows: 5, value: m.links.map(l => `${l.label} | ${l.href}${l.badge ? ' | ' + l.badge : ''}`).join('\n'), hint: 'Formato por línea: Texto | enlace | etiqueta opcional. Enlaces internos: #/all, #/cat/Nombre' },
        { name: 'cats', label: 'Categorías y subcategorías', type: 'textarea', rows: 14, value: m.categories.map(c => c.name + '\n' + c.items.map(i => '- ' + i).join('\n')).join('\n\n'), hint: 'Una línea con el nombre de la categoría y debajo sus subcategorías con "- ". Separa categorías con una línea en blanco.' }
      ],
      save: v => {
        const links = v.links.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const p = l.split('|').map(x => x.trim()); return { label: p[0], href: p[1] || '#/', badge: p[2] || '' }; });
        const cats = v.cats.split(/\n\s*\n/).map(b => b.split('\n').map(x => x.trim()).filter(Boolean)).filter(b => b.length).map(b => ({ name: b[0].replace(/^[-•*]\s*/, ''), items: b.slice(1).map(x => x.replace(/^[-•*]\s*/, '')) }));
        if (!cats.length) return 'Debe existir al menos una categoría.';
        return saveSite({ menu: { links, categories: cats } });
      }
    });
  }

  function addFeatModal() {
    const avail = articles.filter(a => !site.featured.includes(a.id)).sort(byTs);
    if (site.featured.length >= MAX_FEATURED) { alert('Ya hay ' + MAX_FEATURED + ' artículos en la portada. Quita uno primero.'); return; }
    if (!avail.length) { alert('No hay más artículos para fijar.'); return; }
    modal({
      title: 'Fijar artículo en la portada', saveLabel: 'Fijar',
      fields: [{ name: 'id', label: 'Artículo', type: 'select', options: avail.map(a => ({ value: a.id, label: a.title })), value: avail[0].id }],
      save: v => saveSite({ featured: [...site.featured, v.id] })
    });
  }
  const moveFeat = (id, d) => {
    const arr = [...site.featured], i = arr.indexOf(id), j = i + d;
    if (i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    saveSite({ featured: arr }).catch(fail);
  };

  async function seedSample() {
    if (!isAdmin()) return;
    const now = Date.now(), name = (me && me.displayName) || 'marikuiins';
    const ids = [];
    try {
      await Promise.all(sampleArticles.map((s, i) => {
        const id = uid(); ids.push(id);
        return col('articles').doc(id).set(Object.assign({ cover: '', authorUid: authUser.uid, authorName: name, ts: now - i * 3600000, updated: now }, s));
      }));
      await saveSite({ featured: ids.slice(0, 3) });
      toast('Artículos de ejemplo cargados');
    } catch (e) { fail(e); }
  }

  function exportData() {
    const blob = new Blob([JSON.stringify({ site, articles }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'mentewiki-respaldo.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------- Eventos ---------- */
  document.addEventListener('click', e => {
    const um = $('.um-pop');
    if (um && !um.hidden && !e.target.closest('.usermenu')) um.hidden = true;

    const acc = e.target.closest('[data-acc]');
    if (acc) {
      const open = !acc.classList.contains('open');
      acc.classList.toggle('open', open);
      acc.setAttribute('aria-expanded', String(open));
      $('#acc' + acc.dataset.acc).classList.toggle('open', open);
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    e.preventDefault();
    const act = b.dataset.act, id = b.dataset.id, i = b.dataset.i != null ? +b.dataset.i : null;
    if (um) um.hidden = true;
    switch (act) {
      case 'login': loginModal(); break;
      case 'register': registerModal(); break;
      case 'logout': auth.signOut(); location.hash = '#/'; break;
      case 'toggle-um': { const pop = $('.um-pop'); if (pop) pop.hidden = !pop.hidden; break; }
      case 'edit-profile': profileModal(); break;
      case 'set-role': if (isAdmin()) roleModal(id); break;
      case 'edit-badges': badgesModal(id); break;
      case 'tab': $$('.tab').forEach(t => t.classList.toggle('active', t === b)); $$('.tabpanel').forEach(p => { p.hidden = p.id !== b.dataset.tab; }); break;
      case 'del-comment': if (confirm('¿Eliminar este comentario?')) col('comments').doc(id).delete().catch(fail); break;
      case 'new-article': articleModal(null); break;
      case 'edit-article': articleModal(id); break;
      case 'del-article': {
        const a = articles.find(x => x.id === id);
        if (a && canEdit(a) && confirm('¿Eliminar este artículo?')) {
          col('articles').doc(id).delete()
            .then(() => deletePdfFile(a.pdf))
            .then(() => { if (isAdmin() && site.featured.includes(id)) return saveSite({ featured: site.featured.filter(x => x !== id) }); })
            .then(() => { location.hash = '#/'; toast('Artículo eliminado'); }).catch(fail);
        }
        break;
      }
      case 'pdf-view': togglePdf(id, b); break;
      case 'pdf-dl': downloadPdf(id, b); break;
      case 'add-feat': if (isAdmin()) addFeatModal(); break;
      case 'feat-add': if (isAdmin()) { if (site.featured.length >= MAX_FEATURED) alert('Ya hay ' + MAX_FEATURED + ' artículos en la portada.'); else saveSite({ featured: [...site.featured, id] }).then(() => toast('Fijado en la portada')).catch(fail); } break;
      case 'feat-remove': if (isAdmin()) saveSite({ featured: site.featured.filter(x => x !== id) }).then(() => toast('Quitado de la portada')).catch(fail); break;
      case 'feat-left': if (isAdmin()) moveFeat(id, -1); break;
      case 'feat-right': if (isAdmin()) moveFeat(id, 1); break;
      case 'add-sec': sectionModal(null); break;
      case 'edit-sec': sectionModal(i); break;
      case 'del-sec': if (isAdmin() && confirm('¿Eliminar esta sección?')) { const arr = clone(site.sections); arr.splice(i, 1); saveSite({ sections: arr }).catch(fail); } break;
      case 'up-sec': case 'down-sec': {
        if (!isAdmin()) break;
        const j = act === 'up-sec' ? i - 1 : i + 1, arr = clone(site.sections);
        if (j < 0 || j >= arr.length) break;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        saveSite({ sections: arr }).catch(fail);
        break;
      }
      case 'edit-site': siteModal(); break;
      case 'edit-look': lookModal(); break;
      case 'edit-layout': layoutModal(); break;
      case 'edit-pin': pinModal(); break;
      case 'edit-menu': menuModal(); break;
      case 'export': if (isAdmin()) exportData(); break;
      case 'seed': seedSample(); break;
    }
  });
  document.addEventListener('change', e => {
    const s = e.target.closest('select[data-role-uid]');
    if (!s || !isAdmin()) return;
    s.disabled = true;
    setRole(s.dataset.roleUid, s.value).catch(err => { fail(err); route(true); }).then(() => { s.disabled = false; });
  });

  $('#menuBtn').onclick = () => openDrawer(true);
  $('#closeMenu').onclick = () => openDrawer(false);
  $('#overlay').onclick = () => openDrawer(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { openDrawer(false); closeModals(); } });
  $('#topSearch').onsubmit = e => { e.preventDefault(); goSearch($('#topSearchInput').value); };
  window.addEventListener('hashchange', () => route(false));

  /* ---------- Inicio ---------- */
  renderChrome();
  renderMenu();
  route(false);

  if (fbOK) {
    auth.onAuthStateChanged(user => {
      authUser = user;
      if (!user) {
        if (unsubMe) { unsubMe(); unsubMe = null; }
        me = null;
        refresh();
      } else if (!registering) {
        ensureProfile(user).catch(e => console.error(e)).then(() => { attachMe(user); });
        refresh();
      } else refresh();
    });
    col('site').doc('main').onSnapshot(s => {
      site = mergeSite(s.exists ? s.data() : {});
      readySite = true; refresh();
    }, err => { console.error(err); readySite = true; refresh(); });
    col('articles').onSnapshot(s => {
      articles = s.docs.map(d => Object.assign({ id: d.id }, d.data()));
      readyArts = true; refresh();
    }, err => { console.error(err); readyArts = true; refresh(); });
  }
})();
