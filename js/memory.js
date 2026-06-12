const LS_KEY = 'ps_memory';

function getDefaultMemory() {
  return {
    learnings: [],
    bestFormats: [],
    bestTimes: [],
    bestProducts: [],
    worstPerformers: [],
    lastUpdated: null
  };
}

function getMemoryRaw() {
  try {
    const data = JSON.parse(localStorage.getItem(LS_KEY));
    if (data && typeof data === 'object') {
      return { ...getDefaultMemory(), ...data };
    }
  } catch (e) {
    // ignore parse errors
  }
  return getDefaultMemory();
}

function saveMemory(data) {
  data.lastUpdated = new Date().toISOString();
  localStorage.setItem(LS_KEY, JSON.stringify(data));
}

export function saveLearning(insight, action) {
  const data = getMemoryRaw();
  data.learnings.push({
    date: new Date().toISOString(),
    insight,
    action
  });
  saveMemory(data);
}

export function getLearnings() {
  const data = getMemoryRaw();
  return data.learnings || [];
}

export function updateBestFormats(formats) {
  const data = getMemoryRaw();
  data.bestFormats = Array.isArray(formats) ? formats : [formats];
  saveMemory(data);
}

export function updateBestTimes(times) {
  const data = getMemoryRaw();
  data.bestTimes = Array.isArray(times) ? times : [times];
  saveMemory(data);
}

export function updateBestProducts(products) {
  const data = getMemoryRaw();
  data.bestProducts = Array.isArray(products) ? products : [products];
  saveMemory(data);
}

export function updateWorstPerformers(items) {
  const data = getMemoryRaw();
  data.worstPerformers = Array.isArray(items) ? items : [items];
  saveMemory(data);
}

export function getMemoryContext() {
  const data = getMemoryRaw();
  let context = '';

  if (data.learnings.length > 0) {
    context += '\n## PREVIOUS LEARNINGS:\n';
    data.learnings.slice(-10).forEach(l => {
      context += `- [${l.date.slice(0, 10)}] ${l.insight} -> Action: ${l.action}\n`;
    });
  }

  if (data.bestFormats.length > 0) {
    context += `\n## BEST PERFORMING FORMATS: ${data.bestFormats.join(', ')}\n`;
  }

  if (data.bestTimes.length > 0) {
    context += `\n## BEST POSTING TIMES: ${data.bestTimes.join(', ')}\n`;
  }

  if (data.bestProducts.length > 0) {
    context += `\n## TOP PRODUCTS: ${data.bestProducts.join(', ')}\n`;
  }

  if (data.worstPerformers.length > 0) {
    context += `\n## AVOID/IMPROVE: ${data.worstPerformers.join(', ')}\n`;
  }

  return context;
}

export function clearMemory() {
  localStorage.setItem(LS_KEY, JSON.stringify(getDefaultMemory()));
}

export function getMemoryData() {
  return getMemoryRaw();
}
