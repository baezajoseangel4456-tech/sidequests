/* Celaya Side Quests v2 — app.js */
(() => {
'use strict';
const $ = id => document.getElementById(id);
if (!window.maplibregl) {
  $('tip').textContent = 'No se pudo cargar el mapa. Revisa tu internet y vuelve a abrir la app.';
  $('goGps').textContent = 'REINTENTAR'; $('goGps').onclick = () => location.reload(); $('goNoGps').hidden = true;
  return;
}

/* ================= utilidades ================= */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => dstr(new Date());
const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return dstr(d); };
const pdate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const money = n => '$' + Number(n || 0).toLocaleString('es-MX', {maximumFractionDigits: 2});
const ddmm = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '';
const b64e = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const DIAS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

const CELAYA = [-100.8157, 20.5235];
const BOUNDS = [-100.95, 20.42, -100.68, 20.62];
const MB_URL = 'https://claude.ai/artifact/YQUvJV8tvd61BBFGCP8jg5';
const POCKETS = {cartera: 'Cartera', tarjeta: 'Tarjeta', casa: 'Casa'};
const TYPES = {
  main: {n: 'Principal', c: '#ffc83d', g: '★', rp: 300},
  side: {n: 'Secundaria', c: '#5aa8ff', g: '?', rp: 150},
  del:  {n: 'Entrega', c: '#7be07a', g: '$', rp: 200},
  odd:  {n: 'Extraña', c: '#ff6fb1', g: '!', rp: 100}
};
const RANKS = ['Novato','Vago de barrio','Callejero','Conocido del centro','Mandadero estrella','Leyenda de la colonia','Jefe de Celaya','Mito del Bajío','Rey de Leonida'];
const TIPS = [
  'Mantén presionado el <b>mapa</b> para crear una misión justo ahí.',
  'Las misiones vencidas te suben las <b>estrellas</b>. Que no te agarre la policía.',
  'Activa una misión y te traza la <b>ruta rosa</b> como en el juego.',
  'Abre el <b>teléfono</b> para ver tus logros, fotos y el resumen de la semana.',
  'Completa a tiempo y ganas <b>50% más RP</b>.',
  'Usa la <b>lupa</b> para buscar tacos, café, OXXO o lo que sea en Celaya.',
  'Manda misiones a tus amigos con un <b>link</b>.'
];
const CHALLENGES = [
  'Prueba un antojito que nunca hayas probado','Camina 20 minutos sin ver el cel','Toma 2 litros de agua hoy','Ordena tu mochila o tu escritorio',
  'Escucha un álbum completo de principio a fin','Saluda a alguien del salón con quien casi no hablas','Tómate una foto en el Jardín Principal',
  'Haz 50 sentadillas en el día','Duerme antes de las 12','Manda un mensaje bonito a alguien de tu familia','Compra algo en un puesto que nunca hayas visitado',
  'Aprende una receta nueva de postre','Lee 15 páginas de un libro','Limpia la galería de tu cel','Ve a un parque y siéntate 10 minutos',
  'Comparte uno de tus postres con alguien','Haz la tarea antes de las 8 pm','Pide tu bebida favorita en un lugar nuevo','Cero refresco por hoy',
  'Encuentra el mejor elote de tu colonia','Ayuda a alguien sin que te lo pida','Saca a pasear a un perro (tuyo o prestado)','Estira 10 minutos al despertar',
  'Toma una foto del atardecer','Organiza tus pendientes de la semana','Prueba una cajeta diferente','Ve caminando a un lugar al que siempre vas en camión',
  'Deja el cel en otro cuarto una hora','Agradece en persona a un maestro','Busca un mural en Celaya y tómale foto'
];
const CATS = [
  {k:'tacos', n:'Tacos', q:['["amenity"~"fast_food|restaurant"]["name"~"[Tt][Aa][Cc][Oo]"]','["cuisine"~"taco|mexican"]']},
  {k:'cafe', n:'Café', q:['["amenity"="cafe"]']},
  {k:'oxxo', n:'OXXO', q:['["shop"="convenience"]["name"~"[Oo][Xx][Xx][Oo]"]','["brand"~"OXXO"]']},
  {k:'gym', n:'Gym', q:['["leisure"="fitness_centre"]','["leisure"="sports_centre"]']},
  {k:'farmacia', n:'Farmacia', q:['["amenity"="pharmacy"]']},
  {k:'papeleria', n:'Papelería', q:['["shop"~"stationery|copyshop"]']},
  {k:'super', n:'Súper', q:['["shop"="supermarket"]']},
  {k:'gas', n:'Gasolinera', q:['["amenity"="fuel"]']},
  {k:'cajero', n:'Cajero', q:['["amenity"~"atm|bank"]']},
  {k:'parque', n:'Parques', q:['["leisure"="park"]["name"]']},
  {k:'comida', n:'Restaurantes', q:['["amenity"="restaurant"]']},
  {k:'helado', n:'Nieves', q:['["amenity"="ice_cream"]','["shop"="ice_cream"]']}
];
const ICONS = {
  casa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M3 11 12 4l9 7"/><path d="M6 10v10h12V10"/></svg>',
  escuela: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M2 9 12 4l10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/></svg>',
  trabajo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3"/></svg>',
  estrella: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/></svg>'
};

/* ================= estado ================= */
const KEY = 'csq-v2';
const SAMPLE = () => [
  {id:'s1', t:'Entregar el pedido de pastel', d:'Que no se derrita el betún. Cobrar al entregar.', type:'del', real:800, b:'cartera', due:plus(1), place:'Jardín Principal', lng:-100.8157, lat:20.5233, need:false, created:today(), steps:[{t:'Decorar el pastel',ok:true},{t:'Empacarlo',ok:false},{t:'Entregar y cobrar',ok:false}]},
  {id:'s2', t:'Turno en la oficina de GEN-IA', d:'Llegar puntual y dejar todo ordenado.', type:'main', real:0, b:'cartera', due:plus(2), place:'', lng:null, lat:null, need:false, created:today(), rec:'weekly'},
  {id:'s3', t:'Leg day sin excusas', d:'Pierna completa y estiramiento al final.', type:'side', real:0, b:'cartera', due:today(), place:'', lng:null, lat:null, need:false, created:today(), rec:'daily'},
  {id:'s4', t:'Encontrar los mejores tacos de Celaya', d:'Probar mínimo 3 taquerías y calificarlas.', type:'odd', real:0, b:'cartera', due:plus(6), place:'Centro', lng:-100.8128, lat:20.5221, need:false, created:today()}
];
let S = {v:3, ms:SAMPLE(), xp:0, earned:0, active:null, style:'auto', hud:'auto', prox:80, sound:true, notif:false, name:'Baeza',
  mb:{snap:null, pending:[]}, st:{done:0, ontime:0, del:0, photos:0, early:0, night:0, places:[], sent:0, daily:0}, ach:{}, days:[], log:[], gallery:[], places:[], dailyTaken:'', dailyHide:''};
try {
  const o = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (o && Array.isArray(o.ms)) {
    const base = S; S = Object.assign({}, base, o);
    S.st = Object.assign({}, base.st, o.st || {}); S.mb = Object.assign({snap:null, pending:[]}, o.mb || {});
    for (const k of ['ach']) S[k] = o[k] || {};
    for (const k of ['days','log','gallery','places']) S[k] = Array.isArray(o[k]) ? o[k] : [];
    if (S.style === 'calles') S.style = 'dia';
    if (!o.v || o.v < 3) { S.style = 'auto'; S.hud = 'auto'; }
    S.v = 3;
  }
} catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

let me = null, heading = 0, follow = false, tab = 'on', draft = null, editId = null, sendMode = false, picking = null, pickFor = 'form', lastDel = null,
    routeFrom = null, routeAt = 0, arrivedFor = null, watchId = null, lastRoute = null, routeInfo = null, entered = false, photoFor = null, weather = null;

/* ================= cálculos ================= */
function dist(a, b) {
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
const rpFor = m => { const base = (TYPES[m.type] || TYPES.side).rp; return (!m.due || (m.doneAt || today()) <= m.due) ? Math.round(base * 1.5) : base; };
const level = xp => { let l = 1, need = 500, acc = 0; while (xp >= acc + need) { acc += need; l++; need = 500 + (l - 1) * 250; } return {l, cur: xp - acc, need}; };
const rankName = l => RANKS[Math.min(RANKS.length - 1, l - 1)];
const dueTxt = m => !m.due ? 'Sin fecha' : m.due === today() ? 'Hoy' : isLate(m) ? 'Vencida ' + ddmm(m.due) : m.due === plus(1) ? 'Mañana' : 'Vence ' + ddmm(m.due);
const center = () => me || (() => { const c = map.getCenter(); return {lng: c.lng, lat: c.lat}; })();
function streak() {
  const set = new Set(S.days); let n = 0; const d = new Date();
  if (!set.has(dstr(d))) d.setDate(d.getDate() - 1);
  while (set.has(dstr(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ================= avisos ================= */
function toast(msg, btn, fn, ms) {
  $('toastMsg').textContent = msg; const b = $('toastBtn');
  b.hidden = !btn; if (btn) { b.textContent = btn; b.onclick = () => { $('toast').hidden = true; fn(); }; }
  $('toast').hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').hidden = true, ms || 4500);
}
let AC = null;
function ac() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} return AC; }
function tone(f, t, len, type, vol) {
  const a = ac(); if (!a || !S.sound) return;
  const o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter();
  o.type = type || 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 2400;
  o.connect(lp); lp.connect(g); g.connect(a.destination);
  const s = a.currentTime + t; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol || 0.12, s + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, s + len); o.start(s); o.stop(s + len + 0.05);
}
const sfx = {
  passed() { [[0, [196, 247, 294]], [0.32, [220, 277, 330]], [0.64, [262, 330, 392, 523]]].forEach(([t, ch]) => ch.forEach(f => tone(f, t, t > 0.6 ? 1.4 : 0.34, 'sawtooth', 0.07))); tone(98, 0.64, 1.4, 'triangle', 0.18); },
  failed() { [[0, [220, 262]], [0.4, [196, 233]], [0.8, [147, 175, 208]]].forEach(([t, ch]) => ch.forEach(f => tone(f, t, t > 0.7 ? 1.3 : 0.4, 'sawtooth', 0.07))); },
  intro() { tone(110, 0, .9, 'triangle', .2); tone(440, .05, .25, 'square', .05); tone(659, .25, .5, 'square', .05); },
  blip() { tone(880, 0, 0.1, 'square', 0.04); },
  ach() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * .09, .3, 'square', .05)); },
  phone() { tone(1318, 0, .08, 'sine', .08); tone(1760, .09, .1, 'sine', .08); }
};
const buzz = p => { if (S.sound && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };

/* ================= mapa ================= */
const SAT = {version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    sat: {type: 'raster', tileSize: 256, maxzoom: 19, attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}']},
    roads: {type: 'raster', tileSize: 256, maxzoom: 19, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}']},
    labels: {type: 'raster', tileSize: 256, maxzoom: 19, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}']}
  },
  layers: [{id: 'sat', type: 'raster', source: 'sat'}, {id: 'roads', type: 'raster', source: 'roads', paint: {'raster-opacity': .8}}, {id: 'labels', type: 'raster', source: 'labels'}]
};
const LIBERTY = 'https://tiles.openfreemap.org/styles/liberty';
const STYLE_NAMES = {auto: 'Automático (día/noche)', noche: 'Noche Vice', dia: 'Día', satelite: 'Satélite'};
const isNight = () => { const h = new Date().getHours(); return h >= 19 || h < 7; };
const effStyle = () => S.style === 'auto' ? (isNight() ? 'noche' : 'dia') : S.style;
let curStyle = effStyle();
const styleUrl = k => k === 'satelite' ? SAT : LIBERTY;

