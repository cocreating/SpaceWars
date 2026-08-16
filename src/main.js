import './style.css';
import { SpaceWarsGame } from './game.js';
import { SaveSystem } from './save-system.js';
import { loadSettings, saveSettings } from './preferences.js';

const $ = selector => document.querySelector(selector);
const screens = ['#start-screen', '#new-run-screen', '#hangar-screen', '#options-screen', '#pause-screen', '#report-screen', '#confirm-screen', '#upgrade-screen', '#gameover-screen', '#save-screen', '#leaderboard-screen'];

const ui = {
  hideScreens() { screens.forEach(id => { $(id).classList.remove('visible'); $(id).classList.add('hidden'); }); },
  showMenu() {
    this.hideScreens();
    $('#start-screen').classList.remove('hidden');
    $('#start-screen').classList.add('visible');
    $('#hud').classList.add('hidden');
    $('#pause-btn').classList.add('hidden');
    $('#save-btn').classList.add('hidden');
    $('#pause-label').classList.add('hidden');
  },
  showGame() {
    this.hideScreens();
    $('#hud').classList.remove('hidden');
    $('#pause-btn').classList.remove('hidden');
    $('#save-btn').classList.remove('hidden');
    $('#pause-label').classList.add('hidden');
  },
  showScreen(selector) {
    this.hideScreens();
    $('#hud').classList.add('hidden');
    $('#pause-btn').classList.add('hidden');
    $('#save-btn').classList.add('hidden');
    const screen = $(selector);
    screen.classList.remove('hidden');
    screen.classList.add('visible');
    requestAnimationFrame(() => (screen.querySelector('.primary-btn:not(:disabled)') || screen.querySelector('button:not(:disabled), input, select'))?.focus());
  },
  showPause() { this.showScreen('#pause-screen'); },
  showMissionReport(report) {
    const minutes = Math.floor(report.time / 60);
    const seconds = Math.floor(report.time % 60);
    $('#report-time').textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    $('#report-accuracy').textContent = `${Math.round(report.accuracy * 100)}%`;
    $('#report-damage').textContent = Math.round(report.damageTaken);
    $('#report-kills').textContent = report.kills;
    $('#report-combo').textContent = `x${report.maxCombo.toFixed(1)}`;
    $('#report-bonus').textContent = `+${report.bonus.toLocaleString('es-ES')}`;
    $('#report-boss').textContent = `${report.boss} NEUTRALIZADO // ${report.difficulty}`;
    this.showScreen('#report-screen');
  },
  showUpgrades(choices, choose) {
    this.hideScreens();
    $('#hud').classList.add('hidden');
    $('#pause-btn').classList.add('hidden');
    $('#save-btn').classList.add('hidden');
    $('#upgrade-screen').classList.remove('hidden');
    $('#upgrade-screen').classList.add('visible');
    const list = $('#upgrade-list');
    list.innerHTML = '';
    choices.forEach((upgrade, index) => {
      const button = document.createElement('button');
      button.className = 'upgrade-card';
      button.innerHTML = `<small>0${index + 1}</small><i>${upgrade.icon}</i><h3>${upgrade.name}</h3><p>${upgrade.desc}</p><span>INSTALAR ↗</span>`;
      button.addEventListener('click', () => choose(upgrade), { once: true });
      list.appendChild(button);
    });
  },
  showGameOver(score, wave, kills, best) {
    this.hideScreens();
    $('#hud').classList.add('hidden');
    $('#pause-btn').classList.add('hidden');
    $('#save-btn').classList.add('hidden');
    $('#final-score').textContent = Math.round(score).toLocaleString('es-ES');
    $('#final-wave').textContent = String(wave).padStart(2, '0');
    $('#final-kills').textContent = kills;
    $('#best-score').textContent = String(Math.round(best)).padStart(6, '0');
    $('#gameover-screen').classList.remove('hidden');
    $('#gameover-screen').classList.add('visible');
  },
  showSaves(mode, slots, handlers) {
    const saving = mode === 'save' || mode === 'checkpoint';
    this.hideScreens();
    $('#hud').classList.add('hidden');
    $('#pause-btn').classList.add('hidden');
    $('#save-btn').classList.add('hidden');
    $('#pause-label').classList.add('hidden');
    $('#save-screen-title').innerHTML = mode === 'checkpoint' ? 'MISIÓN <span>COMPLETADA</span>' : 'PARTIDAS <span>GUARDADAS</span>';
    $('#save-screen-copy').textContent = mode === 'checkpoint'
      ? 'Sector asegurado. Guarda el progreso antes de iniciar la siguiente misión.'
      : saving
        ? 'Elige una ranura. La incursión se reanudará al comienzo de este sector.'
        : 'Selecciona una partida para continuar la incursión.';
    const container = $('#save-slots');
    container.innerHTML = '';
    slots.forEach((record, index) => {
      const card = document.createElement('article');
      card.className = `save-slot${record ? '' : ' empty'}`;
      card.dataset.slot = index;
      const data = record?.data;
      const date = record ? new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(record.savedAt)) : '';
      card.innerHTML = `
        <small>RANURA 0${index + 1}</small>
        <h3>${record ? `SECTOR ${String(data.wave).padStart(2, '0')}` : 'ARCHIVO VACÍO'}</h3>
        ${record ? `<p>${Math.round(data.score || 0).toLocaleString('es-ES')} PUNTOS · ${data.kills || 0} BAJAS</p><p>${data.player?.upgrades?.length || 0} MEJORAS INSTALADAS</p><time>${date}</time>` : '<p>Disponible para una nueva incursión.</p>'}
        <button class="slot-action" ${!saving && !record ? 'disabled' : ''}>${saving ? (record ? 'SOBRESCRIBIR ↗' : 'GUARDAR AQUÍ ↗') : 'CARGAR PARTIDA ↗'}</button>
        ${record ? '<button class="slot-delete">ELIMINAR</button>' : ''}`;
      card.querySelector('.slot-action').addEventListener('click', () => handlers.action(index));
      card.querySelector('.slot-delete')?.addEventListener('click', event => { event.stopPropagation(); handlers.remove(index); });
      container.appendChild(card);
    });
    $('#save-screen').classList.remove('hidden');
    $('#save-screen').classList.add('visible');
  },
  updateHud(data) {
    $('#score').textContent = String(Math.round(data.score)).padStart(6, '0');
    $('#wave').textContent = String(data.wave).padStart(2, '0');
    $('#combo strong').textContent = `x${data.combo.toFixed(1)}`;
    $('#combo').classList.toggle('active', data.combo > 1.1);
    $('#health-bar').style.transform = `scaleX(${Math.max(0, data.health)})`;
    $('#health-value').textContent = Math.max(0, Math.ceil(data.healthValue));
    $('#energy-bar').style.transform = `scaleX(${Math.max(0, data.energy)})`;
    $('#energy-value').textContent = Math.ceil(data.energyValue);
    $('#dash-indicator i').style.transform = `scaleX(${Math.min(1, data.dash)})`;
    $('#dash-indicator').classList.toggle('ready', data.dash >= 1);
    $('#shield-indicator i').style.transform = `scaleX(${Math.max(0, data.energy)})`;
    $('#shield-indicator').classList.toggle('ready', data.energy > 0.08);
    $('#shield-indicator').classList.toggle('active', data.shield);
    $('#nova-indicator i').style.transform = `scaleX(${Math.min(1, data.nova)})`;
    $('#nova-indicator').classList.toggle('ready', data.nova >= 1);
  },
  setPaused(paused) {
    $('#pause-btn').textContent = paused ? '▶' : 'Ⅱ';
    if (paused) this.showPause();
    else this.showGame();
  },
  toast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.remove('show');
    void toast.offsetWidth;
    toast.classList.add('show');
  },
};

