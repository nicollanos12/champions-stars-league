/* ═══════════════════════════════════════════════
   Champions Stars League — app.js
   ═══════════════════════════════════════════════ */

/* ─── Starry sky ─────────────────────────────── */
(function () {
  const canvas = document.getElementById('stars');
  const ctx    = canvas.getContext('2d');
  let stars    = [];

  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
    stars = Array.from({ length: 220 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.6 + 0.3,
      opacity: Math.random(),
      speed: Math.random() * 0.012 + 0.004,
      dir: Math.random() > 0.5 ? 1 : -1,
    }));
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of stars) {
      s.opacity += s.speed * s.dir;
      if (s.opacity > 1 || s.opacity < 0.05) s.dir *= -1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${s.opacity.toFixed(2)})`;
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  resize();
  draw();
})();

/* ─── Helpers ────────────────────────────────── */
const pad  = n => String(n).padStart(2, '0');

function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}`;
}

function fmtDateTime(iso) {
  if (!iso) return '--/--/---- --:--';
  const dt = new Date(iso);
  return `${pad(dt.getDate())}/${pad(dt.getMonth()+1)}/${dt.getFullYear()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function totalActividadPts(semanas) {
  return semanas.reduce((a, s) => a + (s.puntos || 0), 0);
}

function totalAsistenciaPts(key, asistencia) {
  return Object.values(asistencia).reduce((a, sem) => a + (sem[key]?.length || 0) * 2, 0);
}

function totalPts(key, semanas, asistencia) {
  return totalActividadPts(semanas) + totalAsistenciaPts(key, asistencia);
}

function animateCount(el, target, dur = 1300) {
  const t0 = performance.now();
  (function step(now) {
    const p = Math.min((now - t0) / dur, 1);
    el.textContent = Math.round((1 - Math.pow(1 - p, 3)) * target);
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = target;
  })(performance.now());
}

/* ─── App state ──────────────────────────────── */
let appData      = null;   // loaded JSON
let editMode     = false;
let currentSem   = '1';

/* ─── Tabs ───────────────────────────────────── */
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

/* ════════════════════════════════════════════════
   RANKING
   ════════════════════════════════════════════════ */
function renderRanking() {
  const { patrullas, asistencia, ultima_actualizacion } = appData;
  const MEDALS = ['🥇', '🥈', '🥉', '4°'];

  const sorted = Object.entries(patrullas)
    .map(([key, p]) => ({ key, ...p, total: totalPts(key, p.semanas, asistencia) }))
    .sort((a, b) => b.total - a.total);

  const allSems = [...new Set(
    sorted.flatMap(p => p.semanas.map(s => s.semana))
  )].sort((a, b) => a - b);

  const semHeaders = allSems.map(n => {
    const entry = sorted.flatMap(p => p.semanas).find(s => s.semana === n);
    return `<th class="td-week">Sem.${n} <span style="opacity:.5;font-size:.8em">${entry ? fmtDate(entry.fecha) : ''}</span></th>`;
  }).join('');

  const rows = sorted.map((p, i) => {
    const isFirst = i === 0;
    const asistPts = totalAsistenciaPts(p.key, asistencia);

    const weekCells = allSems.map(n => {
      const e = p.semanas.find(s => s.semana === n);
      const asistW = asistencia[String(n)]?.[p.key]?.length || 0;
      if (!e && !asistW) return `<td class="td-week"><span class="empty-cell">—</span></td>`;
      return `<td class="td-week">
        ${e ? `<div class="pts-val" style="color:${p.color}">${e.puntos}</div>
               <div class="week-act">${e.actividad}</div>` : ''}
        ${asistW ? `<div class="pts-asist">+${asistW*2} asist.</div>` : ''}
      </td>`;
    }).join('');

    return `
      <tr class="${isFirst ? 'row-first' : ''}">
        <td class="td-pos">${MEDALS[i]}</td>
        <td>
          <div class="patrol-name">
            <img class="patrol-avatar" src="img/${p.key}.svg" alt="${p.nombre}">
            ${p.nombre}
          </div>
        </td>
        <td class="td-total">
          <span class="count-num" data-target="${p.total}">0</span>
          ${asistPts ? `<div style="font-size:.65rem;color:#00ff88;font-weight:600">+${asistPts} asist.</div>` : ''}
        </td>
        ${weekCells}
      </tr>`;
  }).join('');

  document.getElementById('table-wrap').innerHTML = `
    <table class="ranking-table">
      <thead><tr><th>#</th><th>Patrulla</th><th>Total</th>${semHeaders}</tr></thead>
      <tbody>${rows}</tbody>
    </table>`;

  document.querySelectorAll('.count-num').forEach(el =>
    animateCount(el, parseInt(el.dataset.target, 10))
  );

  document.getElementById('fecha-update').textContent = fmtDateTime(ultima_actualizacion);
}

/* ════════════════════════════════════════════════
   ASISTENCIA
   ════════════════════════════════════════════════ */
function renderSemanaSelector() {
  const { asistencia } = appData;
  const nums = Object.keys(asistencia).map(Number).sort((a,b) => a-b);
  const sel  = document.getElementById('semana-selector');

  sel.innerHTML = nums.map(n => `
    <button class="sem-btn ${String(n) === currentSem ? 'active' : ''}" data-sem="${n}">
      Sem. ${n}
    </button>`).join('');

  sel.querySelectorAll('.sem-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentSem = btn.dataset.sem;
      renderSemanaSelector();
      renderAsistencia();
    });
  });
}

function renderAsistencia() {
  const { patrullas, miembros, asistencia } = appData;
  const semData = asistencia[currentSem] || {};
  const ORDEN   = ['tigre', 'tricahue', 'koala', 'panda'];

  const groups = ORDEN.map(key => {
    const p        = patrullas[key];
    const lista    = miembros[key] || [];
    const presentes = semData[key] || [];
    if (!lista.length) return '';

    const pts   = presentes.length * 2;
    const rows  = lista.map(nombre => {
      const checked = presentes.includes(nombre);
      return `
        <div class="member-row ${checked ? 'present' : ''}">
          <input type="checkbox"
            class="member-check ${editMode ? 'editable' : ''}"
            data-patrulla="${key}" data-nombre="${nombre}"
            ${checked ? 'checked' : ''}
            ${editMode ? '' : 'disabled'}>
          <span class="member-name">${nombre}</span>
        </div>`;
    }).join('');

    return `
      <div class="patrol-group">
        <div class="patrol-group-header">
          <div class="patrol-group-title">
            <img src="img/${key}.svg" style="width:28px;height:28px;border-radius:50%;border:2px solid ${p.color}">
            <span style="color:${p.color}">${p.nombre}</span>
          </div>
          <div class="patrol-group-pts">
            ${presentes.length}/${lista.length} presentes · +${pts} pts
          </div>
        </div>
        ${rows}
      </div>`;
  }).join('');

  document.getElementById('asist-content').innerHTML = groups || '<p style="color:var(--dim);text-align:center;padding:2rem">Sin miembros registrados.</p>';

  // Attach checkbox events if in edit mode
  if (editMode) {
    document.querySelectorAll('.member-check.editable').forEach(cb => {
      cb.addEventListener('change', () => {
        const key    = cb.dataset.patrulla;
        const nombre = cb.dataset.nombre;
        const list   = appData.asistencia[currentSem][key] || [];
        if (cb.checked) {
          if (!list.includes(nombre)) list.push(nombre);
        } else {
          const idx = list.indexOf(nombre);
          if (idx > -1) list.splice(idx, 1);
        }
        appData.asistencia[currentSem][key] = list;
        // Refresh counts without full re-render
        renderAsistencia();
        renderRanking();
      });
    });
  }
}

/* ─── Nueva semana ───────────────────────────── */
const modalSemana     = document.getElementById('modal-semana');
const inputFechaSem   = document.getElementById('input-fecha-semana');

document.getElementById('btn-nueva-semana').addEventListener('click', () => {
  // Precarga el próximo sábado como sugerencia
  const hoy  = new Date();
  const diff = (6 - hoy.getDay() + 7) % 7 || 7; // días hasta el próximo sábado
  const sug  = new Date(hoy);
  sug.setDate(hoy.getDate() + diff);
  inputFechaSem.value = sug.toISOString().split('T')[0];
  modalSemana.classList.remove('hidden');
  inputFechaSem.focus();
});

document.getElementById('btn-semana-ok').addEventListener('click', crearNuevaSemana);
document.getElementById('btn-semana-cancel').addEventListener('click', () => {
  modalSemana.classList.add('hidden');
});
inputFechaSem.addEventListener('keydown', e => {
  if (e.key === 'Enter') crearNuevaSemana();
});

function crearNuevaSemana() {
  const fecha = inputFechaSem.value;
  if (!fecha) return;
  const nums = Object.keys(appData.asistencia).map(Number);
  const next = (Math.max(0, ...nums) + 1).toString();
  appData.asistencia[next] = { fecha, tigre: [], tricahue: [], koala: [], panda: [] };
  currentSem = next;
  modalSemana.classList.add('hidden');
  renderSemanaSelector();
  renderAsistencia();
}

/* ─── GitHub API ─────────────────────────────── */
const GH_OWNER = 'nicollanos12';
const GH_REPO  = 'champions-stars-league';
const GH_FILE  = 'data.json';

function getToken() { return localStorage.getItem('gh_token'); }
function setToken(t) { localStorage.setItem('gh_token', t); }
function clearToken() { localStorage.removeItem('gh_token'); }

async function pushToGitHub(jsonStr) {
  const token = getToken();
  const headers = { 'Authorization': `token ${token}`, 'Content-Type': 'application/json' };

  // Obtener SHA actual del archivo
  const getRes = await fetch(`https://api.github.com/repos/${GH_OWNER}/${GH_REPO}/contents/${GH_FILE}`, { headers });
  if (!getRes.ok) { clearToken(); throw new Error(getRes.status); }
  const { sha } = await getRes.json();

  // Subir archivo actualizado
  const content = btoa(unescape(encodeURIComponent(jsonStr)));
  const putRes  = await fetch(`https://api.github.com/repos/${GH_OWNER}/${GH_REPO}/contents/${GH_FILE}`, {
    method: 'PUT', headers,
    body: JSON.stringify({
      message: `Datos actualizados ${new Date().toLocaleString('es-CL')}`,
      content, sha,
    }),
  });
  if (!putRes.ok) { clearToken(); throw new Error(putRes.status); }
}

