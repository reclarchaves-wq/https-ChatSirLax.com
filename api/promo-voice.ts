import { generatePromoVoiceSegments } from '../lib/promoEngine';

function applyCors(req: any, res: any) {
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
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
}

export default async function handler(req: any, res: any) {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { introText, featuresText, outroText } = body;
    if (
      typeof introText !== 'string' ||
      typeof featuresText !== 'string' ||
      typeof outroText !== 'string'
    ) {
      return res.status(400).json({ error: 'introText, featuresText, and outroText are required.' });
    }
    const result = await generatePromoVoiceSegments({ introText, featuresText, outroText });
    return res.status(200).json(result);
  } catch (error: any) {
    const status = typeof error?.statusCode === 'number' ? error.statusCode : 500;
    console.error('Error handling /api/promo-voice:', error);
    return res.status(status).json({ error: error?.message || 'Unable to generate promo voice.' });
  }
}
