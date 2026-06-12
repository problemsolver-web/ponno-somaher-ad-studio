export function imageToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function downloadImage(dataUrl, filename) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename || 'ponno-somaher-post-1.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function downloadText(text, filename) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'ponno-somaher-content.txt';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    showToast('Copied to clipboard!', 'success');
  } catch (err) {
    showToast('Failed to copy to clipboard', 'error');
  }
}

export function sanitizeHTML(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

export function markdownToHTML(md) {
  if (!md) return '';

  // Strip all HTML tags from raw input to prevent XSS
  // AI output should only contain markdown syntax, not raw HTML
  let html = md.replace(/<[^>]*>/g, '');

  // Code blocks
  html = html.replace(/```([^`]*?)```/gs, '<pre><code>$1</code></pre>');

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Headers
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Bold and italic
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Unordered lists
  html = html.replace(/^[*-] (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');

  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

  // Line breaks (double newline = paragraph)
  html = html.replace(/\n\n/g, '</p><p>');
  html = html.replace(/\n/g, '<br>');

  // Wrap in paragraph if not already wrapped
  if (!html.startsWith('<')) {
    html = '<p>' + html + '</p>';
  }

  return html;
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const icons = {
    success: '\u2713',
    error: '\u2717',
    warning: '\u26A0',
    info: '\u2139'
  };

  toast.innerHTML = `<span>${icons[type] || icons.info}</span><span>${sanitizeHTML(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 300);
  }, 4000);
}

export function createImageUpload(container, onFileSelected) {
  container.innerHTML = `
    <div class="upload-zone">
      <div class="upload-zone-icon">📁</div>
      <p class="upload-zone-text">
        <strong>Click to upload</strong> or drag and drop<br>
        PNG, JPG, WEBP (max 10MB)
      </p>
      <input type="file" accept="image/png,image/jpeg,image/webp" style="display:none">
    </div>
  `;

  const zone = container.querySelector('.upload-zone');
  const input = container.querySelector('input[type="file"]');

  zone.addEventListener('click', () => input.click());

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('dragover');
  });

  zone.addEventListener('dragleave', () => {
    zone.classList.remove('dragover');
  });

  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      handleFile(file, zone, onFileSelected);
    } else {
      showToast('Please drop an image file', 'warning');
    }
  });

  input.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      handleFile(file, zone, onFileSelected);
    }
  });
}

function handleFile(file, zone, callback) {
  if (file.size > 10 * 1024 * 1024) {
    showToast('File size must be under 10MB', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    // Show preview
    let preview = zone.querySelector('.upload-preview');
    if (!preview) {
      preview = document.createElement('img');
      preview.className = 'upload-preview';
      zone.appendChild(preview);
    }
    preview.src = reader.result;

    // Update text
    const text = zone.querySelector('.upload-zone-text');
    if (text) {
      text.innerHTML = `<strong>${file.name}</strong><br>${(file.size / 1024).toFixed(1)} KB`;
    }

    if (callback) {
      callback(file, reader.result);
    }
  };
  reader.readAsDataURL(file);
}

export function formatCurrency(usd) {
  const bdt = usd * 120;
  return `$${usd.toFixed(2)} (\u09F3${Math.round(bdt)})`;
}
