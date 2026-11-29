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

function getSafeReturnOrigin(req: any): string {
  const origin = typeof req.headers?.origin === 'string' ? req.headers.origin : '';
  if (
    origin.startsWith('https://') &&
    (origin.endsWith('.run.app') || origin.endsWith('.vercel.app'))
  ) {
    return origin;
  }
  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl.startsWith('https://')) {
    return appUrl.replace(/\/+$/, '');
  }
  return 'https://https-chat-sir-lax-com.vercel.app';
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
    const rawAmount = Number(body.amountPhp);
    if (!Number.isFinite(rawAmount) || rawAmount < 1 || rawAmount > 100000) {
      return res.status(400).json({ error: 'Please enter a valid amount between ₱1 and ₱100,000.' });
    }

    const amountPhp = Math.round(rawAmount * 100) / 100;
    const geminiAiPhp = Math.round(amountPhp * 0.05 * 100) / 100;
    const creatorSharePhp = Math.round(amountPhp * 0.20 * 100) / 100;
    const studentFundPhp = Math.round((amountPhp - geminiAiPhp - creatorSharePhp) * 100) / 100;

    const allowedMethods = ['gcash', 'paymaya', 'qrph', 'card', 'dob', 'in-kind'] as const;
    const paymentMethod = allowedMethods.includes(body.paymentMethod)
      ? body.paymentMethod
      : 'gcash';

    const donorName =
      typeof body.donorName === 'string' && body.donorName.trim()
        ? body.donorName.trim().slice(0, 60)
        : 'Kind Supporter';
    const note =
      typeof body.note === 'string' ? body.note.trim().slice(0, 200) : '';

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

    // PayMongo online checkout requires >= ₱20 (₱100 recommended for cards)
    if (
      paymentMethod !== 'in-kind' &&
      amountPhp >= 20 &&
      paymongoKey.length > 10 &&
      !paymongoKey.startsWith('MY_')
    ) {
      const returnOrigin = getSafeReturnOrigin(req);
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
}
