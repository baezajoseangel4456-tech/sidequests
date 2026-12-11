/* Celaya Side Quests — app.js */
(() => {
'use strict';
const $ = id => document.getElementById(id);
if (!window.maplibregl) {
  $('tip').textContent = 'No se pudo cargar el mapa. Revisa tu internet y vuelve a abrir la app.';
  $('goGps').textContent = 'REINTENTAR'; $('goGps').onclick = () => location.reload(); $('goNoGps').hidden = true;
  return;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => dstr(new Date());
const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return dstr(d); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const money = n => '$' + Number(n || 0).toLocaleString('es-MX', {maximumFractionDigits: 2});
const ddmm = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '';
const b64e = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

const CELAYA = [-100.8157, 20.5235];
const BOUNDS = [-100.95, 20.42, -100.68, 20.62];
const MB_URL = 'https://claude.ai/artifact/YQUvJV8tvd61BBFGCP8jg5';
const POCKETS = {cartera: 'Cartera', tarjeta: 'Tarjeta', casa: 'Casa'};
const TYPES = {
  main: {n: 'Principal', c: '#f5c518', g: '★', rp: 300},
  side: {n: 'Secundaria', c: '#4fa3ff', g: '?', rp: 150},
  del:  {n: 'Entrega', c: '#72d66b', g: '$', rp: 200},
  odd:  {n: 'Extraña', c: '#ff6fb1', g: '!', rp: 100}
};
const RANKS = ['Novato','Vago de barrio','Callejero','Conocido del centro','Mandadero estrella','Leyenda de la colonia','Jefe de Celaya','Mito del Bajío'];
const TIPS = [
  'Mantén presionado el <b>mapa</b> para crear una misión justo ahí.',
  'Las misiones vencidas te suben las <b>estrellas</b>. Que no te agarre la policía.',
  'Activa una misión y te traza la <b>ruta</b> como en el juego.',
  'Si una misión te paga dinero de verdad, pásalo a <b>Mis Bolsillos</b> con un toque.',
  'Completa a tiempo y ganas <b>50% más RP</b>.'
];

/* ---------- estado ---------- */
const KEY = 'csq-v2';
const SAMPLE = () => [
  {id:'s1', t:'Entregar el pedido de pastel', d:'Que no se derrita el betún. Cobrar al entregar.', type:'del', real:800, b:'cartera', due:plus(1), place:'Jardín Principal', lng:-100.8157, lat:20.5233, need:false, created:today()},
  {id:'s2', t:'Turno en la oficina de GEN-IA', d:'Llegar puntual y dejar todo ordenado.', type:'main', real:0, b:'cartera', due:plus(2), place:'', lng:null, lat:null, need:false, created:today()},
  {id:'s3', t:'Leg day sin excusas', d:'Pierna completa y estiramiento al final.', type:'side', real:0, b:'cartera', due:today(), place:'', lng:null, lat:null, need:false, created:today()},
  {id:'s4', t:'Encontrar los mejores tacos de Celaya', d:'Probar mínimo 3 taquerías y calificarlas.', type:'odd', real:0, b:'cartera', due:plus(6), place:'Centro', lng:-100.8128, lat:20.5221, need:false, created:today()}
];
let S = {v:2, ms:SAMPLE(), xp:0, earned:0, active:null, style:'noche', prox:80, sound:true, mb:{snap:null, pending:[]}};
try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && Array.isArray(o.ms)) S = Object.assign(S, o); } catch (e) {}
S.mb = S.mb || {snap:null, pending:[]};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

let me = null, heading = 0, follow = false, tab = 'on', draft = null, editId = null, picking = null, lastDel = null, routeFrom = null, routeAt = 0, arrivedFor = null, watchId = null;

/* ---------- utilidades ---------- */
function dist(a, b) { // metros
  const R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function bearing(a, b) {
  const r = Math.PI / 180, y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
const fdist = m => m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km';
const hasLoc = m => m && m.lat != null && m.lng != null;
const isLate = m => !m.done && m.due && m.due < today();
const rpFor = m => { const base = (TYPES[m.type] || TYPES.side).rp; return (!m.due || m.doneAt <= m.due) ? Math.round(base * 1.5) : base; };
const level = xp => { let l = 1, need = 500, acc = 0; while (xp >= acc + need) { acc += need; l++; need = 500 + (l - 1) * 250; } return {l, cur: xp - acc, need}; };

function toast(msg, btn, fn, ms) {
  $('toastMsg').textContent = msg; const b = $('toastBtn');
  b.hidden = !btn; if (btn) { b.textContent = btn; b.onclick = () => { $('toast').hidden = true; fn(); }; }
  $('toast').hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').hidden = true, ms || 4500);
}

/* ---------- sonido ---------- */
let AC = null;
function ac() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} return AC; }
function tone(f, t, len, type, vol) {
  const a = ac(); if (!a || !S.sound) return;
  const o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter();
  o.type = type || 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 2200;
  o.connect(lp); lp.connect(g); g.connect(a.destination);
  const s = a.currentTime + t; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol || 0.12, s + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, s + len); o.start(s); o.stop(s + len + 0.05);
}
function sfxPassed() { // acorde de metales ascendente
  [[0, [196, 247, 294]], [0.32, [220, 277, 330]], [0.64, [262, 330, 392, 523]]].forEach(([t, ch]) => ch.forEach(f => tone(f, t, t > 0.6 ? 1.4 : 0.34, 'sawtooth', 0.07)));
  tone(98, 0.64, 1.4, 'triangle', 0.18);
}
const sfxBlip = () => tone(880, 0, 0.12, 'square', 0.05);
const buzz = p => { if (S.sound && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };

/* ---------- mapa ---------- */
const SAT = {version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    sat: {type: 'raster', tileSize: 256, maxzoom: 19, attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}']},
    roads: {type: 'raster', tileSize: 256, maxzoom: 19, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}']},
    labels: {type: 'raster', tileSize: 256, maxzoom: 19, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}']}
  },
  layers: [{id: 'sat', type: 'raster', source: 'sat'}, {id: 'roads', type: 'raster', source: 'roads', paint: {'raster-opacity': .8}}, {id: 'labels', type: 'raster', source: 'labels'}]
};
const STYLES = {noche: 'https://tiles.openfreemap.org/styles/liberty', calles: 'https://tiles.openfreemap.org/styles/liberty', satelite: SAT};
const STYLE_NAMES = {noche: 'Noche (estilo juego)', calles: 'Calles', satelite: 'Satélite'};

