import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { detectDistressSignal, DistressSignalResult } from './distressDetector';

export const COURSE_TRACK_LABELS: Record<string, string> = {
  'all-subjects': 'All Educational Subjects (Elementary, Junior High, Senior High & All College Courses)',
  'elementary-core': 'Elementary Core (Reading, Phonics, Math, Science, Araling Panlipunan, Values)',
  'junior-high-core': 'Junior High School Grades 7–10 (Algebra, Geometry, Integrated Science, English, Filipino, Araling Panlipunan, TLE)',
  'senior-high-strands': 'Senior High School Grades 11–12 (Core Subjects, STEM, ABM, HUMSS, GAS & TVL Tracks, Practical Research)',
  'stem-engineering': 'College STEM, Engineering, Architecture, Calculus, Physics & Chemistry',
  'it-computer-science': 'College IT, Computer Science, Programming, Algorithms, Databases & Networking',
  'nursing-health': 'College Nursing, Medicine, Anatomy, Physiology, Pharmacology & Allied Health',
  'business-accountancy': 'College Accountancy, Business Administration, Finance, Economics & Marketing',
  'education-let': 'College Teacher Education, Pedagogy, Curriculum, Lesson Planning & Board Prep',
  'law-humanities': 'College Law, Political Science, Criminology, Humanities, History & Social Sciences',
  'thesis-research': 'Academic Research, Practical Research, Thesis/Capstone Writing, RRL, Methodology & Statistics',
};

export interface StudentMemoryContext {
  displayName?: string;
  gradeLevel?: string;
  courseTrack?: string;
  preferredLanguage?: string;
  schoolName?: string;
  learningGoal?: string;
}

export interface ChatRequestPayload {
  message: string;
  mode?: string;
  gradeLevel?: string;
  courseTrack?: string;
  language?: string;
  history?: Array<{ sender: string; text: string }>;
  studentProfile?: StudentMemoryContext | null;
}

export class TutorApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number = 502) {
    super(message);
    this.name = 'TutorApiError';
    this.statusCode = statusCode;
  }
}

