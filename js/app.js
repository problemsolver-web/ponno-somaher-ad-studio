import { MODE_DEFINITIONS } from './config.js';
import { getApiKey, setApiKey } from './api.js';
import { getMonthlySpend, getMonthlyLimit, setMonthlyLimit, resetMonthlySpend, getQuality, setQuality } from './budget.js';
import { getMemoryData, clearMemory } from './memory.js';
import { showToast, formatCurrency } from './utils.js';
import { render as renderPost } from './modes/post.js';
import { render as renderFbi } from './modes/fbi.js';
import { render as renderSpecial } from './modes/special.js';
import { render as renderBeforeAfter } from './modes/beforeafter.js';
import { render as renderVideo } from './modes/video.js';
import { render as renderTestimonial } from './modes/testimonial.js';
import { render as renderCalendar } from './modes/calendar.js';
import { render as renderAnalytics } from './modes/analytics.js';
import { render as renderCompetitor } from './modes/competitor.js';
import { render as renderQuickAd } from './modes/quickad.js';

const modeRenderers = {
  post: renderPost, fbi: renderFbi, special: renderSpecial,
  beforeafter: renderBeforeAfter, video: renderVideo, testimonial: renderTestimonial,
  calendar: renderCalendar, analytics: renderAnalytics, competitor: renderCompetitor
};

export function navigateTo(view) {
  window.location.hash = view;
}

function updateBudgetDisplay() {
  const el = document.querySelector('.budget-amount');
  if (el) {
    const spend = getMonthlySpend();
    el.textContent = formatCurrency(spend.usd);
  }
}

function renderHeader() {
  return `<header class="header">
    <div class="header-left">
      <img src="assets/logo.svg" alt="PS" class="header-logo">
      <span class="header-title">PONNO SOMAHER</span>
    </div>
    <div class="header-right">
      <div class="budget-display">Budget: <span class="amount budget-amount">${formatCurrency(getMonthlySpend().usd)}</span></div>
      <button class="settings-btn" id="settings-btn" title="Settings">\u2699</button>
    </div>
  </header>`;
}

function renderDashboard() {
  const cards = MODE_DEFINITIONS.map(mode => `
    <div class="mode-card" data-mode="${mode.id}">
      <div class="mode-card-icon">${mode.icon}</div>
      <div class="mode-card-name">${mode.name}</div>
      <div class="mode-card-desc">${mode.description}</div>
    </div>
  `).join('');
  return `<div class="quick-ad-section"><h2>Create an Ad</h2><p>Drop a product photo, enter the price — get a professional ad instantly</p><div id="quick-ad-container"></div></div><div class="dashboard-title"><h2>Advanced Modes</h2><p>Or choose a specific mode below</p></div><div class="mode-grid">${cards}</div>`;
}

function renderModeView(modeId) {
  const mode = MODE_DEFINITIONS.find(m => m.id === modeId);
  if (!mode) return '<p>Mode not found</p>';
  return `<div class="mode-view active">
    <div class="mode-header">
      <button class="back-btn" id="back-btn">\u2190</button>
      <h2 class="mode-title">${mode.icon} ${mode.name}</h2>
    </div>
    <div id="mode-content" class="glass-card"></div>
  </div>`;
}

function renderSetup() {
  return `<div class="setup-container"><div class="setup-card">
    <h2>Welcome to Ponno Somaher Ad Studio</h2>
    <p>Enter your OpenAI API key to get started</p>
    <div class="form-group">
      <label>OpenAI API Key</label>
      <input type="password" class="form-input" id="setup-key" placeholder="sk-...">
    </div>
    <button class="btn btn-primary" id="setup-save" style="width:100%">Save & Continue</button>
  </div></div>`;
}

