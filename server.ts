import express from 'express';
import http from 'http';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  createGeminiClient,
  generateTutorReply,
  warmGeminiConnection,
} from './lib/tutorEngine';
import {
  generateCustomVisionScript,
  generatePromoVoiceSegments,
  synthesizeSirLaxSpeech,
} from './lib/promoEngine';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json());

// Allow Capacitor APK WebView and hosted preview origins
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (
    origin &&
    (origin === 'https://localhost' ||
      origin === 'http://localhost' ||
      origin === 'capacitor://localhost' ||
      origin.startsWith('http://localhost:') ||
      origin.endsWith('.vercel.app') ||
      origin.endsWith('.run.app'))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// Initialize Google GenAI if real key is present
const genAI = createGeminiClient();

// In-memory community impact data with persistent increments
const BASELINE_MEALS_SERVED = 14890;
const BASELINE_HOMEWORK_SOLVED = 52180;

let communityStats = {
  mealsServed: BASELINE_MEALS_SERVED,
  collegeYouthSupported: 342,
  homeworkSolved: BASELINE_HOMEWORK_SOLVED,
  communitiesReached: 31,
  offlinePacksDownloaded: 8460,
  adSponsoredMeals: 2150,
};

type UsagePlatform = 'android-apk' | 'mobile-web' | 'desktop-web';

const getManilaDateKey = (offsetDays = 0): string =>
  new Date(Date.now() + 8 * 3600 * 1000 + offsetDays * 86400 * 1000).toISOString().slice(0, 10);

const formatShortManilaDate = (dateKey: string): string => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
};

const SEED_DAILY_WEIGHTS: Array<{ mealsServed: number; homeworkSolved: number }> = [
  { mealsServed: 265, homeworkSolved: 890 },
  { mealsServed: 290, homeworkSolved: 960 },
  { mealsServed: 310, homeworkSolved: 1040 },
  { mealsServed: 280, homeworkSolved: 985 },
  { mealsServed: 340, homeworkSolved: 1120 },
  { mealsServed: 365, homeworkSolved: 1215 },
  { mealsServed: 310, homeworkSolved: 1100 },
];

const dailyImpactMap = new Map<string, { mealsServed: number; homeworkSolved: number }>();

function ensureSevenDayImpactWindow() {
  for (let i = 0; i < 7; i += 1) {
    const offset = i - 6; // -6 .. 0
    const key = getManilaDateKey(offset);
    if (!dailyImpactMap.has(key)) {
      const seed = SEED_DAILY_WEIGHTS[i];
      dailyImpactMap.set(key, {
        mealsServed: seed.mealsServed,
        homeworkSolved: seed.homeworkSolved,
      });
    }
  }
}
ensureSevenDayImpactWindow();

function recordDailyImpactIncrement(field: 'mealsServed' | 'homeworkSolved', delta: number) {
  ensureSevenDayImpactWindow();
  const todayKey = getManilaDateKey(0);
  const current = dailyImpactMap.get(todayKey) || { mealsServed: 310, homeworkSolved: 1100 };
  dailyImpactMap.set(todayKey, {
    ...current,
    [field]: current[field] + delta,
  });
}

function getSevenDayImpactTrend() {
  ensureSevenDayImpactWindow();
  const rawDays = Array.from({ length: 7 }, (_, idx) => {
    const offset = idx - 6;
    const key = getManilaDateKey(offset);
    const entry = dailyImpactMap.get(key) || SEED_DAILY_WEIGHTS[idx];
    return {
      date: key,
      label: offset === 0 ? `${formatShortManilaDate(key)} (Today)` : formatShortManilaDate(key),
      mealsServed: entry.mealsServed,
      homeworkSolved: entry.homeworkSolved,
    };
  });

  const total7dMeals = rawDays.reduce((acc, d) => acc + d.mealsServed, 0);
  const total7dHomework = rawDays.reduce((acc, d) => acc + d.homeworkSolved, 0);
  let runningMeals = Math.max(0, communityStats.mealsServed - total7dMeals);
  let runningHomework = Math.max(0, communityStats.homeworkSolved - total7dHomework);

  return rawDays.map((day) => {
    runningMeals += day.mealsServed;
    runningHomework += day.homeworkSolved;
    return {
      ...day,
      cumulativeMeals: runningMeals,
      cumulativeHomework: runningHomework,
    };
  });
}