/* ─── Modal token ────────────────────────────── */
const modalToken  = document.getElementById('modal-token');
const inputToken  = document.getElementById('input-token');
const tokenError  = document.getElementById('token-error');
let pendingSave   = false;

document.getElementById('btn-token-ok').addEventListener('click', async () => {
  const t = inputToken.value.trim();
  if (!t) return;
  setToken(t);
  tokenError.classList.add('hidden');
  modalToken.classList.add('hidden');
  if (pendingSave) { pendingSave = false; ejecutarGuardado(); }
});
document.getElementById('btn-token-cancel').addEventListener('click', () => {
  modalToken.classList.add('hidden');
  pendingSave = false;
});

/* ─── Guardar ────────────────────────────────── */
document.getElementById('btn-save').addEventListener('click', () => {
  if (!getToken()) {
    pendingSave = true;
    inputToken.value = '';
    tokenError.classList.add('hidden');
    modalToken.classList.remove('hidden');
    setTimeout(() => inputToken.focus(), 100);
  } else {
    ejecutarGuardado();
  }
});

async function ejecutarGuardado() {
  appData.ultima_actualizacion = new Date().toISOString().split('.')[0];
  const json = JSON.stringify(appData, null, 2);

  const btnSave = document.getElementById('btn-save');
  const msg     = document.getElementById('save-msg');
  btnSave.disabled = true;
  btnSave.textContent = '⏳ Guardando...';
  if (msg) msg.textContent = '';

  try {
    await pushToGitHub(json);
    btnSave.textContent = '✅ Guardado';
    if (msg) msg.textContent = '¡Datos actualizados en GitHub!';
    document.getElementById('fecha-update').textContent = fmtDateTime(appData.ultima_actualizacion);
    renderRanking();
  } catch (err) {
    btnSave.textContent = '❌ Error — reintenta';
    if (msg) msg.textContent = 'No se pudo guardar. Verifica el token.';
    tokenError.classList.remove('hidden');
    // Ofrecer respaldo local
    const blob = new Blob([json], { type: 'application/json' });
    const link = document.getElementById('btn-export');
    link.href  = URL.createObjectURL(blob);
    link.classList.remove('hidden');
  } finally {
    setTimeout(() => {
      btnSave.disabled = false;
      if (btnSave.textContent !== '❌ Error — reintenta')
        btnSave.textContent = '☁️ Guardar en GitHub';
    }, 3000);
  }
}

