import { SYSTEM_PROMPT } from '../config.js';
import { generateText } from '../api.js';
import { trackCost, isOverBudget } from '../budget.js';
import { getMemoryContext, saveLearning, updateBestFormats, updateBestTimes, updateBestProducts, updateWorstPerformers } from '../memory.js';
import { showToast, markdownToHTML, copyToClipboard, downloadText } from '../utils.js';

export function render(container) {
  container.innerHTML = `
    <h3>Analytics & Performance</h3>
    <p class="text-muted mb-2">Performance feedback loop with optimization recommendations</p>
    <div class="form-group"><label>Performance Data</label>
      <textarea class="form-textarea" id="analytics-data" placeholder="Paste your engagement metrics, reach, impressions, saves, shares, comments, likes for recent posts..." style="min-height:150px"></textarea>
    </div>
    <div class="form-group"><label>Top Performers (posts that did well)</label>
      <textarea class="form-textarea" id="analytics-top" placeholder="Which posts got the most engagement? Describe them briefly..."></textarea>
    </div>
    <div class="form-group"><label>Bottom Performers (posts that flopped)</label>
      <textarea class="form-textarea" id="analytics-bottom" placeholder="Which posts got the least engagement?"></textarea>
    </div>
    <div class="form-group"><label>Time Period</label>
      <select class="form-select" id="analytics-period">
        <option value="week">Last Week</option>
        <option value="month" selected>Last Month</option>
        <option value="quarter">Last Quarter</option>
      </select>
    </div>
    <button class="btn btn-primary" id="analytics-generate">Analyze Performance</button>
    <div id="analytics-results" class="results-container"></div>
  `;

  const generateBtn = document.getElementById('analytics-generate');
  generateBtn.addEventListener('click', async () => {
    if (isOverBudget()) { showToast('Monthly budget exceeded!', 'warning'); return; }
    const data = document.getElementById('analytics-data').value;
    const top = document.getElementById('analytics-top').value;
    const bottom = document.getElementById('analytics-bottom').value;
    const period = document.getElementById('analytics-period').value;
    if (!data) { showToast('Please enter your performance data', 'error'); return; }

    const results = document.getElementById('analytics-results');
    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Analyzing performance...</p></div></div>';

    try {
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + getMemoryContext() },
        { role: 'user', content: `ANALYTICS analysis for Ponno Somaher (${period}):\n\nPerformance Data:\n${data}\n\nTop Performers: ${top || 'Not specified'}\nBottom Performers: ${bottom || 'Not specified'}\n\nDeliver: Performance analysis report (top/bottom with WHY), pattern recognition, optimization recommendations (immediate + monthly), updated content formula, predictive suggestions, scorecard, adaptive system learning log.\n\nAlso output a JSON block at the end tagged with [LEARNINGS] containing:\n{"insight": "key finding", "action": "recommended action", "bestFormats": [], "bestTimes": [], "bestProducts": [], "worstPerformers": []}` }
      ];
      const analysis = await generateText(messages);
      trackCost('text', { mode: 'analytics' });

      // Try to extract learnings JSON
      const jsonMatch = analysis.match(/\[LEARNINGS\]\s*```?json?\s*(\{[\s\S]*?\})\s*```?/);
      if (jsonMatch) {
        try {
          const learnings = JSON.parse(jsonMatch[1]);
          if (learnings.insight) saveLearning(learnings.insight, learnings.action || 'Review and apply');
          if (learnings.bestFormats?.length) updateBestFormats(learnings.bestFormats);
          if (learnings.bestTimes?.length) updateBestTimes(learnings.bestTimes);
          if (learnings.bestProducts?.length) updateBestProducts(learnings.bestProducts);
          if (learnings.worstPerformers?.length) updateWorstPerformers(learnings.worstPerformers);
          showToast('Learnings saved to memory!', 'success');
        } catch (e) { /* ignore JSON parse errors */ }
      }

      results.innerHTML = `<div class="result-item"><div class="result-text">${markdownToHTML(analysis)}</div><div class="result-actions"><button class="btn btn-sm btn-secondary" id="analytics-copy">Copy Report</button><button class="btn btn-sm btn-secondary" id="analytics-dl">Download</button></div></div>`;
      document.getElementById('analytics-copy')?.addEventListener('click', () => copyToClipboard(analysis));
      document.getElementById('analytics-dl')?.addEventListener('click', () => downloadText(analysis, 'ponno-somaher-analytics-report.txt'));
    } catch (err) { results.innerHTML = ''; showToast(err.message, 'error'); } finally { generateBtn.disabled = false; }
  });
}