const saves = new SaveSystem();
const game = new SpaceWarsGame($('#game'), ui);
let settings = loadSettings();
let profile;
let activeSlot = null;
let saveScreenReturn = 'menu';
let optionsReturn = 'menu';

try {
  await saves.ready;
  profile = await saves.getProfile();
  if (!saves.remoteAvailable) ui.toast('MODO LOCAL // SINCRONIZACIÓN PENDIENTE');
} catch (error) {
  profile = { displayName: 'PILOTO', runs: 0, totalKills: 0, bosses: 0, totalScore: 0, bestScore: 0, bestSector: 0, bestCombo: 1 };
  ui.toast('BASE DE DATOS NO DISPONIBLE');
  console.error(error);
}

function applySettings() {
  game.applySettings(settings);
  document.body.dataset.hud = settings.hudMode;
  document.body.classList.toggle('reduced-motion', settings.reducedMotion);
  saveSettings(settings);
}

function syncSettingsForm() {
  const controls = {
    '#setting-volume': settings.masterVolume, '#setting-shake': settings.shake,
    '#setting-particles': settings.particles, '#setting-flashes': settings.flashes,
    '#setting-aim': settings.aimAssist, '#setting-hud': settings.hudMode,
    '#setting-autofire': settings.autoFire, '#setting-indicators': settings.offscreenIndicators,
    '#setting-motion': settings.reducedMotion,
  };
  Object.entries(controls).forEach(([selector, value]) => { const input = $(selector); if (input.type === 'checkbox') input.checked = value; else input.value = value; });
  $('#volume-output').value = `${Math.round(settings.masterVolume * 100)}%`;
  $('#shake-output').value = `${Math.round(settings.shake * 100)}%`;
  $('#particles-output').value = `${Math.round(settings.particles * 100)}%`;
  $('#flashes-output').value = `${Math.round(settings.flashes * 100)}%`;
  $('#aim-output').value = `${Math.round(settings.aimAssist * 100)}%`;
}