const map = new maplibregl.Map({
  container: 'map', style: STYLES[S.style] || STYLES.noche, center: CELAYA, zoom: 14.2, pitch: 45, bearing: -12,
  maxPitch: 70, attributionControl: {compact: true}, dragRotate: true, pitchWithRotate: true
});
map.touchPitch && map.touchPitch.enable();

function nightify() {
  const L = map.getStyle().layers || [];
  const set = (id, k, v) => { try { map.setPaintProperty(id, k, v); } catch (e) {} };
  for (const l of L) {
    const id = l.id, t = l.type;
    if (t === 'background') set(id, 'background-color', '#1b2022');
    else if (t === 'fill') {
      set(id, 'fill-pattern', undefined);
      if (/water/.test(id)) set(id, 'fill-color', '#0d2638');
      else if (/park|grass|wood|forest|garden|cemetery|pitch|golf|landcover|scrub|farm|meadow/.test(id)) set(id, 'fill-color', '#1c3022');
      else if (/building/.test(id)) set(id, 'fill-color', '#2b3236');
      else set(id, 'fill-color', '#20272a');
      set(id, 'fill-outline-color', 'rgba(0,0,0,0)');
    } else if (t === 'line') {
      if (/casing/.test(id)) set(id, 'line-color', '#0f1213');
      else if (/water|river|stream|canal/.test(id)) set(id, 'line-color', '#14405e');
      else if (/motorway|trunk/.test(id)) set(id, 'line-color', '#d6a640');
      else if (/primary|secondary/.test(id)) set(id, 'line-color', '#9aa0a4');
      else if (/rail/.test(id)) set(id, 'line-color', '#4a4f52');
      else if (/boundary|admin/.test(id)) set(id, 'line-color', '#55505a');
      else if (/road|street|highway|tertiary|minor|service|path|track|link|bridge|tunnel/.test(id)) set(id, 'line-color', '#5d6569');
    } else if (t === 'fill-extrusion') { set(id, 'fill-extrusion-color', '#394147'); set(id, 'fill-extrusion-opacity', .92); }
    else if (t === 'symbol') { set(id, 'text-color', '#e4e8e6'); set(id, 'text-halo-color', '#0b0d0e'); set(id, 'text-halo-width', 1.4); set(id, 'icon-opacity', .75); }
  }
}
function addRouteLayers() {
  if (map.getSource('route')) return;
  map.addSource('route', {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
  map.addLayer({id: 'route-case', type: 'line', source: 'route', layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': '#000', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 7, 18, 16], 'line-opacity': .85}});
  map.addLayer({id: 'route-line', type: 'line', source: 'route', layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': '#f5c518', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 4, 18, 10]}});
  if (lastRoute) map.getSource('route').setData(lastRoute);
}
map.on('style.load', () => { if (S.style === 'noche') nightify(); addRouteLayers(); });
map.on('load', () => { loaded(80); });
map.on('error', e => { if (e && e.error && /Failed to fetch|NetworkError/.test(String(e.error.message))) { /* sin señal: silencioso */ } });

function setStyle(name) {
  S.style = name; save();
  map.setStyle(STYLES[name], {diff: false});
  toast('Mapa: ' + STYLE_NAMES[name]);
}
$('bStyle').onclick = () => { const k = Object.keys(STYLES); setStyle(k[(k.indexOf(S.style) + 1) % k.length]); sfxBlip(); };

/* marcadores de misiones */
const markers = new Map();
function drawMarkers() {
  const live = new Set();
  for (const m of S.ms) {
    if (m.done || !hasLoc(m)) continue;
    live.add(m.id);
    const T = TYPES[m.type] || TYPES.side;
    let mk = markers.get(m.id);
    if (!mk) {
      const el = document.createElement('div'); el.className = 'blip'; el.setAttribute('role', 'button'); el.tabIndex = 0;
      el.addEventListener('click', ev => { ev.stopPropagation(); openDetail(el.dataset.id); });
      el.addEventListener('keydown', ev => { if (ev.key === 'Enter') openDetail(el.dataset.id); });
      mk = new maplibregl.Marker({element: el, anchor: 'center'}).setLngLat([m.lng, m.lat]).addTo(map);
      markers.set(m.id, mk);
    }
    const el = mk.getElement();
    el.dataset.id = m.id; el.style.background = T.c; el.textContent = T.g;
    el.setAttribute('aria-label', 'Misión: ' + m.t);
    el.classList.toggle('act', S.active === m.id); el.classList.toggle('late', isLate(m));
    mk.setLngLat([m.lng, m.lat]);
  }
  for (const [id, mk] of markers) if (!live.has(id)) { mk.remove(); markers.delete(id); }
}

/* jugador */
const meEl = document.createElement('div'); meEl.className = 'me';
meEl.innerHTML = '<div class="halo"></div><svg viewBox="0 0 24 24"><path d="M12 2 L20 21 L12 16.5 L4 21 Z" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/></svg>';
const meMk = new maplibregl.Marker({element: meEl, rotationAlignment: 'map', pitchAlignment: 'map'});

function setFollow(on) {
  follow = on; $('bFollow').classList.toggle('act', on);
  if (on && me) map.easeTo({center: [me.lng, me.lat], zoom: Math.max(map.getZoom(), 16.6), pitch: 60, bearing: heading, duration: 900});
  if (on && !me) { startGps(); toast('Buscando tu ubicación…'); }
}
$('bFollow').onclick = () => { sfxBlip(); setFollow(!follow); };
map.on('dragstart', () => { if (follow) setFollow(false); });

/* ---------- GPS ---------- */
function gpsUI(state, txt) { const g = $('gps'); g.className = 'gps ' + state; $('gpsTxt').textContent = txt; }
function startGps() {
  if (!('geolocation' in navigator)) { gpsUI('err', 'Sin GPS en este navegador'); return; }
  if (watchId != null) return;
  if (!window.isSecureContext) { gpsUI('err', 'El GPS necesita https'); toast('Abre la app desde su link https para usar el GPS.'); return; }
  gpsUI('wait', 'Buscando señal…');
  watchId = navigator.geolocation.watchPosition(onPos, err => {
    const msg = err.code === 1 ? 'Permiso de ubicación negado' : err.code === 3 ? 'Señal débil…' : 'Sin señal GPS';
    gpsUI(err.code === 3 ? 'wait' : 'err', msg);
    if (err.code === 1) { toast('Activa el permiso de ubicación del navegador para este sitio.'); navigator.geolocation.clearWatch(watchId); watchId = null; }
  }, {enableHighAccuracy: true, maximumAge: 2000, timeout: 20000});
}
function onPos(p) {
  const c = p.coords, nw = {lng: c.longitude, lat: c.latitude, acc: c.accuracy};
  if (me) {
    const moved = dist(me, nw);
    if (c.heading != null && !isNaN(c.heading) && (c.speed || 0) > 0.6) heading = c.heading;
    else if (moved > 6) heading = bearing(me, nw);
  }
  const first = !me; me = nw;
  meMk.setLngLat([me.lng, me.lat]).setRotation(heading); if (first) meMk.addTo(map);
  gpsUI('on', 'GPS ±' + Math.round(c.accuracy) + ' m');
  if (first) { if (dist(me, {lng: CELAYA[0], lat: CELAYA[1]}) < 25000) setFollow(true); else { toast('Estás fuera de Celaya; el mapa sigue en Celaya.'); } }
  else if (follow) map.easeTo({center: [me.lng, me.lat], bearing: heading, duration: 800});
  updateObjective(); maybeRoute(false); renderList();
}

/* ---------- ruta ---------- */
let lastRoute = null, routeInfo = null;
async function maybeRoute(force) {
  const m = S.ms.find(x => x.id === S.active);
  if (!m || !hasLoc(m)) { setRoute(null); return; }
  if (!me) { setRoute(null); return; }
  if (!force && routeFrom && dist(routeFrom, me) < 120 && Date.now() - routeAt < 90000) return;
  routeFrom = {...me}; routeAt = Date.now();
  try {
    const u = `https://router.project-osrm.org/route/v1/driving/${me.lng},${me.lat};${m.lng},${m.lat}?overview=full&geometries=geojson`;
    const r = await fetch(u); const j = await r.json();
    if (j.code !== 'Ok' || !j.routes.length) throw 0;
    const rt = j.routes[0]; routeInfo = {d: rt.distance, s: rt.duration};
    setRoute({type: 'FeatureCollection', features: [{type: 'Feature', geometry: rt.geometry, properties: {}}]});
  } catch (e) {
    routeInfo = null;
    setRoute({type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'LineString', coordinates: [[me.lng, me.lat], [m.lng, m.lat]]}, properties: {}}]});
  }
  updateObjective();
}
function setRoute(fc) { lastRoute = fc || {type: 'FeatureCollection', features: []}; const s = map.getSource && map.getSource('route'); if (s) s.setData(lastRoute); if (!fc) routeInfo = null; }

function activate(id) {
  S.active = S.active === id ? null : id; save(); arrivedFor = null; routeFrom = null;
  drawMarkers(); renderList(); updateObjective();
  const m = S.ms.find(x => x.id === S.active);
  if (m && hasLoc(m)) {
    if (me) { maybeRoute(true); const b = new maplibregl.LngLatBounds([me.lng, me.lat], [me.lng, me.lat]).extend([m.lng, m.lat]); setFollow(false); map.fitBounds(b, {padding: {top: 120, bottom: 220, left: 70, right: 70}, maxZoom: 16.5, pitch: 45, duration: 1000}); }
    else { setRoute(null); map.flyTo({center: [m.lng, m.lat], zoom: 16, pitch: 50, duration: 1000}); }
  } else setRoute(null);
  sfxBlip();
}

function updateObjective() {
  const o = $('objective'), m = S.ms.find(x => x.id === S.active && !x.done);
  if (!m) { o.innerHTML = ''; return; }
  if (!hasLoc(m)) { o.innerHTML = `Misión activa: <b>${esc(m.t)}</b>.`; return; }
  const place = esc(m.place || 'el marcador');
  if (!me) { o.innerHTML = `Ve a <b>${place}</b>.<span class="dist">Activa el GPS para ver la distancia</span>`; return; }
  const d = dist(me, m);
  if (d <= S.prox) {
    o.innerHTML = `Llegaste a <b>${place}</b>. <b>Completa la misión</b>.`;
    if (arrivedFor !== m.id) { arrivedFor = m.id; buzz([60, 40, 60]); tone(660, 0, .15, 'square', .06); tone(990, .15, .25, 'square', .06); }
  } else {
    const extra = routeInfo ? ` · ${Math.max(1, Math.round(routeInfo.s / 60))} min en carro` : '';
    o.innerHTML = `Ve a <b>${place}</b>.<span class="dist">${fdist(routeInfo ? routeInfo.d : d)}${extra}</span>`;
  }
}

/* ---------- HUD ---------- */
function pendingTotal() { return S.mb.pending.reduce((a, p) => a + (+p.monto || 0), 0); }
function renderHUD() {
  const snap = S.mb.snap, pend = pendingTotal(), cash = $('cash'), sub = $('cashSub');
  if (snap) { cash.classList.remove('off'); cash.textContent = money(snap.t + pend); sub.innerHTML = pend ? `incluye <b>${esc(money(pend))}</b> por pasar` : 'Mis Bolsillos'; }
  else { cash.classList.add('off'); cash.textContent = 'Conectar $'; sub.innerHTML = pend ? `<b>${esc(money(pend))}</b> ganados por pasar` : ''; }
  const L = level(S.xp);
  $('rpLvl').textContent = L.l; $('rpBar').style.width = (L.cur / L.need * 100) + '%';
  $('rpTxt').textContent = L.cur + ' / ' + L.need + ' RP · ' + RANKS[Math.min(RANKS.length - 1, L.l - 1)];
  const late = Math.min(5, S.ms.filter(isLate).length);
  $('stars').innerHTML = [0, 1, 2, 3, 4].map(i => `<svg viewBox="0 0 24 24" class="${i < late ? 'on' : ''}"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" fill="${i < late ? '#fff' : 'rgba(0,0,0,.35)'}" stroke="${i < late ? '#000' : 'rgba(255,255,255,.45)'}" stroke-width="1.5"/></svg>`).join('');
  $('stars').classList.toggle('flash', late > 0);
  $('stars').setAttribute('aria-label', late ? late + ' estrella(s): misiones vencidas' : 'Sin misiones vencidas');
}
$('cash').onclick = () => openMenu();

/* ---------- lista ---------- */
function renderList() {
  const on = S.ms.filter(m => !m.done);
  $('count').textContent = on.length;
  let ms = S.ms.filter(m => tab === 'on' ? !m.done : m.done);
  ms.sort((a, b) => tab === 'on' ? ((b.id === S.active) - (a.id === S.active) || (a.due || '9').localeCompare(b.due || '9')) : (b.doneAt || '').localeCompare(a.doneAt || ''));
  $('list').innerHTML = ms.length ? ms.map(m => {
    const T = TYPES[m.type] || TYPES.side, late = isLate(m);
    const due = m.done ? 'Hecha ' + ddmm(m.doneAt) : !m.due ? 'Sin fecha' : m.due === today() ? 'Hoy' : late ? 'Vencida ' + ddmm(m.due) : 'Vence ' + ddmm(m.due);
    const d = me && hasLoc(m) ? fdist(dist(me, m)) : hasLoc(m) ? '' : 'Sin lugar';
    return `<li class="m${m.id === S.active ? ' act' : ''}${m.done ? ' done' : ''}" data-id="${esc(m.id)}" tabindex="0">
      <div class="ic" style="background:${T.c}">${T.g}</div>
      <h3>${esc(m.t)}</h3>
      <div class="rw">${m.real ? `<span class="d">+${esc(money(m.real))}</span>` : ''}<span class="x">+${m.done ? m.rpGot || rpFor(m) : Math.round(T.rp * 1.5)} RP</span></div>
      <div class="meta"><span>${T.n}</span><span class="${late ? 'late' : ''}">${due}</span>${d ? `<span>${esc(d)}</span>` : ''}</div></li>`;
  }).join('') : `<li class="empty">${tab === 'on' ? 'No hay misiones activas. Toca + para crear una.' : 'Aún no completas misiones.'}</li>`;
  $('sampleNote').hidden = !S.ms.some(m => /^s\d$/.test(m.id) && !m.done);
  renderHUD();
}
$('list').addEventListener('click', e => { const li = e.target.closest('.m'); if (li) openDetail(li.dataset.id); });
$('list').addEventListener('keydown', e => { const li = e.target.closest('.m'); if (li && e.key === 'Enter') openDetail(li.dataset.id); });
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); renderList(); });
function setDrawer(open) { $('drawer').classList.toggle('open', open); document.body.classList.toggle('dopen', open); $('grab').setAttribute('aria-expanded', open); measure(); }
$('grab').onclick = () => setDrawer(!$('drawer').classList.contains('open'));
function measure() { const h = $('drawer').getBoundingClientRect().height; document.documentElement.style.setProperty('--drawer', (innerWidth >= 900 ? 0 : Math.min(h, 120)) + 'px'); }
new ResizeObserver(measure).observe($('drawer'));

