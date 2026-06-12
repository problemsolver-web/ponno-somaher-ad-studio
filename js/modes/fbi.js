import { SYSTEM_PROMPT, IMAGE_SIZES } from '../config.js';
import { generateText, analyzeImage, generateImage } from '../api.js';
import { trackCost, getQuality, isOverBudget } from '../budget.js';
import { getMemoryContext } from '../memory.js';
import { createImageUpload, showToast, markdownToHTML, downloadImage, copyToClipboard } from '../utils.js';

export function render(container) {
  container.innerHTML = `
    <h3>Full Bundle (FBI)</h3>
    <p class="text-muted mb-2">Generate Feed Post, Story, Banner, and Thumbnail in one go</p>
    <div class="form-group"><label>Product Image</label><div id="fbi-upload"></div></div>
    <div class="form-group"><label>Product Price (Tk)</label><input type="text" class="form-input" id="fbi-price" placeholder="e.g., 1200"></div>
    <div class="form-group"><label>Additional Notes (optional)</label><textarea class="form-textarea" id="fbi-notes" placeholder="Special offers, key features to highlight..."></textarea></div>
    <div class="toggle-wrapper mb-2"><div class="toggle" id="fbi-draft-toggle"></div><span class="toggle-label">Draft Mode (text only)</span></div>
    <button class="btn btn-primary" id="fbi-generate">Generate Full Bundle</button>
    <div id="fbi-results" class="results-container"></div>
  `;

  let uploadedImage = null;
  let isDraft = false;
  createImageUpload(document.getElementById('fbi-upload'), (file, dataUrl) => { uploadedImage = dataUrl; });
  document.getElementById('fbi-draft-toggle').addEventListener('click', (e) => { isDraft = !isDraft; e.currentTarget.classList.toggle('active', isDraft); });

  const generateBtn = document.getElementById('fbi-generate');
  generateBtn.addEventListener('click', async () => {
    if (isOverBudget()) { showToast('Monthly budget exceeded!', 'warning'); return; }
    if (!uploadedImage) { showToast('Please upload a product image', 'error'); return; }
    const price = document.getElementById('fbi-price').value;
    if (!price) { showToast('Please enter the product price', 'error'); return; }
    const notes = document.getElementById('fbi-notes').value;
    const results = document.getElementById('fbi-results');

    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Creating full bundle...</p></div></div>';

    try {
      const analysis = await analyzeImage(uploadedImage, `Identify this product fully: brand, name, type, claims, ingredients. Price: Tk ${price}. ${notes}`);
      trackCost('vision', { mode: 'fbi' });

      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + getMemoryContext() },
        { role: 'user', content: `Create a FULL BUNDLE (FBI format) for this product:\n\nProduct: ${analysis}\nPrice: Tk ${price}\n${notes ? 'Notes: ' + notes : ''}\n\nGenerate creative direction for: A. Feed Post (1080x1080), B. Story (1080x1920), C. Banner (1200x628), D. Thumbnail (500x500)` }
      ];
      const creative = await generateText(messages);
      trackCost('text', { mode: 'fbi' });

      let imagesHtml = '';
      if (!isDraft) {
        const quality = getQuality();
        const formats = [
          { key: 'feed', label: 'Feed Post', size: IMAGE_SIZES.fbi.feed },
          { key: 'story', label: 'Story', size: IMAGE_SIZES.fbi.story },
          { key: 'banner', label: 'Banner', size: IMAGE_SIZES.fbi.banner },
          { key: 'thumbnail', label: 'Thumbnail', size: IMAGE_SIZES.fbi.thumbnail }
        ];
        for (const fmt of formats) {
          try {
            const imgPrompt = `Professional ${fmt.label} ad for Ponno Somaher cosmetics. ${analysis}. Tk ${price}. Dark wood background, PS logo, gold accents. ${fmt.label} format. Premium.`;
            const result = await generateImage(imgPrompt, fmt.size, quality);
            trackCost(result.model === 'gpt-image-1' ? 'image_gpt' : 'image_dalle', { quality, size: fmt.size, mode: 'fbi' });
            imagesHtml += `<div class="result-item"><h4>${fmt.label}</h4><img src="${result.data}" alt="${fmt.label}"><div class="result-actions"><button class="btn btn-sm btn-secondary download-btn" data-key="${fmt.key}">Download</button></div></div>`;
          } catch (e) { imagesHtml += `<div class="result-item"><h4>${fmt.label}</h4><p class="text-muted">Image generation failed: ${e.message}</p></div>`; }
        }
      }
      results.innerHTML = `${isDraft ? '<span class="draft-badge">Draft</span>' : ''}${imagesHtml}<div class="result-item"><div class="result-text">${markdownToHTML(creative)}</div><div class="result-actions"><button class="btn btn-sm btn-secondary" id="fbi-copy">Copy Text</button></div></div>`;
      document.getElementById('fbi-copy')?.addEventListener('click', () => copyToClipboard(creative));
      results.querySelectorAll('.download-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const img = btn.closest('.result-item').querySelector('img');
          if (img) downloadImage(img.src, `ponno-somaher-${btn.dataset.key}.png`);
        });
      });
    } catch (err) { results.innerHTML = ''; showToast(err.message, 'error'); } finally { generateBtn.disabled = false; }
  });
}