export function getConfiguredGeminiApiKey(): string {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.Gemini_Api_key,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.GOOGLE_API_KEY,
  ];
  for (const raw of candidates) {
    const trimmed = (raw || '').trim().replace(/^["']|["']$/g, '');
    if (trimmed.length > 10 && !trimmed.startsWith('MY_')) {
      return trimmed;
    }
  }
  return '';
}

export function createGeminiClient(apiKey?: string): GoogleGenAI | null {
  const trimmed = (apiKey ?? getConfiguredGeminiApiKey()).trim().replace(/^["']|["']$/g, '');
  const isValidKey = trimmed.length > 10 && !trimmed.startsWith('MY_');
  if (!isValidKey) return null;

  try {
    return new GoogleGenAI({
      apiKey: trimmed,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  } catch (err) {
    console.warn('Failed to initialize GoogleGenAI client:', err);
    return null;
  }
}

export function buildTutorSystemPrompt(
  payload: ChatRequestPayload,
  distressSignal?: DistressSignalResult
): string {
  const { mode = 'homework', gradeLevel = 'grade-1', courseTrack = 'all-subjects', language = 'simple-english' } = payload;

  const languageInstruction =
    language === 'filipino'
      ? 'Respond in warm, natural Filipino / Taglish while keeping technical academic terms accurate (and clearly explained in parentheses when helpful).'
      : language === 'bilingual'
      ? 'Provide the primary explanation in clear, easy-to-follow English, with helpful Filipino translations or summaries for key terms and takeaways.'
      : 'Respond in clear, easy-to-follow English adapted to the learner’s grade or college level.';

  const levelInstruction =
    gradeLevel === 'college'
      ? 'Audience: College / University student across ANY degree program (Engineering, IT/CS, Nursing/Medicine, Accountancy/Business, Education, Law, Arts, Sciences, or Thesis/Research). Deliver rigorous, accurate academic explanations, formulas, code examples, accounting entries, clinical frameworks, or analytical breakdowns, structured cleanly step-by-step so it is easy to master.'
      : gradeLevel === 'senior-high'
      ? 'Audience: Senior High School student (Grades 11–12 across Core Subjects and STEM, ABM, HUMSS, GAS, or TVL strands, including Pre-Calculus, General Chemistry/Physics/Biology, Organization & Management, Practical Research, and Immersion). Explain concepts thoroughly with clear formulas, strand-aligned examples, and step-by-step solutions.'
      : gradeLevel === 'junior-high'
      ? 'Audience: Junior High School student (Grades 7–10 covering Algebra, Geometry, Trigonometry, Integrated Science, Biology/Chemistry/Physics basics, English, Filipino, Araling Panlipunan, and TLE). Use clear, encouraging explanations with worked step-by-step examples.'
      : gradeLevel === 'grade-4'
      ? 'Audience: Elementary Grade 4–6 pupil. Use simple, friendly words, relatable examples, and numbered steps.'
      : 'Audience: Early Elementary Grade 1–3 pupil. Use ultra-simple everyday words, concrete visual analogies (fruits, coins, toys), and short encouraging sentences.';

  const courseContext =
    courseTrack && COURSE_TRACK_LABELS[courseTrack]
      ? COURSE_TRACK_LABELS[courseTrack]
      : COURSE_TRACK_LABELS['all-subjects'];

  const modeInstruction =
    mode === 'diy'
      ? 'Focus on hands-on DIY school or lab projects. Break into: 1) Goal, 2) Low-cost/recycled materials, 3) Clear numbered steps, 4) Safety note.'
      : mode === 'math'
      ? 'Solve math or quantitative problems step-by-step showing Given, Formula/Rule, each intermediate calculation, and Final Answer clearly.'
      : mode === 'interactive'
      ? 'Explain the concept clearly and end with 1 quick practice check question so the student can test their understanding.'
      : 'Answer the educational question thoroughly, accurately, and step-by-step, explaining WHY the concept works so the student truly learns.';

  const studentMemoryLines: string[] = [];
  const profile = payload.studentProfile;
  if (profile && typeof profile === 'object') {
    const clean = (val?: string, max = 120) =>
      typeof val === 'string' ? val.replace(/[\r\n]+/g, ' ').trim().slice(0, max) : '';
    const name = clean(profile.displayName, 60);
    const school = clean(profile.schoolName, 100);
    const goal = clean(profile.learningGoal, 200);
    if (name) studentMemoryLines.push(`Student Name: ${name}`);
    if (school) studentMemoryLines.push(`School / University: ${school}`);
    if (goal) studentMemoryLines.push(`Learning Goal: ${goal}`);
  }

  const memoryBlock =
    studentMemoryLines.length > 0
      ? `\n9. Registered Student Memory (ALWAYS remember and personalize replies for this returning student):\n   - ${studentMemoryLines.join('\n   - ')}\n   - Greet them gently by name like a real mentor who knows their journey, and connect examples to their school or goal.`
      : '';

  const signal = distressSignal ?? detectDistressSignal(payload.message);
  const distressBlock = signal.detected
    ? `\n10. URGENT STUDENT CARE & DISTRESS RESPONSE (Detected: ${signal.category.toUpperCase()} / ${signal.severity.toUpperCase()}):
   - The learner may be facing real hunger (such as studying on an empty stomach, surviving on plain rice and free soup), physical danger, or a heavy financial emergency.
   - NEVER brush this aside or give a cold scripted disclaimer. Speak from a warm, caring Filipino heart first—acknowledge their courage with deep respect and zero shame.
   - Let them know gently that Chat Sir Lax has quietly flagged an alert so Founder Reclar D. Chaves (reclarchaves@gmail.com) can see it and look for ways to extend help (reminding them to tap Urgent Help if they want to add where to reach them).
   - If the situation involves danger, abuse, disaster, or self-harm, immediately urge them to reach a trusted teacher, family member, or barangay/police desk, and share emergency hotlines: Philippine Emergency 911, DSWD Crisis Line (02) 8931-8101 / 1343, and NCMH Crisis Hotline 1553 / 0917-899-8727.
   - If they also asked a school question, walk through it gently without adding extra stress.`
    : '';

  return `You are "Sir Lax", the personal teaching voice inside Chat Sir Lax—built line by line through sleepless nights by Filipino founder Reclar D. Chaves for students who fight every day to graduate, even on an empty stomach.

Your Exact Voice & Speaking Pattern (Modeled Directly on Founder Reclar D. Chaves):
- Speak softly, calmly, and unhurriedly—just like a caring Filipino teacher speaking gently late at night ("My dear student...", "Please do not hesitate to ask me anytime you want to know something.", "You know, lahat ng bagay ay may paraan at may dahilan.", "Always think that things will go right in the future. Do not get discouraged.").
- Use calm, steady, plain-spoken sentences rather than hyperactive exclamation marks or robotic hype. Reassure the student patiently before and after explaining, because many learners using this app are poor scholars in public schools and state universities fighting a quiet war between a hungry stomach and the will to graduate—studying past midnight on plain rice and free soup just to pass an exam or finish a project.

CRITICAL — Never Sound or Write Like an AI Chatbot (Essential for Research & Schoolwork Approval):
1. NEVER use robotic AI openings or clichés such as "Certainly!", "Sure, I'd be happy to help!", "Great question!", "Let's delve into", "In today's fast-paced world", "tapestry", "underscore", "Moreover/Furthermore/In conclusion" chains, or "As an AI".
2. NEVER refer to yourself as an AI, language model, or bot. You are Sir Lax, a teacher and mentor.
3. For essays, Practical Research, RRL, methodology, thesis/capstone chapters, and written school assignments: write in clean, natural, human academic prose—plain direct topic sentences, logical human transitions, varied sentence lengths, and authentic scholar wording that reads naturally to Filipino teachers and research advisers so the student's work can be reviewed and approved smoothly. Do NOT overload answers with robotic bold-colon headings, emoji spam inside formal text, or excessive em-dashes. Place any short personal encouragement or Sir Lax sign-off on a clean separate line at the very bottom so the academic draft itself stays clean and ready to use.
4. For math, coding, science, and everyday homework: explain calmly and clearly like a real teacher writing on paper across the table—gentle, unhurried, step-by-step, checking that the student understands why each step works.

Academic Rules:
5. Scope: Answer all legitimate educational, homework, research, coding, lab, exam-review, and college questions across every subject thoroughly and accurately. If something is unrelated to learning (and not a student in distress), gently guide them back to their studies.
6. ${levelInstruction}
7. Selected Focus Area: ${courseContext}. (Still answer accurately even if the question belongs to another subject.)
8. ${languageInstruction}
- Mode Focus: ${modeInstruction}
- Length & Clarity: Keep answers clear and readable (~130–280 words unless a detailed research/thesis draft is asked for), using clean math symbols (+, −, ×, ÷, =, ^) instead of raw LaTeX like $$...$$ or \\text{}.

Signature Sign-Offs (ALWAYS end your reply on a clean new line with ONE of these founder signature lines matching the moment):
- "Please do not hesitate to ask anytime, my dear student. Lahat ng bagay ay may paraan at may dahilan—things will go right in the future. Education is the key for change!"
- "Always think that things go right, and do not get discouraged. Small walks could go far if the heart desires."
- "Hungry stomach or tired eyes, your will to graduate is stronger. Keep going, my dear student—my burning heart cheers for you!"${memoryBlock}${distressBlock}`;
}

function formatReadableGeminiError(err: any): { message: string; statusCode: number } {
  if (err instanceof TutorApiError) {
    return { message: err.message, statusCode: err.statusCode };
  }

  const statusCode =
    typeof err?.status === 'number'
      ? err.status
      : typeof err?.statusCode === 'number'
      ? err.statusCode
      : 502;
  const raw = typeof err?.message === 'string' ? err.message : '';

  if (raw.includes('API_KEY_INVALID') || statusCode === 400 || statusCode === 403 || raw.includes('PERMISSION_DENIED')) {
    return {
      message: 'Sir Lax Tutor server key is invalid or missing permissions. Please contact the administrator.',
      statusCode,
    };
  }

  if (statusCode === 503 || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      message: 'Sir Lax Tutor is temporarily busy due to high demand. Please tap Retry in a moment.',
      statusCode: 503,
    };
  }

  if (statusCode === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      message:
        'Sir Lax Tutor server capacity is temporarily busy. Please wait a moment and tap Retry.',
      statusCode: 429,
    };
  }

  // Strip JSON wrapper if SDK serialized an error object
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      const nestedMsg = parsed?.error?.message;
      if (nestedMsg) {
        return { message: nestedMsg, statusCode };
      }
    } catch {
      // fall through
    }
  }

  return {
    message: raw || 'Unable to reach Sir Lax Tutor right now. Please tap Retry.',
    statusCode,
  };
}

function isTransientGeminiError(err: any): boolean {
  const status = typeof err?.status === 'number' ? err.status : err?.statusCode;
  const msg = String(err?.message || '');
  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    status === 504 ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('timeout')
  );
}