/* ---------- detalle ---------- */
let detailId = null;
function openDetail(id) {
  const m = S.ms.find(x => x.id === id); if (!m) return;
  detailId = id; const T = TYPES[m.type] || TYPES.side, late = isLate(m);
  $('dKick').textContent = ('Misión ' + T.n).toUpperCase(); $('dKick').style.color = T.c;
  $('dTitle').textContent = m.t;
  const pills = [];
  if (m.real) pills.push(`<span class="pill d">+${esc(money(m.real))} a ${esc(POCKETS[m.b] || 'Cartera')}</span>`);
  pills.push(`<span class="pill x">+${m.done ? m.rpGot || rpFor(m) : Math.round(T.rp * 1.5)} RP${m.done ? '' : ' a tiempo'}</span>`);
  if (m.due) pills.push(`<span class="pill${late ? ' late' : ''}">${m.done ? 'Hecha ' + ddmm(m.doneAt) : (late ? 'Vencida ' : 'Vence ') + ddmm(m.due)}</span>`);
  if (hasLoc(m)) pills.push(`<span class="pill">${esc(m.place || 'Con ubicación')}${me ? ' · ' + fdist(dist(me, m)) : ''}</span>`);
  if (m.need) pills.push('<span class="pill">Requiere estar ahí</span>');
  $('dMeta').innerHTML = pills.join('');
  $('dDesc').textContent = m.d || ''; $('dDesc').hidden = !m.d;
  const gm = hasLoc(m) ? `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}&travelmode=driving` : '';
  $('dActs').innerHTML = m.done
    ? `<button class="btn" data-a="reopen">Reabrir</button><button class="btn" data-a="del">Borrar</button>`
    : `${hasLoc(m) ? `<button class="btn go" data-a="act">${S.active === m.id ? 'Quitar ruta' : 'ACTIVAR MISIÓN Y RUTA'}</button>` : `<button class="btn go" data-a="act">${S.active === m.id ? 'Quitar de activa' : 'MARCAR COMO ACTIVA'}</button>`}
       <button class="btn ok" data-a="done">Completar</button>
       ${gm ? `<a class="btn" href="${gm}" target="_blank" rel="noopener">Abrir en Google Maps</a>` : `<button class="btn" data-a="edit">Ponerle lugar</button>`}
       <button class="btn" data-a="edit">Editar</button><button class="btn" data-a="del">Borrar</button>`;
  $('detail').hidden = false; sfxBlip();
  if (hasLoc(m) && !m.done && !follow) map.easeTo({center: [m.lng, m.lat], duration: 600, padding: {bottom: 260}});
}
const closeDetail = () => { $('detail').hidden = true; detailId = null; };
$('detail').onclick = e => { if (e.target === $('detail')) closeDetail(); };
$('dActs').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const m = S.ms.find(x => x.id === detailId); if (!m) return;
  const a = b.dataset.a;
  if (a === 'act') { closeDetail(); setDrawer(false); activate(m.id); }
  else if (a === 'done') {
    if (m.need && hasLoc(m)) {
      if (!me) { toast('Esta misión requiere tu GPS. Actívalo primero.', 'Activar', startGps); return; }
      const d = dist(me, m); if (d > S.prox) { toast('Tienes que estar en el lugar (te faltan ' + fdist(d) + ').'); buzz(200); return; }
    }
    closeDetail(); complete(m);
  }
  else if (a === 'edit') { closeDetail(); openForm(m); }
  else if (a === 'reopen') { reopen(m); closeDetail(); }
  else if (a === 'del') {
    const i = S.ms.indexOf(m); lastDel = {m, i}; S.ms.splice(i, 1); if (S.active === m.id) { S.active = null; setRoute(null); }
    save(); closeDetail(); drawMarkers(); renderList(); updateObjective();
    toast('Misión borrada', 'Deshacer', () => { S.ms.splice(lastDel.i, 0, lastDel.m); save(); drawMarkers(); renderList(); });
  }
};

