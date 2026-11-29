import { createGeminiClient, warmGeminiConnection } from '../lib/tutorEngine';

export default async function handler(req: any, res: any) {
  const origin = req.headers?.origin;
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
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const genAI = createGeminiClient();
  const shouldWarm = req.query?.warm === '1' || req.query?.warm === 'true';
  const geminiAwake = shouldWarm && genAI ? await warmGeminiConnection(genAI) : Boolean(genAI);

  const openAiKey = (process.env.OPENAI_API_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '');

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

  return res.status(200).json({
    status: 'ok',
    geminiConfigured: Boolean(genAI),
    geminiAwake,
    openaiConfigured: Boolean(openAiKey.length > 10 && !openAiKey.startsWith('MY_')),
    adsenseConfigured: Boolean(adsenseClientId),
    adsenseClientId,
    time: new Date().toISOString(),
  });
}
