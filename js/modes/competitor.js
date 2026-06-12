import { SYSTEM_PROMPT } from '../config.js';
import { generateText } from '../api.js';
import { trackCost, isOverBudget } from '../budget.js';
import { getMemoryContext } from '../memory.js';
import { showToast, markdownToHTML, copyToClipboard, downloadText } from '../utils.js';

export function render(container) {
  container.innerHTML = `
    <h3>Competitor Analysis</h3>
    <p class="text-muted mb-2">Rival analysis with positioning maps and counter-move strategies</p>
    <div class="form-group"><label>Competitor Name(s)</label>
      <input type="text" class="form-input" id="comp-names" placeholder="e.g., GlowUp BD, BeautyBox, Skin Solution">
    </div>
    <div class="form-group"><label>Competitor Details</label>
      <textarea class="form-textarea" id="comp-details" placeholder="What you know about their content, pricing, audience, posting frequency, engagement..." style="min-height:120px"></textarea>
    </div>
    <div class="form-group"><label>Your Strengths</label>
      <textarea class="form-textarea" id="comp-strengths" placeholder="What makes Ponno Somaher unique? Your advantages..."></textarea>
    </div>
    <div class="form-group"><label>Focus Area</label>
      <select class="form-select" id="comp-focus">
        <option value="content">Content Strategy</option>
        <option value="pricing">Pricing & Offers</option>
        <option value="engagement">Engagement & Community</option>
        <option value="branding">Brand Positioning</option>
        <option value="all">Full Analysis</option>
      </select>
    </div>
    <button class="btn btn-primary" id="comp-generate">Analyze Competitors</button>
    <div id="comp-results" class="results-container"></div>
  `;

  const generateBtn = document.getElementById('comp-generate');
  generateBtn.addEventListener('click', async () => {
    if (isOverBudget()) { showToast('Monthly budget exceeded!', 'warning'); return; }
    const names = document.getElementById('comp-names').value;
    const details = document.getElementById('comp-details').value;
    const strengths = document.getElementById('comp-strengths').value;
    const focus = document.getElementById('comp-focus').value;
    if (!names) { showToast('Please enter competitor name(s)', 'error'); return; }

    const results = document.getElementById('comp-results');
    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Analyzing competitors...</p></div></div>';

    try {
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + getMemoryContext() },
        { role: 'user', content: `COMPETITOR ANALYSIS for Ponno Somaher vs: ${names}\n\nCompetitor Details: ${details || 'Research needed'}\nOur Strengths: ${strengths || 'Premium products, PS branding, wide variety'}\nFocus: ${focus}\n\nDeliver: Competitor profile breakdown, competitive positioning map, differentiation strategy, counter-move content plan, quick wins, content comparison table, steal-worthy ideas (adapt not copy), mistakes to avoid, calendar adjustments.` }
      ];
      const analysis = await generateText(messages);
      trackCost('text', { mode: 'competitor' });

      results.innerHTML = `<div class="result-item"><div class="result-text">${markdownToHTML(analysis)}</div><div class="result-actions"><button class="btn btn-sm btn-secondary" id="comp-copy">Copy Analysis</button><button class="btn btn-sm btn-secondary" id="comp-dl">Download</button></div></div>`;
      document.getElementById('comp-copy')?.addEventListener('click', () => copyToClipboard(analysis));
      document.getElementById('comp-dl')?.addEventListener('click', () => downloadText(analysis, 'ponno-somaher-competitor-analysis.txt'));
    } catch (err) { results.innerHTML = ''; showToast(err.message, 'error'); } finally { generateBtn.disabled = false; }
  });
}
