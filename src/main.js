import './style.css';
import { SpaceWarsGame } from './game.js';
import { SaveSystem } from './save-system.js';

const $ = selector => document.querySelector(selector);
const screens = ['#start-screen', '#upgrade-screen', '#gameover-screen', '#save-screen'];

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
      const date = record ? new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'short' }).format(record.savedAt) : '';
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
    $('#pause-label').classList.toggle('hidden', !paused);
    $('#pause-btn').textContent = paused ? '▶' : 'Ⅱ';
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
let activeSlot = null;
let saveScreenReturn = 'menu';

function refreshContinue() {
  const latest = saves.latestIndex();
  $('#continue-btn').classList.toggle('hidden', latest < 0);
  $('#saves-btn b').textContent = String(saves.list().filter(Boolean).length).padStart(2, '0');
}

function loadSlot(index) {
  const record = saves.load(index);
  if (!record || !game.loadSave(record.data)) return;
  activeSlot = index;
  game.activeSaveSlot = index;
  game.modalOpen = false;
  ui.showGame();
  ui.toast(`PARTIDA 0${index + 1} CARGADA`);
  refreshContinue();
}

function closeSaveScreen() {
  game.modalOpen = false;
  if (saveScreenReturn === 'checkpoint') {
    game.resumeFromCheckpoint();
  } else if (saveScreenReturn === 'game') {
    if (game.mode === 'paused') game.togglePause();
    ui.showGame();
  } else {
    ui.showMenu();
  }
  refreshContinue();
}

function openSaveScreen(mode, returnTo = 'menu') {
  saveScreenReturn = returnTo;
  game.modalOpen = true;
  $('#close-saves-btn').textContent = returnTo === 'checkpoint' ? 'CONTINUAR SIN GUARDAR →' : '← VOLVER';
  const render = () => ui.showSaves(mode, saves.list(), {
    action(index) {
      if (mode !== 'load') {
        saves.save(index, game.getSaveData());
        activeSlot = index;
        game.activeSaveSlot = index;
        closeSaveScreen();
        ui.toast(`PARTIDA GUARDADA // RANURA 0${index + 1}`);
      } else {
        loadSlot(index);
      }
    },
    remove(index) {
      saves.remove(index);
      if (activeSlot === index) { activeSlot = null; game.activeSaveSlot = null; }
      refreshContinue();
      render();
    },
  });
  render();
}

game.onCheckpoint = data => {
  if (activeSlot === null) return;
  saves.save(activeSlot, data);
  refreshContinue();
  ui.toast(`AUTOGUARDADO // SECTOR ${String(data.wave).padStart(2, '0')}`);
};

game.onMissionComplete = () => openSaveScreen('checkpoint', 'checkpoint');

function startNewGame() {
  activeSlot = null;
  game.activeSaveSlot = null;
  game.start();
}

game.onStartRequest = startNewGame;

$('#start-btn').addEventListener('click', startNewGame);
$('#continue-btn').addEventListener('click', () => loadSlot(saves.latestIndex()));
$('#saves-btn').addEventListener('click', () => openSaveScreen('load', 'menu'));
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

$('#best-score').textContent = String(Number(localStorage.getItem('spacewars-best') || 0)).padStart(6, '0');
refreshContinue();

window.render_game_to_text = () => game.textState();
window.advanceTime = ms => game.advanceTime(ms);
window.__spacewars = game;
window.__spacewarsSaves = saves;