const activeSessions = new Map<string, { lastSeen: number; platform: UsagePlatform }>();
const seenSessions = new Set<string>();
let usageDayKey = getManilaDateKey();
const todayVisitors = new Set<string>();
let liveChatsCount = 0;

function rollUsageDayIfNeeded() {
  const currentDay = getManilaDateKey();
  if (currentDay !== usageDayKey) {
    usageDayKey = currentDay;
    todayVisitors.clear();
  }
}

function getUsageSummary() {
  rollUsageDayIfNeeded();
  const now = Date.now();
  const cutoff = now - 90_000;
  let androidApk = 0;
  let mobileWeb = 0;
  let desktopWeb = 0;

  for (const [sid, info] of activeSessions.entries()) {
    if (info.lastSeen < cutoff) {
      activeSessions.delete(sid);
    } else if (info.platform === 'android-apk') {
      androidApk += 1;
    } else if (info.platform === 'mobile-web') {
      mobileWeb += 1;
    } else {
      desktopWeb += 1;
    }
  }

  return {
    activeNow: activeSessions.size,
    todayVisitors: todayVisitors.size,
    totalSessions: seenSessions.size,
    liveChatsCount,
    breakdown: {
      androidApk,
      mobileWeb,
      desktopWeb,
    },
  };
}

app.post('/api/usage/ping', (req, res) => {
  rollUsageDayIfNeeded();
  const rawSid = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim().slice(0, 64) : '';
  const rawVid = typeof req.body?.visitorId === 'string' ? req.body.visitorId.trim().slice(0, 64) : '';
  const rawPlatform = req.body?.platform;
  const platform: UsagePlatform =
    rawPlatform === 'android-apk' || rawPlatform === 'mobile-web' || rawPlatform === 'desktop-web'
      ? rawPlatform
      : 'desktop-web';

  if (rawSid) {
    activeSessions.set(rawSid, { lastSeen: Date.now(), platform });
    seenSessions.add(rawSid);
  }
  if (rawVid) {
    todayVisitors.add(rawVid);
  }

  res.json(getUsageSummary());
});

app.get('/api/usage', (_req, res) => {
  res.json(getUsageSummary());
});

// API route for chat with Sir Lax (Gemini only)
app.post('/api/chat', async (req, res) => {
  try {
    const { message, mode, gradeLevel, courseTrack, language, history, studentProfile } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message is required' });
    }

    const activeClient = genAI || createGeminiClient();
    const result = await generateTutorReply(activeClient, {
      message,
      mode,
      gradeLevel,
      courseTrack,
      language,
      history,
      studentProfile,
    });

    communityStats.homeworkSolved += 1;
    recordDailyImpactIncrement('homeworkSolved', 1);
    liveChatsCount += 1;
    return res.json(result);
  } catch (error: any) {
    const status = typeof error?.statusCode === 'number' ? error.statusCode : 500;
    console.error('Error handling /api/chat:', error);
    return res.status(status).json({ error: error?.message || 'Internal server error' });
  }
});

// Generate natural human Sir Lax voice audio for "Listen to Sir Lax"
app.post('/api/speak', async (req, res) => {
  try {
    const { text } = req.body || {};
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Text is required for speech.' });
    }
    const result = await synthesizeSirLaxSpeech(text);
    return res.json(result);
  } catch (error: any) {
    const status = typeof error?.statusCode === 'number' ? error.statusCode : 500;
    console.warn('Note handling /api/speak:', error?.message || error);
    return res.status(status).json({ error: error?.message || 'Unable to generate Sir Lax voice.' });
  }
});

// Generate 20-second Sir Lax vision narration via TTS
app.post('/api/promo-voice', async (req, res) => {
  try {
    const { introText, featuresText, outroText } = req.body || {};
    if (
      typeof introText !== 'string' ||
      typeof featuresText !== 'string' ||
      typeof outroText !== 'string'
    ) {
      return res.status(400).json({ error: 'introText, featuresText, and outroText are required.' });
    }
    const result = await generatePromoVoiceSegments({ introText, featuresText, outroText });
    return res.json(result);
  } catch (error: any) {
    const status = typeof error?.statusCode === 'number' ? error.statusCode : 500;
    console.error('Error handling /api/promo-voice:', error);
    return res.status(status).json({ error: error?.message || 'Unable to generate promo voice.' });
  }
});

