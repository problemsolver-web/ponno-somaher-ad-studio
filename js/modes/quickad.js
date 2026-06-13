import { SYSTEM_PROMPT } from '../config.js';
import { generateText, analyzeImage, editImageWithProduct } from '../api.js';
import { trackCost, isOverBudget } from '../budget.js';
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
        <label>Offer / Regular Price Note (optional)</label>
        <textarea class="form-textarea" id="quickad-notes" placeholder="e.g., Regular price 1200 Tk, offer price 850 Tk, or any highlights..."></textarea>
      </div>
      <div class="form-group">
        <label>Format</label>
        <select class="form-select" id="quickad-format">
          <option value="1024x1024">Square (1024x1024)</option>
          <option value="1024x1536">Portrait (1024x1536)</option>
        </select>
      </div>
      <div class="toggle-wrapper mb-2">
        <div class="toggle" id="quickad-draft-toggle"></div>
        <span class="toggle-label">Draft Mode (skip image generation, show researched ad copy only)</span>
      </div>
      <button class="btn btn-primary" id="quickad-generate">Create Ad</button>
      <p class="text-muted mt-2" style="font-size:0.85rem;">High-quality image generation (~$0.17 per ad)</p>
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
    // 1. Budget check (skip image gen entirely in draft mode)
    if (!isDraft && isOverBudget()) {
      showToast('Monthly budget exceeded! Adjust in Settings.', 'warning');
      return;
    }

    // 2. Validate inputs
    const price = document.getElementById('quickad-price').value.trim();
    const notes = document.getElementById('quickad-notes').value.trim();
    const selectedSize = document.getElementById('quickad-format').value;
    if (!uploadedImage) { showToast('Please upload a product photo', 'error'); return; }
    if (!price) { showToast('Please enter the product price', 'error'); return; }

    const results = document.getElementById('quickad-results');
    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Analyzing product...</p></div></div>';

    try {
      // 3. Step 1 - identify & research the product from its photo
      const analysisPrompt = `Identify and research this product in as much detail as possible:
- Brand name (exact)
- Product name (exact, full name)
- Product type / category
- ALL key ingredients (especially active ingredients)
- 5-6 specific, customer-friendly benefits
- What problems does this product solve?
- Who is the target audience?
- Packaging colors (primary and accent, with hex codes if possible)
Price: Tk ${price}. ${notes ? 'Additional context: ' + notes : ''}

Research the brand and product online to fill in anything not visible on the packaging. Be specific and detailed.`;
      const analysis = await analyzeImage(uploadedImage, analysisPrompt);
      trackCost('vision', { mode: 'quickad' });

      results.querySelector('.spinner-text').textContent = 'Designing your ad...';

      // 4. Step 2 - generate structured, parseable ad data + ad copy
      const memoryContext = getMemoryContext();
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + memoryContext },
        { role: 'user', content: `Research and design a complete premium advertisement for this product, to be sold at the "Ponno Somaher" cosmetics store in Bangladesh.

Product Analysis (from vision): ${analysis}
Price: Tk ${price}
${notes ? 'Offer / pricing notes: ' + notes : ''}

Respond with STRUCTURED DATA using these EXACT labels, each on its OWN single line (do NOT add line breaks within a field) so the values can be parsed automatically:

BRAND_NAME: <exact brand name>
PRODUCT_NAME: <full product name, keep it short>
TAGLINE: <punchy tagline>
BENEFIT_1: <specific customer-friendly benefit>
BENEFIT_2: <specific customer-friendly benefit>
BENEFIT_3: <specific customer-friendly benefit>
BENEFIT_4: <specific customer-friendly benefit>
BENEFIT_5: <specific customer-friendly benefit>
BENEFIT_6: <specific customer-friendly benefit>
KEY_INGREDIENTS: <main active ingredients>
BADGE_1: <short trust badge label>
BADGE_2: <short trust badge label>
BADGE_3: <short trust badge label>
BADGE_4: <short trust badge label>
CTA_TEXT: <call to action, e.g., Order Now>
ACCENT_COLOR: <hex color matching the product packaging, e.g., #2ecc71>
SCENE_DESCRIPTION: <one single line vividly describing themed background elements that suit THIS product — e.g., for a cooling cucumber skincare: fresh cucumber slices, ice cubes, water splashes, cool blue tones>
PRICE_TEXT: <a formatted price line; if the notes mention an offer, format as the regular price struck through plus the offer price, otherwise just the price in Tk>

Then, after all the structured fields, output a line containing exactly:
---AD COPY---
followed by an engaging Instagram caption for this product plus 15-20 relevant hashtags.` }
      ];
      const creative = await generateText(messages);
      trackCost('text', { mode: 'quickad' });

      // 5. Parse each structured field
      const parseField = (label) => {
        const m = creative.match(new RegExp(label + ':\\s*(.+?)(?:\\n|$)', 'i'));
        return m ? m[1].trim() : '';
      };

      const adCopyParts = creative.split(/---\s*AD COPY\s*---/i);
      const adCopy = adCopyParts.length > 1 ? adCopyParts[1].trim() : '';

      const brandName = parseField('BRAND_NAME') || 'Premium Brand';
      const productName = parseField('PRODUCT_NAME') || 'Signature Product';
      const tagline = parseField('TAGLINE') || 'Premium Quality. Trusted Results.';
      const b1 = parseField('BENEFIT_1') || 'Visible results you can feel';
      const b2 = parseField('BENEFIT_2') || 'Gentle, premium formulation';
      const b3 = parseField('BENEFIT_3') || 'Suitable for everyday use';
      const b4 = parseField('BENEFIT_4') || '';
      const b5 = parseField('BENEFIT_5') || '';
      const b6 = parseField('BENEFIT_6') || '';
      const keyIngredients = parseField('KEY_INGREDIENTS') || 'Premium active ingredients';
      const bg1 = parseField('BADGE_1') || '100% Authentic';
      const bg2 = parseField('BADGE_2') || 'Dermatologist Tested';
      const bg3 = parseField('BADGE_3') || 'Premium Quality';
      const bg4 = parseField('BADGE_4') || '';
      const ctaText = parseField('CTA_TEXT') || 'Order Now';
      const accentColor = parseField('ACCENT_COLOR') || '#d4a853';
      const sceneDescription = parseField('SCENE_DESCRIPTION') || 'A clean, premium studio backdrop with soft gradients, subtle complementary props, and warm professional lighting.';
      const priceText = parseField('PRICE_TEXT') || `Tk ${price}`;

      // 6. Draft mode: show the researched data + ad copy as text only (no image)
      if (isDraft) {
        const benefitsMd = [b1, b2, b3, b4, b5, b6].filter(Boolean).map(b => `- ${b}`).join('\n');
        const badgesMd = [bg1, bg2, bg3, bg4].filter(Boolean).join(', ');
        const draftMd = `**${brandName} — ${productName}**

*${tagline}*

**Key Benefits:**
${benefitsMd}

**Key Ingredients:** ${keyIngredients}

**Trust Badges:** ${badgesMd}

**Price:** ${priceText}

**Call to Action:** ${ctaText}

**Accent Color:** ${accentColor}

**Scene Concept:** ${sceneDescription}`;

        results.innerHTML = `
          <div class="result-item">
            <span class="draft-badge">Draft — no image generated</span>
            <div class="result-text">${markdownToHTML(draftMd)}</div>
            <div class="result-text" style="margin-top:16px;"><strong>Ad Copy</strong>${markdownToHTML(adCopy)}</div>
            <div class="result-actions"><button class="btn btn-sm btn-secondary" id="quickad-copy">Copy Ad Copy</button></div>
          </div>`;
        results.querySelector('#quickad-copy')?.addEventListener('click', () => copyToClipboard(adCopy));
        return;
      }

      // 7. Step 3 - composite the actual product photo into a designed ad scene
      results.querySelector('.spinner-text').textContent = 'Generating final image (this takes ~30s)...';

      const benefitsList = [b1, b2, b3, b4, b5, b6].filter(Boolean).join('; ');
      const badgesList = [bg1, bg2, bg3, bg4].filter(Boolean).join(', ');
      const imgPrompt = `Using the provided product photo, create a professional, high-end product advertisement (social media post) for "Ponno Somaher" cosmetics store.

Keep the ACTUAL product from the photo as the hero — do not alter or redesign the product packaging, but place it beautifully into a designed promotional scene.

LAYOUT:
- Headline at top: "${brandName} ${productName}" in large bold text
- Tagline below headline: "${tagline}"
- A benefits panel listing these with small line icons: ${benefitsList}
- Key ingredients callout: ${keyIngredients}
- Price block displayed prominently: "${priceText}"
- A row of small trust badges at the bottom: ${badgesList}
- "Ponno Somaher" branding with a "PS" monogram in a corner and the line "To Decorate Life Everyday"
- A clear call-to-action: "${ctaText}"

SCENE & STYLE:
${sceneDescription}
Accent color palette around ${accentColor}. Professional studio product photography, themed background elements relevant to the product, clean modern typography with ALL text crisp and perfectly readable, premium e-commerce advertisement aesthetic, balanced and polished composition.`;

      const result = await editImageWithProduct(uploadedImage, imgPrompt, selectedSize, 'high');
      trackCost('image_gpt', { quality: 'high', size: selectedSize, mode: 'quickad' });

      // 8. Show generated image + download + ad copy with copy button
      results.innerHTML = `
        <div class="result-item">
          <img src="${result.data}" alt="Generated Ad">
          <div class="result-actions"><button class="btn btn-sm btn-secondary" id="quickad-download">Download as Image</button></div>
          <div class="result-text"><strong>Ad Copy</strong>${markdownToHTML(adCopy)}</div>
          <div class="result-actions"><button class="btn btn-sm btn-secondary" id="quickad-copy">Copy Ad Copy</button></div>
        </div>`;

      results.querySelector('#quickad-download')?.addEventListener('click', () => {
        const img = results.querySelector('img');
        if (img) downloadImage(img.src, 'ponno-somaher-ad.png');
      });
      results.querySelector('#quickad-copy')?.addEventListener('click', () => copyToClipboard(adCopy));

    } catch (err) {
      results.innerHTML = '';
      showToast(err.message, 'error');
    } finally {
      generateBtn.disabled = false;
    }
  });
}
