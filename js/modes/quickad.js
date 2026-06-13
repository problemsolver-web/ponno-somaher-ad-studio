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
      // Step 1: Analyze the product image + research product details
      const analysisPrompt = `Identify this product completely and research it online to provide maximum detail:
- Brand name (exact)
- Product name (exact, full name)
- Product type and category
- Brand's area of expertise (e.g., "Pore Care Expert", "Skincare Specialist")
- Visible claims on packaging
- ALL key ingredients (active ingredients especially)
- Full list of benefits (at least 5-6 specific benefits)
- What problems does this product solve?
- Who is the target audience?
- Packaging colors (primary and accent colors, hex codes if possible)
- Any unique selling points or differentiators
- Product texture/form (cream, gel, serum, powder, etc.)
Price: Tk ${price}. ${notes ? 'Additional context: ' + notes : ''}

Be as detailed and specific as possible. Research the brand and product online to fill in any information not visible on the packaging.`;
      const analysis = await analyzeImage(uploadedImage, analysisPrompt);
      trackCost('vision', { mode: 'quickad' });

      results.querySelector('.spinner-text').textContent = 'Creating ad copy...';

      // Step 2: Generate structured ad data + ad copy
      const memoryContext = getMemoryContext();
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + memoryContext },
        { role: 'user', content: `Based on the following product analysis, provide ALL the data needed for a DENSE, information-rich product advertisement poster (1080x1350 vertical format) for Ponno Somaher store.

Product Analysis: ${analysis}
Price: Tk ${price}
${notes ? 'Additional notes: ' + notes : ''}

You MUST respond with STRUCTURED DATA in this EXACT format (use these exact labels so I can parse them). Fill in every field with SPECIFIC, RESEARCHED content -- no generic placeholders:

BRAND_NAME: [exact brand name]
CATEGORY_TEXT: [brand expertise line, e.g., "PORE CARE EXPERT" or "SKINCARE SPECIALIST"]
BADGE_TEXT: [one of: NEW ARRIVAL, BESTSELLER, 100% NATURAL, DERMATOLOGIST TESTED, etc.]
PRODUCT_NAME: [full product name, exactly as it should appear on the ad]
TAGLINE: [2-4 word punchy tagline, e.g., "Deep Cleanse. Pore Care. Visible Smoothness."]
BENEFIT_1: [specific benefit, customer-friendly language]
BENEFIT_2: [specific benefit]
BENEFIT_3: [specific benefit]
BENEFIT_4: [specific benefit]
BENEFIT_5: [specific benefit]
KEY_INGREDIENTS: [main 1-2 active ingredients with brief description]
INGREDIENT_DESCRIPTION: [one sentence about what these ingredients do]
BADGE_ICON_1: [trust badge label, e.g., "DEEP PORE CLEANSING"]
BADGE_ICON_2: [trust badge label, e.g., "BLACKHEAD CARE"]
BADGE_ICON_3: [trust badge label, e.g., "OIL CONTROL"]
BADGE_ICON_4: [trust badge label, e.g., "SUITABLE FOR ALL SKIN TYPES"]
SEAL_TEXT: [circular seal text, e.g., "DEDICATED TO REAL RESULTS"]
CTA_TEXT: [call to action, e.g., "ORDER NOW"]
CLOSING_LINE: [motivational line, e.g., "CLEAR PORES, CONFIDENT YOU!"]
ACCENT_COLOR: [hex color from product packaging, e.g., #2ecc71]
PRODUCT_DESCRIPTION: [brief physical description of the product for image generation - shape, color, type of container]

After the structured data, also provide:
---AD COPY---
Complete Instagram caption with headline, key points, hashtags, and CTA for the post description.` }
      ];
      const creative = await generateText(messages);
      trackCost('text', { mode: 'quickad' });

      let imageHtml = '';
      if (!isDraft) {
        results.querySelector('.spinner-text').textContent = 'Generating ad image...';

        // Parse structured data from AI response
        const parseField = (label) => {
          const regex = new RegExp(`${label}:\\s*(.+?)(?:\\n|$)`, 'i');
          const match = creative.match(regex);
          return match ? match[1].trim() : '';
        };

        const brandName = parseField('BRAND_NAME') || 'Brand';
        const categoryText = parseField('CATEGORY_TEXT') || 'PREMIUM QUALITY';
        const badgeText = parseField('BADGE_TEXT') || 'NEW ARRIVAL';
        const productName = parseField('PRODUCT_NAME') || 'Product';
        const tagline = parseField('TAGLINE') || 'Premium Quality. Trusted Results.';
        const benefit1 = parseField('BENEFIT_1') || 'Premium formulation';
        const benefit2 = parseField('BENEFIT_2') || 'Visible results';
        const benefit3 = parseField('BENEFIT_3') || 'Gentle on skin';
        const benefit4 = parseField('BENEFIT_4') || 'Long-lasting effect';
        const benefit5 = parseField('BENEFIT_5') || 'Dermatologist recommended';
        const keyIngredients = parseField('KEY_INGREDIENTS') || 'Active ingredients';
        const ingredientDesc = parseField('INGREDIENT_DESCRIPTION') || 'Scientifically formulated for best results';
        const badge1 = parseField('BADGE_ICON_1') || 'PREMIUM QUALITY';
        const badge2 = parseField('BADGE_ICON_2') || 'TESTED & PROVEN';
        const badge3 = parseField('BADGE_ICON_3') || 'GENTLE FORMULA';
        const badge4 = parseField('BADGE_ICON_4') || 'ALL SKIN TYPES';
        const sealText = parseField('SEAL_TEXT') || 'DEDICATED TO REAL RESULTS';
        const ctaText = parseField('CTA_TEXT') || 'ORDER NOW';
        const closingLine = parseField('CLOSING_LINE') || 'YOUR BEST SELF STARTS HERE!';
        const accentColor = parseField('ACCENT_COLOR') || '#d4a853';
        const productDescription = parseField('PRODUCT_DESCRIPTION') || 'product in its packaging';

        // Step 3: Generate the ad image with EXTREMELY detailed, content-rich prompt
        const quality = getQuality();
        const imgPrompt = `Create a professional product advertisement poster (1080x1350 vertical format) with this EXACT layout and content:

BACKGROUND: Warm wooden surface/table in the foreground. Background shows the Ponno Somaher store interior — dark wood wall with diagonal line textures, warm ambient lighting, and the "PONNO SOMAHER" store signage softly visible. Blurred, premium atmosphere.

TOP LEFT SECTION:
- Brand logo/name: "${brandName}" in bold
- Category text below: "${categoryText}"
- Badge: "${badgeText}" in a colored pill/banner shape matching accent color

HEADLINE (left side, large):
- Product name: "${productName}" — MASSIVE bold text, multi-line, takes up significant space
- Below it: "${tagline}" in elegant smaller text, accent color for one word

PRODUCT IMAGE (right side):
- The product ${productDescription} displayed prominently, large, taking up ~40% of the right side
- Natural shadow beneath it
- Product should look like a real photograph, sharp and detailed

KEY BENEFITS SECTION (left side, below headline):
- Header: "KEY BENEFITS" in accent-colored banner
- 5 benefits each with a small circular line-art icon:
  * ${benefit1}
  * ${benefit2}
  * ${benefit3}
  * ${benefit4}
  * ${benefit5}

KEY INGREDIENTS SECTION (below benefits):
- "INFUSED WITH" header
- "${keyIngredients}" in bold
- "${ingredientDesc}" below
- Small product texture/swatch image next to it

CIRCULAR SEAL (top right area):
- Round badge/seal with text: "${sealText}"

PRICE SECTION (bottom left):
- "PRICE:" label
- "${price} Tk" in MASSIVE bold numbers
- Styled in a banner/box format

BOTTOM STRIP:
- 4 trust badges in a row (small circular icons + text labels below):
  [${badge1}] [${badge2}] [${badge3}] [${badge4}]
- "${ctaText} >" CTA button on the right (accent colored, rounded)
- Below CTA: "${closingLine}" in small text

COLOR SCHEME: Accent color is ${accentColor}. Use it for banners, highlights, badge colors, and CTA button. White text on dark areas. Dark text where needed for contrast.

CRITICAL: Include ALL text exactly as specified. This is a text-heavy informational ad poster, NOT a minimal artistic image. Every benefit, every label, every badge must be readable and present. The layout must be DENSE with information like a professional product brochure.`;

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