// Customize 20-second vision script for Principal, Barangay, or OFW outreach
app.post('/api/promo-script', async (req, res) => {
  try {
    const { audience, placeName, language } = req.body || {};
    const script = await generateCustomVisionScript({ audience, placeName, language });
    return res.json({ script });
  } catch (error: any) {
    const status = typeof error?.statusCode === 'number' ? error.statusCode : 500;
    console.error('Error handling /api/promo-script:', error);
    return res.status(status).json({ error: error?.message || 'Unable to customize promo script.' });
  }
});

// Direct attachment download for the 20-second Kabacan HD MP4 briefing video
app.get('/api/download-vision-video', (_req, res) => {
  const publicVideoPath = path.resolve(__dirname, 'public', 'downloads', 'chat-sir-lax-kabacan-20s.mp4');
  const distVideoPath = path.resolve(__dirname, 'dist', 'downloads', 'chat-sir-lax-kabacan-20s.mp4');
  const targetPath = fs.existsSync(publicVideoPath)
    ? publicVideoPath
    : fs.existsSync(distVideoPath)
    ? distVideoPath
    : null;

  if (!targetPath) {
    return res.status(404).json({ error: 'The 20-second MP4 video file was not found on the server.' });
  }

  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Content-Disposition', 'attachment; filename="chat-sir-lax-kabacan-20s.mp4"');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.sendFile(targetPath);
});

// Community impact API
app.get('/api/impact', (_req, res) => {
  res.json({
    success: true,
    stats: communityStats,
    dailyTrend: getSevenDayImpactTrend(),
    recentDrives: [
      {
        id: '1',
        title: 'Barangay San Roque Children & Youth Feeding Drive',
        date: 'Recent Outreach',
        meals: 350,
        collegeYouthAssisted: 45,
        location: 'Community Covered Court',
        highlight: 'Hot chicken arroz caldo with eggs, free school notebooks, and 2-hour free math tutoring.',
      },
      {
        id: '2',
        title: 'College Dreamers Study Pantry & Midnight Snacks',
        date: 'Last Weekend',
        meals: 180,
        collegeYouthAssisted: 85,
        location: 'State University Dormitory Hub',
        highlight: 'Nutritious meals & printable formula sheets for working students during midterm exams.',
      },
      {
        id: '3',
        title: 'Riverside Elementary DIY Science & Recycled Art Workshop',
        date: 'Two Weeks Ago',
        meals: 220,
        collegeYouthAssisted: 30,
        location: 'Sitio Riverside Chapel Hall',
        highlight: 'Built 80 homemade bottle-sprinklers and solar oven prototypes using recycled cardboard boxes.',
      },
    ],
  });
});

// Private server-side ad monetization split (never shown on screen or sent to clients)
const AD_REVENUE_SPLIT = {
  geminiAiPercent: 40,
  creatorEffortPercent: 20,
  studentFundingPercent: 40,
} as const;

// Sponsor meal or watch ad unit to feed a student / continue chatting
app.post('/api/support-meal', (req, res) => {
  const { type, count = 1, donorName } = req.body || {};
  const mealDelta = Number(count) || 1;
  communityStats.mealsServed += mealDelta;
  recordDailyImpactIncrement('mealsServed', mealDelta);
  if (type === 'ad-watch' || type === 'chat-ad-gate') {
    communityStats.adSponsoredMeals += 1;
    void AD_REVENUE_SPLIT;
  }
  res.json({
    success: true,
    message: 'Salamat! Your support helps keep free education online for Filipino students.',
    stats: communityStats,
    dailyTrend: getSevenDayImpactTrend(),
    donor: donorName || 'Community Supporter',
  });
});

// Health check + debounced Gemini keep-awake endpoint
app.get('/api/health', async (req, res) => {
  const activeClient = genAI || createGeminiClient();
  const openAiKey = (process.env.OPENAI_API_KEY || '').trim();
  const shouldWarm = req.query?.warm === '1' || req.query?.warm === 'true';
  const geminiAwake = shouldWarm && activeClient
    ? await warmGeminiConnection(activeClient)
    : Boolean(activeClient);

  const rawAdSense = (
    process.env.ADSENSE_PUBLISHER_ID ||
    process.env.ADSENSE_CLIENT_ID ||
    process.env.VITE_ADSENSE_CLIENT_ID ||
    ''
  ).trim();
  const adsenseClientId = /^ca-pub-\d{10,20}$/.test(rawAdSense)
    ? rawAdSense
    : /^pub-\d{10,20}$/.test(rawAdSense)
    ? `ca-${rawAdSense}`
    : '';

  res.json({
    status: 'ok',
    geminiConfigured: Boolean(activeClient),
    geminiAwake,
    openaiConfigured: openAiKey.length > 10 && !openAiKey.startsWith('MY_'),
    adsenseConfigured: Boolean(adsenseClientId),
    adsenseClientId,
    time: new Date().toISOString(),
  });
});

