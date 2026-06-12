import { SYSTEM_PROMPT, IMAGE_SIZES } from '../config.js';
import { generateText, analyzeImage, generateImage } from '../api.js';
import { trackCost, getQuality, isOverBudget } from '../budget.js';
import { getMemoryContext } from '../memory.js';
import { createImageUpload, showToast, markdownToHTML, downloadImage, copyToClipboard, imageToBase64 } from '../utils.js';

export function render(container) {
  container.innerHTML = `
    <h3>Post Creator</h3>
    <p class="text-muted mb-2">Create Instagram posts and carousels</p>
    <div class="form-group">
      <label>Post Type</label>
      <select class="form-select" id="post-type">
        <option value="single">Single Post (1080x1350)</option>
        <option value="carousel">Carousel (3-5 slides)</option>
      </select>
    </div>
    <div class="form-group">
      <label>Product Image</label>
      <div id="post-upload"></div>
    </div>
    <div class="form-group">
      <label>Product Price (Tk)</label>
      <input type="text" class="form-input" id="post-price" placeholder="e.g., 850">
    </div>
    <div class="form-group">
      <label>Additional Notes (optional)</label>
      <textarea class="form-textarea" id="post-notes" placeholder="Any specific requirements, offers, or highlights..."></textarea>
    </div>
    <div class="toggle-wrapper mb-2">
      <div class="toggle" id="post-draft-toggle"></div>
      <span class="toggle-label">Draft Mode (text only, no image generation)</span>
    </div>
    <button class="btn btn-primary" id="post-generate">Generate Post Creative</button>
    <div id="post-results" class="results-container"></div>
  `;

  let uploadedImage = null;
  let isDraft = false;

  createImageUpload(document.getElementById('post-upload'), (file, dataUrl) => {
    uploadedImage = dataUrl;
  });

  document.getElementById('post-draft-toggle').addEventListener('click', (e) => {
    isDraft = !isDraft;
    e.currentTarget.classList.toggle('active', isDraft);
  });

  const generateBtn = document.getElementById('post-generate');
  generateBtn.addEventListener('click', async () => {
    if (isOverBudget()) {
      showToast('Monthly budget exceeded! Adjust in Settings.', 'warning');
      return;
    }
    const type = document.getElementById('post-type').value;
    const price = document.getElementById('post-price').value;
    const notes = document.getElementById('post-notes').value;
    if (!uploadedImage) { showToast('Please upload a product image', 'error'); return; }
    if (!price) { showToast('Please enter the product price', 'error'); return; }

    const results = document.getElementById('post-results');
    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Analyzing product...</p></div></div>';

    try {
      const analysisPrompt = `Identify this product: brand name, product name, type, visible claims, ingredients if visible. Price: Tk ${price}. ${notes ? 'Notes: ' + notes : ''}`;
      const analysis = await analyzeImage(uploadedImage, analysisPrompt);
      trackCost('vision', { mode: 'post' });

      const memoryContext = getMemoryContext();
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + memoryContext },
        { role: 'user', content: `Create a ${type === 'carousel' ? 'carousel (3-5 slides)' : 'single post (1080x1350)'} ad creative for this product.\n\nProduct Analysis: ${analysis}\nPrice: Tk ${price}\n${notes ? 'Additional notes: ' + notes : ''}\n\nProvide the complete creative direction, text overlays, and image generation prompt.` }
      ];
      const creative = await generateText(messages);
      trackCost('text', { mode: 'post' });

      let imageHtml = '';
      if (!isDraft) {
        const size = IMAGE_SIZES.post[type];
        const quality = getQuality();
        const imgPrompt = `Professional Instagram ${type === 'carousel' ? 'carousel first slide' : 'post'} ad creative for Ponno Somaher cosmetics store. ${analysis}. Price Tk ${price}. Dark wood textured background with diagonal patterns, warm ambient lighting. PS monogram logo watermark. Gold accents. Premium feel. ${creative.slice(0, 500)}`;
        const result = await generateImage(imgPrompt, size, quality);
        trackCost(result.model === 'gpt-image-1' ? 'image_gpt' : 'image_dalle', { quality, size, mode: 'post' });
        imageHtml = `<img src="${result.data}" alt="Generated Post"><div class="result-actions"><button class="btn btn-sm btn-secondary download-img">Download Image</button></div>`;
      }

      results.innerHTML = `<div class="result-item">${isDraft ? '<span class="draft-badge">Draft</span>' : ''}${imageHtml}<div class="result-text">${markdownToHTML(creative)}</div><div class="result-actions"><button class="btn btn-sm btn-secondary copy-text">Copy Text</button><button class="btn btn-sm btn-secondary download-text">Download Text</button></div></div>`;

      results.querySelector('.copy-text')?.addEventListener('click', () => copyToClipboard(creative));
      results.querySelector('.download-text')?.addEventListener('click', () => {
        const blob = new Blob([creative], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        downloadImage(url, 'ponno-somaher-post-creative.txt');
        URL.revokeObjectURL(url);
      });
      results.querySelector('.download-img')?.addEventListener('click', () => {
        const img = results.querySelector('img');
        if (img) downloadImage(img.src, 'ponno-somaher-post-1.png');
      });
    } catch (err) {
      results.innerHTML = '';
      showToast(err.message, 'error');
    } finally {
      generateBtn.disabled = false;
    }
  });
}