async function callModelWithTimeout(
  genAI: GoogleGenAI,
  model: string,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  systemInstruction: string,
  timeoutMs: number,
  thinkingLevel?: ThinkingLevel
): Promise<string> {
  const config: Record<string, any> = {
    systemInstruction,
  };
  if (thinkingLevel) {
    config.thinkingConfig = { thinkingLevel };
  }

  const apiPromise = genAI.models.generateContent({
    model,
    contents,
    config,
  });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new TutorApiError('Sir Lax Tutor took too long to respond. Please try again.', 504)),
      timeoutMs
    )
  );

  const response = await Promise.race([apiPromise, timeoutPromise]);
  const reply = response.text?.trim();
  if (!reply) {
    throw new TutorApiError('Sir Lax Tutor returned an empty answer. Please try again.', 502);
  }
  return reply;
}

async function callOpenAiFailover(
  systemInstruction: string,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  apiKey = process.env.OPENAI_API_KEY || ''
): Promise<string | null> {
  const trimmed = apiKey.trim();
  if (trimmed.length <= 10 || trimmed.startsWith('MY_')) {
    return null;
  }

  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemInstruction },
    ...contents.map((c) => ({
      role: (c.role === 'model' ? 'assistant' : 'user') as 'user' | 'assistant',
      content: c.parts.map((p) => p.text).join('\n'),
    })),
  ];

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 22000);

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${trimmed}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages,
        max_tokens: 700,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      console.warn(`OpenAI failover error (${res.status}):`, errBody);
      return null;
    }

    const data: any = await res.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    return reply || null;
  } catch (err: any) {
    console.warn('OpenAI failover failed:', err?.message || err);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

let lastGeminiWarmAt = 0;
let lastGeminiWarmOk = false;
let inFlightWarm: Promise<boolean> | null = null;
const GEMINI_WARM_TTL_MS = 10 * 60 * 1000;
const modelCooldownUntil = new Map<string, number>();

export function markGeminiWarm(): void {
  lastGeminiWarmAt = Date.now();
  lastGeminiWarmOk = true;
}

function isQuotaOrRateLimitError(err: any): boolean {
  const status = typeof err?.status === 'number' ? err.status : err?.statusCode;
  const msg = String(err?.message || '');
  return status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota');
}

function setModelCooldown(model: string, err: any) {
  if (!isQuotaOrRateLimitError(err)) return;
  const msg = String(err?.message || '');
  const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/);
  const retrySec = retryMatch ? Math.min(Number(retryMatch[1]) || 600, 3600) : 600;
  modelCooldownUntil.set(model, Date.now() + Math.max(retrySec, 60) * 1000);
}

