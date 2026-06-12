# Ponno Somaher Ad Studio

> AI-powered ad creative generator for **Ponno Somaher** (পণ্য সমাহার), a premium Bangladeshi cosmetics and beauty retail shop. Leverages OpenAI GPT-4o for intelligent copywriting and gpt-image-1 for stunning visual generation to produce professional ad creatives across 9 specialized modes.

## Features

| Mode | Description |
|------|-------------|
| **Post Creator** | Instagram posts and carousels with product hero shots, benefits, and CTAs |
| **Full Bundle (FBI)** | Complete ad set: Feed post, Story, Banner, and Thumbnail in one go |
| **Special/Sale** | Seasonal promotions, Eid sales, clearance events, and discount campaigns |
| **Before/After** | Transformation visuals showing product results with split-screen layouts |
| **Video Script** | Scene-by-scene video scripts with storyboards, timestamps, and directions |
| **Testimonial** | Social proof creatives with real customer reviews and rating visuals |
| **Content Calendar** | Monthly content strategy with daily plans, hashtags, and posting times |
| **Analytics** | Performance feedback loop with optimization recommendations |
| **Competitor Analysis** | Rival analysis with positioning maps and counter-move strategies |

## Tech Stack

- **HTML5** - Semantic markup with accessibility in mind
- **CSS3** - Custom properties, grid/flexbox layout, dark premium theme
- **Vanilla JavaScript (ES6 Modules)** - Zero dependencies, native module system
- **OpenAI API** - GPT-4o for text, gpt-image-1 for image generation

## Quick Start

1. **Clone or download** the repository:
   ```bash
   git clone https://github.com/your-username/ponno-somaher-ad-studio.git
   cd ponno-somaher-ad-studio
   ```

2. **Serve the files** using any static server:
   ```bash
   npx serve
   # or
   python -m http.server 8000
   ```
   Alternatively, open `index.html` directly in a modern browser (ES6 module support required).

3. **Enter your OpenAI API key** when prompted on first launch.

4. **Select a mode** from the dashboard and start creating ad creatives.

## API Requirements

- **OpenAI API key** with access to the following models:
  - `gpt-4o` - Used for all text generation (copy, scripts, strategies)
  - `gpt-image-1` - Used for ad creative image generation
- If `gpt-image-1` is not available on your account, the app falls back to `dall-e-3` automatically.

## File Structure

```
ponno-somaher-ad-studio/
├── index.html              # Main entry point
├── css/
│   └── style.css           # All styles (dark theme, components, responsive)
├── js/
│   ├── app.js              # Main application (routing, settings, dashboard)
│   ├── api.js              # OpenAI API integration (text + image)
│   ├── config.js           # System prompt, mode definitions, pricing
│   ├── budget.js           # Monthly budget tracking and limits
│   ├── memory.js           # Analytics memory / learning log
│   ├── utils.js            # Shared utilities (toast, sanitize, clipboard)
│   └── modes/
│       ├── post.js         # Post Creator mode
│       ├── fbi.js          # Full Bundle mode
│       ├── special.js      # Special/Sale mode
│       ├── beforeafter.js  # Before/After mode
│       ├── video.js        # Video Script mode
│       ├── testimonial.js  # Testimonial mode
│       ├── calendar.js     # Content Calendar mode
│       ├── analytics.js    # Analytics mode
│       └── competitor.js   # Competitor Analysis mode
├── assets/
│   └── logo.svg            # Ponno Somaher PS monogram logo
└── README.md
```

## Key Features

- **Draft Mode** - Preview ad copy and layout without spending on image generation; review and refine before committing API credits
- **Analytics Memory** - Persistent learning log that records performance insights and adapts future content recommendations over time
- **Budget Tracking** - Monthly spending limits with real-time tracking and warnings before exceeding thresholds; supports per-image cost tiers (low/medium/high quality)
- **Dark Premium Theme** - Professional dark UI with gold accents and Bengali font support via Google Fonts (Hind Siliguri)

## Security Notes

- API key is stored in `localStorage` only and never transmitted to any server other than OpenAI
- All AI-generated output is sanitized before HTML rendering to prevent XSS
- No external scripts are loaded beyond Google Fonts for Bengali typography

## Deployment

Deploy to any static hosting provider with zero build step:

- [Netlify](https://netlify.com) - Drag and drop the project folder
- [GitHub Pages](https://pages.github.com) - Push to a `gh-pages` branch
- [Vercel](https://vercel.com) - Import the repository directly
- Any web server capable of serving static files

No bundler, no transpiler, no configuration required.

## License

All rights reserved. This project is proprietary to Ponno Somaher.
