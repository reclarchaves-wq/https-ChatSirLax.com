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
    message: `Salamat! You provided ${mealDelta} hot, healthy meal(s) for a student!`,
    stats: communityStats,
    dailyTrend: getSevenDayImpactTrend(),
    donor: donorName || 'Kind Community Supporter',
  });
});

// Donation & automatic server-side allocation routing (5% Gemini AI, 20% Creator Effort, 75% Student Food & Supplies)
app.post('/api/donate', async (req, res) => {
  try {
    const rawAmount = Number(req.body?.amountPhp);
    if (!Number.isFinite(rawAmount) || rawAmount < 1 || rawAmount > 100000) {
      return res.status(400).json({ error: 'Please enter a valid amount between ₱1 and ₱100,000.' });
    }

    const amountPhp = Math.round(rawAmount * 100) / 100;
    const geminiAiPhp = Math.round(amountPhp * 0.05 * 100) / 100;
    const creatorSharePhp = Math.round(amountPhp * 0.20 * 100) / 100;
    const studentFundPhp = Math.round((amountPhp - geminiAiPhp - creatorSharePhp) * 100) / 100;

    const allowedMethods = ['gcash', 'paymaya', 'qrph', 'card', 'dob', 'in-kind'] as const;
    const paymentMethod = allowedMethods.includes(req.body?.paymentMethod)
      ? req.body.paymentMethod
      : 'gcash';

    const donorName =
      typeof req.body?.donorName === 'string' && req.body.donorName.trim()
        ? req.body.donorName.trim().slice(0, 60)
        : 'Kind Supporter';
    const note =
      typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : '';

    const referenceId = `LAX-DON-${Date.now().toString(36).toUpperCase()}`;
    const allocation = {
      totalPhp: amountPhp,
      geminiAiPhp,
      creatorSharePhp,
      studentFundPhp,
      percentages: {
        geminiAi: 5,
        creatorShare: 20,
        studentFund: 75,
      },
    };

    const paymongoKey = (process.env.PAYMONGO_SECRET_KEY || '').trim();
    const personalGcashConfigured = Boolean((process.env.PERSONAL_GCASH_ACCOUNT || '').trim());
    const studentGcashConfigured = Boolean((process.env.STUDENT_FUND_GCASH_ACCOUNT || '').trim());

    const methodMap: Record<string, string[]> = {
      gcash: ['gcash'],
      paymaya: ['paymaya'],
      qrph: ['qrph', 'gcash', 'paymaya'],
      card: ['card'],
      dob: ['dob', 'dob_ubp', 'gcash', 'paymaya'],
    };

    if (
      paymentMethod !== 'in-kind' &&
      amountPhp >= 20 &&
      paymongoKey.length > 10 &&
      !paymongoKey.startsWith('MY_')
    ) {
      const originHeader = typeof req.headers?.origin === 'string' ? req.headers.origin : '';
      const returnOrigin =
        originHeader.startsWith('https://') &&
        (originHeader.endsWith('.run.app') || originHeader.endsWith('.vercel.app'))
          ? originHeader
          : (process.env.APP_URL || '').trim().startsWith('https://')
          ? (process.env.APP_URL || '').trim().replace(/\/+$/, '')
          : 'https://ais-pre-zny3pqynnj3ze7qcc35dln-843808826475.asia-east1.run.app';

      const authHeader = `Basic ${Buffer.from(`${paymongoKey}:`).toString('base64')}`;
      const checkoutRes = await fetch('https://api.paymongo.com/v1/checkout_sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
        body: JSON.stringify({
          data: {
            attributes: {
              billing: { name: donorName },
              send_email_receipt: false,
              show_description: true,
              show_line_items: true,
              description: `Chat Sir Lax Community Support (${referenceId}) — 75% Student Food & Supplies, 20% Creator Effort, 5% Gemini AI${note ? ` | Note: ${note}` : ''}`,
              line_items: [
                {
                  currency: 'PHP',
                  amount: Math.round(amountPhp * 100),
                  name: 'Chat Sir Lax Education & Student Meal Support',
                  quantity: 1,
                },
              ],
              payment_method_types: methodMap[paymentMethod] || ['gcash', 'paymaya', 'qrph', 'card', 'dob'],
              success_url: `${returnOrigin}/?tab=feeding&donation=success&ref=${encodeURIComponent(referenceId)}`,
              cancel_url: `${returnOrigin}/?tab=feeding&donation=cancelled`,
              metadata: {
                referenceId,
                paymentMethod,
                geminiSharePhp: String(geminiAiPhp),
                creatorSharePhp: String(creatorSharePhp),
                studentFundPhp: String(studentFundPhp),
                payoutTargetsReady: String(personalGcashConfigured && studentGcashConfigured),
              },
            },
          },
        }),
      });

      const checkoutData: any = await checkoutRes.json().catch(() => ({}));
      const checkoutUrl = checkoutData?.data?.attributes?.checkout_url;
      if (checkoutRes.ok && typeof checkoutUrl === 'string' && checkoutUrl.startsWith('https://')) {
        return res.status(200).json({
          mode: 'checkout',
          paymentMethod,
          checkoutUrl,
          referenceId,
          allocation,
        });
      }
    }

    const fallbackPaymentLink = (
      process.env.DONATION_CHECKOUT_URL ||
      process.env.PAYMONGO_PAYMENT_LINK ||
      ''
    ).trim();
    if (
      paymentMethod !== 'in-kind' &&
      fallbackPaymentLink.startsWith('https://')
    ) {
      return res.status(200).json({
        mode: 'checkout',
        paymentMethod,
        checkoutUrl: fallbackPaymentLink,
        referenceId,
        allocation,
        notice: `Complete your ₱${amountPhp.toFixed(2)} ${paymentMethod.toUpperCase()} support (${referenceId}) on the secure payment page (75% Student Food & Supplies, 20% Creator Effort, 5% Gemini AI).`,
      });
    }

    const notice =
      paymentMethod === 'in-kind'
        ? `In-kind supplies / meal pledge (${referenceId}) recorded! Send the reference below to our coordinator to arrange drop-off or school supply delivery.`
        : amountPhp < 20
        ? `Maraming salamat! Your ₱${amountPhp.toFixed(2)} ("Piso para sa Estudyante") pledge (${referenceId}) is recorded. Online bank/e-wallet gateways start at ₱20—you can tap "Send to Coordinator" below for a direct ₱1+ QR Ph transfer, or combine ₱20+.`
        : `Pledge ${referenceId} recorded via ${paymentMethod.toUpperCase()} (75% Student Food & Supplies, 20% Creator Effort, 5% Gemini AI). Live automatic gateway checkout activates once PAYMONGO_SECRET_KEY (or DONATION_CHECKOUT_URL) is added to server secrets; meanwhile tap "Get Transfer QR / Coordinate" below to complete your gift directly.`;

    return res.status(200).json({
      mode: 'pledge',
      paymentMethod,
      checkoutUrl: null,
      referenceId,
      allocation,
      payoutConfigured: personalGcashConfigured && studentGcashConfigured,
      notice,
    });
  } catch (error: any) {
    console.error('Error handling /api/donate:', error);
    return res.status(500).json({ error: 'Unable to process support request right now.' });
  }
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

app.get('/.well-known/assetlinks.json', (_req, res) => {
  const distAssetLinks = path.resolve(__dirname, 'dist', '.well-known', 'assetlinks.json');
  const publicAssetLinks = path.resolve(__dirname, 'public', '.well-known', 'assetlinks.json');
  const assetLinksPath = process.env.NODE_ENV === 'production' ? distAssetLinks : publicAssetLinks;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(assetLinksPath, (err) => {
    if (err && assetLinksPath !== publicAssetLinks) {
      res.sendFile(publicAssetLinks, (fallbackErr) => {
        if (fallbackErr) {
          res.status(404).json({ error: 'assetlinks.json not configured yet' });
        }
      });
    } else if (err) {
      res.status(404).json({ error: 'assetlinks.json not configured yet' });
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