const map = new maplibregl.Map({container: 'map', style: styleUrl(curStyle), center: CELAYA, zoom: 14.2, pitch: 50, bearing: -12, maxPitch: 70, attributionControl: {compact: true}});

function nightify() {
  const L = map.getStyle().layers || [];
  const set = (id, k, v) => { try { map.setPaintProperty(id, k, v); } catch (e) {} };
  for (const l of L) {
    const id = l.id, t = l.type;
    if (t === 'background') set(id, 'background-color', '#16122b');
    else if (t === 'fill') {
      set(id, 'fill-pattern', undefined);
      if (/water/.test(id)) set(id, 'fill-color', '#0c2342');
      else if (/park|grass|wood|forest|garden|cemetery|pitch|golf|landcover|scrub|farm|meadow/.test(id)) set(id, 'fill-color', '#162a2a');
      else if (/building/.test(id)) set(id, 'fill-color', '#262040');
      else set(id, 'fill-color', '#1c1733');
      set(id, 'fill-outline-color', 'rgba(0,0,0,0)');
    } else if (t === 'line') {
      if (/casing/.test(id)) set(id, 'line-color', '#0d0a1a');
      else if (/water|river|stream|canal/.test(id)) set(id, 'line-color', '#123a63');
      else if (/motorway|trunk/.test(id)) set(id, 'line-color', '#ff7ab6');
      else if (/primary|secondary/.test(id)) set(id, 'line-color', '#8e83c4');
      else if (/rail/.test(id)) set(id, 'line-color', '#463e66');
      else if (/boundary|admin/.test(id)) set(id, 'line-color', '#4e4570');
      else if (/road|street|highway|tertiary|minor|service|path|track|link|bridge|tunnel/.test(id)) set(id, 'line-color', '#4b4370');
    } else if (t === 'fill-extrusion') { set(id, 'fill-extrusion-color', '#2c2550'); set(id, 'fill-extrusion-opacity', .9); }
    else if (t === 'symbol') { set(id, 'text-color', '#efe9ff'); set(id, 'text-halo-color', '#0d0a1a'); set(id, 'text-halo-width', 1.4); set(id, 'icon-opacity', .8); }
  }
}
function addRouteLayers() {
  if (map.getSource('route')) return;
  map.addSource('route', {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
  const w = (a, b) => ['interpolate', ['linear'], ['zoom'], 12, a, 18, b];
  map.addLayer({id: 'route-glow', type: 'line', source: 'route', layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': '#ff3d8b', 'line-width': w(14, 30), 'line-blur': 10, 'line-opacity': .5}});
  map.addLayer({id: 'route-case', type: 'line', source: 'route', layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': '#000', 'line-width': w(7, 16), 'line-opacity': .85}});
  map.addLayer({id: 'route-line', type: 'line', source: 'route', layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': '#ff3d8b', 'line-width': w(4, 10)}});
  map.addLayer({id: 'route-dash', type: 'line', source: 'route', layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': '#fff', 'line-width': w(1, 2.5), 'line-opacity': .75, 'line-dasharray': [1, 3]}});
  if (lastRoute) map.getSource('route').setData(lastRoute);
}
map.on('style.load', () => { if (curStyle === 'noche') nightify(); addRouteLayers(); });
map.on('load', () => loaded(85));
map.on('error', () => {});
function applyStyle(force) {
  const k = effStyle(); if (!force && k === curStyle) return;
  curStyle = k; map.setStyle(styleUrl(k), {diff: false});
}
function setStyle(name) { S.style = name; save(); applyStyle(true); toast('Mapa: ' + STYLE_NAMES[name]); }
$('bStyle').onclick = () => { const k = Object.keys(STYLE_NAMES); setStyle(k[(k.indexOf(S.style) + 1) % k.length]); sfx.blip(); };

/* ---- marcadores ---- */
const markers = new Map();
function drawMarkers() {
  const live = new Set();
  for (const m of S.ms) {
    if (m.done || !hasLoc(m)) continue;
    live.add(m.id); const T = TYPES[m.type] || TYPES.side;
    let mk = markers.get(m.id);
    if (!mk) {
      const el = document.createElement('div'); el.className = 'blip'; el.setAttribute('role', 'button'); el.tabIndex = 0;
      el.addEventListener('click', ev => { ev.stopPropagation(); openDetail(el.dataset.id); });
      el.addEventListener('keydown', ev => { if (ev.key === 'Enter') openDetail(el.dataset.id); });
      mk = new maplibregl.Marker({element: el, anchor: 'center'}).setLngLat([m.lng, m.lat]).addTo(map);
      markers.set(m.id, mk);
    }
    const el = mk.getElement();
    el.dataset.id = m.id; el.style.background = T.c; el.textContent = T.g; el.setAttribute('aria-label', 'Misión: ' + m.t);
    el.classList.toggle('act', S.active === m.id); el.classList.toggle('late', isLate(m));
    mk.setLngLat([m.lng, m.lat]);
  }
  for (const [id, mk] of markers) if (!live.has(id)) { mk.remove(); markers.delete(id); }
}
const favMarkers = new Map();
function drawFavs() {
  for (const mk of favMarkers.values()) mk.remove(); favMarkers.clear();
  for (const p of S.places) {
    const el = document.createElement('div'); el.className = 'fav-mk'; el.innerHTML = ICONS[p.ic] || ICONS.estrella; el.title = p.n;
    el.addEventListener('click', ev => { ev.stopPropagation(); openPlace({name: p.n, sub: 'Lugar guardado', lng: p.lng, lat: p.lat, fav: p.id}); });
    favMarkers.set(p.id, new maplibregl.Marker({element: el}).setLngLat([p.lng, p.lat]).addTo(map));
  }
}
let tempMarkers = [];
function clearTemp() { tempMarkers.forEach(m => m.remove()); tempMarkers = []; }

/* ---- jugador ---- */
const meEl = document.createElement('div'); meEl.className = 'me';
meEl.innerHTML = '<div class="halo"></div><svg viewBox="0 0 24 24"><path d="M12 2 L20 21 L12 16.5 L4 21 Z" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/></svg>';
const meMk = new maplibregl.Marker({element: meEl, rotationAlignment: 'map', pitchAlignment: 'map'});

function setFollow(on) {
  follow = on; $('bFollow').classList.toggle('act', on);
  if (on && me) map.easeTo({center: [me.lng, me.lat], zoom: Math.max(map.getZoom(), 16.6), pitch: 60, bearing: heading, duration: 900});
  if (on && !me) { startGps(); toast('Buscando tu ubicación…'); }
}
$('bFollow').onclick = () => { sfx.blip(); setFollow(!follow); };
map.on('dragstart', () => { if (follow) setFollow(false); });

function gpsUI(state, txt) { $('gps').className = 'gps fadeable ' + state; $('gpsTxt').textContent = txt; }
function startGps() {
  if (!('geolocation' in navigator)) { gpsUI('err', 'Sin GPS en este navegador'); return; }
  if (watchId != null) return;
  if (!window.isSecureContext) { gpsUI('err', 'El GPS necesita https'); return; }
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
  if (first) { if (dist(me, {lng: CELAYA[0], lat: CELAYA[1]}) < 25000) setFollow(true); else toast('Estás fuera de Celaya; el mapa sigue en Celaya.'); }
  else if (follow) map.easeTo({center: [me.lng, me.lat], bearing: heading, duration: 800});
  updateObjective(); maybeRoute(false); renderList(); drawCompass(); updateNotif();
}

/* ---- HUD: modos ---- */
let zenT;
function wake() {
  document.body.classList.remove('zen'); clearTimeout(zenT);
  if (S.hud === 'auto') zenT = setTimeout(() => { if (entered && $('drawer').classList.contains('open') === false) document.body.classList.add('zen'); }, 7000);
}
addEventListener('pointerdown', wake, {passive: true});
function applyHud() { $('compass').hidden = S.hud !== 'brujula'; wake(); drawCompass(); }
function drawCompass() {
  const c = $('compass'); if (c.hidden) return;
  const W = c.clientWidth || 260, ppd = W / 180, h = follow ? heading : map.getBearing();
  const pos = a => { const d = ((a - h + 540) % 360) - 180; return Math.abs(d) <= 90 ? W / 2 + d * ppd : null; };
  let html = '';
  [[0,'N'],[45,'NE'],[90,'E'],[135,'SE'],[180,'S'],[225,'SO'],[270,'O'],[315,'NO']].forEach(([a, l]) => { const x = pos(a); if (x != null) html += `<span class="${a === 0 ? 'n' : ''}" style="left:${x}px">${l}</span>`; });
  for (let a = 15; a < 360; a += 15) if (a % 45) { const x = pos(a); if (x != null) html += `<span style="left:${x}px;opacity:.5;font-size:11px;top:12px">|</span>`; }
  const m = S.ms.find(x => x.id === S.active);
  if (m && hasLoc(m)) { const x = pos(bearing(center(), m)); if (x != null) html += `<i style="left:${x}px"></i>`; }
  c.innerHTML = html;
}
map.on('rotate', drawCompass);

/* ================= ruta y misión activa ================= */
async function maybeRoute(force) {
  const m = S.ms.find(x => x.id === S.active);
  if (!m || !hasLoc(m) || !me) { setRoute(null); return; }
  if (!force && routeFrom && dist(routeFrom, me) < 120 && Date.now() - routeAt < 90000) return;
  routeFrom = {...me}; routeAt = Date.now();
  try {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${me.lng},${me.lat};${m.lng},${m.lat}?overview=full&geometries=geojson`);
    const j = await r.json(); if (j.code !== 'Ok' || !j.routes.length) throw 0;
    const rt = j.routes[0]; routeInfo = {d: rt.distance, s: rt.duration};
    setRoute({type: 'FeatureCollection', features: [{type: 'Feature', geometry: rt.geometry, properties: {}}]});
  } catch (e) {
    routeInfo = null;
    setRoute({type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'LineString', coordinates: [[me.lng, me.lat], [m.lng, m.lat]]}, properties: {}}]});
  }
  updateObjective(); updateNotif();
}
function setRoute(fc) { lastRoute = fc || {type: 'FeatureCollection', features: []}; const s = map.getSource && map.getSource('route'); if (s) s.setData(lastRoute); if (!fc) routeInfo = null; }

function activate(id, quiet) {
  const was = S.active; S.active = S.active === id ? null : id; save(); arrivedFor = null; routeFrom = null;
  drawMarkers(); renderList(); updateObjective(); drawCompass(); updateNotif(true);
  const m = S.ms.find(x => x.id === S.active);
  if (!m) { setRoute(null); return; }
  const go = () => {
    if (hasLoc(m)) {
      if (me) { maybeRoute(true); const b = new maplibregl.LngLatBounds([me.lng, me.lat], [me.lng, me.lat]).extend([m.lng, m.lat]); setFollow(false); map.fitBounds(b, {padding: {top: 140, bottom: 230, left: 70, right: 70}, maxZoom: 16.5, pitch: 50, duration: 1200}); }
      else { setRoute(null); map.flyTo({center: [m.lng, m.lat], zoom: 16, pitch: 55, duration: 1200}); }
    } else setRoute(null);
  };
  if (!quiet && was !== id) showIntro(m, go); else go();
}
function showIntro(m, then) {
  const T = TYPES[m.type] || TYPES.side, el = $('intro');
  $('inKind').textContent = ('Misión ' + T.n).toUpperCase(); $('inKind').style.color = T.c;
  $('inTitle').textContent = m.t;
  $('inPlace').textContent = hasLoc(m) ? (m.place || 'Marcador') + (me ? ' · ' + fdist(dist(me, m)) : '') : dueTxt(m);
  el.classList.remove('out'); el.hidden = false; sfx.intro(); buzz(40);
  let done = false;
  const end = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => { el.hidden = true; el.classList.remove('out'); }, 480); then && then(); };
  el.onclick = end; setTimeout(end, 2600);
}
function updateObjective() {
  const o = $('objective'), m = S.ms.find(x => x.id === S.active && !x.done);
  if (!m) { o.innerHTML = ''; return; }
  const stp = (m.steps || []).find(s => !s.ok);
  if (!hasLoc(m)) { o.innerHTML = stp ? `<b>${esc(stp.t)}</b><span class="dist">${esc(m.t)}</span>` : `Misión activa: <b>${esc(m.t)}</b>.`; return; }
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

/* ================= HUD y lista ================= */
const pendingTotal = () => S.mb.pending.reduce((a, p) => a + (+p.monto || 0), 0);
function renderHUD() {
  const snap = S.mb.snap, pend = pendingTotal(), cash = $('cash'), sub = $('cashSub');
  if (snap) { cash.classList.remove('off'); cash.textContent = money(snap.t + pend); sub.innerHTML = pend ? `incluye <b>${esc(money(pend))}</b> por pasar` : 'Mis Bolsillos'; }
  else { cash.classList.add('off'); cash.textContent = 'Conectar $'; sub.innerHTML = pend ? `<b>${esc(money(pend))}</b> ganados por pasar` : ''; }
  const L = level(S.xp);
  $('rpLvl').textContent = L.l; $('rpBar').style.width = (L.cur / L.need * 100) + '%';
  $('rpTxt').textContent = L.cur + ' / ' + L.need + ' RP · ' + rankName(L.l);
  const late = Math.min(5, S.ms.filter(isLate).length);
  $('stars').innerHTML = [0, 1, 2, 3, 4].map(i => `<svg viewBox="0 0 24 24" class="${i < late ? 'on' : ''}"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" fill="${i < late ? '#fff' : 'rgba(0,0,0,.35)'}" stroke="${i < late ? '#000' : 'rgba(255,255,255,.45)'}" stroke-width="1.5"/></svg>`).join('');
  $('stars').classList.toggle('flash', late > 0);
  $('stars').setAttribute('aria-label', late ? late + ' estrella(s): misiones vencidas' : 'Sin misiones vencidas');
  const n = S.ms.filter(m => !m.done).length;
  try { if (navigator.setAppBadge) n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (e) {}
}
$('cash').onclick = () => openPhone('bolsillos');

const challengeOf = d => { let h = 0; for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0; return CHALLENGES[h % CHALLENGES.length]; };
function renderDaily() {
  const d = today(), box = $('daily');
  if (S.dailyTaken === d || S.dailyHide === d) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="daily"><div class="q">?</div><div><b>RETO DEL DÍA · +RP</b><span>${esc(challengeOf(d))}</span></div><button type="button" id="dailyGo">Aceptar</button></div>`;
  $('dailyGo').onclick = acceptDaily;
}
function acceptDaily() {
  const d = today(); S.dailyTaken = d;
  if (!S.ms.some(m => m.id === 'd' + d)) S.ms.push({id: 'd' + d, t: challengeOf(d), d: 'Reto del día: Extraños y locos.', type: 'odd', real: 0, b: 'cartera', due: d, place: '', lng: null, lat: null, created: d, daily: true});
  save(); renderDaily(); drawMarkers(); renderList(); toast('Reto aceptado. Tienes hasta hoy en la noche.'); sfx.blip();
}
function renderList() {
  const on = S.ms.filter(m => !m.done);
  $('count').textContent = on.length;
  let ms = S.ms.filter(m => tab === 'on' ? !m.done : m.done);
  ms.sort((a, b) => tab === 'on' ? ((b.id === S.active) - (a.id === S.active) || (a.due || '9').localeCompare(b.due || '9')) : (b.doneAt || '').localeCompare(a.doneAt || ''));
  $('list').innerHTML = ms.length ? ms.map(m => {
    const T = TYPES[m.type] || TYPES.side, late = isLate(m);
    const st = m.steps && m.steps.length ? `<span>${m.steps.filter(s => s.ok).length}/${m.steps.length} pasos</span>` : '';
    const d = me && hasLoc(m) ? fdist(dist(me, m)) : hasLoc(m) ? '' : 'Sin lugar';
    return `<li class="m${m.id === S.active ? ' act' : ''}${m.done ? ' done' : ''}" data-id="${esc(m.id)}" tabindex="0">
      <div class="ic" style="background:${T.c}">${T.g}</div>
      <h3>${esc(m.t)}</h3>
      <div class="rw">${m.real ? `<span class="d">+${esc(money(m.real))}</span>` : ''}<span class="x">+${m.done ? m.rpGot || rpFor(m) : Math.round(T.rp * 1.5)} RP</span></div>
      <div class="meta"><span>${T.n}${m.rec ? ' · ' + (m.rec === 'daily' ? 'diaria' : 'semanal') : ''}</span><span class="${late ? 'late' : ''}">${m.done ? 'Hecha ' + ddmm(m.doneAt) : dueTxt(m)}</span>${st}${d ? `<span>${esc(d)}</span>` : ''}${m.from ? `<span>de ${esc(m.from)}</span>` : ''}</div></li>`;
  }).join('') : `<li class="empty">${tab === 'on' ? 'No hay misiones activas. Toca + para crear una.' : 'Aún no completas misiones.'}</li>`;
  $('sampleNote').hidden = !S.ms.some(m => /^s\d$/.test(m.id) && !m.done);
  renderHUD();
}
$('list').addEventListener('click', e => { const li = e.target.closest('.m'); if (li) openDetail(li.dataset.id); });
$('list').addEventListener('keydown', e => { const li = e.target.closest('.m'); if (li && e.key === 'Enter') openDetail(li.dataset.id); });
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); renderList(); });
function setDrawer(open) { $('drawer').classList.toggle('open', open); document.body.classList.toggle('dopen', open); $('grab').setAttribute('aria-expanded', open); measure(); if (open) { renderDaily(); wake(); } }
$('grab').onclick = () => setDrawer(!$('drawer').classList.contains('open'));
function measure() { const h = $('drawer').getBoundingClientRect().height; document.documentElement.style.setProperty('--drawer', (innerWidth >= 900 ? 0 : Math.min(h, 120)) + 'px'); }
new ResizeObserver(measure).observe($('drawer'));

/* ================= detalle ================= */
let detailId = null;
function openDetail(id) {
  const m = S.ms.find(x => x.id === id); if (!m) return;
  detailId = id; const T = TYPES[m.type] || TYPES.side, late = isLate(m);
  $('dKick').textContent = ('Misión ' + T.n).toUpperCase() + (m.from ? ' · DE ' + m.from.toUpperCase() : ''); $('dKick').style.color = T.c;
  $('dTitle').textContent = m.t;
  const pills = [];
  if (m.real) pills.push(`<span class="pill d">+${esc(money(m.real))} a ${esc(POCKETS[m.b] || 'Cartera')}</span>`);
  pills.push(`<span class="pill x">+${m.done ? m.rpGot || rpFor(m) : Math.round(T.rp * 1.5)} RP${m.done ? '' : ' a tiempo'}</span>`);
  if (m.due) pills.push(`<span class="pill${late ? ' late' : ''}">${m.done ? 'Hecha ' + ddmm(m.doneAt) : dueTxt(m)}</span>`);
  if (m.rec) pills.push(`<span class="pill">Se repite ${m.rec === 'daily' ? 'diario' : 'cada semana'}</span>`);
  if (hasLoc(m)) pills.push(`<span class="pill">${esc(m.place || 'Con ubicación')}${me ? ' · ' + fdist(dist(me, m)) : ''}</span>`);
  if (m.need) pills.push('<span class="pill">Requiere estar ahí</span>');
  $('dMeta').innerHTML = pills.join('');
  $('dDesc').textContent = m.d || ''; $('dDesc').hidden = !m.d;
  $('dSteps').innerHTML = (m.steps || []).map((s, i) => `<li><label><input type="checkbox" data-i="${i}" ${s.ok ? 'checked' : ''} ${m.done ? 'disabled' : ''}><span class="${s.ok ? 'ok' : ''}">${esc(s.t)}</span></label></li>`).join('');
  const gm = hasLoc(m) ? `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}&travelmode=driving` : '';
  $('dActs').innerHTML = m.done
    ? `<button class="btn" data-a="share">Mandar a alguien</button><button class="btn" data-a="reopen">Reabrir</button><button class="btn" data-a="del" style="grid-column:1/-1">Borrar</button>`
    : `<button class="btn go" data-a="act">${S.active === m.id ? (hasLoc(m) ? 'Quitar ruta' : 'Quitar de activa') : (hasLoc(m) ? 'ACTIVAR MISIÓN Y RUTA' : 'MARCAR COMO ACTIVA')}</button>
       <button class="btn ok" data-a="done">Completar</button><button class="btn" data-a="photo">Completar con foto</button>
       ${gm ? `<a class="btn" href="${gm}" target="_blank" rel="noopener">Google Maps</a>` : `<button class="btn" data-a="edit">Ponerle lugar</button>`}
       <button class="btn" data-a="share">Mandar a alguien</button><button class="btn" data-a="edit">Editar</button><button class="btn" data-a="del">Borrar</button>`;
  $('detail').hidden = false; sfx.blip();
  if (hasLoc(m) && !m.done && !follow) map.easeTo({center: [m.lng, m.lat], duration: 600, padding: {bottom: 280}});
}
const closeDetail = () => { $('detail').hidden = true; detailId = null; };
$('detail').onclick = e => { if (e.target === $('detail')) closeDetail(); };
$('dSteps').onchange = e => {
  const m = S.ms.find(x => x.id === detailId); const i = e.target.dataset.i; if (!m || i == null) return;
  m.steps[+i].ok = e.target.checked; e.target.nextElementSibling.className = e.target.checked ? 'ok' : '';
  save(); renderList(); updateObjective(); if (e.target.checked) tone(1046, 0, .1, 'square', .04);
  if (m.steps.every(s => s.ok)) toast('Todos los pasos listos', 'Completar', () => complete(m));
};
function canComplete(m) {
  if (m.need && hasLoc(m)) {
    if (!me) { toast('Esta misión requiere tu GPS. Actívalo primero.', 'Activar', startGps); return false; }
    const d = dist(me, m); if (d > S.prox) { toast('Tienes que estar en el lugar (te faltan ' + fdist(d) + ').'); buzz(200); return false; }
  }
  return true;
}
$('dActs').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const m = S.ms.find(x => x.id === detailId); if (!m) return;
  const a = b.dataset.a;
  if (a === 'act') { closeDetail(); setDrawer(false); activate(m.id); }
  else if (a === 'done') { if (canComplete(m)) { closeDetail(); complete(m); } }
  else if (a === 'photo') { if (canComplete(m)) { photoFor = m.id; $('photoIn').value = ''; $('photoIn').click(); } }
  else if (a === 'edit') { closeDetail(); openForm(m); }
  else if (a === 'share') { shareMission(m); }
  else if (a === 'reopen') { reopen(m); closeDetail(); }
  else if (a === 'del') {
    const i = S.ms.indexOf(m); lastDel = {m, i}; S.ms.splice(i, 1); if (S.active === m.id) { S.active = null; setRoute(null); }
    save(); closeDetail(); drawMarkers(); renderList(); updateObjective(); updateNotif(true);
    toast('Misión borrada', 'Deshacer', () => { S.ms.splice(lastDel.i, 0, lastDel.m); save(); drawMarkers(); renderList(); updateNotif(true); });
  }
};

/* ---- fotos (IndexedDB) ---- */
const idb = (() => {
  let p; const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open('csq', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction('photos', mode); const r = fn(t.objectStore('photos')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }));
  return {put: (k, v) => tx('readwrite', s => s.put(v, k)), get: k => tx('readonly', s => s.get(k)), del: k => tx('readwrite', s => s.delete(k))};
})();
async function compress(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 1080 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, 'image/jpeg', .82));
  } finally { URL.revokeObjectURL(url); }
}
$('photoIn').onchange = async () => {
  const f = $('photoIn').files[0], m = S.ms.find(x => x.id === photoFor); if (!f || !m) return;
  closeDetail();
  try { const blob = await compress(f); complete(m, blob); } catch (e) { toast('No pude leer la foto. Completo la misión sin foto.'); complete(m); }
};

/* ================= completar ================= */
function complete(m, photo) {
  const before = level(S.xp).l, now = new Date();
  m.done = true; m.doneAt = today(); m.rpGot = rpFor(m) + (m.daily ? 100 : 0); S.xp += m.rpGot;
  const st = S.st; st.done++; if (!m.due || m.doneAt <= m.due) st.ontime++; if (m.type === 'del') st.del++; if (m.daily) st.daily++;
  if (now.getHours() < 8) st.early++; if (now.getHours() >= 23) st.night++;
  if (hasLoc(m)) { const k = m.lat.toFixed(3) + ',' + m.lng.toFixed(3); if (!st.places.includes(k)) { st.places.push(k); if (st.places.length > 300) st.places.shift(); } }
  if (!S.days.includes(today())) { S.days.push(today()); S.days = S.days.slice(-120); }
  S.log.push({d: today(), rp: m.rpGot, m: +m.real || 0, t: m.t.slice(0, 40)}); S.log = S.log.slice(-500);
  if (m.real > 0) { S.earned += +m.real; S.mb.pending.push({id: m.id + '-' + Date.now().toString(36), mid: m.id, monto: +m.real, nota: m.t.slice(0, 50), b: m.b || 'cartera'}); }
  if (m.rec) {
    const nx = JSON.parse(JSON.stringify(m)); nx.id = uid(); delete nx.done; delete nx.doneAt; delete nx.rpGot; delete nx.failSeen;
    nx.due = plus(m.rec === 'daily' ? 1 : 7); (nx.steps || []).forEach(s => s.ok = false); S.ms.push(nx);
  }
  let photoURL = '';
  if (photo) { const k = 'p' + Date.now(); idb.put(k, photo).catch(() => {}); S.gallery.unshift({k, t: m.t, d: today(), place: m.place || ''}); st.photos++; photoURL = URL.createObjectURL(photo); }
  if (S.active === m.id) { S.active = null; setRoute(null); }
  setDrawer(false); closeAllSheets(); closePhone();
  save(); drawMarkers(); renderList(); updateObjective(); updateNotif(true); drawCompass();
  const T = TYPES[m.type] || TYPES.side;
  $('pKind').textContent = ('Misión ' + T.n).toUpperCase(); $('pKind').style.color = T.c;
  $('pRw').innerHTML = (m.real ? `<span class="d">+${esc(money(m.real))}</span>` : '') + `<span class="x">+${m.rpGot} RP${m.rpGot > T.rp ? ' · BONO' : ''}</span>`;
  $('pPhoto').innerHTML = photoURL ? `<div class="polaroid"><img src="${photoURL}" alt="Foto de prueba"></div>` : '';
  $('pNote').innerHTML = m.real ? `Toca para pasar el dinero a <b>${esc(POCKETS[m.b] || 'Cartera')}</b> en Mis Bolsillos` : (m.rec ? 'La siguiente ya quedó programada' : esc(m.t));
  const p = $('passed'); p.classList.remove('out'); p.hidden = false; p.dataset.real = m.real > 0 ? '1' : '';
  sfx.passed(); buzz([80, 60, 80, 60, 200]);
  clearTimeout(complete.t); complete.t = setTimeout(hidePassed, photoURL ? 4800 : 3800);
  const after = level(S.xp).l;
  if (after > before) setTimeout(() => {
    const d = document.createElement('div'); d.className = 'lvlup';
    d.innerHTML = `RANGO ${after}<br><span style="font-size:.5em;color:#fff">${esc(rankName(after))}</span>`;
    document.body.appendChild(d); tone(523, 0, .2, 'square', .06); tone(784, .2, .4, 'square', .06); setTimeout(() => d.remove(), 2600);
  }, 3900);
  setTimeout(checkAch, after > before ? 6800 : 4200);
}
function hidePassed() { const p = $('passed'); if (p.hidden) return; p.classList.add('out'); setTimeout(() => { p.hidden = true; p.classList.remove('out'); }, 480); }
$('passed').onclick = () => { const real = $('passed').dataset.real; clearTimeout(complete.t); hidePassed(); if (real) openPhone('bolsillos'); };
function reopen(m) {
  m.done = false; S.xp = Math.max(0, S.xp - (m.rpGot || 0)); S.st.done = Math.max(0, S.st.done - 1); delete m.doneAt; delete m.rpGot;
  const i = S.mb.pending.findIndex(p => p.mid === m.id);
  if (i >= 0) { S.earned -= S.mb.pending[i].monto; S.mb.pending.splice(i, 1); }
  else if (m.real) toast('Si ya pasaste ese dinero a Mis Bolsillos, quítalo allá también.');
  save(); drawMarkers(); renderList(); updateNotif(true);
}

/* ---- mission failed ---- */
let failQ = null;
function checkFailed() {
  if (!entered || !$('passed').hidden || !$('failed').hidden) return;
  const m = S.ms.find(x => isLate(x) && !x.failSeen); if (!m) return;
  failQ = m; m.failSeen = true; save();
  $('fdTxt').textContent = 'Se venció: ' + m.t + ' (era para el ' + ddmm(m.due) + ').';
  const f = $('failed'); f.classList.remove('out'); f.hidden = false; sfx.failed(); buzz([300, 100, 300]);
}
function hideFailed() { const f = $('failed'); f.classList.add('out'); setTimeout(() => { f.hidden = true; f.classList.remove('out'); checkFailed(); }, 480); }
$('fdKeep').onclick = hideFailed;
$('fdRetry').onclick = () => { if (failQ) { failQ.due = plus(1); failQ.failSeen = false; save(); renderList(); drawMarkers(); toast('Nueva fecha: mañana'); } hideFailed(); };

/* ---- logros ---- */
const ACH = [
  {id:'first', n:'Primer trabajo', d:'Completa tu primera misión', g:() => [S.st.done, 1]},
  {id:'m10', n:'Mandadero', d:'Completa 10 misiones', g:() => [S.st.done, 10]},
  {id:'m50', n:'Profesional', d:'Completa 50 misiones', g:() => [S.st.done, 50]},
  {id:'m100', n:'Leyenda de Celaya', d:'Completa 100 misiones', g:() => [S.st.done, 100]},
  {id:'ontime', n:'Puntual', d:'10 misiones a tiempo', g:() => [S.st.ontime, 10]},
  {id:'del5', n:'Repartidor', d:'Completa 5 entregas', g:() => [S.st.del, 5]},
  {id:'s3', n:'Constante', d:'Racha de 3 días', g:() => [streak(), 3]},
  {id:'s7', n:'Imparable', d:'Racha de 7 días', g:() => [streak(), 7]},
  {id:'s30', n:'Sin descanso', d:'Racha de 30 días', g:() => [streak(), 30]},
  {id:'ph5', n:'Fotógrafo', d:'5 fotos de prueba', g:() => [S.st.photos, 5]},
  {id:'pl10', n:'Explorador', d:'Misiones en 10 lugares distintos', g:() => [S.st.places.length, 10]},
  {id:'cash', n:'Billete', d:'Gana $1,000 con misiones', g:() => [S.earned, 1000]},
  {id:'early', n:'Madrugador', d:'Completa una misión antes de las 8 am', g:() => [S.st.early, 1]},
  {id:'night', n:'Búho', d:'Completa una misión después de las 11 pm', g:() => [S.st.night, 1]},
  {id:'daily5', n:'Extraño y loco', d:'Cumple 5 retos del día', g:() => [S.st.daily, 5]},
  {id:'send', n:'El jefe', d:'Manda una misión a alguien', g:() => [S.st.sent, 1]},
  {id:'lvl5', n:'Rango 5', d:'Llega al rango 5', g:() => [level(S.xp).l, 5]}
];
function checkAch() {
  const nuevos = ACH.filter(a => !S.ach[a.id] && a.g()[0] >= a.g()[1]);
  if (!nuevos.length) return;
  nuevos.forEach(a => S.ach[a.id] = today()); save();
  nuevos.forEach((a, i) => setTimeout(() => {
    const d = document.createElement('div'); d.className = 'ach';
    d.innerHTML = `<div class="ai">★</div><div><b>LOGRO DESBLOQUEADO</b><span>${esc(a.n)}</span></div>`;
    document.body.appendChild(d); sfx.ach(); buzz(60); setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 500); }, 3200);
  }, i * 3800));
}

/* ================= formulario ================= */
let fType = 'side';
function drawTypes() { $('fType').innerHTML = Object.entries(TYPES).map(([k, T]) => `<button type="button" data-k="${k}" aria-pressed="${k === fType}"><b style="background:${T.c}">${T.g}</b>${T.n}</button>`).join(''); }
$('fType').onclick = e => { const b = e.target.closest('button'); if (b) { fType = b.dataset.k; drawTypes(); } };
function showLoc() { const n = $('fLocNow'); n.classList.toggle('set', !!draft); n.textContent = draft ? 'Lugar: ' + (draft.place || 'Punto en el mapa') + (me ? ' · a ' + fdist(dist(me, draft)) : '') : 'Sin lugar (misión libre)'; }
function drawFavChips() {
  $('fFav').innerHTML = S.places.map(p => `<button type="button" class="fav" data-id="${esc(p.id)}">${esc(p.n)}</button>`).join('');
  $('fFav').hidden = !S.places.length;
}
$('fFav').onclick = e => { const b = e.target.closest('button'); if (!b) return; const p = S.places.find(x => x.id === b.dataset.id); if (p) { draft = {lng: p.lng, lat: p.lat, place: p.n}; showLoc(); } };
function openForm(m, at, opts) {
  sendMode = !!(opts && opts.send);
  editId = m ? m.id : null; $('fTitle').textContent = sendMode ? 'MISIÓN PARA ENVIAR' : m ? 'EDITAR MISIÓN' : 'NUEVA MISIÓN';
  $('fHint').textContent = sendMode ? 'Arma la misión y te doy un link para mandarla por WhatsApp.' : 'Tip: también puedes mantener presionado el mapa para crear una misión ahí.';
  $('fSave').textContent = sendMode ? 'Crear link' : 'Guardar misión';
  $('fMoney').hidden = sendMode; $('fNeedWrap').hidden = sendMode;
  $('fT').value = m ? m.t : ''; $('fD').value = m ? m.d || '' : ''; $('fDue').value = m ? m.due || '' : plus(1);
  $('fRec').value = m ? m.rec || '' : ''; $('fSteps').value = m && m.steps ? m.steps.map(s => s.t).join('\n') : '';
  $('fReal').value = m && m.real ? m.real : ''; $('fPocket').value = m ? m.b || 'cartera' : 'cartera'; $('fNeed').checked = !!(m && m.need);
  fType = m ? m.type : 'side'; draft = m && hasLoc(m) ? {lng: m.lng, lat: m.lat, place: m.place} : at || null;
  $('fQ').value = ''; $('fRes').innerHTML = ''; $('fErr').textContent = ''; drawTypes(); showLoc(); drawFavChips();
  $('formSheet').hidden = false; if (!m) setTimeout(() => $('fT').focus(), 80);
}
const closeForm = () => { $('formSheet').hidden = true; };
$('fab').onclick = () => { sfx.blip(); openForm(null); };
$('fCancel').onclick = () => { closeForm(); editId = null; };
$('formSheet').onclick = e => { if (e.target === $('formSheet')) { closeForm(); editId = null; } };
$('fClear').onclick = () => { draft = null; showLoc(); };
$('fHere').onclick = () => {
  if (!me) { startGps(); $('fErr').textContent = 'Aún no tengo tu ubicación. Activa el GPS y vuelve a tocar.'; return; }
  draft = {lng: me.lng, lat: me.lat, place: 'Donde estaba'}; showLoc(); reverse(draft);
};
$('fMap').onclick = () => { closeForm(); startPick('form'); };
async function reverse(dr) {
  try {
    const j = await (await fetch(`https://photon.komoot.io/reverse?lat=${dr.lat}&lon=${dr.lng}&limit=1`)).json();
    const p = (j.features[0] || {}).properties || {};
    const nm = p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || p.district;
    if (nm && draft === dr) { dr.place = nm.slice(0, 50); showLoc(); }
  } catch (e) {}
}

/* ---- buscador (Photon + Overpass) ---- */
async function photon(q) {
  const c = center();
  const u = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10&lat=${c.lat}&lon=${c.lng}&bbox=${BOUNDS.join(',')}`;
  let out = [];
  try {
    const j = await (await fetch(u)).json();
    out = (j.features || []).map(f => { const p = f.properties || {}, [lng, lat] = f.geometry.coordinates;
      const name = p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || p.city || 'Lugar';
      return {name, sub: [p.name ? [p.street, p.housenumber].filter(Boolean).join(' ') : '', p.district || p.locality, p.city].filter(Boolean).join(', '), lng, lat}; });
  } catch (e) {}
  if (!out.length) {
    try {
      const j = await (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=es&viewbox=${BOUNDS.join(',')}&bounded=1&q=${encodeURIComponent(q)}`)).json();
      out = j.map(r => ({name: r.name || r.display_name.split(',')[0], sub: r.display_name.split(',').slice(1, 4).join(','), lng: +r.lon, lat: +r.lat}));
    } catch (e) {}
  }
  return out.map(r => ({...r, d: dist(c, r)})).sort((a, b) => a.d - b.d);
}
async function overpass(cat) {
  const c = center();
  const run = async r => {
    const q = `[out:json][timeout:20];(${cat.q.map(s => `nwr${s}(around:${r},${c.lat},${c.lng});`).join('')});out center 40;`;
    const j = await (await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(q))).json();
    return (j.elements || []).map(e => { const lat = e.lat ?? (e.center && e.center.lat), lng = e.lon ?? (e.center && e.center.lon); const t = e.tags || {};
      return {name: t.name || t.brand || cat.n, sub: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ') || cat.n, lng, lat}; }).filter(x => x.lat != null);
  };
  let res = [];
  try { res = await run(2500); if (res.length < 3) res = await run(7000); } catch (e) { return null; }
  return res.map(r => ({...r, d: dist(c, r)})).sort((a, b) => a.d - b.d).slice(0, 20);
}
const resItem = (r, i) => `<li><button type="button" data-i="${i}"><span class="n">${i + 1}</span><span>${esc(r.name)}<small>${esc(r.sub || '')}</small></span><span class="km">${fdist(r.d)}</span></button></li>`;

const fSearch = debounce(async () => {
  const q = $('fQ').value.trim(); if (q.length < 3) { $('fRes').innerHTML = ''; return; }
  $('fRes').innerHTML = '<li class="hint">Buscando…</li>';
  const r = await photon(q);
  if ($('fQ').value.trim() !== q) return;
  $('fRes').innerHTML = r.length ? r.slice(0, 6).map(resItem).join('') : '<li class="hint">No encontré ese lugar. Prueba otra palabra o márcalo en el mapa.</li>';
  $('fRes').onclick = e => { const b = e.target.closest('button'); if (!b) return; const x = r[+b.dataset.i]; draft = {lng: x.lng, lat: x.lat, place: x.name.slice(0, 50)}; $('fRes').innerHTML = ''; $('fQ').value = ''; showLoc(); };
}, 420);
$('fQ').addEventListener('input', fSearch);
$('fQ').addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });

$('form').onsubmit = e => {
  e.preventDefault(); const t = $('fT').value.trim();
  if (!t) { $('fErr').textContent = 'Ponle nombre a la misión.'; $('fT').focus(); return; }
  const stepsTxt = $('fSteps').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 12);
  const old = editId ? S.ms.find(m => m.id === editId) : null;
  const steps = stepsTxt.map(s => ({t: s.slice(0, 80), ok: !!(old && old.steps && old.steps.find(o => o.t === s && o.ok))}));
  const data = {t, d: $('fD').value.trim(), type: fType, due: $('fDue').value, rec: $('fRec').value, steps,
    real: sendMode ? 0 : Math.max(0, Math.round((+$('fReal').value || 0) * 100) / 100), b: $('fPocket').value,
    need: !sendMode && $('fNeed').checked && !!draft, place: draft ? draft.place || '' : '', lng: draft ? draft.lng : null, lat: draft ? draft.lat : null};
  if (sendMode) { closeForm(); shareMission(data); return; }
  let id = editId;
  if (old) { Object.assign(old, data); old.failSeen = false; }
  else { id = uid(); S.ms.push({id, created: today(), ...data}); }
  editId = null; save(); closeForm(); tab = 'on';
  document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === 'on'));
  drawMarkers(); renderList(); updateNotif(true);
  if (S.active === id) { routeFrom = null; maybeRoute(true); updateObjective(); }
  toast('Misión guardada', 'Activar', () => activate(id));
  if (hasLoc(data)) map.flyTo({center: [data.lng, data.lat], zoom: Math.max(map.getZoom(), 15.5), duration: 800});
};

/* ---- elegir en el mapa ---- */
function startPick(forWhat, at) {
  picking = true; pickFor = forWhat; setFollow(false); setDrawer(false);
  if (at) map.easeTo({center: at, duration: 400});
  else if (draft && forWhat === 'form') map.easeTo({center: [draft.lng, draft.lat], zoom: Math.max(map.getZoom(), 16), duration: 400});
  $('pickbar').hidden = false; $('pinpick').hidden = false;
}
function endPick(ok) {
  $('pickbar').hidden = true; $('pinpick').hidden = true; picking = false;
  const c = map.getCenter();
  if (pickFor === 'save') { if (ok) openSavePlace({lng: c.lng, lat: c.lat, name: ''}); else openPhone('ajustes'); return; }
  if (ok) { draft = {lng: c.lng, lat: c.lat, place: ''}; reverse(draft); }
  $('formSheet').hidden = false; showLoc();
}
$('pickOk').onclick = () => endPick(true);
$('pickCancel').onclick = () => endPick(false);

let lp = null;
map.on('touchstart', e => { if (picking || e.originalEvent.touches.length > 1) return; const ll = e.lngLat; lp = setTimeout(() => { buzz(40); openForm(null, {lng: ll.lng, lat: ll.lat, place: ''}); reverse(draft); }, 600); });
['touchend', 'touchmove', 'dragstart', 'zoomstart', 'rotatestart', 'pitchstart'].forEach(ev => map.on(ev, () => clearTimeout(lp)));
map.on('contextmenu', e => { if (picking || matchMedia('(pointer:coarse)').matches) return; openForm(null, {lng: e.lngLat.lng, lat: e.lngLat.lat, place: ''}); reverse(draft); });

/* ================= explorar ================= */
let exResults = [], exCat = null;
function openExplore() {
  closeAllSheets(); setDrawer(false); $('explore').hidden = false; drawExChips(); sfx.blip();
  setTimeout(() => $('exQ').focus(), 60);
}
function closeExplore() { $('explore').hidden = true; clearTemp(); exCat = null; $('exRes').innerHTML = ''; $('exQ').value = ''; }
$('bExplore').onclick = () => $('explore').hidden ? openExplore() : closeExplore();
$('exClose').onclick = closeExplore;
function drawExChips() {
  $('exChips').innerHTML = S.places.map(p => `<button type="button" class="fav" data-f="${esc(p.id)}">${esc(p.n)}</button>`).join('') +
    CATS.map(c => `<button type="button" data-c="${c.k}" class="${exCat === c.k ? 'on' : ''}">${c.n}</button>`).join('');
}
$('exChips').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.f) { const p = S.places.find(x => x.id === b.dataset.f); if (p) { map.flyTo({center: [p.lng, p.lat], zoom: 16.5, duration: 900}); openPlace({name: p.n, sub: 'Lugar guardado', lng: p.lng, lat: p.lat, fav: p.id}); } return; }
  const cat = CATS.find(c => c.k === b.dataset.c); if (!cat) return;
  exCat = cat.k; drawExChips(); $('exQ').value = '';
  $('exRes').innerHTML = `<li class="hint">Buscando ${esc(cat.n.toLowerCase())} cerca…</li>`;
  const r = await overpass(cat);
  if (exCat !== cat.k) return;
  if (r === null) { $('exRes').innerHTML = '<li class="hint">El servicio de lugares está ocupado. Intenta en un momento o escribe el nombre arriba.</li>'; return; }
  if (!r.length) { const alt = await photon(cat.n + ' Celaya'); showResults(alt, `No hay ${cat.n.toLowerCase()} registrados cerca en el mapa.`); return; }
  showResults(r);
};
const exSearch = debounce(async () => {
  const q = $('exQ').value.trim(); if (q.length < 3) return;
  exCat = null; drawExChips(); $('exRes').innerHTML = '<li class="hint">Buscando…</li>';
  const r = await photon(q); if ($('exQ').value.trim() !== q) return;
  showResults(r, 'No encontré ese lugar en Celaya. Prueba con otra palabra.');
}, 420);
$('exQ').addEventListener('input', exSearch);
$('exQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('exQ').blur(); } });
function showResults(r, emptyMsg) {
  exResults = r || []; clearTemp();
  $('exRes').innerHTML = exResults.length ? exResults.map(resItem).join('') : `<li class="hint">${esc(emptyMsg || 'Sin resultados.')}</li>`;
  if (!exResults.length) return;
  const b = new maplibregl.LngLatBounds();
  exResults.forEach((x, i) => {
    const el = document.createElement('div'); el.className = 'pin'; el.innerHTML = `<b>${i + 1}</b>`;
    el.addEventListener('click', ev => { ev.stopPropagation(); openPlace(x); });
    tempMarkers.push(new maplibregl.Marker({element: el, anchor: 'bottom'}).setLngLat([x.lng, x.lat]).addTo(map)); b.extend([x.lng, x.lat]);
  });
  if (me) b.extend([me.lng, me.lat]);
  setFollow(false); map.fitBounds(b, {padding: {top: 260, bottom: 140, left: 50, right: 50}, maxZoom: 16.5, duration: 900});
}
$('exRes').onclick = e => { const b = e.target.closest('button'); if (!b) return; const x = exResults[+b.dataset.i]; if (x) { map.flyTo({center: [x.lng, x.lat], zoom: 16.5, duration: 800}); openPlace(x); } };

let placeCur = null;
function openPlace(x) {
  placeCur = x; $('plName').textContent = x.name;
  $('plSub').textContent = [x.sub, me ? 'a ' + fdist(dist(me, x)) : ''].filter(Boolean).join(' · ');
  const gm = `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}&travelmode=driving`;
  $('plActs').innerHTML = `<button class="btn go" data-a="mission">CREAR MISIÓN AQUÍ</button>
    ${x.fav ? '<button class="btn" data-a="unfav">Borrar lugar</button>' : '<button class="btn" data-a="fav">Guardar lugar</button>'}
    <a class="btn" href="${gm}" target="_blank" rel="noopener">Google Maps</a><button class="btn" data-a="close" style="grid-column:1/-1">Cerrar</button>`;
  $('placeSheet').hidden = false; sfx.blip();
}
$('placeSheet').onclick = e => { if (e.target === $('placeSheet')) $('placeSheet').hidden = true; };
$('plActs').onclick = e => {
  const b = e.target.closest('button'); if (!b || !placeCur) return; const a = b.dataset.a, x = placeCur;
  $('placeSheet').hidden = true;
  if (a === 'mission') { closeExplore(); openForm(null, {lng: x.lng, lat: x.lat, place: x.name.slice(0, 50)}); }
  else if (a === 'fav') openSavePlace(x);
  else if (a === 'unfav') { S.places = S.places.filter(p => p.id !== x.fav); save(); drawFavs(); drawExChips(); toast('Lugar borrado'); }
};

/* ---- guardar lugar ---- */
let spIc = 'estrella', spAt = null;
function openSavePlace(x) {
  spAt = x; spIc = /casa/i.test(x.name) ? 'casa' : /tec|escuela|uni/i.test(x.name) ? 'escuela' : 'estrella';
  $('spName').value = x.name && x.name !== 'Lugar' ? x.name.slice(0, 30) : ''; $('spWhere').textContent = x.sub || 'Punto en el mapa';
  drawSpIcons(); $('spSheet').hidden = false; setTimeout(() => $('spName').focus(), 60);
}
function drawSpIcons() { $('spIcons').innerHTML = Object.keys(ICONS).map(k => `<button type="button" data-k="${k}" aria-pressed="${k === spIc}" aria-label="${k}" style="display:grid;place-items:center"><span style="width:22px;height:22px;display:block">${ICONS[k]}</span></button>`).join(''); }
$('spIcons').onclick = e => { const b = e.target.closest('button'); if (b) { spIc = b.dataset.k; drawSpIcons(); } };
$('spCancel').onclick = () => { $('spSheet').hidden = true; };
$('spSave').onclick = () => {
  const n = $('spName').value.trim(); if (!n) { $('spName').focus(); return; }
  S.places.push({id: uid(), n, ic: spIc, lng: spAt.lng, lat: spAt.lat}); save(); drawFavs(); drawExChips();
  $('spSheet').hidden = true; toast('Lugar guardado: ' + n); sfx.blip();
};

/* ================= teléfono ================= */
const APPS = [
  {k:'misiones', n:'Misiones', bg:'linear-gradient(135deg,#ff3d8b,#c4246c)', ic:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.5" fill="#fff"/><circle cx="4.5" cy="12" r="1.5" fill="#fff"/><circle cx="4.5" cy="18" r="1.5" fill="#fff"/></svg>'},
  {k:'mapa', n:'Mapa', bg:'linear-gradient(135deg,#1fe0cf,#0a8f86)', ic:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>'},
  {k:'bolsillos', n:'Bolsillos', bg:'linear-gradient(135deg,#3ccf92,#167a52)', ic:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><path d="M3 8h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 8l12-4 2 4"/><path d="M21 13h-4a2 2 0 0 0 0 4h4"/></svg>'},
  {k:'logros', n:'Logros', bg:'linear-gradient(135deg,#ffc83d,#ff8a3d)', ic:'<svg viewBox="0 0 24 24" fill="none" stroke="#1a0d00" stroke-width="2.2" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8"/></svg>'},
  {k:'galeria', n:'Galería', bg:'linear-gradient(135deg,#8c5cff,#4b2bb3)', ic:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="4"/><path d="M8 6l1.5-2h5L16 6"/></svg>'},
  {k:'resumen', n:'Resumen', bg:'linear-gradient(135deg,#ff8a3d,#d9480f)', ic:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M5 20V12M10 20V6M15 20v-9M20 20V4"/></svg>'},
  {k:'enviar', n:'Enviar', bg:'linear-gradient(135deg,#5aa8ff,#2b5fd9)', ic:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><path d="M21 3 3 10l7 3 3 7z"/><path d="M10 13l11-10"/></svg>'},
  {k:'ajustes', n:'Ajustes', bg:'linear-gradient(135deg,#6b6680,#36324a)', ic:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>'}
];
let phoneT, phScreen = 'home';
function openPhone(screen) {
  closeAllSheets(); closeExplore(); $('phone').hidden = false; sfx.phone(); buzz(20);
  phoneScreen(screen || 'home'); tick(); clearInterval(phoneT); phoneT = setInterval(tick, 15000); loadWeather();
}
function closePhone() { $('phone').hidden = true; clearInterval(phoneT); }
$('bPhone').onclick = () => openPhone();
$('phone').onclick = e => { if (e.target === $('phone')) closePhone(); };
function tick() { const d = new Date(); $('phTime').textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()); if (phScreen === 'home' && $('phClock')) $('phClock').textContent = $('phTime').textContent; }
async function loadWeather() {
  if (weather && Date.now() - weather.at < 1800000) { showWeather(); return; }
  try {
    const j = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=20.5235&longitude=-100.8157&current=temperature_2m,weather_code&timezone=America%2FMexico_City')).json();
    const c = j.current; const w = c.weather_code;
    const txt = w === 0 ? 'Despejado' : w <= 3 ? 'Medio nublado' : w <= 48 ? 'Niebla' : w <= 67 ? 'Lluvia' : w <= 77 ? 'Frío extremo' : w <= 82 ? 'Chubascos' : 'Tormenta';
    weather = {t: Math.round(c.temperature_2m), txt, at: Date.now()}; showWeather();
  } catch (e) {}
}
function showWeather() { if (!weather) return; $('phTemp').textContent = weather.t + '° ' + weather.txt; const w = $('phWeather'); if (w) w.textContent = weather.t + '° · ' + weather.txt + ' en Celaya'; }
const back = t => `<h3><button type="button" data-go="home" aria-label="Regresar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="m15 5-7 7 7 7"/></svg></button>${t}</h3>`;
function phoneScreen(k) {
  phScreen = k; const B = $('phBody'); B.scrollTop = 0;
  if (k === 'misiones') { closePhone(); setDrawer(true); return; }
  if (k === 'mapa') { closePhone(); setDrawer(false); return; }
  if (k === 'home') {
    const d = new Date(), pend = S.ms.filter(m => !m.done);
    const rem = pend.filter(m => m.id === S.active || isLate(m) || m.due === today()).sort((a, b) => (b.id === S.active) - (a.id === S.active) || (a.due || '').localeCompare(b.due || '')).slice(0, 4);
    const dl = S.dailyTaken === today() ? '' : `<li><i style="background:#fff"></i>${esc(challengeOf(today()))}<small>Reto</small></li>`;
    B.innerHTML = `<div class="clock" id="phClock">${pad(d.getHours())}:${pad(d.getMinutes())}</div>
      <div class="date">${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]} · <span id="phWeather">Celaya</span></div>
      <div class="widget"><h4><span>RECORDATORIOS</span><span>${pend.length} pendientes</span></h4><ul>${rem.map(m => `<li><i style="background:${(TYPES[m.type] || TYPES.side).c}"></i>${esc(m.t)}<small>${m.id === S.active ? 'Activa' : dueTxt(m)}</small></li>`).join('') + dl || '<li>Nada urgente hoy. Buen trabajo.</li>'}</ul></div>
      <div class="apps">${APPS.map(a => `<button type="button" class="app" data-go="${a.k}"><span class="bd"><span class="ai" style="background:${a.bg}">${a.ic}</span>${a.k === 'misiones' && pend.length ? `<em>${pend.length}</em>` : ''}${a.k === 'bolsillos' && S.mb.pending.length ? `<em>$</em>` : ''}</span>${a.n}</button>`).join('')}</div>`;
    showWeather(); return;
  }
  if (k === 'logros') {
    const got = ACH.filter(a => S.ach[a.id]).length;
    B.innerHTML = `<div class="scr">${back('LOGROS')}<p class="hint" style="margin-bottom:10px">${got} de ${ACH.length} desbloqueados · Racha actual: ${streak()} día(s)</p>
      <div class="achs">${ACH.map(a => { const [v, g] = a.g(), on = !!S.ach[a.id]; return `<div class="${on ? 'on' : ''}"><b>${esc(a.n)}</b><small>${esc(a.d)}</small>${on ? `<small style="color:var(--gold)">Logrado ${ddmm(S.ach[a.id])}</small>` : `<div class="pg"><i style="width:${Math.min(100, v / g * 100)}%"></i></div><small>${Math.min(v, g)} / ${g}</small>`}</div>`; }).join('')}</div></div>`;
    return;
  }
  if (k === 'galeria') {
    B.innerHTML = `<div class="scr">${back('GALERÍA')}${S.gallery.length ? '<div class="gal" id="gal"></div>' : '<div class="panel"><p class="hint">Aún no hay fotos. Usa “Completar con foto” en una misión para guardar tu prueba aquí.</p></div>'}</div>`;
    if (S.gallery.length) {
      $('gal').innerHTML = S.gallery.map((g, i) => `<button type="button" data-i="${i}" aria-label="${esc(g.t)}"></button>`).join('');
      S.gallery.forEach((g, i) => idb.get(g.k).then(b => { const btn = $('gal') && $('gal').children[i]; if (b && btn) { const im = new Image(); im.src = URL.createObjectURL(b); im.alt = g.t; btn.appendChild(im); } }).catch(() => {}));
      $('gal').onclick = e => { const b = e.target.closest('button'); if (b) openViewer(+b.dataset.i); };
    }
    return;
  }
  if (k === 'resumen') {
    const d0 = new Date(); const wd = (d0.getDay() + 6) % 7; d0.setDate(d0.getDate() - wd);
    const days = [...Array(7)].map((_, i) => { const d = new Date(d0); d.setDate(d0.getDate() + i); return dstr(d); });
    const per = days.map(d => S.log.filter(l => l.d === d));
    const cnt = per.map(p => p.length), mx = Math.max(1, ...cnt);
    const rp = per.flat().reduce((a, l) => a + l.rp, 0), mo = per.flat().reduce((a, l) => a + l.m, 0);
    B.innerHTML = `<div class="scr">${back('RESUMEN')}
      <div class="panel"><b style="font:400 20px/1 var(--disp)">ESTA SEMANA</b><div class="bars">${days.map((d, i) => `<div><em>${cnt[i] || ''}</em><i style="height:${cnt[i] / mx * 100}%"></i><span>${'LMMJVSD'[i]}</span></div>`).join('')}</div></div>
      <div class="stats"><div><b>${cnt.reduce((a, b) => a + b, 0)}</b><small>misiones esta semana</small></div><div><b>${rp}</b><small>RP esta semana</small></div>
      <div><b style="color:var(--money)">${esc(money(mo))}</b><small>ganado esta semana</small></div><div><b>${streak()}</b><small>días de racha</small></div>
      <div><b>${S.st.done}</b><small>misiones en total</small></div><div><b>${level(S.xp).l}</b><small>${esc(rankName(level(S.xp).l))}</small></div></div></div>`;
    return;
  }
  if (k === 'enviar') {
    B.innerHTML = `<div class="scr">${back('ENVIAR')}<div class="panel"><p style="margin:0 0 10px">Arma una misión para un amigo, tu equipo o tu familia. Te doy un link y, al abrirlo, la misión le aparece en su app con lugar y todo.</p>
      <p class="hint">Para mandar una que ya tienes, ábrela y toca “Mandar a alguien”.</p></div>
      <div class="foot"><button type="button" class="main" id="sendNew">Crear misión para enviar</button></div></div>`;
    $('sendNew').onclick = () => { closePhone(); openForm(null, null, {send: true}); };
    return;
  }
  if (k === 'bolsillos') { renderBolsillos(B); return; }
  if (k === 'ajustes') { renderAjustes(B); return; }
}
$('phBody').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { sfx.blip(); phoneScreen(b.dataset.go); } });

function openViewer(i) {
  const g = S.gallery[i]; if (!g) return;
  idb.get(g.k).then(b => { if (b) $('vwImg').src = URL.createObjectURL(b); }).catch(() => {});
  $('vwCap').textContent = g.t + ' · ' + ddmm(g.d) + (g.place ? ' · ' + g.place : '');
  $('viewer').hidden = false;
  $('vwDel').onclick = () => { idb.del(g.k).catch(() => {}); S.gallery.splice(i, 1); save(); $('viewer').hidden = true; phoneScreen('galeria'); toast('Foto borrada'); };
}
$('vwClose').onclick = () => { $('viewer').hidden = true; };

/* ---- Bolsillos ---- */
function renderBolsillos(B) {
  const snap = S.mb.snap, P = S.mb.pending;
  B.innerHTML = `<div class="scr">${back('BOLSILLOS')}
    <div class="mbbox"><h3>${snap ? esc(money(snap.t)) + ' en tus bolsillos' : 'Sin conectar'}</h3>
      <div class="hint">${snap ? 'Saldo copiado el ' + esc(new Date(snap.ts).toLocaleString('es-MX', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})) + '.' : 'En Mis Bolsillos toca “Copiar saldo para Misiones” y pégalo aquí.'}</div>
      ${snap ? `<div class="mbgrid">${Object.keys(POCKETS).map(k => `<div>${POCKETS[k]}<b>${esc(money(snap[k]))}</b></div>`).join('')}</div>` : ''}
      <div class="f" style="margin:8px 0 0"><label for="mbIn">Código de Mis Bolsillos</label><textarea class="code" id="mbIn" placeholder="MB1.…"></textarea></div>
      <div class="foot" style="margin-top:0"><a href="${MB_URL}" target="_blank" rel="noopener">Abrir Mis Bolsillos</a><button type="button" id="mbLoad" style="background:var(--money);color:#0a1a0a;border:0">Actualizar saldo</button></div>
      <p class="err" id="mbErr"></p></div>
    <div class="mbbox" style="border-color:#5a2a4a;background:#1a0d1d"><h3 style="color:#ffb3d4">Recompensas por pasar</h3>
      <ul class="pend">${P.length ? P.map(p => `<li><span>${esc(p.nota)} → ${esc(POCKETS[p.b] || p.b)}</span><b>+${esc(money(p.monto))}</b></li>`).join('') + `<li style="border-top:1px solid #5a2a4a;padding-top:4px"><span>Total</span><b>${esc(money(pendingTotal()))}</b></li>` : '<li class="hint">Nada pendiente. Cuando completes una misión que te paga dinero real, aparece aquí.</li>'}</ul>
      ${P.length ? `<textarea class="code" id="sqCode" readonly></textarea><div class="foot" style="margin-top:6px"><button type="button" class="main" id="sqCopy">Copiar y abrir Mis Bolsillos</button></div>
      <p class="hint">En Mis Bolsillos pega el código en “Cobrar recompensas”. Luego copia el saldo y pégalo arriba: lo pendiente se limpia solo.</p><div class="foot"><button type="button" id="sqClear">Ya lo pasé a mano</button></div>` : ''}</div></div>`;
  $('mbLoad').onclick = () => {
    const raw = $('mbIn').value.trim().replace(/\s+/g, '');
    try {
      if (!raw.startsWith('MB1.')) throw 0; const o = b64d(raw.slice(4));
      const s = {cartera: +o.c || 0, tarjeta: +o.tj || 0, casa: +o.h || 0, ts: o.ts || new Date().toISOString()}; s.t = s.cartera + s.tarjeta + s.casa;
      S.mb.snap = s; const got = new Set(o.m || []), n = S.mb.pending.length; S.mb.pending = S.mb.pending.filter(p => !got.has(p.id));
      save(); renderHUD(); renderBolsillos(B); toast('Saldo actualizado' + (n > S.mb.pending.length ? ' y recompensas confirmadas' : '')); sfx.ach();
    } catch (e) { $('mbErr').textContent = 'Ese código no es de Mis Bolsillos. Debe empezar con MB1.'; }
  };
  if (P.length) {
    const code = 'SQ1.' + b64e({v: 1, items: P.map(p => ({id: p.id, monto: p.monto, nota: p.nota, b: p.b}))}); $('sqCode').value = code;
    $('sqCopy').onclick = async () => {
      let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { $('sqCode').select(); try { ok = document.execCommand('copy'); } catch (e2) {} }
      toast(ok ? 'Código copiado. Pégalo en Mis Bolsillos.' : 'Copia el código del recuadro.');
      if (ok) setTimeout(() => window.open(MB_URL, '_blank', 'noopener'), 500);
    };
    $('sqClear').onclick = () => { S.mb.pending = []; save(); renderHUD(); renderBolsillos(B); toast('Pendientes limpiados'); };
  }
}

/* ---- Ajustes ---- */
function renderAjustes(B) {
  const notifOk = 'Notification' in window && 'serviceWorker' in navigator;
  B.innerHTML = `<div class="scr">${back('AJUSTES')}
    <div class="panel"><div class="f"><label for="sName">Tu nombre (sale en las misiones que mandas)</label><input id="sName" maxlength="24" value="${esc(S.name)}"></div>
      <div class="f"><span class="lbl">Mapa</span><div class="seg" id="sStyle">${Object.entries({auto: 'Auto', noche: 'Noche', dia: 'Día', satelite: 'Satélite'}).map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${S.style === k}">${n}</button>`).join('')}</div></div>
      <div class="f" style="margin:0"><span class="lbl">HUD (como en GTA 6)</span><div class="seg s3" id="sHud">${Object.entries({auto: 'Se desvanece', clasico: 'Clásico', brujula: 'Brújula'}).map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${S.hud === k}">${n}</button>`).join('')}</div></div></div>
    <div class="panel"><label class="chk" style="margin-bottom:6px"><input type="checkbox" id="sNotif" ${S.notif ? 'checked' : ''} ${notifOk ? '' : 'disabled'}> <span><b>Misión en la barra de notificaciones</b><br><small style="color:var(--mute)">Silenciosa: sin sonido ni vibración. Muestra tu misión activa con botones de Completar y Ver ruta.${notifOk ? '' : ' Tu navegador no la soporta.'}</small></span></label>
      <label class="chk" style="margin:0"><input type="checkbox" id="sSound" ${S.sound ? 'checked' : ''}> <span>Sonidos y vibración de la app</span></label></div>
    <div class="panel"><div class="f" style="margin:0"><label for="sProx">Distancia para “llegaste”</label><select id="sProx">${[40, 80, 150, 300].map(v => `<option value="${v}" ${S.prox === v ? 'selected' : ''}>${v} m</option>`).join('')}</select></div></div>
    <div class="panel"><b style="font:400 18px/1 var(--disp)">LUGARES GUARDADOS</b>
      <ul class="places" style="margin-top:8px">${S.places.map(p => `<li><span style="width:20px;height:20px;color:var(--pink)">${ICONS[p.ic] || ICONS.estrella}</span><span>${esc(p.n)}</span><button type="button" data-del="${esc(p.id)}">Borrar</button></li>`).join('') || '<li class="hint">Aún no guardas lugares.</li>'}</ul>
      <div class="foot"><button type="button" id="sAddHere">Guardar donde estoy</button><button type="button" id="sAddMap">Elegir en el mapa</button></div></div>
    <div class="panel"><div class="f"><label for="bk">Respaldo de tus misiones</label><textarea class="code" id="bk" placeholder="Pega aquí un respaldo para restaurarlo"></textarea></div>
      <div class="foot" style="margin-top:0"><button type="button" id="bkCopy">Copiar respaldo</button><button type="button" id="bkLoad">Restaurar</button></div></div></div>`;
  $('sName').onchange = () => { S.name = $('sName').value.trim().slice(0, 24) || 'Baeza'; save(); };
  $('sStyle').onclick = e => { const b = e.target.closest('button'); if (b) { setStyle(b.dataset.k); renderAjustes(B); } };
  $('sHud').onclick = e => { const b = e.target.closest('button'); if (b) { S.hud = b.dataset.k; save(); applyHud(); renderAjustes(B); } };
  $('sNotif').onchange = async e => {
    if (e.target.checked) {
      let perm = Notification.permission; if (perm === 'default') perm = await Notification.requestPermission();
      if (perm !== 'granted') { e.target.checked = false; toast('Permite las notificaciones de este sitio en Chrome para usar esto.'); return; }
      S.notif = true; save(); updateNotif(true); toast('Listo: revisa tu barra de notificaciones');
    } else { S.notif = false; save(); clearNotif(); }
  };
  $('sSound').onchange = e => { S.sound = e.target.checked; save(); };
  $('sProx').onchange = e => { S.prox = +e.target.value; save(); updateObjective(); };
  B.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { S.places = S.places.filter(p => p.id !== b.dataset.del); save(); drawFavs(); renderAjustes(B); });
  $('sAddHere').onclick = () => { if (!me) { startGps(); toast('Aún no tengo tu ubicación. Activa el GPS.'); return; } closePhone(); openSavePlace({lng: me.lng, lat: me.lat, name: '', sub: 'Donde estabas'}); };
  $('sAddMap').onclick = () => { closePhone(); startPick('save'); };
  $('bkCopy').onclick = async () => {
    const code = 'CSQ.' + b64e({ms: S.ms, xp: S.xp, earned: S.earned, st: S.st, ach: S.ach, days: S.days, log: S.log, places: S.places});
    $('bk').value = code; try { await navigator.clipboard.writeText(code); toast('Respaldo copiado'); } catch (e) { $('bk').select(); toast('Copia el texto del recuadro'); }
  };
  $('bkLoad').onclick = () => {
    try { const v = $('bk').value.trim(); if (!v.startsWith('CSQ.')) throw 0; const o = b64d(v.slice(4)); if (!Array.isArray(o.ms)) throw 0;
      S.ms = o.ms; S.xp = +o.xp || 0; S.earned = +o.earned || 0; if (o.st) S.st = Object.assign(S.st, o.st); if (o.ach) S.ach = o.ach; if (o.days) S.days = o.days; if (o.log) S.log = o.log; if (o.places) S.places = o.places;
      S.active = null; save(); setRoute(null); drawMarkers(); drawFavs(); renderList(); updateObjective(); toast('Misiones restauradas'); renderAjustes(B);
    } catch (e) { toast('Ese respaldo no sirve. Debe empezar con CSQ.'); }
  };
}

/* ================= mandar y recibir ================= */
function shareMission(m) {
  const payload = {t: m.t, d: m.d || '', type: m.type, due: m.due || '', place: m.place || '', lng: m.lng, lat: m.lat, rec: m.rec || '', steps: (m.steps || []).map(s => s.t), from: S.name};
  const url = location.origin + location.pathname + '#m=' + b64e(payload);
  $('shLink').value = url;
  const text = `${S.name} te mandó una misión: "${m.t}". Ábrela aquí:`;
  $('shWa').href = 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + url);
  $('shNative').hidden = !navigator.share;
  $('shNative').onclick = () => navigator.share({title: 'Misión: ' + m.t, text, url}).catch(() => {});
  $('shCopy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch (e) { $('shLink').select(); toast('Copia el link del recuadro'); } };
  closeDetail(); $('shareSheet').hidden = false;
  S.st.sent++; save(); setTimeout(checkAch, 800);
}
$('shClose').onclick = () => { $('shareSheet').hidden = true; };
let recvData = null;
function checkIncoming() {
  if (!location.hash.startsWith('#m=')) return;
  try {
    const o = b64d(location.hash.slice(3)); if (!o || !o.t) throw 0;
    recvData = o; const T = TYPES[o.type] || TYPES.side;
    $('rvFrom').textContent = (o.from ? o.from.toUpperCase() + ' TE MANDÓ UNA MISIÓN' : 'TE MANDARON UNA MISIÓN');
    $('rvTitle').textContent = String(o.t).slice(0, 70);
    $('rvMeta').innerHTML = `<span class="pill" style="color:${T.c}">${T.n}</span>` + (o.due ? `<span class="pill">Para el ${ddmm(o.due)}</span>` : '') + (o.place ? `<span class="pill">${esc(String(o.place).slice(0, 50))}</span>` : '') + (o.steps && o.steps.length ? `<span class="pill">${o.steps.length} pasos</span>` : '');
    $('rvDesc').textContent = String(o.d || '').slice(0, 280); $('rvDesc').hidden = !o.d;
    $('recv').hidden = false; sfx.phone(); buzz([40, 60, 40]);
  } catch (e) { toast('Ese link de misión no se pudo leer.'); }
  history.replaceState(null, '', location.pathname);
}
addEventListener('hashchange', () => { if (entered) checkIncoming(); });
$('rvNo').onclick = () => { $('recv').hidden = true; recvData = null; };
$('rvYes').onclick = () => {
  const o = recvData; if (!o) return; const okNum = v => typeof v === 'number' && isFinite(v);
  const m = {id: uid(), t: String(o.t).slice(0, 70), d: String(o.d || '').slice(0, 280), type: TYPES[o.type] ? o.type : 'side', due: /^\d{4}-\d{2}-\d{2}$/.test(o.due) ? o.due : '', rec: ['daily', 'weekly'].includes(o.rec) ? o.rec : '',
    place: String(o.place || '').slice(0, 50), lng: okNum(o.lng) ? o.lng : null, lat: okNum(o.lat) ? o.lat : null, steps: (o.steps || []).slice(0, 12).map(s => ({t: String(s).slice(0, 80), ok: false})),
    real: 0, b: 'cartera', need: false, from: String(o.from || '').slice(0, 24), created: today()};
  S.ms.push(m); save(); $('recv').hidden = true; drawMarkers(); renderList(); updateNotif(true); toast('Misión aceptada', 'Activar', () => activate(m.id));
};

/* ================= notificación silenciosa ================= */
let lastNotif = '';
async function swReg() { try { return navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); } catch (e) { return null; } }
async function clearNotif() { const r = await swReg(); if (!r) return; (await r.getNotifications({tag: 'csq'})).forEach(n => n.close()); lastNotif = ''; }
const updateNotif = (() => {
  let t; return force => { clearTimeout(t); t = setTimeout(() => doNotif(force), force ? 50 : 1500); };
})();
async function doNotif(force) {
  if (!S.notif || !('Notification' in window) || Notification.permission !== 'granted') return;
  const r = await swReg(); if (!r) return;
  const pend = S.ms.filter(m => !m.done), a = pend.find(m => m.id === S.active);
  let title, body, id = null, actions;
  const near = m => me && hasLoc(m) ? (d => d < 1000 ? Math.round(d / 50) * 50 + ' m' : (d / 1000).toFixed(1) + ' km')(dist(me, m)) : '';
  if (a) {
    title = (TYPES[a.type] || TYPES.side).g + ' ' + a.t;
    const stp = (a.steps || []).find(s => !s.ok);
    body = [hasLoc(a) ? (a.place || 'Marcador') : 'Misión activa', near(a), a.real ? '+' + money(a.real) : '', stp ? 'Sigue: ' + stp.t : ''].filter(Boolean).join(' · ');
    id = a.id; actions = [{action: 'done', title: 'Completar'}, {action: 'route', title: 'Ver ruta'}];
  } else if (pend.length) {
    const nx = pend.slice().sort((x, y) => (x.due || '9').localeCompare(y.due || '9'))[0];
    title = pend.length === 1 ? '1 misión pendiente' : pend.length + ' misiones pendientes';
    body = 'Siguiente: ' + nx.t + ' · ' + dueTxt(nx); id = nx.id; actions = [{action: 'open', title: 'Ver misiones'}, {action: 'route', title: 'Activar'}];
  } else { clearNotif(); return; }
  const key = title + '|' + body; if (!force && key === lastNotif) return; lastNotif = key;
  try { await r.showNotification(title, {body, tag: 'csq', silent: true, renotify: false, requireInteraction: true, icon: 'icon-192.png', badge: 'icon-192.png', data: {id}, actions}); } catch (e) {}
}
function handleAct(act, id) {
  const m = id && S.ms.find(x => x.id === id && !x.done);
  if (act === 'done' && m) { if (canComplete(m)) complete(m); else openDetail(m.id); }
  else if (act === 'route' && m) { if (S.active !== m.id) activate(m.id); else if (hasLoc(m)) map.flyTo({center: [m.lng, m.lat], zoom: 16}); }
  else setDrawer(true);
}
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { const d = e.data || {}; if (d.csq) { if (!entered) enter(false); handleAct(d.csq, d.id); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { applyStyle(); renderList(); updateNotif(true); checkFailed(); } });

/* ================= utilidades de UI ================= */
function closeAllSheets() { ['detail', 'formSheet', 'placeSheet', 'spSheet', 'shareSheet'].forEach(id => $(id).hidden = true); }
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (picking) endPick(false); else if (!$('phone').hidden) { phScreen === 'home' ? closePhone() : phoneScreen('home'); } else if (!$('explore').hidden) closeExplore(); else closeAllSheets();
});

/* ================= inicio ================= */
let tipI = Math.floor(Math.random() * TIPS.length);
const showTip = () => { $('tip').innerHTML = 'Consejo: ' + TIPS[tipI++ % TIPS.length]; };
showTip(); const tipT = setInterval(showTip, 3500);
function loaded(p) { $('loadBar').style.width = p + '%'; }
loaded(30);
function enter(gps) {
  if (entered) { if (gps) startGps(); return; }
  entered = true; ac(); clearInterval(tipT); loaded(100);
  const s = $('splash'); if (s) { s.style.transition = 'opacity .5s'; s.style.opacity = '0'; setTimeout(() => s.remove(), 520); }
  if (gps) startGps();
  tone(392, 0, .18, 'square', .05); tone(523, .14, .3, 'square', .05);
  wake(); setTimeout(checkIncoming, 600); setTimeout(checkFailed, 1400);
  if (S.dailyTaken !== today() && S.dailyHide !== today()) setTimeout(() => toast('Reto del día: ' + challengeOf(today()), 'Ver', () => setDrawer(true), 6000), 2600);
}
$('goGps').onclick = () => enter(true);
$('goNoGps').onclick = () => enter(false);

setInterval(() => { applyStyle(); renderHUD(); updateObjective(); checkFailed(); renderDaily(); }, 60000);
drawMarkers(); drawFavs(); renderList(); updateObjective(); measure(); applyHud();
if (S.active) setTimeout(() => maybeRoute(true), 1500);

const qs = new URLSearchParams(location.search);
if (qs.get('act')) { const act = qs.get('act'), id = qs.get('id'); history.replaceState(null, '', location.pathname + location.hash); enter(true); setTimeout(() => handleAct(act, id), 900); }
else if (location.hash.startsWith('#m=')) { /* se muestra al entrar */ }

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').then(() => updateNotif(true)).catch(() => {});
})();