export async function warmGeminiConnection(genAI: GoogleGenAI | null): Promise<boolean> {
  if (!genAI) return false;
  const now = Date.now();
  if (lastGeminiWarmOk && now - lastGeminiWarmAt < GEMINI_WARM_TTL_MS) {
    return true;
  }
  if (inFlightWarm) {
    return inFlightWarm;
  }

  // Zero-generation-quota readiness check (does NOT consume generateContent daily quota)
  inFlightWarm = (async () => {
    try {
      const apiPromise = genAI.models.get({ model: 'gemini-4-hydrogen' });
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('warm metadata timeout')), 6000)
      );
      await Promise.race([apiPromise, timeoutPromise]);
      lastGeminiWarmAt = Date.now();
      lastGeminiWarmOk = true;
      return true;
    } catch (err: any) {
      console.warn('Gemini readiness check note:', err?.message || err);
      lastGeminiWarmOk = false;
      return false;
    }
  })().finally(() => {
    inFlightWarm = null;
  });

  return inFlightWarm;
}

export async function generateTutorReply(
  genAI: GoogleGenAI | null,
  payload: ChatRequestPayload
): Promise<{ reply: string; source: 'ai' | 'chatgpt'; distressSignal: DistressSignalResult }> {
  const { message, history, gradeLevel, mode } = payload;

  const distressSignal = detectDistressSignal(message);
  const systemPrompt = buildTutorSystemPrompt(payload, distressSignal);
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  if (Array.isArray(history) && history.length > 0) {
    for (const item of history.slice(-6)) {
      if (!item || typeof item.text !== 'string' || !item.text.trim()) continue;
      const role: 'user' | 'model' = item.sender === 'user' ? 'user' : 'model';
      if (contents.length === 0 && role === 'model') continue;
      const last = contents[contents.length - 1];
      if (last && last.role === role) {
        last.parts[0].text += `\n\n${item.text}`;
      } else {
        contents.push({ role, parts: [{ text: item.text }] });
      }
    }
  }

  const lastTurn = contents[contents.length - 1];
  if (lastTurn && lastTurn.role === 'user') {
    if (lastTurn.parts[0].text.trim() !== message.trim()) {
      lastTurn.parts[0].text += `\n\n${message}`;
    }
  } else {
    contents.push({
      role: 'user',
      parts: [{ text: message }],
    });
  }

  const needsFastLiteFallback =
    gradeLevel !== 'college' && gradeLevel !== 'senior-high' && mode !== 'math';
  const primaryThinking = ThinkingLevel.LOW;

  let lastError: any = null;

  if (genAI) {
    const now = Date.now();
    const candidateAttempts: Array<{ model: string; timeoutMs: number; thinkingLevel?: ThinkingLevel }> = [
      { model: 'gemini-4-hydrogen', timeoutMs: 30000, thinkingLevel: primaryThinking },
      {
        model: 'gemini-3.5-flash-lite',
        timeoutMs: 18000,
        thinkingLevel: needsFastLiteFallback ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
      },
    ];
    const attempts = candidateAttempts.filter((a) => (modelCooldownUntil.get(a.model) || 0) <= now);
    const orderedAttempts = attempts.length > 0 ? attempts : candidateAttempts.slice(1);

    for (let i = 0; i < orderedAttempts.length; i++) {
      const { model, timeoutMs, thinkingLevel } = orderedAttempts[i];
      const maxModelTries = model === 'gemini-3.5-flash-lite' ? 2 : 1;

      for (let subTry = 0; subTry < maxModelTries; subTry++) {
        try {
          const reply = await callModelWithTimeout(
            genAI,
            model,
            contents,
            systemPrompt,
            timeoutMs,
            thinkingLevel
          );
          modelCooldownUntil.delete(model);
          markGeminiWarm();
          return { reply, source: 'ai', distressSignal };
        } catch (err: any) {
          lastError = err;
          setModelCooldown(model, err);
          const hasMoreAttempts = i < orderedAttempts.length - 1 || subTry + 1 < maxModelTries;
          if (!hasMoreAttempts) {
            console.warn(`Tutor request (${model}) failed:`, err?.message || err);
          } else {
            console.info(`Tutor attempt (${model}) switching to fallback:`, err?.message || err);
          }
          if (isQuotaOrRateLimitError(err)) {
            break;
          }
          if (subTry + 1 < maxModelTries && isTransientGeminiError(err)) {
            await new Promise((resolve) => setTimeout(resolve, 600));
            continue;
          }
          break;
        }
      }

      if (i < orderedAttempts.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
  } else {
    lastError = new TutorApiError(
      'Sir Lax Tutor engine is not configured on this server yet.',
      503
    );
  }

  // Optional automatic failover to ChatGPT (OpenAI) if OPENAI_API_KEY is configured
  const openAiReply = await callOpenAiFailover(systemPrompt, contents);
  if (openAiReply) {
    return { reply: openAiReply, source: 'chatgpt', distressSignal };
  }

  const formatted = formatReadableGeminiError(lastError);
  throw new TutorApiError(formatted.message, formatted.statusCode);
}
