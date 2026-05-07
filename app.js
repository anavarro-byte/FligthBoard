/* ═══════════════════════════════════════════
   CONFIG & STATE
═══════════════════════════════════════════ */

let currentFilter = 'todos';
let currentSearch = '';
let allFlights = [];
let calDate = new Date();
let selectedDate = new Date();
let weatherData = null;

/* ═══════════════════════════════════════════
   LOGIN / LOGOUT
═══════════════════════════════════════════ */
/* ═══════════════════════════════════════════
   APP INIT
═══════════════════════════════════════════ */
function initApp() {
  initSidebar();
  updateClock();
  setInterval(updateClock, 1000);
  updateHeroBadge();
  renderCalendar();
  fetchWeather();
  loadFlights();
  setInterval(loadFlights, 5 * 60 * 1000);
  setInterval(checkFollowedFlightChanges, 60 * 1000); // Check for changes every minute
  renderMapGates();
  renderApiStatus();
  updateTopbarUser();
  renderMyFlights();
}

/* ═══════════════════════════════════════════
   CLOCK & DATE
═══════════════════════════════════════════ */
function updateClock() {
  const n = new Date();
  const h = String(n.getHours()).padStart(2,'0');
  const m = String(n.getMinutes()).padStart(2,'0');
  const s = String(n.getSeconds()).padStart(2,'0');
  document.getElementById('clockEl').textContent = `${h}:${m}:${s} MAD`;
}

function updateHeroBadge() {
  const n = new Date();
  const opts = { weekday:'long', day:'numeric', month:'long', year:'numeric' };
  const str = n.toLocaleDateString('es-ES', opts);
  document.getElementById('heroBadge').textContent = str.charAt(0).toUpperCase() + str.slice(1);
}

/* ═══════════════════════════════════════════
   FLIGHT DATA (AviationStack API + fallback)
═══════════════════════════════════════════ */
const AVIATIONSTACK_KEY = 'TU_API_KEY_AQUI';
// Si no tienes clave, la aplicación usa datos simulados realistas.

async function loadFlights() {
  setApiStatus('loading');
  try {
    // Intento con AviationStack (gratuito: https://aviationstack.com)
    const url = `https://api.aviationstack.com/v1/flights?access_key=${AVIATIONSTACK_KEY}&dep_iata=MAD&airline_iata=IB&limit=50`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error('API error');
    const data = await resp.json();
    if (data.error) throw new Error(data.error.message);
    allFlights = parseAviationStack(data.data || []);
    setApiStatus('live');
  } catch(e) {
    // Fallback: datos simulados diarios con seed de fecha
    allFlights = generateFlightsForDate(selectedDate);
    setApiStatus('demo');
  }
  renderFlights();
  updateStats();
  renderAlerts();
  updateSidebarBadge();
  renderMyFlights();
  checkFollowedFlightChanges();
}

function parseAviationStack(raw) {
  return raw.map(f => ({
    id: f.flight?.iata || Math.random().toString(36).slice(2),
    num: f.flight?.iata || '—',
    dest: f.arrival?.airport || '—',
    iata: f.arrival?.iata || '—',
    aircraft: f.aircraft?.iata || 'A320',
    depSched: f.departure?.scheduled ? fmtT(f.departure.scheduled) : '—',
    depEst: f.departure?.estimated ? fmtT(f.departure.estimated) : (f.departure?.scheduled ? fmtT(f.departure.scheduled) : '—'),
    gate: f.departure?.gate || '—',
    status: mapStatus(f.flight_status, f.departure?.delay),
    delay: f.departure?.delay || 0,
    terminal: f.departure?.terminal || 'T4',
    info: f.flight_status || '',
  }));
}

