import { PRICING } from './config.js';

const LS_KEY = 'ps_budget';
const QUALITY_KEY = 'ps_quality';

function getBudgetData() {
  try {
    const data = JSON.parse(localStorage.getItem(LS_KEY));
    if (data && data.entries) {
      return data;
    }
  } catch (e) {
    // ignore parse errors
  }
  return { entries: [], monthlyLimit: 10, lastReset: new Date().toISOString().slice(0, 7) };
}

function saveBudgetData(data) {
  localStorage.setItem(LS_KEY, JSON.stringify(data));
}

function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

function checkAndResetMonth(data) {
  const currentMonth = getCurrentMonth();
  if (data.lastReset !== currentMonth) {
    data.entries = data.entries.filter(e => e.date && e.date.startsWith(currentMonth));
    data.lastReset = currentMonth;
    saveBudgetData(data);
  }
  return data;
}

export function trackCost(type, details = {}) {
  const data = checkAndResetMonth(getBudgetData());

  let cost = 0;
  switch (type) {
    case 'text':
      cost = PRICING.gpt4oText;
      break;
    case 'vision':
      cost = PRICING.gpt4oText;
      break;
    case 'image_gpt': {
      const quality = details.quality || 'medium';
      cost = PRICING.gptImage1[quality] || PRICING.gptImage1.medium;
      break;
    }
    case 'image_dalle': {
      const size = details.size || '1024x1024';
      const dalleQuality = details.quality || 'standard';
      if (dalleQuality === 'hd') {
        cost = PRICING.dalle3.hd;
      } else if (size.includes('1792') || size.includes('1536')) {
        cost = PRICING.dalle3.standard1792;
      } else {
        cost = PRICING.dalle3.standard1024;
      }
      break;
    }
    default:
      cost = 0;
  }

  data.entries.push({
    type,
    cost,
    details,
    date: new Date().toISOString()
  });

  saveBudgetData(data);
  return cost;
}

export function getMonthlySpend() {
  const data = checkAndResetMonth(getBudgetData());
  const currentMonth = getCurrentMonth();
  const monthEntries = data.entries.filter(e => e.date && e.date.startsWith(currentMonth));
  const usd = monthEntries.reduce((sum, e) => sum + (e.cost || 0), 0);
  return {
    usd: Math.round(usd * 1000) / 1000,
    bdt: Math.round(usd * PRICING.exchangeRate * 100) / 100
  };
}

export function getMonthlyLimit() {
  const data = getBudgetData();
  return data.monthlyLimit || 10;
}

export function setMonthlyLimit(usd) {
  const data = getBudgetData();
  data.monthlyLimit = parseFloat(usd) || 10;
  saveBudgetData(data);
}

export function isOverBudget() {
  const spend = getMonthlySpend();
  const limit = getMonthlyLimit();
  return spend.usd >= limit;
}

export function isNearBudget() {
  const spend = getMonthlySpend();
  const limit = getMonthlyLimit();
  return spend.usd >= limit * 0.8;
}

export function resetMonthlySpend() {
  const data = getBudgetData();
  data.entries = [];
  data.lastReset = getCurrentMonth();
  saveBudgetData(data);
}

export function getSpendHistory() {
  const data = getBudgetData();
  return data.entries || [];
}

export function getQuality() {
  return localStorage.getItem(QUALITY_KEY) || 'medium';
}

export function setQuality(level) {
  const valid = ['low', 'medium', 'high'];
  if (valid.includes(level)) {
    localStorage.setItem(QUALITY_KEY, level);
  }
}
