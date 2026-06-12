import { SYSTEM_PROMPT, IMAGE_SIZES } from '../config.js';
import { generateText, analyzeImage, generateImage } from '../api.js';
import { trackCost, getQuality, isOverBudget } from '../budget.js';
import { getMemoryContext } from '../memory.js';
import { createImageUpload, showToast, markdownToHTML, downloadImage, copyToClipboard } from '../utils.js';

export function render(container) {
  container.innerHTML = `
    <h3>Testimonial / Social Proof</h3>
    <p class="text-muted mb-2">Create review-based creatives with real customer feedback</p>
    <div class="form-group"><label>Layout</label>
      <select class="form-select" id="test-layout">
        <option value="spotlight">A - Single Review Spotlight</option>
        <option value="collage">B - Multi-Review Collage (3-5)</option>
        <option value="hybrid">C - Review + Before/After Hybrid</option>
        <option value="stats">D - Rating Stats (Percentages)</option>
        <option value="story">E - Story-Style (Customer Journey)</option>
      </select>
    </div>
    <div class="form-group"><label>Product Image</label><div id="test-upload"></div></div>
    <div class="form-group"><label>Product Price (Tk)</label><input type="text" class="form-input" id="test-price" placeholder="e.g., 680"></div>
    <div class="form-group"><label>Product Name/Details</label><input type="text" class="form-input" id="test-product" placeholder="e.g., CeraVe Moisturizing Cream"></div>
    <div class="form-group"><label>Custom Reviews (optional)</label><textarea class="form-textarea" id="test-reviews" placeholder="Paste real customer reviews from Daraz, Amazon, or other platforms here. Each review on a new line. These will be used instead of AI-researched reviews."></textarea></div>
    <div class="toggle-wrapper mb-2"><div class="toggle" id="test-draft-toggle"></div><span class="toggle-label">Draft Mode</span></div>
    <button class="btn btn-primary" id="test-generate">Generate Testimonial Creative</button>
    <div id="test-results" class="results-container"></div>
  `;

  let uploadedImage = null;
  let isDraft = false;
  createImageUpload(document.getElementById('test-upload'), (file, dataUrl) => { uploadedImage = dataUrl; });
  document.getElementById('test-draft-toggle').addEventListener('click', (e) => { isDraft = !isDraft; e.currentTarget.classList.toggle('active', isDraft); });

  const generateBtn = document.getElementById('test-generate');
  generateBtn.addEventListener('click', async () => {
    if (isOverBudget()) { showToast('Monthly budget exceeded!', 'warning'); return; }
    if (!uploadedImage) { showToast('Please upload a product image', 'error'); return; }
    const layout = document.getElementById('test-layout').value;
    const price = document.getElementById('test-price').value;
    const product = document.getElementById('test-product').value;
    const customReviews = document.getElementById('test-reviews').value;

    const results = document.getElementById('test-results');
    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Researching reviews...</p></div></div>';

    try {
      const analysis = await analyzeImage(uploadedImage, `Identify this product. Price: Tk ${price}. Name: ${product}`);
      trackCost('vision', { mode: 'testimonial' });

      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + getMemoryContext() },
        { role: 'user', content: `Create a TESTIMONIAL creative (Layout: ${layout}) for:\n\nProduct: ${analysis}\nPrice: Tk ${price}\n\n${customReviews ? 'USE THESE REAL CUSTOMER REVIEWS (provided by the user):\n' + customReviews + '\n\n' : ''}Research REAL reviews from Daraz, Amazon, brand sites. Never fabricate. Use First Name + Last Initial. Include star ratings.` }
      ];
      const creative = await generateText(messages);
      trackCost('text', { mode: 'testimonial' });

      let imageHtml = '';
      if (!isDraft) {
        const quality = getQuality();
        const size = IMAGE_SIZES.testimonial[layout];
        const result = await generateImage(`Testimonial/review creative for Ponno Somaher. ${layout} layout. ${analysis}. Star ratings, customer quotes. Premium cosmetics store. PS logo. Dark wood background, gold accents.`, size, quality);
        trackCost(result.model === 'gpt-image-1' ? 'image_gpt' : 'image_dalle', { quality, size });
        imageHtml = `<img src="${result.data}" alt="Testimonial"><div class="result-actions"><button class="btn btn-sm btn-secondary" id="test-dl-img">Download</button></div>`;
      }
      results.innerHTML = `<div class="result-item">${isDraft ? '<span class="draft-badge">Draft</span>' : ''}${imageHtml}<div class="result-text">${markdownToHTML(creative)}</div><div class="result-actions"><button class="btn btn-sm btn-secondary" id="test-copy">Copy</button></div></div>`;
      document.getElementById('test-copy')?.addEventListener('click', () => copyToClipboard(creative));
      document.getElementById('test-dl-img')?.addEventListener('click', () => { const img = results.querySelector('img'); if (img) downloadImage(img.src, 'ponno-somaher-testimonial.png'); });
    } catch (err) { results.innerHTML = ''; showToast(err.message, 'error'); } finally { generateBtn.disabled = false; }
  });
}