/* ════════════════════════════════════════════════
   CONTRASEÑA / EDIT MODE
   ════════════════════════════════════════════════ */
const modal       = document.getElementById('modal');
const inputPass   = document.getElementById('input-pass');
const modalError  = document.getElementById('modal-error');
const btnEdit     = document.getElementById('btn-edit');
const btnEditRank = document.getElementById('btn-edit-rank');

function openPasswordModal() {
  modal.classList.remove('hidden');
  inputPass.value = '';
  modalError.classList.add('hidden');
  setTimeout(() => inputPass.focus(), 100);
}

btnEdit.addEventListener('click',     () => editMode ? exitEditMode() : openPasswordModal());
btnEditRank.addEventListener('click', () => editMode ? exitEditMode() : openPasswordModal());

document.getElementById('btn-pass-ok').addEventListener('click', tryLogin);
document.getElementById('btn-pass-cancel').addEventListener('click', () => {
  modal.classList.add('hidden');
});

inputPass.addEventListener('keydown', e => {
  if (e.key === 'Enter') tryLogin();
});

function tryLogin() {
  const clave = appData?.clave_admin || 'Tabancozi2026';
  if (inputPass.value === clave) {
    modal.classList.add('hidden');
    enterEditMode();
  } else {
    modalError.classList.remove('hidden');
    inputPass.value = '';
    inputPass.focus();
  }
}