/* ---------- completar ---------- */
function complete(m) {
  const before = level(S.xp).l;
  m.done = true; m.doneAt = today(); m.rpGot = rpFor(m); S.xp += m.rpGot;
  if (m.real > 0) { S.earned += +m.real; S.mb.pending.push({id: m.id + '-' + Date.now().toString(36), mid: m.id, monto: +m.real, nota: m.t.slice(0, 50), b: m.b || 'cartera'}); }
  if (S.active === m.id) { S.active = null; setRoute(null); }
  save(); drawMarkers(); renderList(); updateObjective();
  const T = TYPES[m.type] || TYPES.side;
  $('pKind').textContent = ('Misión ' + T.n).toUpperCase();
  $('pRw').innerHTML = (m.real ? `<span class="d">+${esc(money(m.real))}</span>` : '') + `<span class="x">+${m.rpGot} RP${m.rpGot > T.rp ? ' · BONO A TIEMPO' : ''}</span>`;
  $('pNote').innerHTML = m.real ? `Toca para pasar el dinero a <b>${esc(POCKETS[m.b] || 'Cartera')}</b> en Mis Bolsillos` : esc(m.t);
  const p = $('passed'); p.classList.remove('out'); p.hidden = false; p.dataset.real = m.real > 0 ? '1' : '';
  sfxPassed(); buzz([80, 60, 80, 60, 200]);
  clearTimeout(complete.t); complete.t = setTimeout(hidePassed, 3800);
  const after = level(S.xp).l;
  if (after > before) setTimeout(() => {
    const d = document.createElement('div'); d.className = 'lvlup';
    d.innerHTML = `RANGO ${after}<br><span style="font-size:.5em;color:#fff">${esc(RANKS[Math.min(RANKS.length - 1, after - 1)])}</span>`;
    document.body.appendChild(d); tone(523, 0, .2, 'square', .06); tone(784, .2, .4, 'square', .06); setTimeout(() => d.remove(), 2600);
  }, 3900);
}
function hidePassed() { const p = $('passed'); if (p.hidden) return; p.classList.add('out'); setTimeout(() => { p.hidden = true; p.classList.remove('out'); }, 480); }
$('passed').onclick = () => { const real = $('passed').dataset.real; clearTimeout(complete.t); hidePassed(); if (real) openMenu(); };
function reopen(m) {
  m.done = false; S.xp = Math.max(0, S.xp - (m.rpGot || 0)); delete m.doneAt; delete m.rpGot;
  const i = S.mb.pending.findIndex(p => p.mid === m.id);
  if (i >= 0) { S.earned -= S.mb.pending[i].monto; S.mb.pending.splice(i, 1); }
  else if (m.real) toast('Si ya pasaste ese dinero a Mis Bolsillos, quítalo allá también.');
  save(); drawMarkers(); renderList();
}