function readSettingsForm() {
  settings = {
    ...settings,
    masterVolume: Number($('#setting-volume').value), shake: Number($('#setting-shake').value),
    particles: Number($('#setting-particles').value), flashes: Number($('#setting-flashes').value),
    aimAssist: Number($('#setting-aim').value), hudMode: $('#setting-hud').value,
    autoFire: $('#setting-autofire').checked, offscreenIndicators: $('#setting-indicators').checked,
    reducedMotion: $('#setting-motion').checked,
  };
  syncSettingsForm();
  applySettings();
}

function openOptions(returnTo = 'menu') {
  optionsReturn = returnTo;
  game.modalOpen = returnTo === 'pause';
  syncSettingsForm();
  ui.showScreen('#options-screen');
}

function closeOptions() {
  readSettingsForm();
  game.modalOpen = false;
  if (optionsReturn === 'pause') ui.showPause();
  else ui.showMenu();
}

function updateProfile(partial = {}) {
  profile = { ...profile, ...partial };
  saves.saveProfile(profile).then(saved => { profile = saved; }).catch(error => {
    console.error(error);
    ui.toast('NO SE PUDO ACTUALIZAR EL PERFIL');
  });
}

function showHangar() {
  const latest = saves.load(saves.latestIndex())?.data;
  const player = latest?.player || {};
  $('#hangar-hull').textContent = Math.round(player.maxHealth || 100);
  $('#hangar-energy').textContent = Math.round(player.maxEnergy || 100);
  $('#hangar-cannons').textContent = String(player.projectiles || 2).padStart(2, '0');
  $('#hangar-damage').textContent = Math.round(player.damage || 18);
  $('#profile-runs').textContent = profile.runs;
  $('#profile-kills').textContent = profile.totalKills;
  $('#profile-bosses').textContent = profile.bosses;
  $('#profile-sector').textContent = profile.bestSector;
  ui.showScreen('#hangar-screen');
}

applySettings();

function refreshContinue() {
  const latest = saves.latestIndex();
  $('#continue-btn').classList.toggle('hidden', latest < 0);
  $('#saves-btn b').textContent = String(saves.list().filter(Boolean).length).padStart(2, '0');
}

async function loadSlot(index) {
  try {
    await saves.ready;
    const record = saves.load(index);
    if (!record || !game.loadSave(record.data)) {
      ui.toast('LA PARTIDA NO SE PUDO CARGAR');
      return false;
    }
    activeSlot = index;
    game.activeSaveSlot = index;
    game.modalOpen = false;
    ui.showGame();
    ui.toast(`PARTIDA 0${index + 1} CARGADA`);
    refreshContinue();
    return true;
  } catch (error) {
    console.error(error);
    ui.toast('ARCHIVO DE PARTIDAS NO DISPONIBLE');
    return false;
  }
}

function closeSaveScreen() {
  game.modalOpen = false;
  if (saveScreenReturn === 'checkpoint') {
    game.resumeFromCheckpoint();
  } else if (saveScreenReturn === 'pause') {
    ui.showPause();
  } else if (saveScreenReturn === 'game') {
    if (game.mode === 'paused') game.togglePause();
    ui.showGame();
  } else if (saveScreenReturn === 'new-run') {
    ui.showScreen('#new-run-screen');
  } else {
    ui.showMenu();
  }
  refreshContinue();
}

