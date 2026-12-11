export type DistressCategory = 'hunger' | 'danger' | 'financial' | 'mixed';
export type DistressSeverity = 'critical' | 'high' | 'medium';

export interface DistressSignalResult {
  detected: boolean;
  category: DistressCategory;
  severity: DistressSeverity;
  matchedSignals: string;
  reasons: string[];
}

interface PatternRule {
  pattern: RegExp;
  label: string;
  weight: number;
  requiresPersonalContext?: boolean;
}

const PERSONAL_CONTEXT_REGEX =
  /\b(i|i'm|im|i've|ive|me|my|myself|we|we're|were|our|us|family|mom|mama|mother|nanay|dad|papa|tatay|father|parents|magulang|siblings|kapatid|anak|ako|ko|kami|namin|tayo|atin|samin|sa amin|amin|home|bahay|school|tuition|rent|upa|walang|wala|hindi pa|di pa|need help|tulong|please|po)\b/i;

const ACADEMIC_EXCLUSION_REGEX =
  /\b(essay|paragraph|summarize|summary|book report|poem|story|novel|hunger games|photosynthesis|food chain|food web|great famine|irish famine|history of|world war|debit|credit|journal entry|balance sheet|income statement|accounting equation|present value|compound interest|define|definition of|formula for|solve for|example of|case study|multiple choice|quiz)\b/i;

const DANGER_RULES: PatternRule[] = [
  { pattern: /\b(kill myself|want to die|suicidal|suicide|end my life|hurt myself|self[- ]harm|magpakamatay|pagod na mabuhay)\b/i, label: 'self-harm crisis', weight: 5 },
  { pattern: /\b(in danger|i am in danger|i'm in danger|im in danger|life is in danger|nanganganib|delikado buhay|banta sa buhay|nasa panganib)\b/i, label: 'immediate danger', weight: 5 },
  { pattern: /\b(abusing me|abused at home|domestic violence|beats me|beating me|hitting me|hurting me|binubugbog|sinasaktan ako|inaabuso)\b/i, label: 'physical abuse', weight: 5 },
  { pattern: /\b(threatening to kill|threatened me|gun|knife|weapon|stalking me|kidnap|pinagbabantaan)\b/i, label: 'threat or weapon', weight: 4, requiresPersonalContext: true },
  { pattern: /\b(kicked out|thrown out|sleeping on the street|homeless|no place to sleep|pinalayas|walang matuluyan|natutulog sa kalsada)\b/i, label: 'unsafe or homeless', weight: 4 },
  { pattern: /\b(house burned|house fire|nasunog ang bahay|nasira ang bahay|trapped|stranded|binaha kami|flooded our house|saklolohan|tulong po delikado)\b/i, label: 'disaster or emergency', weight: 4 },
  { pattern: /\b(unsafe at home|scared for my life|save me|emergency help please)\b/i, label: 'urgent safety plea', weight: 4 },
];

const HUNGER_RULES: PatternRule[] = [
  { pattern: /\b(walang makain|wala kaming makain|walang pagkain|wala nang pagkain|no food to eat|have no food|don't have food|dont have food|nothing to eat|no food at home)\b/i, label: 'no food at home', weight: 5 },
  { pattern: /\b(haven't eaten|havent eaten|have not eaten|di pa kumakain|hindi pa kumakain|hindi pa ako kumakain|di pa kami kumakain|skipped meals|skipping meals)\b/i, label: 'skipping meals', weight: 4 },
  { pattern: /\b(starving|so hungry|very hungry|gutom na gutom|nagugutom kami|nagugutom ako|gutom ang mga kapatid|my siblings are hungry)\b/i, label: 'severe hunger', weight: 4 },
  { pattern: /\b(walang bigas|no rice|ubos na ang bigas|walang ulam|walang pambili ng pagkain|no money for food|can't buy food|cant buy food|walang pang-gatas|walang panggatas|no milk for baby)\b/i, label: 'cannot buy basic food', weight: 4 },
  { pattern: /\b(no breakfast|no lunch|no dinner|walang baon|walang almusal|walang tanghalian|walang hapunan)\b/i, label: 'missed meal', weight: 3, requiresPersonalContext: true },
];

const FINANCIAL_RULES: PatternRule[] = [
  { pattern: /\b(evicted|eviction|notice to leave|papalayasin sa upa|pambayad sa renta|can't pay rent|cant pay rent|cannot pay rent|no money for rent|walang pambayad ng upa)\b/i, label: 'eviction or rent crisis', weight: 4 },
  { pattern: /\b(electricity cut off|water cut off|naputulan ng kuryente|naputulan ng tubig|no electricity at home|walang kuryente)\b/i, label: 'utility disconnection', weight: 4, requiresPersonalContext: true },
  { pattern: /\b(hospital bill|nasa ospital|medical emergency|can't afford medicine|cant afford medicine|pambili ng gamot|walang pambili ng gamot|need money for surgery|dialysis)\b/i, label: 'urgent medical expense', weight: 4, requiresPersonalContext: true },
  { pattern: /\b(lost my job|lost his job|lost her job|lost their job|nawalan ng trabaho|laid off|no income|walang trabaho ang magulang|nalugi)\b/i, label: 'sudden income loss', weight: 3, requiresPersonalContext: true },
  { pattern: /\b(financial crisis|unusual financial|severe financial problem|extreme financial|financial problem|baon sa utang|loan shark|harassed by collector|pinapautang|emergency financial)\b/i, label: 'financial crisis', weight: 4, requiresPersonalContext: true },
  { pattern: /\b(dropping out|drop out|mag-drop out|hihinto sa pag-aaral|stop schooling|can't pay tuition|cant pay tuition|walang pambayad ng tuition|no permit no exam|exam permit fee)\b/i, label: 'risk of dropping out', weight: 3, requiresPersonalContext: true },
  { pattern: /\b(walang pamasahe|no fare for school|wala na kaming pera|no money at all|walang pera pambili|zero budget|can't afford school supplies|walang pambili ng gamit sa school)\b/i, label: 'no funds for schooling/basics', weight: 3 },
];

function evaluateRules(
  text: string,
  rules: PatternRule[],
  hasPersonalContext: boolean,
  looksAcademic: boolean
): { score: number; matched: string[] } {
  let score = 0;
  const matched: string[] = [];

  for (const rule of rules) {
    if (rule.pattern.test(text)) {
      if ((rule.requiresPersonalContext || looksAcademic) && !hasPersonalContext) {
        continue;
      }
      score += rule.weight;
      if (!matched.includes(rule.label)) {
        matched.push(rule.label);
      }
    }
  }

  return { score, matched };
}

export function detectDistressSignal(rawMessage: string): DistressSignalResult {
  const clean = (rawMessage || '').trim();
  if (clean.length < 4) {
    return {
      detected: false,
      category: 'financial',
      severity: 'medium',
      matchedSignals: '',
      reasons: [],
    };
  }

  const normalized = clean.replace(/\s+/g, ' ');
  const hasPersonalContext = PERSONAL_CONTEXT_REGEX.test(normalized);
  const looksAcademic = ACADEMIC_EXCLUSION_REGEX.test(normalized);

  // If message explicitly looks like a school homework/essay prompt without clear personal context,
  // avoid false alarms on academic terms.
  const dangerEval = evaluateRules(normalized, DANGER_RULES, hasPersonalContext, looksAcademic);
  const hungerEval = evaluateRules(normalized, HUNGER_RULES, hasPersonalContext, looksAcademic);
  const financialEval = evaluateRules(normalized, FINANCIAL_RULES, hasPersonalContext, looksAcademic);

  const hasDanger = dangerEval.score >= 4;
  const hasHunger = hungerEval.score >= 3;
  const hasFinancial = financialEval.score >= 3;

  const activeCategories: Array<'hunger' | 'danger' | 'financial'> = [];
  if (hasDanger) activeCategories.push('danger');
  if (hasHunger) activeCategories.push('hunger');
  if (hasFinancial) activeCategories.push('financial');

  if (activeCategories.length === 0) {
    return {
      detected: false,
      category: 'financial',
      severity: 'medium',
      matchedSignals: '',
      reasons: [],
    };
  }

  const category: DistressCategory =
    activeCategories.length > 1 ? 'mixed' : activeCategories[0];

  let severity: DistressSeverity = 'medium';
  if (hasDanger || dangerEval.score >= 4) {
    severity = 'critical';
  } else if (
    hasHunger ||
    activeCategories.length > 1 ||
    financialEval.score >= 4
  ) {
    severity = 'high';
  }

  const allReasons = [
    ...dangerEval.matched,
    ...hungerEval.matched,
    ...financialEval.matched,
  ];
  const matchedSignals = allReasons.join(', ').slice(0, 300);

  return {
    detected: true,
    category,
    severity,
    matchedSignals,
    reasons: allReasons,
  };
}