/* ---------- formulario ---------- */
let fType = 'side';
function drawTypes() { $('fType').innerHTML = Object.entries(TYPES).map(([k, T]) => `<button type="button" data-k="${k}" aria-pressed="${k === fType}"><b style="background:${T.c}">${T.g}</b>${T.n}</button>`).join(''); }
$('fType').onclick = e => { const b = e.target.closest('button'); if (b) { fType = b.dataset.k; drawTypes(); } };
function showLoc() { const n = $('fLocNow'); n.classList.toggle('set', !!draft); n.textContent = draft ? 'Lugar: ' + (draft.place || 'Punto en el mapa') + (me ? ' · a ' + fdist(dist(me, draft)) : '') : 'Sin lugar (misión libre)'; }
function openForm(m, at) {
  editId = m ? m.id : null; $('fTitle').textContent = m ? 'EDITAR MISIÓN' : 'NUEVA MISIÓN';
  $('fT').value = m ? m.t : ''; $('fD').value = m ? m.d || '' : ''; $('fDue').value = m ? m.due || '' : plus(1);
  $('fReal').value = m && m.real ? m.real : ''; $('fPocket').value = m ? m.b || 'cartera' : 'cartera'; $('fNeed').checked = !!(m && m.need);
  fType = m ? m.type : 'side'; draft = m && hasLoc(m) ? {lng: m.lng, lat: m.lat, place: m.place} : at || null;
  $('fQ').value = ''; $('fRes').innerHTML = ''; $('fErr').textContent = ''; drawTypes(); showLoc();
  $('formSheet').hidden = false; if (!m) setTimeout(() => $('fT').focus(), 80);
}
const closeForm = () => { $('formSheet').hidden = true; };
$('fab').onclick = () => { sfxBlip(); openForm(null); };
$('fCancel').onclick = () => { closeForm(); editId = null; };
$('formSheet').onclick = e => { if (e.target === $('formSheet')) { closeForm(); editId = null; } };
$('fClear').onclick = () => { draft = null; showLoc(); };
$('fHere').onclick = () => {
  if (!me) { startGps(); $('fErr').textContent = 'Aún no tengo tu ubicación. Activa el GPS y vuelve a tocar.'; return; }
  draft = {lng: me.lng, lat: me.lat, place: 'Donde estaba'}; showLoc(); reverse(draft);
};
$('fMap').onclick = () => { closeForm(); startPick(); };
async function reverse(dr) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${dr.lat}&lon=${dr.lng}&zoom=18&accept-language=es`);
    const j = await r.json(); const a = j.address || {};
    const nm = j.name || [a.road, a.house_number].filter(Boolean).join(' ') || a.neighbourhood || a.suburb;
    if (nm && draft === dr) { dr.place = nm.slice(0, 50); showLoc(); }
  } catch (e) {}
}
async function search() {
  const q = $('fQ').value.trim(); if (!q) return;
  $('fRes').innerHTML = '<li class="hint">Buscando…</li>';
  try {
    const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=es&countrycodes=mx&viewbox=${BOUNDS.join(',')}&bounded=1&q=${encodeURIComponent(q + ', Celaya')}`;
    let j = await (await fetch(u)).json();
    if (!j.length) j = await (await fetch(u.replace('&bounded=1', '').replace(encodeURIComponent(q + ', Celaya'), encodeURIComponent(q)))).json();
    $('fRes').innerHTML = j.length ? j.map((r, i) => `<li><button type="button" data-i="${i}">${esc((r.name || r.display_name.split(',')[0]))}<br><small>${esc(r.display_name.split(',').slice(1, 4).join(','))}</small></button></li>`).join('') : '<li class="hint">No encontré ese lugar. Prueba con otra palabra o márcalo en el mapa.</li>';
    $('fRes').onclick = e => { const b = e.target.closest('button'); if (!b) return; const r = j[+b.dataset.i]; draft = {lng: +r.lon, lat: +r.lat, place: (r.name || r.display_name.split(',')[0]).slice(0, 50)}; $('fRes').innerHTML = ''; showLoc(); };
  } catch (e) { $('fRes').innerHTML = '<li class="hint">Sin conexión para buscar. Márcalo en el mapa.</li>'; }
}
$('fSearch').onclick = search;
$('fQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
$('form').onsubmit = e => {
  e.preventDefault(); const t = $('fT').value.trim();
  if (!t) { $('fErr').textContent = 'Ponle nombre a la misión.'; $('fT').focus(); return; }
  const data = {t, d: $('fD').value.trim(), type: fType, due: $('fDue').value, real: Math.max(0, Math.round((+$('fReal').value || 0) * 100) / 100), b: $('fPocket').value,
    need: $('fNeed').checked && !!draft, place: draft ? draft.place || '' : '', lng: draft ? draft.lng : null, lat: draft ? draft.lat : null};
  let id = editId;
  if (editId) Object.assign(S.ms.find(m => m.id === editId), data);
  else { id = uid(); S.ms.push({id, created: today(), ...data}); }
  editId = null; save(); closeForm(); tab = 'on';
  document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === 'on'));
  drawMarkers(); renderList();
  if (S.active === id) { routeFrom = null; maybeRoute(true); updateObjective(); }
  toast('Misión guardada', hasLoc(data) ? 'Activar' : null, () => activate(id));
  if (hasLoc(data)) map.flyTo({center: [data.lng, data.lat], zoom: Math.max(map.getZoom(), 15.5), duration: 800});
};

