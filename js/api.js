const API_BASE = 'https://api.openai.com/v1';
const LS_KEY = 'ps_api_key';

export function getApiKey() {
  return localStorage.getItem(LS_KEY) || '';
}

export function setApiKey(key) {
  if (key && key.trim()) {
    localStorage.setItem(LS_KEY, key.trim());
  } else {
    localStorage.removeItem(LS_KEY);
  }
}

function getHeaders() {
  const key = getApiKey();
  if (!key) {
    throw new Error('API key not configured. Please set your OpenAI API key in Settings.');
  }
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${key}`
  };
}

export async function generateText(messages) {
  const headers = getHeaders();

  const response = await fetch(`${API_BASE}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: 'gpt-4o',
      messages,
      max_tokens: 4096,
      temperature: 0.7
    })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || `API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

export async function analyzeImage(base64Image, prompt) {
  const headers = getHeaders();

  const messages = [
    {
      role: 'user',
      content: [
        {
          type: 'text',
          text: prompt
        },
        {
          type: 'image_url',
          image_url: {
            url: base64Image,
            detail: 'high'
          }
        }
      ]
    }
  ];

  const response = await fetch(`${API_BASE}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: 'gpt-4o',
      messages,
      max_tokens: 4096,
      temperature: 0.7
    })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || `Vision API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

export async function generateImage(prompt, size = '1024x1024', quality = 'medium') {
  const headers = getHeaders();

  // Primary: gpt-image-1
  try {
    const response = await fetch(`${API_BASE}/images/generations`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gpt-image-1',
        prompt,
        n: 1,
        size,
        quality
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const status = response.status;
      const message = error.error?.message || `Image API error: ${status}`;
      // Only fall back on 5xx or 429 (rate limit). For 400-level errors
      // (content policy, bad request), re-throw immediately since dall-e-3
      // will also reject the same content.
      if (status >= 400 && status < 500 && status !== 429) {
        throw new Error(message);
      }
      const err = new Error(message);
      err.retryable = true;
      throw err;
    }

    const data = await response.json();
    return {
      model: 'gpt-image-1',
      data: data.data[0].b64_json ? `data:image/png;base64,${data.data[0].b64_json}` : data.data[0].url
    };
  } catch (primaryError) {
    // Only fall back to dall-e-3 on retryable errors (5xx, 429, network failures)
    if (primaryError.retryable !== true && primaryError.name !== 'TypeError') {
      throw primaryError;
    }

    console.warn('gpt-image-1 failed, falling back to dall-e-3:', primaryError.message);

    const dalleSize = size === '1024x1536' || size === '1536x1024' ? '1792x1024' : '1024x1024';
    const dalleQuality = quality === 'high' ? 'hd' : 'standard';

    const response = await fetch(`${API_BASE}/images/generations`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'dall-e-3',
        prompt,
        n: 1,
        size: dalleSize,
        quality: dalleQuality
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || `DALL-E 3 fallback also failed: ${response.status}`);
    }

    const data = await response.json();
    return {
      model: 'dall-e-3',
      data: data.data[0].url
    };
  }
}