async function openSaveScreen(mode, returnTo = 'menu') {
  try {
    await saves.ready;
  } catch (error) {
    console.error(error);
    game.modalOpen = false;
    if (returnTo === 'checkpoint') game.resumeFromCheckpoint();
    else if (returnTo === 'pause') ui.showPause();
    else if (returnTo === 'game') {
      if (game.mode === 'paused') game.togglePause();
      ui.showGame();
    } else if (returnTo === 'new-run') ui.showScreen('#new-run-screen');
    else ui.showMenu();
    ui.toast(returnTo === 'checkpoint'
      ? 'GUARDADO NO DISPONIBLE // CONTINUANDO MISIÓN'
      : 'ARCHIVO DE PARTIDAS NO DISPONIBLE');
    return false;
  }
  saveScreenReturn = returnTo;
  game.modalOpen = true;
  $('#close-saves-btn').textContent = returnTo === 'checkpoint' ? 'CONTINUAR SIN GUARDAR →' : '← VOLVER';
  const render = () => ui.showSaves(mode, saves.list(), {
    async action(index) {
      if (mode !== 'load') {
        try {
          await saves.save(index, game.getSaveData());
          activeSlot = index;
          game.activeSaveSlot = index;
          closeSaveScreen();
          ui.toast(`${saves.remoteAvailable ? 'PARTIDA GUARDADA' : 'GUARDADO LOCAL // SINCRONIZACIÓN PENDIENTE'} // RANURA 0${index + 1}`);
        } catch (error) {
          console.error(error);
          ui.toast('ERROR AL GUARDAR LA PARTIDA');
        }
      } else {
        await loadSlot(index);
      }
    },
    async remove(index) {
      try {
        await saves.remove(index);
        if (activeSlot === index) { activeSlot = null; game.activeSaveSlot = null; }
        refreshContinue();
        render();
      } catch (error) {
        console.error(error);
        ui.toast('ERROR AL ELIMINAR LA PARTIDA');
      }
    },
  });
  render();
  return true;
}

game.onCheckpoint = async data => {
  if (activeSlot === null) return;
  try {
    await saves.save(activeSlot, data);
    refreshContinue();
    ui.toast(`AUTOGUARDADO // SECTOR ${String(data.wave).padStart(2, '0')}`);
  } catch (error) {
    console.error(error);
    ui.toast('ERROR DE AUTOGUARDADO');
  }
};

game.onMissionComplete = () => openSaveScreen('checkpoint', 'checkpoint');
game.onMissionReport = report => {
  updateProfile({
    totalKills: profile.totalKills + report.kills,
    bosses: profile.bosses + 1,
    bestSector: Math.max(profile.bestSector, report.sector),
    bestCombo: Math.max(profile.bestCombo, report.maxCombo),
  });
  ui.showMissionReport(report);
};

function startNewGame(options = {}) {
  activeSlot = null;
  game.activeSaveSlot = null;
  updateProfile({ runs: profile.runs + 1 });
  game.start(options);
}

function quickStart() {
  const difficulty = document.querySelector('input[name="difficulty"]:checked')?.value || 'pilot';
  const runMode = document.querySelector('input[name="run-mode"]:checked')?.value || 'campaign';
  startNewGame({ difficulty, runMode });
}

game.onStartRequest = quickStart;
game.onAutoFireToggle = enabled => {
  settings = { ...settings, autoFire: enabled };
  syncSettingsForm();
  applySettings();
  ui.toast(`DISPARO AUTOMÁTICO // ${enabled ? 'ACTIVO' : 'INACTIVO'}`);
};
game.onGameOver = async result => {
  try {
    const saved = await saves.submitRun(result);
    profile = { ...profile, bestScore: saved.bestScore, totalScore: profile.totalScore + result.score };
    $('#best-score').textContent = String(saved.bestScore).padStart(6, '0');
    if (saved.pending) ui.toast('RESULTADO LOCAL // SINCRONIZACIÓN PENDIENTE');
    return saved.bestScore;
  } catch (error) {
    console.error(error);
    ui.toast('RESULTADO PENDIENTE DE SINCRONIZAR');
    return Math.max(profile.bestScore || 0, result.score);
  }
};

async function openLeaderboard() {
  ui.showScreen('#leaderboard-screen');
  $('#pilot-name').value = profile.displayName || 'PILOTO';
  const body = $('#leaderboard-body');
  body.innerHTML = '<tr><td colspan="5">CARGANDO TELEMETRÍA…</td></tr>';
  try {
    const rows = await saves.leaderboard($('#leaderboard-mode').value, $('#leaderboard-difficulty').value);
    body.innerHTML = rows.length ? rows.map(row => `<tr><td>${String(row.rank).padStart(2, '0')}</td><td>${escapeHtml(row.displayName)}</td><td>${row.score.toLocaleString('es-ES')}</td><td>${String(row.sector).padStart(2, '0')}</td><td>${row.kills}</td></tr>`).join('')
      : '<tr><td colspan="5">AÚN NO HAY REGISTROS</td></tr>';
  } catch (error) {
    console.error(error);
    body.innerHTML = '<tr><td colspan="5">NO SE PUDO CARGAR EL RANKING</td></tr>';
  }
}

function escapeHtml(value) {
  const element = document.createElement('span');
  element.textContent = value;
  return element.innerHTML;
}