/* elegir en el mapa */
function startPick(at) {
  picking = true; setFollow(false); setDrawer(false);
  if (at) map.easeTo({center: at, duration: 400});
  else if (draft) map.easeTo({center: [draft.lng, draft.lat], zoom: Math.max(map.getZoom(), 16), duration: 400});
  $('pickbar').hidden = false; $('pinpick').hidden = false;
}
function endPick(ok) {
  $('pickbar').hidden = true; $('pinpick').hidden = true; picking = false;
  if (ok) { const c = map.getCenter(); draft = {lng: c.lng, lat: c.lat, place: ''}; reverse(draft); }
  $('formSheet').hidden = false; showLoc();
}
$('pickOk').onclick = () => endPick(true);
$('pickCancel').onclick = () => endPick(false);

/* mantener presionado = nueva misión */
let lp = null;
map.on('touchstart', e => { if (picking || e.originalEvent.touches.length > 1) return; const ll = e.lngLat; lp = setTimeout(() => { buzz(40); openForm(null, {lng: ll.lng, lat: ll.lat, place: ''}); reverse(draft); }, 600); });
['touchend', 'touchmove', 'dragstart', 'zoomstart', 'rotatestart', 'pitchstart'].forEach(ev => map.on(ev, () => { clearTimeout(lp); }));
map.on('contextmenu', e => { if (picking || matchMedia('(pointer:coarse)').matches) return; openForm(null, {lng: e.lngLat.lng, lat: e.lngLat.lat, place: ''}); reverse(draft); });

