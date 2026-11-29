export default function handler(_req: any, res: any) {
  const rawPub = (
    process.env.ADSENSE_PUBLISHER_ID ||
    process.env.ADSENSE_CLIENT_ID ||
    process.env.VITE_ADSENSE_CLIENT_ID ||
    ''
  ).trim();
  const normalizedPub = rawPub.startsWith('ca-') ? rawPub.slice(3) : rawPub;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  if (/^pub-\d{10,20}$/.test(normalizedPub)) {
    return res.status(200).send(`google.com, ${normalizedPub}, DIRECT, f08c47fec0942fa0\n`);
  }
  return res
    .status(404)
    .send('# Google AdSense publisher ID not configured yet (set ADSENSE_PUBLISHER_ID or VITE_ADSENSE_CLIENT_ID).\n');
}
