export default function handler(req: any, res: any) {
  const origin = req.headers?.origin;
  if (
    origin &&
    (origin === 'https://localhost' ||
      origin === 'http://localhost' ||
      origin === 'capacitor://localhost' ||
      origin.startsWith('http://localhost:'))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const mealsServed = 14890;
  const homeworkSolved = 52180;
  const seedDays = [
    { meals: 265, homework: 890 },
    { meals: 290, homework: 960 },
    { meals: 310, homework: 1040 },
    { meals: 280, homework: 985 },
    { meals: 340, homework: 1120 },
    { meals: 365, homework: 1215 },
    { meals: 310, homework: 1100 },
  ];
  const totalMeals7d = seedDays.reduce((s, d) => s + d.meals, 0);
  const totalHomework7d = seedDays.reduce((s, d) => s + d.homework, 0);
  let runMeals = mealsServed - totalMeals7d;
  let runHomework = homeworkSolved - totalHomework7d;

  const dailyTrend = seedDays.map((d, idx) => {
    const offset = idx - 6;
    const dateKey = new Date(Date.now() + 8 * 3600 * 1000 + offset * 86400 * 1000).toISOString().slice(0, 10);
    const [y, m, dayNum] = dateKey.split('-').map(Number);
    const shortLabel = new Date(Date.UTC(y, (m || 1) - 1, dayNum || 1)).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    runMeals += d.meals;
    runHomework += d.homework;
    return {
      date: dateKey,
      label: offset === 0 ? `${shortLabel} (Today)` : shortLabel,
      mealsServed: d.meals,
      homeworkSolved: d.homework,
      cumulativeMeals: runMeals,
      cumulativeHomework: runHomework,
    };
  });

  return res.status(200).json({
    success: true,
    stats: {
      mealsServed,
      collegeYouthSupported: 342,
      homeworkSolved,
      communitiesReached: 31,
      offlinePacksDownloaded: 8460,
      adSponsoredMeals: 2150,
    },
    dailyTrend,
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
}