$('#start-btn').addEventListener('click', () => ui.showScreen('#new-run-screen'));
$('#launch-run-btn').addEventListener('click', quickStart);
$('#new-run-load-btn').addEventListener('click', () => openSaveScreen('load', 'new-run'));
$('#continue-btn').addEventListener('click', () => loadSlot(saves.latestIndex()));
$('#hangar-btn').addEventListener('click', showHangar);
$('#options-btn').addEventListener('click', () => openOptions('menu'));
$('#saves-btn').addEventListener('click', () => openSaveScreen('load', 'menu'));
$('#leaderboard-btn').addEventListener('click', openLeaderboard);
$('#leaderboard-mode').addEventListener('change', openLeaderboard);
$('#leaderboard-difficulty').addEventListener('change', openLeaderboard);
$('#save-pilot-name').addEventListener('click', async () => {
  try {
    profile = await saves.saveProfile({ ...profile, displayName: $('#pilot-name').value });
    $('#pilot-name').value = profile.displayName;
    ui.toast('IDENTIFICADOR DE PILOTO ACTUALIZADO');
    await openLeaderboard();
  } catch (error) {
    console.error(error);
    ui.toast('NO SE PUDO ACTUALIZAR EL PILOTO');
  }
});
$('#close-saves-btn').addEventListener('click', closeSaveScreen);
$('#restart-btn').addEventListener('click', () => {
  activeSlot = null;
  game.activeSaveSlot = null;
  game.start();
});
$('#pause-btn').addEventListener('click', () => game.togglePause());
$('#save-btn').addEventListener('click', () => {
  if (game.mode === 'playing') game.togglePause(true);
  openSaveScreen('save', 'game');
});

$('#resume-btn').addEventListener('click', () => game.togglePause());
$('#pause-save-btn').addEventListener('click', () => openSaveScreen('save', 'pause'));
$('#pause-load-btn').addEventListener('click', () => openSaveScreen('load', 'pause'));
$('#pause-options-btn').addEventListener('click', () => openOptions('pause'));
$('#restart-sector-btn').addEventListener('click', () => {
  const snapshot = game.getSaveData();
  game.loadSave(snapshot);
  ui.toast(`SECTOR ${String(game.wave).padStart(2, '0')} REINICIADO`);
});
$('#abandon-btn').addEventListener('click', () => { game.modalOpen = true; ui.showScreen('#confirm-screen'); });
$('#cancel-abandon-btn').addEventListener('click', () => { game.modalOpen = false; ui.showPause(); });
$('#confirm-abandon-btn').addEventListener('click', () => {
  game.mode = 'menu'; game.paused = false; game.modalOpen = false; game.pointer.down = false; game.keys.clear();
  ui.showMenu(); refreshContinue();
});
$('#continue-report-btn').addEventListener('click', () => game.continueAfterMissionReport());
$('#close-options-btn').addEventListener('click', closeOptions);
document.querySelectorAll('[data-back-menu]').forEach(button => button.addEventListener('click', () => ui.showMenu()));
document.querySelectorAll('#options-screen input, #options-screen select').forEach(input => input.addEventListener('input', readSettingsForm));

window.addEventListener('keydown', event => {
  const visibleScreen = document.querySelector('.screen.visible:not(.hidden)');
  if (!visibleScreen) return;
  if (event.key === 'Escape') {
    if (visibleScreen.id === 'pause-screen') game.togglePause();
    else if (visibleScreen.id === 'options-screen') closeOptions();
    else if (visibleScreen.id === 'save-screen') closeSaveScreen();
    else if (visibleScreen.id === 'confirm-screen') { game.modalOpen = false; ui.showPause(); }
    else if (!['start-screen', 'report-screen', 'upgrade-screen'].includes(visibleScreen.id)) ui.showMenu();
    return;
  }
  if (!['ArrowDown', 'ArrowUp'].includes(event.key) || visibleScreen.id === 'start-screen') return;
  const focusable = [...visibleScreen.querySelectorAll('button:not(:disabled), input:not([type="range"]), select')].filter(element => element.offsetParent !== null);
  if (!focusable.length) return;
  event.preventDefault();
  const current = focusable.indexOf(document.activeElement);
  const direction = event.key === 'ArrowDown' ? 1 : -1;
  focusable[(current + direction + focusable.length) % focusable.length].focus();
});

$('#best-score').textContent = String(Number(profile.bestScore || 0)).padStart(6, '0');
refreshContinue();

window.render_game_to_text = () => game.textState();
window.advanceTime = ms => game.advanceTime(ms);
window.__spacewars = game;
window.__spacewarsSaves = saves;
