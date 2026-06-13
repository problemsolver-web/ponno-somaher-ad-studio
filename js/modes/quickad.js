import { SYSTEM_PROMPT } from '../config.js';
import { generateText, analyzeImage } from '../api.js';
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
        <span class="toggle-label">Draft Mode (skip AI, show template with placeholders)</span>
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
    if (!isDraft && isOverBudget()) {
      showToast('Monthly budget exceeded! Adjust in Settings.', 'warning');
      return;
    }
    const price = document.getElementById('quickad-price').value;
    const notes = document.getElementById('quickad-notes').value;
    if (!uploadedImage) { showToast('Please upload a product photo', 'error'); return; }
    if (!price) { showToast('Please enter the product price', 'error'); return; }

    const results = document.getElementById('quickad-results');
    generateBtn.disabled = true;

    // Draft mode: skip AI calls, use placeholder data
    if (isDraft) {
      const placeholderData = {
        brandName: 'Brand Name',
        categoryText: 'PRODUCT CATEGORY EXPERT',
        badgeText: 'NEW ARRIVAL',
        productName: 'PRODUCT NAME HERE',
        tagline: 'Tagline Goes Here. Short and Punchy.',
        benefits: [
          'First benefit of the product',
          'Second benefit of the product',
          'Third benefit of the product',
          'Fourth benefit of the product',
          'Fifth benefit of the product'
        ],
        keyIngredients: 'Key Ingredient A & Ingredient B',
        ingredientDesc: 'Description of what these ingredients do for the user.',
        badges: ['TRUST BADGE 1', 'TRUST BADGE 2', 'TRUST BADGE 3', 'TRUST BADGE 4'],
        sealText: 'DEDICATED TO REAL RESULTS',
        ctaText: 'ORDER NOW',
        closingLine: 'YOUR BEST SELF STARTS HERE!',
        accentColor: '#d4a853',
        price: price
      };
      renderAdTemplate(results, placeholderData, uploadedImage);
      generateBtn.disabled = false;
      return;
    }

    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Analyzing product...</p></div></div>';

    try {
      // Step 1: Analyze the product image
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

      results.querySelector('.spinner-text').textContent = 'Generating ad data...';

      // Step 2: Generate structured ad data
      const memoryContext = getMemoryContext();
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + memoryContext },
        { role: 'user', content: `Based on the following product analysis, provide ALL the structured data needed for a professional product advertisement poster for Ponno Somaher store.

Product Analysis: ${analysis}
Price: Tk ${price}
${notes ? 'Additional notes: ' + notes : ''}

You MUST respond with STRUCTURED DATA in this EXACT format (use these exact labels so I can parse them). Fill in every field with SPECIFIC, RESEARCHED content:

BRAND_NAME: [exact brand name]
CATEGORY_TEXT: [brand expertise line, e.g., "PORE CARE EXPERT" or "SKINCARE SPECIALIST"]
BADGE_TEXT: [one of: NEW ARRIVAL, BESTSELLER, 100% NATURAL, DERMATOLOGIST TESTED, etc.]
PRODUCT_NAME: [full product name, exactly as it should appear on the ad - keep it short, max 3-4 words]
TAGLINE: [punchy tagline, e.g., "Deep Cleanse. Pore Care. Visible Smoothness."]
BENEFIT_1: [specific benefit, customer-friendly language]
BENEFIT_2: [specific benefit]
BENEFIT_3: [specific benefit]
BENEFIT_4: [specific benefit]
BENEFIT_5: [specific benefit]
KEY_INGREDIENTS: [main 1-2 active ingredients]
INGREDIENT_DESCRIPTION: [one sentence about what these ingredients do]
BADGE_ICON_1: [trust badge label, e.g., "DEEP PORE CLEANSING"]
BADGE_ICON_2: [trust badge label, e.g., "BLACKHEAD CARE"]
BADGE_ICON_3: [trust badge label, e.g., "OIL CONTROL"]
BADGE_ICON_4: [trust badge label, e.g., "ALL SKIN TYPES"]
SEAL_TEXT: [circular seal text, e.g., "DEDICATED TO REAL RESULTS"]
CTA_TEXT: [call to action, e.g., "ORDER NOW"]
CLOSING_LINE: [motivational line, e.g., "CLEAR PORES, CONFIDENT YOU!"]
ACCENT_COLOR: [hex color that matches the product packaging, e.g., #2ecc71]` }
      ];
      const creative = await generateText(messages);
      trackCost('text', { mode: 'quickad' });

      // Parse structured data from AI response
      const parseField = (label) => {
        const regex = new RegExp(`${label}:\\s*(.+?)(?:\\n|$)`, 'i');
        const match = creative.match(regex);
        return match ? match[1].trim() : '';
      };

      const adData = {
        brandName: parseField('BRAND_NAME') || 'Brand',
        categoryText: parseField('CATEGORY_TEXT') || 'PREMIUM QUALITY',
        badgeText: parseField('BADGE_TEXT') || 'NEW ARRIVAL',
        productName: parseField('PRODUCT_NAME') || 'Product',
        tagline: parseField('TAGLINE') || 'Premium Quality. Trusted Results.',
        benefits: [
          parseField('BENEFIT_1') || 'Premium formulation',
          parseField('BENEFIT_2') || 'Visible results',
          parseField('BENEFIT_3') || 'Gentle on skin',
          parseField('BENEFIT_4') || 'Long-lasting effect',
          parseField('BENEFIT_5') || 'Dermatologist recommended'
        ],
        keyIngredients: parseField('KEY_INGREDIENTS') || 'Active ingredients',
        ingredientDesc: parseField('INGREDIENT_DESCRIPTION') || 'Scientifically formulated for best results',
        badges: [
          parseField('BADGE_ICON_1') || 'PREMIUM QUALITY',
          parseField('BADGE_ICON_2') || 'TESTED & PROVEN',
          parseField('BADGE_ICON_3') || 'GENTLE FORMULA',
          parseField('BADGE_ICON_4') || 'ALL SKIN TYPES'
        ],
        sealText: parseField('SEAL_TEXT') || 'DEDICATED TO REAL RESULTS',
        ctaText: parseField('CTA_TEXT') || 'ORDER NOW',
        closingLine: parseField('CLOSING_LINE') || 'YOUR BEST SELF STARTS HERE!',
        accentColor: parseField('ACCENT_COLOR') || '#d4a853',
        price: price
      };

      // Step 3: Render the HTML ad template
      renderAdTemplate(results, adData, uploadedImage);

    } catch (err) {
      results.innerHTML = '';
      showToast(err.message, 'error');
    } finally {
      generateBtn.disabled = false;
    }
  });
}