function fmtT(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

function mapStatus(s, delay) {
  if (s === 'cancelled') return 'cancelado';
  if (s === 'active') return 'salido';
  if (s === 'landed') return 'salido';
  if (delay > 0) return 'retraso';
  return 'puntual';
}

function setApiStatus(state) {
  const dot = document.getElementById('apiDot');
  const txt = document.getElementById('apiStatusText');
  if (state === 'live') {
    dot.style.background = 'var(--green)'; txt.textContent = 'AviationStack · En directo';
  } else if (state === 'demo') {
    dot.style.background = 'var(--gold)'; txt.textContent = 'Datos simulados (sin clave API)';
  } else {
    dot.style.background = 'var(--text3)'; txt.textContent = 'Conectando...';
  }
}

/* ═══════════════════════════════════════════
   FLIGHT GENERATOR (SEED-BASED FOR DATE)
═══════════════════════════════════════════ */
const BASE_FLIGHTS = [
  { num:'IB 3164', dest:'Barcelona', iata:'BCN', aircraft:'A320', sched:'07:10', gate:'H27', t:'T4' },
  { num:'IB 3402', dest:'París CDG', iata:'CDG', aircraft:'A321neo', sched:'07:30', gate:'J31', t:'T4' },
  { num:'IB 6250', dest:'Ciudad de México', iata:'MEX', aircraft:'A350-900', sched:'08:15', gate:'L52', t:'T4S' },
  { num:'IB 3456', dest:'Londres Heathrow', iata:'LHR', aircraft:'A321', sched:'09:05', gate:'J38', t:'T4' },
  { num:'IB 8742', dest:'Buenos Aires EZE', iata:'EZE', aircraft:'A350-900', sched:'09:55', gate:'L58', t:'T4S' },
  { num:'IB 3522', dest:'Roma Fiumicino', iata:'FCO', aircraft:'A321', sched:'10:50', gate:'J44', t:'T4' },
  { num:'IB 6840', dest:'Bogotá', iata:'BOG', aircraft:'A350-900', sched:'11:15', gate:'L60', t:'T4S' },
  { num:'IB 3620', dest:'Milán Malpensa', iata:'MXP', aircraft:'A320neo', sched:'12:30', gate:'J36', t:'T4' },
  { num:'IB 3790', dest:'Frankfurt', iata:'FRA', aircraft:'A321neo', sched:'13:05', gate:'J40', t:'T4' },
  { num:'IB 6400', dest:'São Paulo GRU', iata:'GRU', aircraft:'A350-900', sched:'13:25', gate:'L55', t:'T4S' },
  { num:'IB 3560', dest:'Ámsterdam', iata:'AMS', aircraft:'A320neo', sched:'13:50', gate:'H32', t:'T4' },
  { num:'IB 3182', dest:'Barcelona', iata:'BCN', aircraft:'A320', sched:'14:15', gate:'H22', t:'T4' },
  { num:'IB 3680', dest:'Bruselas', iata:'BRU', aircraft:'A321', sched:'14:40', gate:'J35', t:'T4' },
  { num:'IB 6022', dest:'Miami', iata:'MIA', aircraft:'A350-900', sched:'14:55', gate:'L61', t:'T4S' },
  { num:'IB 3480', dest:'Lisboa', iata:'LIS', aircraft:'A320', sched:'15:30', gate:'H20', t:'T4' },
  { num:'IB 3184', dest:'Barcelona', iata:'BCN', aircraft:'A320neo', sched:'16:00', gate:'H25', t:'T4' },
  { num:'IB 3640', dest:'Venecia', iata:'VCE', aircraft:'A320', sched:'16:25', gate:'J42', t:'T4' },
  { num:'IB 6700', dest:'Lima', iata:'LIM', aircraft:'A350-900', sched:'16:45', gate:'L56', t:'T4S' },
  { num:'IB 3760', dest:'Viena', iata:'VIE', aircraft:'A321neo', sched:'17:35', gate:'J46', t:'T4' },
  { num:'IB 6500', dest:'Nueva York JFK', iata:'JFK', aircraft:'A350-900', sched:'13:10', gate:'L53', t:'T4S' },
  { num:'IB 3820', dest:'Varsovia', iata:'WAW', aircraft:'A320neo', sched:'18:00', gate:'J33', t:'T4' },
  { num:'IB 8020', dest:'Santiago de Chile', iata:'SCL', aircraft:'A350-900', sched:'18:20', gate:'L57', t:'T4S' },
  { num:'IB 3700', dest:'Zúrich', iata:'ZRH', aircraft:'A321', sched:'19:15', gate:'J37', t:'T4' },
  { num:'IB 6602', dest:'Caracas', iata:'CCS', aircraft:'A350-900', sched:'19:40', gate:'L62', t:'T4S' },
  { num:'IB 3600', dest:'Atenas', iata:'ATH', aircraft:'A321neo', sched:'20:05', gate:'J41', t:'T4' },
  { num:'IB 3860', dest:'Praga', iata:'PRG', aircraft:'A320neo', sched:'21:00', gate:'J34', t:'T4' },
  { num:'IB 6750', dest:'Montevideo', iata:'MVD', aircraft:'A350-900', sched:'21:30', gate:'L59', t:'T4S' },
  { num:'IB 3440', dest:'Berlín BER', iata:'BER', aircraft:'A321', sched:'22:30', gate:'J39', t:'T4' },
  { num:'IB 3188', dest:'Barcelona', iata:'BCN', aircraft:'A320', sched:'22:00', gate:'H30', t:'T4' },
  { num:'IB 3166', dest:'Barcelona', iata:'BCN', aircraft:'A320', sched:'08:40', gate:'H24', t:'T4' },
];

function seededRand(seed) {
  let x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function generateFlightsForDate(date) {
  const dateSeed = date.getFullYear() * 10000 + (date.getMonth()+1) * 100 + date.getDate();
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  return BASE_FLIGHTS.map((f, i) => {
    const r = seededRand(dateSeed + i * 37);
    const r2 = seededRand(dateSeed + i * 71);
    const schedMins = parseInt(f.sched.split(':')[0]) * 60 + parseInt(f.sched.split(':')[1]);

    let status, delay = 0;
    if (r < 0.06) { status = 'cancelado'; }
    else if (r < 0.22) { delay = Math.round((r2 * 60 + 10)); status = 'retraso'; }
    else { status = 'puntual'; }

    // If today, check actual time
    if (isToday) {
      const nowMins = now.getHours() * 60 + now.getMinutes();
      if (scheduledMins(f.sched) + delay + 30 < nowMins) status = status === 'cancelado' ? 'cancelado' : 'salido';
      else if (scheduledMins(f.sched) <= nowMins && scheduledMins(f.sched) + 30 > nowMins && status !== 'cancelado') status = 'embarque';
      else if (scheduledMins(f.sched) - 5 <= nowMins && scheduledMins(f.sched) > nowMins && status !== 'cancelado') status = 'cerrado';
    } else if (date < now) {
      // Past date: all salido
      status = status === 'cancelado' ? 'cancelado' : 'salido';
    } else {
      // Future: puntual or retraso, no embarque/salido
      if (status === 'embarque' || status === 'salido') status = 'puntual';
    }

    const estMins = scheduledMins(f.sched) + delay;
    return {
      id: f.num.replace(' ',''),
      num: f.num,
      dest: f.dest,
      iata: f.iata,
      aircraft: f.aircraft,
      depSched: f.sched,
      depEst: minsToTime(estMins),
      gate: f.gate,
      status,
      delay,
      terminal: f.t,
      info: infoText(status, delay, f),
    };
  });
}

function scheduledMins(s) {
  const [h,m] = s.split(':').map(Number);
  return h*60+m;
}
function minsToTime(m) {
  return `${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
}
function infoText(status, delay, f) {
  const infos = {
    puntual: ['En tiempo. Facturación abierta.','Vuelo confirmado y puntual.','Sin incidencias.'],
    retraso: [`Retraso de ${delay} min. Nueva hora: estimada.`, 'Retraso operacional. Pasajeros en sala.','Retraso por tráfico aéreo.'],
    cancelado: ['CANCELADO. Diríjase al mostrador Iberia.','Cancelado por causas operacionales.'],
    embarque: ['EMBARQUE EN CURSO. Última llamada.','Embarque activo — diríjase a la puerta.'],
    salido: ['Despegó en hora.','En ruta hacia destino.'],
    cerrado: ['Puerta cerrada. Embarque completado.'],
  };
  const arr = infos[status] || ['—'];
  return arr[Math.floor(Math.random() * arr.length)];
}

/* ═══════════════════════════════════════════
   RENDER FLIGHTS
═══════════════════════════════════════════ */
function filterFlights() {
  const q = currentSearch.toLowerCase().trim();
  return allFlights.filter(f => {
    const matchSearch = !q ||
      f.dest.toLowerCase().includes(q) ||
      f.iata.toLowerCase().includes(q) ||
      f.num.toLowerCase().replace(/ /g,'').includes(q.replace(/ /g,''));
    const matchFilter = currentFilter === 'todos' || f.status === currentFilter;
    return matchSearch && matchFilter;
  });
}

function renderFlights() {
  const list = filterFlights();
  const el = document.getElementById('flightList');
  document.getElementById('resultCount').textContent = `${list.length} vuelo${list.length !== 1 ? 's' : ''}`;

  if (!list.length) {
    el.innerHTML = `<div class="no-results">
      <div class="no-results-icon">✈</div>
      <div class="no-results-title">Sin resultados</div>
      <div style="font-size:13px;color:var(--text3);margin-top:4px;">Prueba con otro término o quita el filtro activo.</div>
    </div>`;
    return;
  }

  el.innerHTML = list.map((f, idx) => {
    const isFollowed = followedFlights.includes(f.id);
    return `
    <div class="flight-row" style="animation-delay:${idx*18}ms;grid-template-columns:88px 1fr 100px 100px 130px 88px 80px" onclick="openModal('${f.id}')">
      <div class="fn">${f.num}</div>
      <div>
        <div class="dest-main">${f.dest}</div>
        <div class="dest-sub">${f.iata} · ${f.terminal}</div>
      </div>
      <div class="td-sched">
        <div class="time-val" style="font-size:14px">${f.depSched}</div>
      </div>
      <div>
        <div class="time-val${f.delay > 0 ? ' ' : ''}" style="${f.delay>0?'color:var(--orange)':''}">${f.depEst}</div>
        ${f.delay>0?`<div class="time-old">${f.depSched}</div>`:''}
      </div>
      <div>
        <span class="badge b-${f.status}">
          <span class="bdot"></span>
          ${statusLabel(f)}
        </span>
      </div>
      <div class="td-gate gate-val">${f.gate}</div>
      <div><button class="follow-btn ${isFollowed?'following':''}" onclick="toggleFollow('${f.id}', event)">${isFollowed?'⭐ Siguiendo':'☆ Seguir'}</button></div>
    </div>`;
  }).join('');
}

function statusLabel(f) {
  const m = {puntual:'Previsto',embarque:'Embarcando',retraso:'Retraso',cancelado:'Cancelado',salido:'Salió',cerrado:'Puerta cerrada'};
  let l = m[f.status] || f.status;
  if (f.status==='retraso' && f.delay>0) l += ` +${f.delay}min`;
  return l;
}

function updateStats() {
  const fl = allFlights;
  document.getElementById('stTotal').textContent = fl.length;
  document.getElementById('stPuntual').textContent = fl.filter(f=>f.status==='puntual'||f.status==='salido'&&f.delay===0).length;
  document.getElementById('stRetraso').textContent = fl.filter(f=>f.status==='retraso'||(f.status==='salido'&&f.delay>0)).length;
  document.getElementById('stCancelado').textContent = fl.filter(f=>f.status==='cancelado').length;
  document.getElementById('stEmbarque').textContent = fl.filter(f=>f.status==='embarque').length;
}

function updateSidebarBadge() {
  const n = allFlights.filter(f => f.status==='retraso'||f.status==='cancelado').length;
  document.getElementById('sideRetrasoCount').textContent = n;
  document.getElementById('sideRetrasoCount').style.background = n>0 ? 'var(--orange)' : 'var(--iberia)';
}

/* ═══════════════════════════════════════════
   FILTERS
═══════════════════════════════════════════ */
function setFilter(filter, el) {
  currentFilter = filter;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  if (el) el.classList.add('active');
  renderFlights();
}

document.getElementById('searchInput').addEventListener('input', function() {
  currentSearch = this.value;
  renderFlights();
});

function refreshData() {
  const btn = document.getElementById('refreshBtn');
  const icon = document.getElementById('spinIcon');
  btn.classList.add('spinning');
  icon.style.animation = 'spin 0.8s linear infinite';
  setTimeout(() => {
    loadFlights();
    btn.classList.remove('spinning');
    icon.style.animation = '';
  }, 1200);
}

/* ═══════════════════════════════════════════
   CALENDAR
═══════════════════════════════════════════ */
const MONTHS_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

function renderCalendar() {
  const year = calDate.getFullYear();
  const month = calDate.getMonth();
  document.getElementById('calTitle').textContent = `${MONTHS_ES[month]} ${year}`;

  const today = new Date();
  const firstDay = new Date(year, month, 1);
  let startDow = firstDay.getDay(); // 0=Sun
  startDow = startDow === 0 ? 6 : startDow - 1; // Mon=0

  const daysInMonth = new Date(year, month+1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();

  let html = '';
  // prev month days
  for (let i = startDow - 1; i >= 0; i--) {
    html += `<div class="cal-day other-month">${prevDays - i}</div>`;
  }
  // current month
  for (let d = 1; d <= daysInMonth; d++) {
    const isToday = d===today.getDate() && month===today.getMonth() && year===today.getFullYear();
    const isSel = d===selectedDate.getDate() && month===selectedDate.getMonth() && year===selectedDate.getFullYear();
    const dt = new Date(year, month, d);
    html += `<div class="cal-day${isToday?' today':''}${isSel?' selected':''}" onclick="selectDay(${year},${month},${d})">${d}</div>`;
  }
  // next month fill
  const total = startDow + daysInMonth;
  const rem = total % 7 === 0 ? 0 : 7 - (total % 7);
  for (let d = 1; d <= rem; d++) {
    html += `<div class="cal-day other-month">${d}</div>`;
  }
  document.getElementById('calGrid').innerHTML = html;

  // Footer
  const opts2 = { day:'numeric', month:'long', year:'numeric' };
  document.getElementById('calFooterDate').textContent =
    selectedDate.toLocaleDateString('es-ES', opts2);
}

function calNav(dir) {
  calDate = new Date(calDate.getFullYear(), calDate.getMonth() + dir, 1);
  renderCalendar();
}

function selectDay(y, m, d) {
  selectedDate = new Date(y, m, d);
  renderCalendar();
  allFlights = generateFlightsForDate(selectedDate);
  renderFlights();
  updateStats();
  renderAlerts();
}

/* ═══════════════════════════════════════════
   ALERTS
═══════════════════════════════════════════ */
function renderAlerts() {
  const critical = allFlights.filter(f => f.status==='cancelado'||f.status==='retraso');
  const container = document.getElementById('alertsList');
  const full = document.getElementById('fullAlertsList');

  if (!critical.length) {
    container.innerHTML = '<div style="padding:14px 18px;font-size:13px;color:var(--text3)">Sin alertas activas ✓</div>';
    if (full) full.innerHTML = '<div style="color:var(--text3);font-size:14px">Sin alertas para esta fecha.</div>';
    return;
  }

  const html = critical.slice(0,4).map(f => `
    <div class="alert-item ${f.status==='cancelado'?'danger':'warn'}">
      <div class="alert-flight c-${f.status==='cancelado'?'danger':'warn'}">${f.num} → ${f.dest}</div>
      <div class="alert-text">${f.info}</div>
    </div>
  `).join('');
  container.innerHTML = html;

  if (full) {
    full.innerHTML = critical.map(f => `
      <div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:18px 20px;border-left:3px solid ${f.status==='cancelado'?'var(--red)':'var(--orange)'}">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
          <span class="badge b-${f.status}"><span class="bdot"></span>${statusLabel(f)}</span>
          <span style="font-family:'DM Mono',monospace;font-size:13px;font-weight:500">${f.num}</span>
          <span style="font-size:13px;color:var(--text2)">${f.dest} (${f.iata})</span>
        </div>
        <div style="font-size:13px;color:var(--text2)">${f.info}</div>
        <div style="font-size:11px;color:var(--text3);margin-top:6px;">Hora prevista: ${f.depSched} · Estimada: ${f.depEst} · Puerta: ${f.gate}</div>
      </div>
    `).join('');
  }
}

/* ═══════════════════════════════════════════
   WEATHER (Open-Meteo, gratuita sin clave)
═══════════════════════════════════════════ */
async function fetchWeather() {
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=40.4719&longitude=-3.5626&current_weather=true&hourly=relativehumidity_2m,surface_pressure,visibility&wind_speed_unit=kmh&timezone=Europe/Madrid';
    const r = await fetch(url);
    const d = await r.json();
    const cw = d.current_weather;
    const wxCodes = {0:'☀ Despejado',1:'🌤 Mayormente despejado',2:'⛅ Parcialmente nublado',3:'☁ Nublado',45:'🌫 Niebla',48:'🌫 Niebla',51:'🌦 Llovizna',61:'🌧 Lluvia',71:'🌨 Nieve',80:'🌦 Chubascos',95:'⛈ Tormenta'};
    const icons = {0:'☀',1:'🌤',2:'⛅',3:'☁',45:'🌫',51:'🌦',61:'🌧',71:'🌨',80:'🌦',95:'⛈'};
    const code = cw.weathercode;
    const desc = wxCodes[code] || 'Variable';
    document.getElementById('wxIcon').textContent = icons[code] || '🌡';
    document.getElementById('wxTemp').textContent = Math.round(cw.temperature) + '°C';
    document.getElementById('wxDesc').textContent = desc.replace(/.*\s/,'');
    document.getElementById('wxWind').textContent = Math.round(cw.windspeed) + ' km/h';
    const hIdx = d.hourly?.time?.findIndex(t => t.includes(new Date().toISOString().slice(0,13)));
    document.getElementById('wxVis').textContent = hIdx >= 0 && d.hourly.visibility ? Math.round(d.hourly.visibility[hIdx]/1000) + ' km' : '—';
    document.getElementById('wxPres').textContent = hIdx >= 0 && d.hourly.surface_pressure ? Math.round(d.hourly.surface_pressure[hIdx]) + ' hPa' : '—';
  } catch(e) {
    document.getElementById('wxDesc').textContent = 'No disponible';
  }
}

/* ═══════════════════════════════════════════
   MODAL
═══════════════════════════════════════════ */
const destImages = {
  BCN: 'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=600&q=70',
  LHR: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&q=70',
  CDG: 'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=600&q=70',
  MEX: 'https://images.unsplash.com/photo-1518105779142-d975f22f1b0a?w=600&q=70',
  EZE: 'https://images.unsplash.com/photo-1589909202802-8f4aadce1849?w=600&q=70',
  GRU: 'https://images.unsplash.com/photo-1483729558449-99ef09a8c325?w=600&q=70',
  JFK: 'https://images.unsplash.com/photo-1485871981521-5b1fd3805eee?w=600&q=70',
  MIA: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&q=70',
  BOG: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=70',
  SCL: 'https://images.unsplash.com/photo-1518509562904-e7ef99cdcc86?w=600&q=70',
  LIM: 'https://images.unsplash.com/photo-1531968455001-5c5272a41129?w=600&q=70',
  MVD: 'https://images.unsplash.com/photo-1536697246787-1f7ae568d89a?w=600&q=70',
  default: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=600&q=70',
};

function openModal(id) {
  const f = allFlights.find(x => x.id === id);
  if (!f) return;

  document.getElementById('mFn').textContent = f.num + ' · ' + f.aircraft;
  document.getElementById('mRoute').textContent = 'Madrid T4 → ' + f.dest;
  document.getElementById('mHeroImg').src = destImages[f.iata] || destImages.default;

  document.getElementById('mGrid').innerHTML = `
    <div><div class="mi-label">Salida prevista</div><div class="mi-val">${f.depSched}</div></div>
    <div><div class="mi-label">Hora estimada</div><div class="mi-val" style="${f.delay>0?'color:var(--orange)':''}">${f.depEst}</div></div>
    <div><div class="mi-label">Puerta</div><div class="mi-val" style="color:var(--blue)">${f.gate}</div></div>
    <div><div class="mi-label">Terminal</div><div class="mi-val">${f.terminal}</div></div>
    <div><div class="mi-label">IATA destino</div><div class="mi-val">${f.iata}</div></div>
    <div><div class="mi-label">Retraso</div><div class="mi-val" style="${f.delay>0?'color:var(--orange)':'color:var(--green)'}">${f.delay>0?'+'+f.delay+' min':'Sin retraso'}</div></div>
  `;

  const steps = ['Check-in','Facturado','Puerta','Embarque','En vuelo'];
  const prog = {puntual:2,embarque:3,cerrado:3,retraso:2,cancelado:1,salido:5}[f.status]||2;
  document.getElementById('mSteps').innerHTML = steps.map((s,i) => `
    <div class="mp-step">
      ${i<steps.length-1?`<div class="mp-line${i<prog?' done':''}"></div>`:''}
      <div class="mp-dot${i<prog?' done':(i===prog?' active':'')}"></div>
      <div class="mp-label">${s}</div>
    </div>
  `).join('');

  const alerts = {
    cancelado: ['danger', '✕ Vuelo cancelado. Diríjase al mostrador Iberia en '+f.terminal+' para gestionar su rebooking o reembolso.'],
    retraso: ['warn', '⏱ '+f.info],
    embarque: ['ok', '✓ Embarque activo. Diríjase inmediatamente a la puerta '+f.gate+'.'],
    puntual: ['ok', '✓ Vuelo en tiempo. Puerta '+f.gate+'.'],
    cerrado: ['info', 'ℹ Puerta '+f.gate+' cerrada. Embarque completado.'],
    salido: ['info', 'ℹ Vuelo despegado.'],
  };
  const [cls, txt] = alerts[f.status] || ['info','—'];
  const al = document.getElementById('mAlert');
  al.className = 'modal-alert ' + cls;
  al.textContent = txt;

  document.getElementById('modalOverlay').classList.add('open');
}

function closeModal() { document.getElementById('modalOverlay').classList.remove('open'); }
function closeModalOutside(e) { if (e.target === document.getElementById('modalOverlay')) closeModal(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

/* ═══════════════════════════════════════════
   PAGES
═══════════════════════════════════════════ */
function setPage(page, navEl) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const pageEl = document.getElementById('page' + page.charAt(0).toUpperCase() + page.slice(1));
  if (pageEl) pageEl.classList.add('active');

  if (navEl) navEl.classList.add('active');

  const titles = {
    vuelos:  'Vuelos en Tiempo Real',
    mapa:    'Mapa Terminal 4',
    alertas: 'Registro de Alertas',
    api:     'Estado del Sistema'
  };
  const crumbs = {
    vuelos:  'Vuelos',
    mapa:    'Mapa T4',
    alertas: 'Alertas',
    api:     'API'
  };

  document.getElementById('pageTitle').textContent       = titles[page] || page;
  document.getElementById('breadcrumbCurrent').textContent = crumbs[page] || page;

  // Close mobile sidebar on navigation
  const sidebar  = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (sidebar && window.innerWidth <= 900) {
    sidebar.classList.remove('mobile-open');
    backdrop.classList.remove('visible');
  }
}

/* ═══════════════════════════════════════════
   MAP GATES
═══════════════════════════════════════════ */
function renderMapGates() {
  const zones = [
    { zone:'Zona H · T4', color:'var(--blue)', gates:['H20','H21','H22','H23','H24','H25','H26','H27','H28','H29','H30','H32'], routes:'Vuelos nacionales y europeos cortos' },
    { zone:'Zona J · T4', color:'var(--purple)', gates:['J31','J33','J34','J35','J36','J37','J38','J39','J40','J41','J42','J44','J46'], routes:'Europa y rutas medias' },
    { zone:'Zona L · T4S', color:'var(--gold)', gates:['L52','L53','L55','L56','L57','L58','L59','L60','L61','L62'], routes:'Vuelos intercontinentales' },
  ];
  document.getElementById('mapGates').innerHTML = zones.map(z => `
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:20px;">
      <div style="font-family:'Syne',sans-serif;font-size:14px;font-weight:700;margin-bottom:4px;color:${z.color}">${z.zone}</div>
      <div style="font-size:11px;color:var(--text3);margin-bottom:14px;">${z.routes}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        ${z.gates.map(g => {
          const f = allFlights.find(x=>x.gate===g);
          const clr = f ? (f.status==='embarque'?'var(--blue)':f.status==='retraso'?'var(--orange)':f.status==='cancelado'?'var(--red)':'var(--green)') : 'var(--border2)';
          return `<div style="background:var(--bg3);border:1px solid ${clr};border-radius:6px;padding:5px 9px;font-family:'DM Mono',monospace;font-size:11px;font-weight:500;color:${f?'var(--text)':'var(--text3)'};">${g}${f?` <span style="font-size:9px;color:${clr}">${f.iata}</span>`:''}</div>`;
        }).join('')}
      </div>
    </div>
  `).join('');
}

/* ═══════════════════════════════════════════
   API STATUS PAGE
═══════════════════════════════════════════ */
function renderApiStatus() {
  document.getElementById('apiStatusGrid').innerHTML = `
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:20px;">
      <div style="font-size:11px;color:var(--text3);text-transform:uppercase;letter-spacing:0.7px;margin-bottom:8px;">Fuente primaria</div>
      <div style="font-family:'Syne',sans-serif;font-size:18px;font-weight:700;margin-bottom:6px;">AviationStack API</div>
      <div style="font-size:13px;color:var(--text2);line-height:1.6;">API REST de vuelos en tiempo real. Necesita clave gratuita en <a href="https://aviationstack.com" target="_blank" style="color:var(--blue)">aviationstack.com</a>. Sustituye TU_API_KEY_AQUI en el código por tu clave personal.</div>
    </div>
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:20px;">
      <div style="font-size:11px;color:var(--text3);text-transform:uppercase;letter-spacing:0.7px;margin-bottom:8px;">Meteorología</div>
      <div style="font-family:'Syne',sans-serif;font-size:18px;font-weight:700;margin-bottom:6px;">Open-Meteo API</div>
      <div style="font-size:13px;color:var(--text2);line-height:1.6;">Datos meteorológicos de Madrid Barajas en tiempo real. 100% gratuita, sin registro. Se actualiza automáticamente.</div>
    </div>
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:20px;">
      <div style="font-size:11px;color:var(--text3);text-transform:uppercase;letter-spacing:0.7px;margin-bottom:8px;">Modo sin API</div>
      <div style="font-family:'Syne',sans-serif;font-size:18px;font-weight:700;margin-bottom:6px;">Datos Simulados</div>
      <div style="font-size:13px;color:var(--text2);line-height:1.6;">Si no hay clave de AviationStack, el sistema genera datos realistas basados en fecha y hora actuales, con retrasos y cancelaciones aleatorias con seed reproducible.</div>
    </div>
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:20px;">
      <div style="font-size:11px;color:var(--text3);text-transform:uppercase;letter-spacing:0.7px;margin-bottom:8px;">Actualización automática</div>
      <div style="font-family:'Syne',sans-serif;font-size:18px;font-weight:700;margin-bottom:6px;">Cada 5 minutos</div>
      <div style="font-size:13px;color:var(--text2);line-height:1.6;">El panel refresca datos automáticamente sin intervención manual. El reloj se actualiza cada segundo. Ideal para pantallas de sala de espera o TFG.</div>
    </div>
  `;
}

/* ═══════════════════════════════════════════
   EMAILJS CONFIG
   Instrucciones: crear cuenta gratis en emailjs.com,
   copiar Public Key, Service ID y Template ID aquí.
═══════════════════════════════════════════ */
const EMAILJS_PUBLIC_KEY  = 'TU_PUBLIC_KEY';
const EMAILJS_SERVICE_ID  = 'TU_SERVICE_ID';
const EMAILJS_TEMPLATE_ID = 'TU_TEMPLATE_ID';

/* ═══════════════════════════════════════════
   STATE: USUARIO & SEGUIMIENTOS
═══════════════════════════════════════════ */
let registeredUser = JSON.parse(localStorage.getItem('flightboard_user') || 'null');
let followedFlights = JSON.parse(localStorage.getItem('flightboard_followed') || '[]');
let prevFlightStates = {};

function saveUser(u) {
  registeredUser = u;
  localStorage.setItem('flightboard_user', JSON.stringify(u));
}
function saveFollowed() {
  localStorage.setItem('flightboard_followed', JSON.stringify(followedFlights));
}

/* ═══════════════════════════════════════════
   TOAST
═══════════════════════════════════════════ */
let toastTimer;
function showToast(icon, title, msg) {
  const t = document.getElementById('toast');
  document.getElementById('toastIcon').textContent = icon;
  document.getElementById('toastText').innerHTML = `<strong>${title}</strong>${msg ? msg : ''}`;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 4000);
}

/* ═══════════════════════════════════════════
   REGISTER MODAL
═══════════════════════════════════════════ */
function openRegModal() {
  if (registeredUser) {
    showToast('👤', registeredUser.name, 'Ya estás registrado con ' + registeredUser.email);
    return;
  }
  document.getElementById('regOverlay').classList.add('open');
}
function closeRegModal() {
  document.getElementById('regOverlay').classList.remove('open');
}
function closeRegOutside(e) {
  if (e.target === document.getElementById('regOverlay')) closeRegModal();
}

function doRegister() {
  const name  = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  if (!name) { showToast('⚠', 'Falta el nombre', ''); return; }
  if (!email || !email.includes('@')) { showToast('⚠', 'Email no válido', ''); return; }

  const user = { name, email };
  saveUser(user);
  updateTopbarUser();

  // Show success inside modal
  document.getElementById('regBody').innerHTML = `
    <div class="reg-success">
      <div class="reg-success-icon">🎉</div>
      <div class="reg-success-title">¡Bienvenido, ${name}!</div>
      <div class="reg-success-sub">Tu email <strong>${email}</strong> quedará registrado.<br>
      Pulsa la estrella ⭐ de cualquier vuelo para empezar a seguirlo y recibir alertas.</div>
    </div>`;
  setTimeout(closeRegModal, 2800);

  // Try to send welcome email via EmailJS
  if (EMAILJS_PUBLIC_KEY !== 'TU_PUBLIC_KEY') {
    emailjs.init(EMAILJS_PUBLIC_KEY);
    emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      to_name:  name,
      to_email: email,
      subject:  '¡Bienvenido a FlightBoard T4!',
      message:  'Te has registrado correctamente. Ahora puedes seguir tus vuelos y recibirás alertas de retraso o cancelación directamente en tu correo.',
    });
  }
  showToast('✅', '¡Registro completado!', ' Empieza a seguir vuelos.');
}

function updateTopbarUser() {
  const area = document.getElementById('topbarUserArea');
  if (registeredUser) {
    area.innerHTML = `<div class="user-pill" onclick="openRegModal()">
      <div class="user-pill-dot"></div>
      ${registeredUser.name} · ${registeredUser.email}
    </div>`;
  } else {
    area.innerHTML = `<button class="reg-open-btn" onclick="openRegModal()">✉ Registrarse</button>`;
  }
}

/* ═══════════════════════════════════════════
   SEGUIMIENTO DE VUELOS
═══════════════════════════════════════════ */
function toggleFollow(flightId, e) {
  e.stopPropagation(); // don't open modal

  if (!registeredUser) {
    showToast('✉', 'Regístrate primero', ' para poder seguir vuelos.');
    openRegModal();
    return;
  }

  const idx = followedFlights.indexOf(flightId);
  if (idx === -1) {
    followedFlights.push(flightId);
    showToast('⭐', 'Vuelo añadido', ' Recibirás alertas de este vuelo.');
  } else {
    followedFlights.splice(idx, 1);
    showToast('✕', 'Vuelo eliminado', ' Dejaste de seguir este vuelo.');
  }
  saveFollowed();
  renderMyFlights();
  renderFlights();
}

function renderMyFlights() {
  const section = document.getElementById('myFlightsSection');
  const list    = document.getElementById('myFlightsList');
  if (!followedFlights.length || !registeredUser) {
    section.style.display = 'none';
    return;
  }
  section.style.display = 'block';
  const flights = followedFlights.map(id => allFlights.find(f => f.id === id)).filter(Boolean);
  list.innerHTML = flights.map(f => `
    <div class="my-flight-item">
      <div>
        <div class="my-flight-num">${f.num}</div>
        <div class="my-flight-dest">${f.dest}</div>
      </div>
      <button class="my-flight-unfollow" onclick="toggleFollow('${f.id}', event)" title="Dejar de seguir">✕</button>
    </div>`).join('');
}

/* ═══════════════════════════════════════════
   DETECCIÓN DE CAMBIOS Y ENVÍO DE ALERTAS
═══════════════════════════════════════════ */
function checkFollowedFlightChanges() {
  if (!registeredUser || !followedFlights.length) return;

  followedFlights.forEach(id => {
    const f = allFlights.find(x => x.id === id);
    if (!f) return;
    const prev = prevFlightStates[id];

    // First time seeing this flight — just store state
    if (!prev) { prevFlightStates[id] = f.status; return; }

    // Status changed
    if (prev !== f.status) {
      prevFlightStates[id] = f.status;
      const msgs = {
        cancelado: `Tu vuelo ${f.num} a ${f.dest} ha sido CANCELADO.`,
        retraso:   `Tu vuelo ${f.num} a ${f.dest} lleva ${f.delay} min de retraso. Nueva hora: ${f.depEst}.`,
        embarque:  `Tu vuelo ${f.num} a ${f.dest} está EMBARCANDO. Dirígete a la puerta ${f.gate}.`,
        puntual:   `Tu vuelo ${f.num} a ${f.dest} vuelve a estar en hora.`,
      };
      const msg = msgs[f.status];
      if (!msg) return;

      // In-app toast
      const icons = { cancelado:'❌', retraso:'⏱', embarque:'🛫', puntual:'✅' };
      showToast(icons[f.status] || '✈', f.num + ' · ' + f.dest, '<br>' + msg);

      // Email via EmailJS
      if (EMAILJS_PUBLIC_KEY !== 'TU_PUBLIC_KEY') {
        emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
          to_name:  registeredUser.name,
          to_email: registeredUser.email,
          subject:  `Alerta vuelo ${f.num} — ${f.dest}`,
          message:  msg,
        });
      }
    }
  });
}

window.addEventListener("DOMContentLoaded", initApp);

/* ═══════════════════════════════════════════
   SIDEBAR COLLAPSE & MOBILE
═══════════════════════════════════════════ */
function initSidebar() {
  const sidebar  = document.getElementById('sidebar');
  const main     = document.getElementById('mainContent');
  const backdrop = document.getElementById('sidebarBackdrop');
  const collapsed = localStorage.getItem('sidebar_collapsed') === 'true';

  if (collapsed) {
    sidebar.classList.add('collapsed');
    main.classList.add('sidebar-collapsed');
  }

  document.getElementById('sidebarToggle').addEventListener('click', () => {
    const isNowCollapsed = sidebar.classList.toggle('collapsed');
    main.classList.toggle('sidebar-collapsed', isNowCollapsed);
    localStorage.setItem('sidebar_collapsed', isNowCollapsed);
  });

  document.getElementById('hamburger').addEventListener('click', () => {
    sidebar.classList.toggle('mobile-open');
    backdrop.classList.toggle('visible');
  });

  backdrop.addEventListener('click', () => {
    sidebar.classList.remove('mobile-open');
    backdrop.classList.remove('visible');
  });
}
