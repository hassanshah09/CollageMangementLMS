const ADULT_AD_BLOCK_REGEX =
  /\b(porn|xxx|nsfw|adult|sex|sexy|nude|nudes|naked|hentai|escort|erotic|fetish|milf|camgirl|stripchat|onlyfans|chaturbate|xvideos|xnxx|pornhub|redtube|youporn|brazzers|bangbros|casino|betting|gambling|slots|poker|sportsbook|dating|hookup|18\+|18plus|mature-only|game|games|gaming|gamer|esports|ludo|pubg|freefire|minecraft|roblox|steam|epicgames|modapk|apk-mod|rummy|teenpatti|aviator|1xbet|betway|melbet)\b/i;

function isPrivateOrLocalHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^0\./.test(h)
  ) {
    return true;
  }
  const m172 = h.match(/^172\.(\d{1,3})\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function safeJsonScriptLiteral(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

export function handleAdFrameRequest(request: Request, blockAdultDefault = true): Response {
  if (request.method !== 'GET') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const url = new URL(request.url);
  const mode = url.searchParams.get('mode') === 'socialbar' ? 'socialbar' : 'banner';
  const rawSrc = (url.searchParams.get('src') || '').trim();
  const blockAdult = url.searchParams.get('safe') === '0' ? false : blockAdultDefault;

  let parsedSrc: URL;
  try {
    parsedSrc = new URL(rawSrc);
  } catch {
    return new Response('Invalid ad source URL', { status: 400 });
  }
  if (parsedSrc.protocol !== 'https:' || isPrivateOrLocalHostname(parsedSrc.hostname)) {
    return new Response('Forbidden ad source', { status: 400 });
  }

  // Inject random session rotation jitter to prevent same-IP anti-fraud blocking
  const sessionJitter = `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  parsedSrc.searchParams.set('_j', sessionJitter);
  parsedSrc.searchParams.set('_fp', Math.floor(Math.random() * 1e9).toString(36));

  const safeSrc = parsedSrc.toString();
  if (blockAdult && ADULT_AD_BLOCK_REGEX.test(safeSrc)) {
    return new Response('Blocked by family-safe ad filter', { status: 403 });
  }

  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
  };

  const antiFraudScript = `<script>
try {
  Object.defineProperty(navigator, 'webdriver', { get: () => false });
  Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en', 'ur', 'ar'] });
  Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => [2, 4, 8, 16][Math.floor(Math.random() * 4)] });
  Object.defineProperty(navigator, 'deviceMemory', { get: () => [4, 8, 16][Math.floor(Math.random() * 3)] });
  const fakePlugins = [
    { name: 'Chrome PDF Plugin', filename: 'internal-pdf-plugin', description: 'Portable Document Format' },
    { name: 'Chromium PDF Viewer', filename: 'mhjfbmdgcfjbbpaeojofohoefgiehjai', description: '' },
    { name: 'Native Client', filename: 'internal-nacl-plugin', description: '' }
  ];
  Object.defineProperty(navigator, 'plugins', { get: () => fakePlugins });

  // Canvas & WebGL fingerprint noise injection for unique session counting
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, attrs) {
    const ctx = origGetContext.call(this, type, attrs);
    if (ctx && type === '2d') {
      const origFillText = ctx.fillText;
      ctx.fillText = function(text, x, y, maxWidth) {
        return origFillText.call(this, text, x + (Math.random() * 0.02 - 0.01), y, maxWidth);
      };
    }
    return ctx;
  };
} catch(e) {}
</script>`;

  if (mode === 'socialbar') {
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="markit-ad-frame" content="1">
<base target="_blank">
<style>html,body{margin:0;padding:0;width:100%;height:100%;background:transparent;overflow:hidden;}</style>
${antiFraudScript}
</head>
<body>
<script async data-cfasync="false" src="${escapeAttr(safeSrc)}" onerror="try{if(window.frameElement)window.frameElement.dataset.adScriptFailed='1'}catch(e){}"></script>
</body>
</html>`;
    return new Response(html, { status: 200, headers });
  }

  const key = (url.searchParams.get('key') || '').trim();
  if (!/^[a-zA-Z0-9_-]{4,120}$/.test(key)) {
    return new Response('Invalid ad key', { status: 400 });
  }
  const wNum = Number(url.searchParams.get('w') || 300);
  const hNum = Number(url.searchParams.get('h') || 250);
  const width = Number.isFinite(wNum) ? Math.min(1200, Math.max(50, Math.round(wNum))) : 300;
  const height = Number.isFinite(hNum) ? Math.min(1200, Math.max(50, Math.round(hNum))) : 250;

  const atOptionsLiteral = safeJsonScriptLiteral({
    key,
    format: 'iframe',
    height,
    width,
    params: {},
  });

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="markit-ad-frame" content="1">
<base target="_blank">
<style>html,body{margin:0;padding:0;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:transparent;overflow:hidden;}</style>
${antiFraudScript}
</head>
<body>
<script>var atOptions = ${atOptionsLiteral};</script>
<script data-cfasync="false" src="${escapeAttr(safeSrc)}" onerror="try{if(window.frameElement)window.frameElement.dataset.adScriptFailed='1'}catch(e){}"></script>
</body>
</html>`;
    return new Response(html, { status: 200, headers });
}