function renderSettingsModal() {
  const quality = getQuality();
  const limit = getMonthlyLimit();
  const key = getApiKey();
  const maskedKey = key ? key.slice(0, 7) + '...' + key.slice(-4) : '';
  return `<div class="modal-overlay" id="settings-modal">
    <div class="modal">
      <div class="modal-header"><h2>Settings</h2><button class="modal-close" id="modal-close">\u2715</button></div>
      <div class="form-group">
        <label>OpenAI API Key</label>
        <input type="password" class="form-input" id="settings-key" value="${maskedKey}" placeholder="sk-...">
      </div>
      <div class="form-group">
        <label>Monthly Budget Limit (USD)</label>
        <input type="number" class="form-input" id="settings-limit" value="${limit}" min="1" step="1">
      </div>
      <div class="form-group">
        <label>Default Image Quality</label>
        <select class="form-select" id="settings-quality">
          <option value="low" ${quality === 'low' ? 'selected' : ''}>Low ($0.011/image)</option>
          <option value="medium" ${quality === 'medium' ? 'selected' : ''}>Medium ($0.042/image)</option>
          <option value="high" ${quality === 'high' ? 'selected' : ''}>High ($0.167/image)</option>
        </select>
      </div>
      <div class="form-group">
        <button class="btn btn-secondary btn-sm" id="settings-reset-spend">Reset Monthly Spending</button>
      </div>
      <div class="form-group">
        <label>Learning Log</label>
        <div class="learning-log" id="learning-log-content"></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" id="settings-cancel">Cancel</button>
        <button class="btn btn-primary" id="settings-save">Save</button>
      </div>
    </div>
  </div>`;
}

function populateLearningLog() {
  const el = document.getElementById('learning-log-content');
  if (!el) return;
  const data = getMemoryData();
  if (data.learnings.length === 0) {
    el.innerHTML = '<p class="text-muted">No learnings recorded yet.</p>';
    return;
  }
  el.innerHTML = data.learnings.slice(-20).reverse().map(l =>
    `<div class="learning-item"><div class="learning-date">${new Date(l.date).toLocaleDateString()}</div><div>${l.insight}</div><div class="text-muted">Action: ${l.action}</div></div>`
  ).join('');
}

function bindSettingsEvents() {
  document.getElementById('settings-btn')?.addEventListener('click', () => {
    document.getElementById('settings-modal')?.classList.add('active');
    populateLearningLog();
  });
  document.getElementById('modal-close')?.addEventListener('click', closeSettings);
  document.getElementById('settings-cancel')?.addEventListener('click', closeSettings);
  document.getElementById('settings-save')?.addEventListener('click', saveSettings);
  document.getElementById('settings-reset-spend')?.addEventListener('click', () => {
    resetMonthlySpend();
    updateBudgetDisplay();
    showToast('Monthly spending reset', 'success');
  });
  document.getElementById('settings-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'settings-modal') closeSettings();
  });
}

function closeSettings() {
  document.getElementById('settings-modal')?.classList.remove('active');
}

function saveSettings() {
  const keyInput = document.getElementById('settings-key');
  const limitInput = document.getElementById('settings-limit');
  const qualityInput = document.getElementById('settings-quality');
  if (keyInput && keyInput.value && !keyInput.value.includes('...')) {
    setApiKey(keyInput.value);
  }
  if (limitInput) setMonthlyLimit(parseFloat(limitInput.value));
  if (qualityInput) setQuality(qualityInput.value);
  closeSettings();
  updateBudgetDisplay();
  showToast('Settings saved', 'success');
}

function route() {
  const hash = window.location.hash.slice(1) || '';
  const content = document.getElementById('content');
  if (!content) return;

  if (!getApiKey()) {
    content.innerHTML = renderSetup();
    document.getElementById('setup-save')?.addEventListener('click', () => {
      const key = document.getElementById('setup-key')?.value;
      if (key && key.trim()) {
        setApiKey(key.trim());
        showToast('API key saved!', 'success');
        navigateTo('dashboard');
      } else {
        showToast('Please enter a valid API key', 'error');
      }
    });
    return;
  }

  if (hash.startsWith('mode-')) {
    const modeId = hash.replace('mode-', '');
    content.innerHTML = renderModeView(modeId);
    document.getElementById('back-btn')?.addEventListener('click', () => navigateTo('dashboard'));
    const modeContent = document.getElementById('mode-content');
    if (modeContent && modeRenderers[modeId]) {
      modeRenderers[modeId](modeContent);
    }
  } else {
    content.innerHTML = renderDashboard();
    const quickAdContainer = document.getElementById('quick-ad-container');
    if (quickAdContainer) {
      renderQuickAd(quickAdContainer);
    }
    document.querySelectorAll('.mode-card').forEach(card => {
      card.addEventListener('click', () => {
        const modeId = card.dataset.mode;
        navigateTo(`mode-${modeId}`);
      });
    });
  }
  updateBudgetDisplay();
}

function init() {
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML = renderHeader() + '<main id="content" class="main-content"></main>' + renderSettingsModal();
  bindSettingsEvents();
  route();
  window.addEventListener('hashchange', route);
}

document.addEventListener('DOMContentLoaded', init);
