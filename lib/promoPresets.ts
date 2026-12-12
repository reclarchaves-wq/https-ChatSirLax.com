export type PromoAudience = 'principal' | 'barangay' | 'ofw';

export interface PromoFeatureSlide {
  id: string;
  badge: string;
  headline: string;
  subtitle: string;
  spokenLine: string;
  photoKey: 'elementary' | 'highschool' | 'feeding' | 'college';
}

export interface PromoVideoScript {
  audience: PromoAudience;
  placeName: string;
  introHeadline: string;
  introSubtitle: string;
  introSpeech: string;
  slides: PromoFeatureSlide[];
  outroHeadline: string;
  outroSubtitle: string;
  outroSpeech: string;
}

export const PROMO_AUDIENCE_LABELS: Record<PromoAudience, string> = {
  principal: 'Monday Principal & Teachers',
  barangay: 'Kabacan Barangay & Parents',
  ofw: 'OFW & Community Sponsors',
};

export const PROMO_PRESET_SCRIPTS: Record<PromoAudience, PromoVideoScript> = {
  principal: {
    audience: 'principal',
    placeName: 'Kabacan, North Cotabato',
    introHeadline: 'Mabuhay! I am Sir Lax',
    introSubtitle: 'Kabacan School & Community Briefing',
    introSpeech: 'Mabuhay Kabacan! I am Sir Lax, your free study companion.',
    slides: [
      {
        id: 'tutor',
        badge: 'Feature 01',
        headline: 'Free 24/7 Study Tutor',
        subtitle: 'Grades 1 to College • Simple English & Filipino Homework Help',
        spokenLine: 'Free homework tutoring from Grade 1 to College.',
        photoKey: 'elementary',
      },
      {
        id: 'offline',
        badge: 'Feature 02',
        headline: 'Study Even Offline',
        subtitle: 'Downloadable Lessons & Zero-Cost DIY Science Packs',
        spokenLine: 'Offline study packs work even without load.',
        photoKey: 'highschool',
      },
      {
        id: 'meals',
        badge: 'Feature 03',
        headline: 'Every View Feeds a Child',
        subtitle: 'App Ads Help Fund Hot Arroz Caldo & Feeding Drives',
        spokenLine: 'App ads help fund hot barangay meals.',
        photoKey: 'feeding',
      },
      {
        id: 'care',
        badge: 'Feature 04',
        headline: 'Student Distress Care',
        subtitle: 'Flags Hunger or Danger So Schools & Leaders Can Act Fast',
        spokenLine: 'And hunger alerts guide fast school help.',
        photoKey: 'college',
      },
    ],
    outroHeadline: 'Small Walks Go Far',
    outroSubtitle: 'Download Chat Sir Lax & Join Kabacan’s Mission',
    outroSpeech: 'Small walks go far—download Chat Sir Lax today!',
  },
  barangay: {
    audience: 'barangay',
    placeName: 'Kabacan, North Cotabato',
    introHeadline: 'Magandang Araw, Kabacan!',
    introSubtitle: 'Para sa Bawat Batang Nangangarap',
    introSpeech: 'Magandang araw Kabacan! Ako si Sir Lax.',
    slides: [
      {
        id: 'tutor',
        badge: 'Tulong 01',
        headline: 'Libreng Tutor sa Phone',
        subtitle: 'Elementary hanggang College • Madaling English at Tagalog',
        spokenLine: 'Libreng tutor mula Elementary hanggang College.',
        photoKey: 'elementary',
      },
      {
        id: 'offline',
        badge: 'Tulong 02',
        headline: 'Pwedeng Gamitin Offline',
        subtitle: 'May Study Packs Kahit Mahina ang Signal o Walang Load',
        spokenLine: 'May offline study packs kahit walang load.',
        photoKey: 'highschool',
      },
      {
        id: 'meals',
        badge: 'Tulong 03',
        headline: 'Pag-aaral May Kasamang Pagkain',
        subtitle: 'Tulong Mula sa Ads Para sa Feeding Program ng Barangay',
        spokenLine: 'Ang ads ay tumutulong sa feeding program.',
        photoKey: 'feeding',
      },
      {
        id: 'care',
        badge: 'Tulong 04',
        headline: 'Alaga sa Oras ng Gutom',
        subtitle: 'May Alert Kung May Estudyanteng Nangangailangan ng Saklolo',
        spokenLine: 'May alerto agad kapag may batang gutom.',
        photoKey: 'college',
      },
    ],
    outroHeadline: 'Sama-Sama Tayo, Kabacan!',
    outroSubtitle: 'I-Download ang Chat Sir Lax Ngayon',
    outroSpeech: 'Halina Kabacan, i-download ang Chat Sir Lax ngayon!',
  },
  ofw: {
    audience: 'ofw',
    placeName: 'Kabacan to the World',
    introHeadline: 'Mabuhay, Kababayan!',
    introSubtitle: 'Help One Student From Anywhere',
    introSpeech: 'Mabuhay kababayan! I am Sir Lax.',
    slides: [
      {
        id: 'tutor',
        badge: 'Impact 01',
        headline: 'Free Tutor for Every Home',
        subtitle: 'Guides Children Whose Parents Work Far From Home',
        spokenLine: 'Free step-by-step tutoring day and night.',
        photoKey: 'elementary',
      },
      {
        id: 'offline',
        badge: 'Impact 02',
        headline: 'Built for Rural Barangays',
        subtitle: 'Lightweight Android APK & Offline Packs for Weak Signal',
        spokenLine: 'Works smoothly on any affordable Android phone.',
        photoKey: 'highschool',
      },
      {
        id: 'meals',
        badge: 'Impact 03',
        headline: 'Ad Views & Micro-Support Feed Kids',
        subtitle: 'Directly Funds Warm Lugaw & Midterm Study Snacks',
        spokenLine: 'Every ad view helps fund warm meals.',
        photoKey: 'feeding',
      },
      {
        id: 'care',
        badge: 'Impact 04',
        headline: 'Transparent Community Outreach',
        subtitle: 'Real Student Distress Flags Connected to Local Action',
        spokenLine: 'Connecting hunger alerts directly to Kabacan help.',
        photoKey: 'college',
      },
    ],
    outroHeadline: 'One Download, One Meal',
    outroSubtitle: 'Share & Download Chat Sir Lax Today',
    outroSpeech: 'Small walks go far—share Chat Sir Lax today!',
  },
};
