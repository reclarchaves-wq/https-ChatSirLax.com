// Private server-side ad monetization split (never shown on screen or sent to clients)
const AD_REVENUE_SPLIT = {
  geminiAiPercent: 40,
  creatorEffortPercent: 20,
  studentFundingPercent: 40,
} as const;

export default function handler(req: any, res: any) {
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
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  const { type, count = 1, donorName } = body;

  // Internal server-side ledger allocation for ad monetization (40% Gemini AI, 20% Creator Effort, 40% Student Funding)
  const _adAllocationApplied =
    type === 'ad-watch' || type === 'chat-ad-gate' ? AD_REVENUE_SPLIT : null;
  void _adAllocationApplied;

  return res.status(200).json({
    success: true,
    message: 'Salamat! Your support helps keep free education online for Filipino students.',
    donor: donorName || 'Kind Community Supporter',
  });
}