// Serve W3C Web Application Manifest with standard application/manifest+json MIME type
const serveManifest = (_req: express.Request, res: express.Response) => {
  const distManifest = path.resolve(__dirname, 'dist', 'manifest.json');
  const publicManifest = path.resolve(__dirname, 'public', 'manifest.json');
  const manifestPath = process.env.NODE_ENV === 'production' ? distManifest : publicManifest;
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(manifestPath, (err) => {
    if (err && manifestPath !== publicManifest) {
      res.sendFile(publicManifest);
    }
  });
};

app.get('/manifest.json', serveManifest);
app.get('/manifest.webmanifest', serveManifest);

app.get('/sw.js', (_req, res) => {
  const distSw = path.resolve(__dirname, 'dist', 'sw.js');
  const publicSw = path.resolve(__dirname, 'public', 'sw.js');
  const swPath = process.env.NODE_ENV === 'production' ? distSw : publicSw;
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(swPath, (err) => {
    if (err && swPath !== publicSw) {
      res.sendFile(publicSw);
    }
  });
});

const getNormalizedAdSenseIds = (): { pubId: string; clientId: string } | null => {
  const raw = (
    process.env.ADSENSE_PUBLISHER_ID ||
    process.env.ADSENSE_CLIENT_ID ||
    process.env.VITE_ADSENSE_CLIENT_ID ||
    ''
  ).trim();
  const pubId = raw.startsWith('ca-') ? raw.slice(3) : raw;
  if (!/^pub-\d{10,20}$/.test(pubId)) {
    return null;
  }
  return { pubId, clientId: `ca-${pubId}` };
};

const injectAdSenseHeadTags = (html: string): string => {
  const ids = getNormalizedAdSenseIds();
  if (!ids || html.includes('google-adsense-account')) {
    return html;
  }
  return html.replace(
    '</head>',
    `  <meta name="google-adsense-account" content="${ids.clientId}" />\n    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ids.clientId}" crossorigin="anonymous"></script>\n  </head>`
  );
};

app.get('/ads.txt', (_req, res) => {
  const ids = getNormalizedAdSenseIds();
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  if (ids) {
    res.send(`google.com, ${ids.pubId}, DIRECT, f08c47fec0942fa0\n`);
    return;
  }
  res
    .status(404)
    .send('# Google AdSense publisher ID not configured yet (set ADSENSE_PUBLISHER_ID or VITE_ADSENSE_CLIENT_ID).\n');
});

app.get('/robots.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send('User-agent: *\nAllow: /\n\nUser-agent: Mediapartners-Google\nAllow: /\n');
});

// Development or Production static serving
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  httpServer.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`Port ${PORT} is in use, retrying connection in 1 second...`);
      setTimeout(() => {
        try {
          httpServer.close();
        } catch (_) {}
        httpServer.listen(PORT, '0.0.0.0');
      }, 1000);
    } else {
      console.error('Server listen error:', err);
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { dotfiles: 'allow', index: false }));
    app.get('*', (_req, res) => {
      try {
        const html = fs.readFileSync(distIndexPath, 'utf-8');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(injectAdSenseHeadTags(html));
      } catch {
        res.sendFile(distIndexPath);
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Chat Sir Lax server running on http://0.0.0.0:${PORT}`);
    const client = genAI || createGeminiClient();
    if (client) {
      warmGeminiConnection(client).catch(() => {});
    }
  });

  const serverWarmTimer = setInterval(() => {
    const client = genAI || createGeminiClient();
    if (client) {
      warmGeminiConnection(client).catch(() => {});
    }
  }, 10 * 60 * 1000);

  process.on('SIGTERM', () => {
    clearInterval(serverWarmTimer);
    try {
      httpServer.close();
    } catch (_) {}
  });
}

startServer();
