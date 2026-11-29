export const OFFICIAL_OWNER = {
  fullName: 'Reclar D. Chaves',
  role: 'Founder, Rightful Owner & Community Outreach Steward',
  email: 'reclarchaves@gmail.com',
  country: 'Philippines',
  appName: 'Chat Sir Lax - Simple AI Tutor & Community Hope',
  packageId: 'com.chatsirlax.app',
  effectiveDate: 'November 25, 2026',
  fundAllocation: {
    studentFoodAndSuppliesPercent: 75,
    creatorEffortPercent: 20,
    geminiAiPercent: 5,
    ownerAdminCapNote:
      '75% funds student food, school supplies & community functionality; 20% supports creator effort & maintenance; 5% keeps Gemini AI active and free for learners.',
  },
  policies: {
    conflictOfInterest:
      'All sponsorships, AdMob/sponsor ad units, and community donations designated for Chat Sir Lax are routed securely under Reclar D. Chaves to sustain student food, school supplies, creator maintenance, and free Gemini AI access.',
    verificationNotice:
      'Live GCash payment and ad payout routing details stay private on the server. When PAYMONGO_SECRET_KEY and payout accounts are configured in server secrets, donations route automatically without exposing account or split details on screen.',
  },
} as const;
