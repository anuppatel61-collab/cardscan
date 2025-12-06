# CardSnap - Business Card Scanner

A simple PWA to scan business cards and export to CSV, Excel (with thumbnails), or vCard for contacts.

## Features

- 📷 **Snap or Upload** - Take a photo or upload an image
- 🤖 **AI-Powered OCR** - Uses Claude AI to extract contact info
- ✏️ **Edit & Review** - Fix any OCR errors before exporting
- 📄 **Export CSV** - Simple, universal format
- 📊 **Export Excel** - **With thumbnails!** (unique feature)
- 👤 **Export vCard** - Add directly to Google/iPhone contacts
- 📱 **PWA** - Install on your phone like a native app

## Quick Start

### 1. Clone and Install

```bash
git clone <your-repo>
cd cardsnap
npm install
```

### 2. Set Environment Variable

```bash
export ANTHROPIC_API_KEY=your_api_key_here
```

### 3. Run

```bash
npm start
```

Open http://localhost:3000 on your phone or computer.

## Deployment Options

### Option A: Railway (Recommended - Free tier available)

1. Push to GitHub
2. Connect Railway to your repo
3. Add environment variable: `ANTHROPIC_API_KEY`
4. Deploy automatically

### Option B: Render

1. Push to GitHub
2. Create new Web Service on Render
3. Add environment variable: `ANTHROPIC_API_KEY`
4. Deploy

### Option C: Vercel (Serverless)

Requires converting to serverless functions - see `/api` folder structure.

### Option D: Your own VPS

```bash
# Install Node.js 18+
# Clone repo
npm install
export ANTHROPIC_API_KEY=your_key
npm start

# Use PM2 for production
npm install -g pm2
pm2 start server.js --name cardsnap
```

## Custom Domain

1. Deploy to any platform above
2. Add custom domain in platform settings
3. Update `manifest.json` start_url if needed

## Generating App Icons

Create 192x192 and 512x512 PNG icons and place in `/public`:
- `icon-192.png`
- `icon-512.png`

You can use the SVG in the HTML header as a base.

## Cost Estimate

- **Claude API**: ~$0.003 per card scan (Sonnet model)
- **Hosting**: Free tier on Railway/Render for low usage
- **Domain**: $10-15/year (optional)

At 1,000 scans/month = ~$3/month API cost

## Revenue Model Ideas

1. **Freemium**: 5 free scans/month, $4.99/month unlimited
2. **One-time**: $9.99 lifetime access
3. **Pay-per-use**: $0.10 per scan (no commitment)

## Tech Stack

- Frontend: Vanilla JS, CSS (no framework = fast)
- Backend: Node.js + Express
- AI: Claude API (Anthropic)
- Excel: ExcelJS library
- PWA: Service Worker + Manifest

## License

MIT
