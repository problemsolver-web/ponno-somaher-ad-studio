import { SYSTEM_PROMPT, IMAGE_SIZES } from '../config.js';
import { generateText, analyzeImage, generateImage } from '../api.js';
import { trackCost, getQuality, isOverBudget } from '../budget.js';
import { getMemoryContext } from '../memory.js';
import { createImageUpload, showToast, markdownToHTML, downloadImage, copyToClipboard } from '../utils.js';

export function render(container) {
  container.innerHTML = `
    <h3>Special / Sale Campaign</h3>
    <p class="text-muted mb-2">Create seasonal promotions and discount campaigns</p>
    <div class="form-group"><label>Occasion</label>
      <select class="form-select" id="special-occasion">
        <option value="eid">Eid (Gold/Green/Lanterns)</option>
        <option value="ramadan">Ramadan Offer (Gold/Deep Green/Crescent)</option>
        <option value="clearance">Stock Clearance (Red/Black/Urgent)</option>
        <option value="flash">Flash Sale (Electric Blue/Orange/Lightning)</option>
        <option value="valentine">Valentine (Pink/Hearts)</option>
        <option value="newyear">New Year (Black/Gold/Sparkle)</option>
        <option value="summer">Summer (Yellow/Coral/Fresh)</option>
        <option value="discount">General Discount</option>
      </select>
    </div>
    <div class="form-group"><label>Product Image</label><div id="special-upload"></div></div>
    <div class="form-group"><label>Original Price (Tk)</label><input type="text" class="form-input" id="special-original" placeholder="e.g., 1500"></div>
    <div class="form-group"><label>Sale Price (Tk)</label><input type="text" class="form-input" id="special-sale" placeholder="e.g., 999"></div>
    <div class="form-group"><label>Discount % or Details</label><input type="text" class="form-input" id="special-discount" placeholder="e.g., 30% OFF"></div>
    <div class="form-group"><label>Duration</label><input type="text" class="form-input" id="special-duration" placeholder="e.g., Valid till March 15 or 3 days only"></div>
    <div class="form-group"><label>Additional Notes</label><textarea class="form-textarea" id="special-notes" placeholder="Urgency text, dates, etc."></textarea></div>
    <div class="toggle-wrapper mb-2"><div class="toggle" id="special-draft-toggle"></div><span class="toggle-label">Draft Mode</span></div>
    <button class="btn btn-primary" id="special-generate">Generate Campaign</button>
    <div id="special-results" class="results-container"></div>
  `;

  let uploadedImage = null;
  let isDraft = false;
  createImageUpload(document.getElementById('special-upload'), (file, dataUrl) => { uploadedImage = dataUrl; });
  document.getElementById('special-draft-toggle').addEventListener('click', (e) => { isDraft = !isDraft; e.currentTarget.classList.toggle('active', isDraft); });

  const generateBtn = document.getElementById('special-generate');
  generateBtn.addEventListener('click', async () => {
    if (isOverBudget()) { showToast('Monthly budget exceeded!', 'warning'); return; }
    if (!uploadedImage) { showToast('Please upload a product image', 'error'); return; }
    const occasion = document.getElementById('special-occasion').value;
    const original = document.getElementById('special-original').value;
    const sale = document.getElementById('special-sale').value;
    const discount = document.getElementById('special-discount').value;
    const duration = document.getElementById('special-duration').value;
    const notes = document.getElementById('special-notes').value;
    if (!sale) { showToast('Please enter the sale price', 'error'); return; }

    const results = document.getElementById('special-results');
    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Creating campaign...</p></div></div>';

    try {
      const analysis = await analyzeImage(uploadedImage, `Identify this product. Original: Tk ${original}, Sale: Tk ${sale}, Discount: ${discount}`);
      trackCost('vision', { mode: 'special' });

      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + getMemoryContext() },
        { role: 'user', content: `Create a SPECIAL/SALE campaign (${occasion}) for:\n\nProduct: ${analysis}\nOriginal: Tk ${original}\nSale: Tk ${sale}\nDiscount: ${discount}\nDuration: ${duration || 'Not specified'}\n${notes}\n\nOutput: Main (1080x1350) + Story (1080x1920) + Square (1080x1080). Include urgency, big discount number, price comparison, CTA.` }
      ];
      const creative = await generateText(messages);
      trackCost('text', { mode: 'special' });

      let imagesHtml = '';
      if (!isDraft) {
        const quality = getQuality();
        const sizes = [
          { key: 'main', label: 'Main', size: IMAGE_SIZES.special.main },
          { key: 'story', label: 'Story', size: IMAGE_SIZES.special.story },
          { key: 'square', label: 'Square', size: IMAGE_SIZES.special.square }
        ];
        for (const s of sizes) {
          try {
            const result = await generateImage(`${occasion} sale campaign for Ponno Somaher. ${analysis}. ${discount} OFF. Was Tk${original} Now Tk${sale}. Urgent, bold discount. PS logo. Premium cosmetics store. ${s.label} format.`, s.size, quality);
            trackCost(result.model === 'gpt-image-1' ? 'image_gpt' : 'image_dalle', { quality, size: s.size });
            imagesHtml += `<div class="result-item"><h4>${s.label}</h4><img src="${result.data}" alt="${s.label}"><div class="result-actions"><button class="btn btn-sm btn-secondary download-btn" data-src="${s.key}">Download</button></div></div>`;
          } catch (e) { imagesHtml += `<div class="result-item"><h4>${s.label}</h4><p class="text-muted">Failed: ${e.message}</p></div>`; }
        }
      }
      results.innerHTML = `${isDraft ? '<span class="draft-badge">Draft</span>' : ''}${imagesHtml}<div class="result-item"><div class="result-text">${markdownToHTML(creative)}</div><div class="result-actions"><button class="btn btn-sm btn-secondary" id="special-copy">Copy</button></div></div>`;
      document.getElementById('special-copy')?.addEventListener('click', () => copyToClipboard(creative));
      results.querySelectorAll('.download-btn').forEach(btn => {
        btn.addEventListener('click', () => { const img = btn.closest('.result-item').querySelector('img'); if (img) downloadImage(img.src, `ponno-somaher-special-${btn.dataset.src}.png`); });
      });
    } catch (err) { results.innerHTML = ''; showToast(err.message, 'error'); } finally { generateBtn.disabled = false; }
  });
}
