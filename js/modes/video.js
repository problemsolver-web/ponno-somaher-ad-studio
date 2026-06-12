import { SYSTEM_PROMPT } from '../config.js';
import { generateText, analyzeImage, generateImage } from '../api.js';
import { trackCost, getQuality, isOverBudget } from '../budget.js';
import { getMemoryContext } from '../memory.js';
import { createImageUpload, showToast, markdownToHTML, copyToClipboard, downloadText, downloadImage } from '../utils.js';

export function render(container) {
  container.innerHTML = `
    <h3>Video Script Generator</h3>
    <p class="text-muted mb-2">Scene-by-scene video scripts with storyboards and directions</p>
    <div class="form-group"><label>Duration</label>
      <select class="form-select" id="video-duration">
        <option value="15s">Quick (15s, 5-7 scenes)</option>
        <option value="30s" selected>Standard (30s, 8-12 scenes)</option>
        <option value="60s">Detailed (60s, 15-20 scenes)</option>
      </select>
    </div>
    <div class="form-group"><label>Style</label>
      <select class="form-select" id="video-style">
        <option value="trendy">Trendy/Fun (fast cuts, Gen-Z)</option>
        <option value="elegant">Elegant/Premium (slow, cinematic)</option>
        <option value="educational">Educational (numbered points)</option>
        <option value="problem-solution">Problem-Solution (dramatic reveal)</option>
        <option value="asmr">ASMR/Satisfying (close-up textures)</option>
      </select>
    </div>
    <div class="form-group"><label>Product Image</label><div id="video-upload"></div></div>
    <div class="form-group"><label>Product Price (Tk)</label><input type="text" class="form-input" id="video-price" placeholder="e.g., 950"></div>
    <div class="form-group"><label>Key Selling Points</label><textarea class="form-textarea" id="video-points" placeholder="Main benefits, unique features, target audience..."></textarea></div>
    <div class="toggle-wrapper mb-2"><div class="toggle" id="video-draft-toggle"></div><span class="toggle-label">Draft Mode (text only, no storyboard images)</span></div>
    <button class="btn btn-primary" id="video-generate">Generate Video Script</button>
    <div id="video-results" class="results-container"></div>
  `;

  let uploadedImage = null;
  let isDraft = false;
  createImageUpload(document.getElementById('video-upload'), (file, dataUrl) => { uploadedImage = dataUrl; });
  document.getElementById('video-draft-toggle').addEventListener('click', (e) => { isDraft = !isDraft; e.currentTarget.classList.toggle('active', isDraft); });

  const generateBtn = document.getElementById('video-generate');
  generateBtn.addEventListener('click', async () => {
    if (isOverBudget()) { showToast('Monthly budget exceeded!', 'warning'); return; }
    if (!uploadedImage) { showToast('Please upload a product image', 'error'); return; }
    const duration = document.getElementById('video-duration').value;
    const style = document.getElementById('video-style').value;
    const price = document.getElementById('video-price').value;
    const points = document.getElementById('video-points').value;

    const results = document.getElementById('video-results');
    generateBtn.disabled = true;
    results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Writing video script...</p></div></div>';

    try {
      const analysis = await analyzeImage(uploadedImage, `Identify this product fully. Price: Tk ${price}. Key points: ${points}`);
      trackCost('vision', { mode: 'video' });

      const messages = [
        { role: 'system', content: SYSTEM_PROMPT + getMemoryContext() },
        { role: 'user', content: `Create a VIDEO SCRIPT (${duration}, ${style} style) for:\n\nProduct: ${analysis}\nPrice: Tk ${price}\nKey Points: ${points}\n\nOutput: Scene-by-scene script with timestamps, visual direction, text overlays, audio direction, transition types, caption, 15-20 hashtags, and posting strategy.\n\nAlso at the end, provide exactly 4 KEY STORYBOARD FRAMES in this format:\n[FRAME 1]: <one-sentence visual description of the scene>\n[FRAME 2]: <one-sentence visual description of the scene>\n[FRAME 3]: <one-sentence visual description of the scene>\n[FRAME 4]: <one-sentence visual description of the scene>` }
      ];
      const script = await generateText(messages);
      trackCost('text', { mode: 'video' });

      let storyboardHtml = '';
      if (!isDraft) {
        const quality = getQuality();
        // Extract 4 key frame descriptions from the script
        const framePrompts = extractFramePrompts(script, analysis, style);
        results.innerHTML = '<div class="spinner-overlay"><div><div class="spinner"></div><p class="spinner-text">Generating storyboard frames...</p></div></div>';

        for (let i = 0; i < framePrompts.length; i++) {
          try {
            const result = await generateImage(framePrompts[i], '1024x1024', quality);
            trackCost(result.model === 'gpt-image-1' ? 'image_gpt' : 'image_dalle', { quality, size: '1024x1024' });
            storyboardHtml += `<div class="result-item"><h4>Storyboard Frame ${i + 1}</h4><img src="${result.data}" alt="Frame ${i + 1}"><div class="result-actions"><button class="btn btn-sm btn-secondary frame-dl-btn" data-frame="${i + 1}">Download Frame ${i + 1}</button></div></div>`;
          } catch (e) {
            storyboardHtml += `<div class="result-item"><h4>Storyboard Frame ${i + 1}</h4><p class="text-muted">Failed: ${e.message}</p></div>`;
          }
        }
      }

      results.innerHTML = `${isDraft ? '<span class="draft-badge">Draft</span>' : ''}
        <div class="result-item"><div class="result-text">${markdownToHTML(script)}</div><div class="result-actions"><button class="btn btn-sm btn-secondary" id="video-copy">Copy Script</button><button class="btn btn-sm btn-secondary" id="video-dl">Download Script</button></div></div>
        ${storyboardHtml}`;

      document.getElementById('video-copy')?.addEventListener('click', () => copyToClipboard(script));
      document.getElementById('video-dl')?.addEventListener('click', () => downloadText(script, 'ponno-somaher-video-script.txt'));
      results.querySelectorAll('.frame-dl-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const img = btn.closest('.result-item').querySelector('img');
          if (img) downloadImage(img.src, `ponno-somaher-storyboard-frame-${btn.dataset.frame}.png`);
        });
      });
    } catch (err) { results.innerHTML = ''; showToast(err.message, 'error'); } finally { generateBtn.disabled = false; }
  });
}

function extractFramePrompts(script, analysis, style) {
  const frames = [];
  // Try to extract [FRAME N] lines from the script
  const frameRegex = /\[FRAME\s*\d+\]\s*:?\s*(.+)/gi;
  let match;
  while ((match = frameRegex.exec(script)) !== null && frames.length < 4) {
    frames.push(match[1].trim());
  }

  // If we could not extract 4 frames from the script, generate generic ones
  if (frames.length < 4) {
    const defaults = [
      `Opening shot: Product reveal with dramatic lighting, ${style} style`,
      `Close-up of product details and key features being highlighted`,
      `Product in use / application demonstration, showing benefits`,
      `Final shot: Product with price tag Tk, CTA, and Ponno Somaher PS logo`
    ];
    while (frames.length < 4) {
      frames.push(defaults[frames.length]);
    }
  }

  // Convert each frame description into a full image generation prompt
  return frames.map((desc, i) => {
    return `Storyboard frame ${i + 1} for a video ad. ${desc}. Product: ${analysis}. Style: ${style}. Ponno Somaher cosmetics store branding. Dark wood background, warm lighting, gold accents. PS logo watermark. Professional ad storyboard illustration.`;
  });
}
