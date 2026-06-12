import { SYSTEM_PROMPT } from '../config.js';
import { generateText } from '../api.js';
import { trackCost, isOverBudget } from '../budget.js';
import { getMemoryContext } from '../memory.js';
import { showToast, markdownToHTML, copyToClipboard, downloadText } from '../utils.js';

export function render(container) {
  container.innerHTML = `
    <h3>Content Calendar</h3>
    <p class="text-muted mb-2">Monthly content strategy with daily plans and optimal posting times</p>
    <div class="form-group"><label>Month</label>
      <select class="form-select" id="cal-month">
        <option value="January">January</option><option value="February">February</option>
        <option value="March">March</option><option value="April">April</option>
        <option value="May">May</option><option value="June">June</option>
        <option value="July">July</option><option value="August">August</option>
        <option value="September">September</option><option value="October">October</option>
        <option value="November">November</option><option value="December">December</option>
      </select>
    </div>
    <div class="form-group"><label>Year</label><input type="number" class="form-input" id="cal-year" value="${new Date().getFullYear()}"></div>
    <div class="form-group"><label>Product Focus (optional)</label><textarea class="form-textarea" id="cal-products" placeholder="List products you want to feature this month..."></textarea></div>
    <div class="form-group"><label>Special Dates / Events</label><textarea class="form-textarea" id="cal-events" placeholder="e.g., Eid on 10th, Flash sale on 15th..."></textarea></div>
    <div class="form-group"><label>Goals</label>
      <select class="form-select" id="cal-goals">
        <option value="engagement">Increase Engagement</option>
        <option value="sales">Drive Sales</option>
        <option value="awareness">Brand Awareness</option>
        <option value="launches">Product Launches</option>
        <option value="community">Build Community</option>
        <option value="custom">Custom</option>
      </select>
    </div>
    <div class="form-group" id="cal-custom-goal-wrapper" style="display:none"><label>Custom Goal</label><input type="text" class="form-input" id="cal-custom-goal" placeholder="Describe your custom goal..."></div>
    <div class="form-group"><label>Posting Frequency</label>
      <select class="form-select" id="cal-frequency">
        <option value="1x daily">1x daily</option>
        <option value="2x daily">2x daily</option>
        <option value="3-4x weekly">3-4x weekly</option>
        <option value="1x daily + stories">1x daily + stories</option>
      </select>
    </div>
    <div class="form-group"><label>Monthly Budget for Ads (optional)</label><input type="text" class="form-input" id="cal-adbudget" placeholder="e.g., 5000 Tk"></div>
    <button class="btn btn-primary" id="cal-generate">Generate Calendar</button>
    <div id="cal-results" class="results-container"></div>
  `;

  // Set current month as default
  const now = new Date();
  const monthSelect = document.getElementById('cal-month');
  if (monthSelect) monthSelect.selectedIndex = now.getMonth();

  // Show/hide custom goal input
  document.getElementById('cal-goals').addEventListener('change', (e) => {
    const wrapper = document.getElementById('cal-custom-goal-wrapper');
    wrapper.style.display = e.target.value === 'custom' ? 'block' : 'none';
  });

  const generateBtn = document.getElementById('cal-generate');
  generateBtn.addEventListener('click', async () => {
    if (isOverBudget()) { showToast('Monthly budget exceeded!', 'warning'); return; }
    const month = document.getElementById('cal-month').value;
    const year = document.getElementById('cal-year').value;
    const products = document.getElementById('cal-products').value;
    const events = document.getElementById('cal-events').value;
    const goalsSelect = document.getElementById('cal-goals').value;
    const customGoal = document.getElementById('cal-custom-goal').value;
    const goals = goalsSelect === 'custom' ? customGoal : goalsSelect;
    const frequency = document.getElementById('cal-frequency').value;
    const adBudget = document.getElementById('cal-adbudget').value;

    const results = document.getElementById('cal-results');
    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Planning content calendar...</p></div></div>';

    try {
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + getMemoryContext() },
        { role: 'user', content: `Create a CONTENT CALENDAR for ${month} ${year} for Ponno Somaher.\n\nProducts to feature: ${products || 'General cosmetics mix'}\nSpecial dates: ${events || 'None specified'}\nGoals: ${goals || 'Not specified'}\nPosting frequency: ${frequency}\nAd budget: ${adBudget || 'Not specified'}\n\nDeliver: Monthly overview table (day-by-day), content mix %, weekly detailed plans, key dates, engagement tactics, monthly theme, caption templates, hashtag rotation (5 sets), optimal posting times (Bangladesh-specific), repurposing plan.\nWeekly pattern: Mon=Product, Tue=Educational, Wed=Video, Thu=Review, Fri=Offer, Sat=Before/After, Sun=Engagement` }
      ];
      const calendar = await generateText(messages);
      trackCost('text', { mode: 'calendar' });

      results.innerHTML = `<div class="result-item"><div class="result-text">${markdownToHTML(calendar)}</div><div class="result-actions"><button class="btn btn-sm btn-secondary" id="cal-copy">Copy Calendar</button><button class="btn btn-sm btn-secondary" id="cal-dl">Download</button></div></div>`;
      document.getElementById('cal-copy')?.addEventListener('click', () => copyToClipboard(calendar));
      document.getElementById('cal-dl')?.addEventListener('click', () => downloadText(calendar, `ponno-somaher-calendar-${month.toLowerCase()}-${year}.txt`));
    } catch (err) { results.innerHTML = ''; showToast(err.message, 'error'); } finally { generateBtn.disabled = false; }
  });
}