/* ---------- Mis Bolsillos ---------- */
function openMenu() {
  const snap = S.mb.snap;
  $('mbTotal').textContent = snap ? money(snap.t) + ' en tus bolsillos' : 'Sin conectar';
  $('mbWhen').textContent = snap ? 'Saldo copiado el ' + new Date(snap.ts).toLocaleString('es-MX', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) + '. Para ver el saldo al día, vuelve a copiarlo en Mis Bolsillos.' : 'En Mis Bolsillos toca “Copiar saldo para Misiones” y pégalo aquí.';
  $('mbGrid').hidden = !snap;
  if (snap) $('mbGrid').innerHTML = Object.keys(POCKETS).map(k => `<div>${POCKETS[k]}<b>${esc(money(snap[k]))}</b></div>`).join('');
  const P = S.mb.pending;
  $('pend').innerHTML = P.length ? P.map(p => `<li><span>${esc(p.nota)} → ${esc(POCKETS[p.b] || p.b)}</span><b>+${esc(money(p.monto))}</b></li>`).join('') + `<li style="border-top:1px solid #4a4220;padding-top:4px"><span>Total</span><b>${esc(money(pendingTotal()))}</b></li>` : '<li class="hint">Nada pendiente. Cuando completes una misión que te paga dinero real, aparece aquí.</li>';
  $('pendActs').innerHTML = P.length ? `<textarea class="code" id="sqCode" readonly></textarea>
    <div class="foot" style="margin-top:6px"><button type="button" id="sqCopy" class="main">Copiar y abrir Mis Bolsillos</button></div>
    <p class="hint">En Mis Bolsillos pega el código en “Cobrar recompensas de misiones”. Luego copia el saldo y pégalo arriba: lo pendiente se limpia solo.</p>
    <div class="foot"><button type="button" id="sqClear">Ya lo pasé a mano</button></div>` : '';
  if (P.length) {
    const code = 'SQ1.' + b64e({v: 1, items: P.map(p => ({id: p.id, monto: p.monto, nota: p.nota, b: p.b}))});
    $('sqCode').value = code;
    $('sqCopy').onclick = async () => {
      let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { $('sqCode').select(); try { ok = document.execCommand('copy'); } catch (e2) {} }
      toast(ok ? 'Código copiado. Pégalo en Mis Bolsillos.' : 'Copia el código del recuadro.');
      if (ok) setTimeout(() => window.open(MB_URL, '_blank', 'noopener'), 500);
    };
    $('sqClear').onclick = () => { S.mb.pending = []; save(); renderHUD(); openMenu(); toast('Pendientes limpiados'); };
  }
  $('sProx').value = String(S.prox); $('sSound').checked = !!S.sound; $('mbErr').textContent = '';
  $('menu').hidden = false;
}
$('bMenu').onclick = () => { sfxBlip(); openMenu(); };
$('mClose').onclick = () => { $('menu').hidden = true; };
$('menu').onclick = e => { if (e.target === $('menu')) $('menu').hidden = true; };
$('sProx').onchange = () => { S.prox = +$('sProx').value; save(); updateObjective(); };
$('sSound').onchange = () => { S.sound = $('sSound').checked; save(); };
$('mbLoad').onclick = () => {
  const raw = $('mbIn').value.trim().replace(/\s+/g, '');
  try {
    if (!raw.startsWith('MB1.')) throw 0;
    const o = b64d(raw.slice(4));
    const snap = {cartera: +o.c || 0, tarjeta: +o.tj || 0, casa: +o.h || 0, ts: o.ts || new Date().toISOString()};
    snap.t = snap.cartera + snap.tarjeta + snap.casa;
    S.mb.snap = snap;
    const got = new Set(o.m || []); const n = S.mb.pending.length;
    S.mb.pending = S.mb.pending.filter(p => !got.has(p.id));
    save(); renderHUD(); $('mbIn').value = ''; openMenu();
    toast('Saldo actualizado' + (n > S.mb.pending.length ? ' y recompensas confirmadas' : ''));
    tone(1046, 0, .12, 'square', .05); tone(1318, .1, .2, 'square', .05);
  } catch (e) { $('mbErr').textContent = 'Ese código no es de Mis Bolsillos. Debe empezar con MB1.'; }
};
$('bkCopy').onclick = async () => {
  const code = 'CSQ.' + b64e({ms: S.ms, xp: S.xp, earned: S.earned});
  $('bk').value = code; try { await navigator.clipboard.writeText(code); toast('Respaldo copiado'); } catch (e) { $('bk').select(); toast('Copia el texto del recuadro'); }
};
$('bkLoad').onclick = () => {
  try { const v = $('bk').value.trim(); if (!v.startsWith('CSQ.')) throw 0; const o = b64d(v.slice(4)); if (!Array.isArray(o.ms)) throw 0;
    S.ms = o.ms; S.xp = +o.xp || 0; S.earned = +o.earned || 0; S.active = null; save(); setRoute(null); drawMarkers(); renderList(); updateObjective(); $('bk').value = ''; toast('Misiones restauradas');
  } catch (e) { toast('Ese respaldo no sirve. Debe empezar con CSQ.'); }
};

/* ---------- inicio ---------- */
let tipI = Math.floor(Math.random() * TIPS.length);
const showTip = () => { $('tip').innerHTML = 'Consejo: ' + TIPS[tipI++ % TIPS.length]; };
showTip(); const tipT = setInterval(showTip, 3500);
function loaded(p) { $('loadBar').style.width = p + '%'; }
loaded(30);
function enter(gps) {
  ac(); clearInterval(tipT); loaded(100);
  const s = $('splash'); s.style.transition = 'opacity .5s'; s.style.opacity = '0'; setTimeout(() => s.remove(), 520);
  if (gps) startGps();
  tone(392, 0, .18, 'square', .05); tone(523, .14, .3, 'square', .05);
}
$('goGps').onclick = () => enter(true);
$('goNoGps').onclick = () => enter(false);

document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (picking) endPick(false); else { closeDetail(); closeForm(); $('menu').hidden = true; } });
setInterval(() => { renderHUD(); updateObjective(); }, 60000);
drawMarkers(); renderList(); updateObjective(); measure();
if (S.active) setTimeout(() => maybeRoute(true), 1500);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
