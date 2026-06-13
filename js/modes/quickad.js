import { SYSTEM_PROMPT } from '../config.js';
import { generateText, analyzeImage, generateImage } from '../api.js';
import { trackCost, getQuality, isOverBudget } from '../budget.js';
import { getMemoryContext } from '../memory.js';
import { createImageUpload, showToast, markdownToHTML, downloadImage, copyToClipboard } from '../utils.js';

export function render(container) {
  container.innerHTML = `
    <div class="quick-ad-form">
      <div class="form-group">
        <label>Product Photo</label>
        <div id="quickad-upload"></div>
      </div>
      <div class="form-group">
        <label>Price (Tk)</label>
        <input type="text" class="form-input" id="quickad-price" placeholder="e.g., 850">
      </div>
      <div class="form-group">
        <label>Notes (optional)</label>
        <textarea class="form-textarea" id="quickad-notes" placeholder="Any specific details, offers, or highlights..."></textarea>
      </div>
      <div class="toggle-wrapper mb-2">
        <div class="toggle" id="quickad-draft-toggle"></div>
        <span class="toggle-label">Draft Mode (text only, no image generation)</span>
      </div>
      <button class="btn btn-primary" id="quickad-generate">Create Ad</button>
    </div>
    <div id="quickad-results" class="results-container"></div>
  `;

  let uploadedImage = null;
  let isDraft = false;

  createImageUpload(document.getElementById('quickad-upload'), (file, dataUrl) => {
    uploadedImage = dataUrl;
  });

  document.getElementById('quickad-draft-toggle').addEventListener('click', (e) => {
    isDraft = !isDraft;
    e.currentTarget.classList.toggle('active', isDraft);
  });

  const generateBtn = document.getElementById('quickad-generate');
  generateBtn.addEventListener('click', async () => {
    if (isOverBudget()) {
      showToast('Monthly budget exceeded! Adjust in Settings.', 'warning');
      return;
    }
    const price = document.getElementById('quickad-price').value;
    const notes = document.getElementById('quickad-notes').value;
    if (!uploadedImage) { showToast('Please upload a product photo', 'error'); return; }
    if (!price) { showToast('Please enter the product price', 'error'); return; }

    const results = document.getElementById('quickad-results');
    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Analyzing product...</p></div></div>';

    try {
      // Step 1: Analyze the product image
      const analysisPrompt = `Identify this product completely: brand name, product name, type, category, visible claims, ingredients if visible, packaging colors, and any unique selling points. Price: Tk ${price}. ${notes ? 'Additional context: ' + notes : ''}`;
      const analysis = await analyzeImage(uploadedImage, analysisPrompt);
      trackCost('vision', { mode: 'quickad' });

      results.querySelector('.spinner-text').textContent = 'Creating ad copy...';

      // Step 2: Generate ad copy + image prompt
      const memoryContext = getMemoryContext();
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + memoryContext },
        { role: 'user', content: `Create a professional Instagram post ad (1080x1350 vertical) for this product.

Product Analysis: ${analysis}
Price: Tk ${price}
${notes ? 'Additional notes: ' + notes : ''}

Requirements for the ad image:
- Product hero shot prominently on the right side
- Brand name + product name as the headline
- 3-4 key benefits with icons on the left side
- Price in Tk displayed prominently at the bottom
- CTA button ("SHOP NOW" or "ORDER NOW")
- Ponno Somaher PS logo branding (watermark in background + small logo footer)
- Dark warm background matching the store aesthetic (dark wood texture, diagonal patterns, warm lighting)
- Accent color auto-adapted from the product packaging colors

Provide:
1. Complete ad copy text (headline, benefits, CTA text, hashtags)
2. A detailed image generation prompt for creating this exact ad creative` }
      ];
      const creative = await generateText(messages);
      trackCost('text', { mode: 'quickad' });

      let imageHtml = '';
      if (!isDraft) {
        results.querySelector('.spinner-text').textContent = 'Generating ad image...';

        // Step 3: Generate the ad image (1024x1536 vertical - Instagram post style)
        const quality = getQuality();
        const imgPrompt = `Professional Instagram post ad (1080x1350 vertical) for Ponno Somaher cosmetics store. Product: ${analysis}. Price: Tk ${price}. Layout: Product hero shot on the right side. Brand name and product name as headline at top. 3-4 key benefits with small icons listed on the left side. Price "Tk ${price}" displayed prominently at the bottom. CTA button saying "SHOP NOW" or "ORDER NOW". Ponno Somaher PS monogram logo as subtle watermark in background plus small logo at bottom. Dark warm wood-textured background with diagonal line patterns and warm ambient lighting. Accent colors adapted from the product packaging. Premium, clean, professional feel. Not overcrowded.`;
        const result = await generateImage(imgPrompt, '1024x1536', quality);
        trackCost(result.model === 'gpt-image-1' ? 'image_gpt' : 'image_dalle', { quality, size: '1024x1536', mode: 'quickad' });
        imageHtml = `<div class="quickad-image-result"><img src="${result.data}" alt="Generated Ad"><div class="result-actions"><button class="btn btn-sm btn-secondary download-img">Download Image</button></div></div>`;
      }

      results.innerHTML = `
        <div class="result-item">
          ${isDraft ? '<span class="draft-badge">Draft Mode</span>' : ''}
          ${imageHtml}
          <div class="result-text">${markdownToHTML(creative)}</div>
          <div class="result-actions">
            <button class="btn btn-sm btn-secondary copy-text">Copy Text</button>
          </div>
        </div>
      `;

      results.querySelector('.copy-text')?.addEventListener('click', () => copyToClipboard(creative));
      results.querySelector('.download-img')?.addEventListener('click', () => {
        const img = results.querySelector('img');
        if (img) downloadImage(img.src, 'ponno-somaher-quick-ad.png');
      });
    } catch (err) {
      results.innerHTML = '';
      showToast(err.message, 'error');
    } finally {
      generateBtn.disabled = false;
    }
  });
}