function enterEditMode() {
  editMode = true;
  [btnEdit, btnEditRank].forEach(b => { b.textContent = '🔓 Salir edición'; b.classList.add('active'); });
  document.getElementById('btn-nueva-semana').classList.remove('hidden');
  document.getElementById('btn-agregar-act').classList.remove('hidden');
  document.getElementById('asist-footer').classList.remove('hidden');
  if (!document.getElementById('save-msg')) {
    const msg = document.createElement('span');
    msg.id = 'save-msg'; msg.className = 'save-msg';
    document.getElementById('asist-footer').appendChild(msg);
  }
  renderAsistencia();
}

function exitEditMode() {
  editMode = false;
  [btnEdit, btnEditRank].forEach(b => { b.textContent = '🔒 Editar'; b.classList.remove('active'); });
  document.getElementById('btn-nueva-semana').classList.add('hidden');
  document.getElementById('btn-agregar-act').classList.add('hidden');
  document.getElementById('asist-footer').classList.add('hidden');
  document.getElementById('btn-export').classList.add('hidden');
  renderAsistencia();
}

/* ════════════════════════════════════════════════
   AGREGAR ACTIVACIÓN
   ════════════════════════════════════════════════ */
const modalAct = document.getElementById('modal-actividad');

document.getElementById('btn-agregar-act').addEventListener('click', () => {
  const hoy  = new Date();
  const diff = (6 - hoy.getDay() + 7) % 7 || 7;
  const sug  = new Date(hoy);
  sug.setDate(hoy.getDate() + diff);
  document.getElementById('act-fecha').value = sug.toISOString().split('T')[0];
  document.getElementById('act-nombre').value = '';
  ['tigre','tricahue','koala','panda'].forEach(k =>
    document.getElementById(`act-pts-${k}`).value = '');
  document.getElementById('act-error').classList.add('hidden');
  modalAct.classList.remove('hidden');
  setTimeout(() => document.getElementById('act-nombre').focus(), 100);
});

document.getElementById('btn-act-ok').addEventListener('click', crearActividad);
document.getElementById('btn-act-cancel').addEventListener('click', () => {
  modalAct.classList.add('hidden');
});

function crearActividad() {
  const fecha  = document.getElementById('act-fecha').value;
  const nombre = document.getElementById('act-nombre').value.trim();
  const ptsMap = {
    tigre:    parseInt(document.getElementById('act-pts-tigre').value,    10),
    tricahue: parseInt(document.getElementById('act-pts-tricahue').value, 10),
    koala:    parseInt(document.getElementById('act-pts-koala').value,    10),
    panda:    parseInt(document.getElementById('act-pts-panda').value,    10),
  };

  const actError = document.getElementById('act-error');
  if (!fecha || !nombre || Object.values(ptsMap).some(isNaN)) {
    actError.classList.remove('hidden');
    return;
  }
  actError.classList.add('hidden');

  const allNums = Object.values(appData.patrullas).flatMap(p => p.semanas.map(s => s.semana));
  const nextSem = allNums.length ? Math.max(...allNums) + 1 : 1;

  Object.entries(ptsMap).forEach(([key, pts]) => {
    appData.patrullas[key].semanas.push({ semana: nextSem, fecha, puntos: pts, actividad: nombre });
  });

  if (!appData.asistencia[String(nextSem)]) {
    appData.asistencia[String(nextSem)] = { fecha, tigre: [], tricahue: [], koala: [], panda: [] };
  }

  appData.ultima_actualizacion = new Date().toISOString().split('.')[0];
  modalAct.classList.add('hidden');
  renderRanking();
  renderSemanaSelector();
  renderAsistencia();
}

/* ════════════════════════════════════════════════
   INIT
   ════════════════════════════════════════════════ */
async function loadData() {
  try {
    // Cargar siempre desde GitHub para evitar caché de Pages
    const url = `https://raw.githubusercontent.com/${GH_OWNER}/${GH_REPO}/main/${GH_FILE}?t=${Date.now()}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('No se pudo cargar data.json');
    appData = await res.json();

    // Asegurar estructura de asistencia
    if (!appData.asistencia) appData.asistencia = {};
    if (!appData.miembros)   appData.miembros   = { tigre:[], koala:[], tricahue:[], panda:[] };

    currentSem = Object.keys(appData.asistencia).map(Number).sort((a,b)=>a-b).pop()?.toString() || '1';

    renderRanking();
    renderSemanaSelector();
    renderAsistencia();

  } catch (err) {
    document.getElementById('table-wrap').innerHTML =
      `<div class="loading"><p style="color:#ff6b6b">⚠️ ${err.message}</p></div>`;
    document.getElementById('asist-content').innerHTML =
      `<div class="loading"><p style="color:#ff6b6b">⚠️ ${err.message}</p></div>`;
  }
}

loadData();
