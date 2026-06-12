import { SYSTEM_PROMPT, IMAGE_SIZES } from '../config.js';
import { generateText, analyzeImage, generateImage } from '../api.js';
import { trackCost, getQuality, isOverBudget } from '../budget.js';
import { getMemoryContext } from '../memory.js';
import { createImageUpload, showToast, markdownToHTML, downloadImage, copyToClipboard } from '../utils.js';

export function render(container) {
  container.innerHTML = `
    <h3>Before/After Transformation</h3>
    <p class="text-muted mb-2">Show product transformation results with visual layouts</p>
    <div class="form-group"><label>Layout Style</label>
      <select class="form-select" id="ba-layout">
        <option value="splitScreen">A - Split Screen (Skincare)</option>
        <option value="timeline">B - Top-Bottom Timeline (General)</option>
        <option value="journey">C - Journey Flow (Haircare)</option>
        <option value="problemSolution">D - Problem-Solution (Treatments)</option>
      </select>
    </div>
    <div class="form-group"><label>Product Image</label><div id="ba-upload"></div></div>
    <div class="form-group"><label>Product Price (Tk)</label><input type="text" class="form-input" id="ba-price" placeholder="e.g., 750"></div>
    <div class="form-group"><label>Problem/Before Description</label><textarea class="form-textarea" id="ba-before" placeholder="What problem does this product solve? Describe the 'before' state..."></textarea></div>
    <div class="form-group"><label>Result/After Description</label><textarea class="form-textarea" id="ba-after" placeholder="Describe the desired 'after' result..."></textarea></div>
    <div class="toggle-wrapper mb-2"><div class="toggle" id="ba-draft-toggle"></div><span class="toggle-label">Draft Mode</span></div>
    <button class="btn btn-primary" id="ba-generate">Generate Before/After</button>
    <div id="ba-results" class="results-container"></div>
  `;

  let uploadedImage = null;
  let isDraft = false;
  createImageUpload(document.getElementById('ba-upload'), (file, dataUrl) => { uploadedImage = dataUrl; });
  document.getElementById('ba-draft-toggle').addEventListener('click', (e) => { isDraft = !isDraft; e.currentTarget.classList.toggle('active', isDraft); });

  const generateBtn = document.getElementById('ba-generate');
  generateBtn.addEventListener('click', async () => {
    if (isOverBudget()) { showToast('Monthly budget exceeded!', 'warning'); return; }
    if (!uploadedImage) { showToast('Please upload a product image', 'error'); return; }
    const layout = document.getElementById('ba-layout').value;
    const price = document.getElementById('ba-price').value;
    const before = document.getElementById('ba-before').value;
    const after = document.getElementById('ba-after').value;

    const results = document.getElementById('ba-results');
    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Creating transformation visual...</p></div></div>';

    try {
      const analysis = await analyzeImage(uploadedImage, `Identify this product. Price: Tk ${price}. Problem it solves: ${before}. Result: ${after}`);
      trackCost('vision', { mode: 'beforeafter' });

      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + getMemoryContext() },
        { role: 'user', content: `Create a BEFORE/AFTER transformation visual (Layout: ${layout}) for:\n\nProduct: ${analysis}\nPrice: Tk ${price}\nBefore: ${before}\nAfter: ${after}\n\nUse illustrations/icons/conceptual visuals only. No fake photos of real people.` }
      ];
      const creative = await generateText(messages);
      trackCost('text', { mode: 'beforeafter' });

      let imageHtml = '';
      if (!isDraft) {
        const quality = getQuality();
        const size = IMAGE_SIZES.beforeafter[layout];
        const result = await generateImage(`Before/After transformation ad for Ponno Somaher. ${layout} layout. Before: muted/grey with problem icons. After: vibrant/glowing with result icons. Product as bridge. ${analysis}. Tk ${price}. Illustrations only, no real people photos. PS logo. Premium.`, size, quality);
        trackCost(result.model === 'gpt-image-1' ? 'image_gpt' : 'image_dalle', { quality, size });
        imageHtml = `<img src="${result.data}" alt="Before/After"><div class="result-actions"><button class="btn btn-sm btn-secondary" id="ba-dl-img">Download Image</button></div>`;
      }
      results.innerHTML = `<div class="result-item">${isDraft ? '<span class="draft-badge">Draft</span>' : ''}${imageHtml}<div class="result-text">${markdownToHTML(creative)}</div><div class="result-actions"><button class="btn btn-sm btn-secondary" id="ba-copy">Copy</button></div></div>`;
      document.getElementById('ba-copy')?.addEventListener('click', () => copyToClipboard(creative));
      document.getElementById('ba-dl-img')?.addEventListener('click', () => { const img = results.querySelector('img'); if (img) downloadImage(img.src, 'ponno-somaher-beforeafter.png'); });
    } catch (err) { results.innerHTML = ''; showToast(err.message, 'error'); } finally { generateBtn.disabled = false; }
  });
}