function renderAdTemplate(container, data, productImageSrc) {
  const { brandName, categoryText, badgeText, productName, tagline, benefits, keyIngredients, ingredientDesc, badges, sealText, ctaText, closingLine, accentColor, price } = data;

  // Calculate display scale to fit viewport
  const displayScale = 0.45;
  const templateWidth = 1080;
  const templateHeight = 1350;
  const displayWidth = Math.round(templateWidth * displayScale);
  const displayHeight = Math.round(templateHeight * displayScale);

  // SVG check icon for benefits
  const checkIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" style="min-width:18px;min-height:18px;"><circle cx="12" cy="12" r="11" stroke="${accentColor}" stroke-width="2" fill="none"/><path d="M7 12l3 3 7-7" stroke="${accentColor}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  const benefitsHtml = benefits.map(b => `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
      ${checkIcon}
      <span style="font-family:'Inter',sans-serif;font-size:16px;color:#ffffff;line-height:1.3;">${b}</span>
    </div>
  `).join('');

  const badgesHtml = badges.map(b => `
    <div style="display:flex;flex-direction:column;align-items:center;gap:4px;flex:1;">
      <div style="width:36px;height:36px;border-radius:50%;border:2px solid ${accentColor};display:flex;align-items:center;justify-content:center;">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="${accentColor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </div>
      <span style="font-family:'Inter',sans-serif;font-size:9px;color:#cccccc;text-align:center;text-transform:uppercase;letter-spacing:0.5px;max-width:100px;">${b}</span>
    </div>
  `).join('');

  const templateHtml = `
    <div id="quickad-template" style="
      width:${templateWidth}px;
      height:${templateHeight}px;
      position:relative;
      overflow:hidden;
      background:linear-gradient(160deg, #1a1a1a 0%, #2d2d2d 50%, #1f1f1f 100%);
      font-family:'Inter',sans-serif;
      box-sizing:border-box;
      padding:50px;
    ">
      <!-- Diagonal line pattern overlay -->
      <div style="
        position:absolute;
        top:0;left:0;right:0;bottom:0;
        background:repeating-linear-gradient(
          45deg,
          transparent,
          transparent 30px,
          rgba(255,255,255,0.02) 30px,
          rgba(255,255,255,0.02) 31px
        );
        pointer-events:none;
      "></div>

      <!-- PONNO SOMAHER watermark text -->
      <div style="
        position:absolute;
        top:50%;left:50%;
        transform:translate(-50%,-50%) rotate(-30deg);
        font-family:'Inter',sans-serif;
        font-size:120px;
        font-weight:900;
        color:rgba(255,255,255,0.03);
        white-space:nowrap;
        pointer-events:none;
        letter-spacing:20px;
      ">PONNO SOMAHER</div>

      <!-- Brand name top-left -->
      <div style="position:relative;z-index:2;">
        <div style="font-family:'Inter',sans-serif;font-size:22px;font-weight:700;color:#ffffff;letter-spacing:1px;">${brandName}</div>
        <div style="font-family:'Inter',sans-serif;font-size:13px;font-weight:500;color:#aaaaaa;letter-spacing:2px;margin-top:4px;text-transform:uppercase;">${categoryText}</div>
        <div style="
          display:inline-block;
          margin-top:12px;
          padding:6px 18px;
          background:${accentColor};
          border-radius:20px;
          font-family:'Inter',sans-serif;
          font-size:11px;
          font-weight:700;
          color:#ffffff;
          letter-spacing:1.5px;
          text-transform:uppercase;
        ">${badgeText}</div>
      </div>

      <!-- Circular seal top-right -->
      <div style="
        position:absolute;
        top:40px;right:40px;
        width:100px;height:100px;
        border-radius:50%;
        border:3px solid ${accentColor};
        display:flex;
        align-items:center;
        justify-content:center;
        text-align:center;
        z-index:3;
      ">
        <span style="font-family:'Inter',sans-serif;font-size:9px;font-weight:700;color:${accentColor};letter-spacing:0.5px;text-transform:uppercase;padding:8px;line-height:1.3;">${sealText}</span>
      </div>

      <!-- Product name headline -->
      <div style="
        position:relative;
        z-index:2;
        margin-top:30px;
        max-width:550px;
      ">
        <div style="font-family:'Inter',sans-serif;font-size:52px;font-weight:900;color:#ffffff;line-height:1.1;letter-spacing:-1px;text-transform:uppercase;">${productName}</div>
        <div style="font-family:'Inter',sans-serif;font-size:16px;color:${accentColor};margin-top:12px;font-style:italic;font-weight:400;">"${tagline}"</div>
      </div>

      <!-- Product image on right side -->
      <div style="
        position:absolute;
        top:200px;
        right:40px;
        width:400px;
        height:550px;
        display:flex;
        align-items:center;
        justify-content:center;
        z-index:2;
      ">
        <img src="${productImageSrc}" style="
          max-width:100%;
          max-height:100%;
          object-fit:contain;
          filter:drop-shadow(0 20px 40px rgba(0,0,0,0.5));
          border-radius:8px;
        " crossorigin="anonymous" />
      </div>

      <!-- KEY BENEFITS section -->
      <div style="position:relative;z-index:2;margin-top:30px;max-width:500px;">
        <div style="
          font-family:'Inter',sans-serif;
          font-size:12px;
          font-weight:700;
          color:${accentColor};
          letter-spacing:2px;
          margin-bottom:14px;
          padding-bottom:8px;
          border-bottom:2px solid ${accentColor};
          display:inline-block;
        ">KEY BENEFITS</div>
        ${benefitsHtml}
      </div>

      <!-- INFUSED WITH section -->
      <div style="position:relative;z-index:2;margin-top:24px;max-width:500px;">
        <div style="font-family:'Inter',sans-serif;font-size:12px;font-weight:700;color:${accentColor};letter-spacing:2px;margin-bottom:8px;">INFUSED WITH</div>
        <div style="font-family:'Inter',sans-serif;font-size:18px;font-weight:700;color:#ffffff;">${keyIngredients}</div>
        <div style="font-family:'Inter',sans-serif;font-size:13px;color:#aaaaaa;margin-top:4px;">${ingredientDesc}</div>
      </div>

      <!-- PRICE section -->
      <div style="position:relative;z-index:2;margin-top:24px;">
        <div style="
          display:inline-block;
          background:rgba(255,255,255,0.05);
          border:1px solid rgba(255,255,255,0.1);
          border-radius:8px;
          padding:12px 24px;
        ">
          <span style="font-family:'Inter',sans-serif;font-size:13px;color:#aaaaaa;letter-spacing:1px;">PRICE: </span>
          <span style="font-family:'Inter',sans-serif;font-size:36px;font-weight:900;color:#ffffff;">${price}</span>
          <span style="font-family:'Inter',sans-serif;font-size:18px;font-weight:500;color:#aaaaaa;"> Tk</span>
        </div>
      </div>

      <!-- Bottom strip -->
      <div style="
        position:absolute;
        bottom:0;left:0;right:0;
        padding:20px 50px 30px;
        background:linear-gradient(180deg, transparent, rgba(0,0,0,0.6));
        z-index:3;
      ">
        <!-- Trust badges row + CTA -->
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
          ${badgesHtml}
          <div style="
            margin-left:auto;
            padding:12px 28px;
            background:${accentColor};
            border-radius:25px;
            font-family:'Inter',sans-serif;
            font-size:13px;
            font-weight:700;
            color:#ffffff;
            letter-spacing:1px;
            white-space:nowrap;
          ">${ctaText} &gt;</span></div>
        </div>
        <!-- Closing line -->
        <div style="text-align:center;font-family:'Inter',sans-serif;font-size:12px;color:#888888;letter-spacing:2px;text-transform:uppercase;">${closingLine}</div>
      </div>
    </div>
  `;

  container.innerHTML = `
    <div class="result-item">
      <div style="margin-bottom:16px;">
        <button class="btn btn-primary" id="quickad-download">Download as Image</button>
      </div>
      <div id="quickad-preview" style="
        width:${displayWidth}px;
        height:${displayHeight}px;
        overflow:hidden;
        border-radius:8px;
        box-shadow:0 8px 32px rgba(0,0,0,0.4);
        margin:0 auto;
      ">
        <div id="quickad-template-wrapper" style="
          transform:scale(${displayScale});
          transform-origin:top left;
        ">
          ${templateHtml}
        </div>
      </div>
    </div>
  `;

  // Download button handler
  document.getElementById('quickad-download').addEventListener('click', async () => {
    const downloadBtn = document.getElementById('quickad-download');
    downloadBtn.disabled = true;
    downloadBtn.textContent = 'Rendering...';

    try {
      const templateEl = document.getElementById('quickad-template');
      const wrapper = document.getElementById('quickad-template-wrapper');

      // Temporarily remove scale transform for full-size render
      const originalTransform = wrapper.style.transform;
      wrapper.style.transform = 'none';

      // Also temporarily expand the preview container
      const preview = document.getElementById('quickad-preview');
      const originalWidth = preview.style.width;
      const originalHeight = preview.style.height;
      const originalOverflow = preview.style.overflow;
      preview.style.width = templateWidth + 'px';
      preview.style.height = templateHeight + 'px';
      preview.style.overflow = 'visible';

      const canvas = await html2canvas(templateEl, {
        width: templateWidth,
        height: templateHeight,
        scale: 1,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#1a1a1a'
      });

      // Restore transforms
      wrapper.style.transform = originalTransform;
      preview.style.width = originalWidth;
      preview.style.height = originalHeight;
      preview.style.overflow = originalOverflow;

      // Download as PNG
      const link = document.createElement('a');
      link.download = 'ponno-somaher-ad.png';
      link.href = canvas.toDataURL('image/png');
      link.click();

      showToast('Ad image downloaded!', 'success');
    } catch (err) {
      showToast('Download failed: ' + err.message, 'error');
    } finally {
      downloadBtn.disabled = false;
      downloadBtn.textContent = 'Download as Image';
    }
  });
}
