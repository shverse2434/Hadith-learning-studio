import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import type {
  AiHealthSnapshot,
  AiHealthState,
  AiModelTier,
  AiUsageLogEntry,
  EvidenceClassification,
  GeneratedResource,
  GenerationFailureCategory,
  GenerationJobRecord,
  GenerationLanguage,
  ResourceType,
  ResourceTypeId,
} from '../src/types.ts';

export const PROMPT_VERSION = 'step3.v1';

export const MODEL_BY_TIER: Record<AiModelTier, string> = {
  flash: 'gemini-4-hydrogen',
  pro: 'gemini-4-neon',
};

export const TTS_MODEL_ID = 'gemini-3.8-flash-lite-tts';

/* ------------------------------------------------------------------ */
/* 1. RUNTIME AI SETTINGS, RATE LIMITING & IDEMPOTENCY                */
/* ------------------------------------------------------------------ */

let activeModelTierState: AiModelTier = 'flash';
const usageLogsMemory: AiUsageLogEntry[] = [];
const generationJobsMemory: GenerationJobRecord[] = [];
const inFlightJobKeys = new Set<string>();
const idempotencyCache = new Map<string, { expiresAt: number; generated: GeneratedResource[] }>();
const rateLimitWindow = new Map<string, number[]>();

const healthDiagnosticsState: {
  lastSuccessfulCheckAt?: string;
  lastFailedCheckAt?: string;
  lastErrorCategory?: GenerationFailureCategory;
  lastSanitisedError?: string;
  connectivityVerified: boolean;
  operationalConfirmed: boolean;
} = {
  connectivityVerified: false,
  operationalConfirmed: false,
};

export function isGeminiKeyPresent(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export function sanitiseErrorText(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z\-_]{10,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9\-_.]+/gi, 'Bearer [REDACTED]')
    .slice(0, 320);
}

export function classifyGeminiFailure(err: unknown): {
  category: GenerationFailureCategory;
  sanitisedMessage: string;
  retryEligible: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const clean = sanitiseErrorText(raw);
  const lower = clean.toLowerCase();

  if (!isGeminiKeyPresent() || lower.includes('not configured') || lower.includes('gemini_api_key')) {
    return {
      category: 'BACKEND_NOT_CONFIGURED',
      sanitisedMessage: 'GEMINI_API_KEY is not configured on the server environment.',
      retryEligible: true,
    };
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('api key not valid') || lower.includes('unauthorized') || lower.includes('invalid api key') || lower.includes('permission_denied')) {
    return {
      category: lower.includes('permission_denied') && !lower.includes('api key') ? 'PERMISSION_DENIED' : 'AUTHENTICATION_FAILED',
      sanitisedMessage: 'Gemini API authentication failed. Verify server GEMINI_API_KEY validity and API enablement.',
      retryEligible: true,
    };
  }
  if (lower.includes('quota') || lower.includes('resource_exhausted') || lower.includes('billing')) {
    return {
      category: 'QUOTA_EXCEEDED',
      sanitisedMessage: 'Gemini API quota or billing limit exceeded for the configured project.',
      retryEligible: true,
    };
  }
  if (lower.includes('429') || lower.includes('rate limit') || lower.includes('too many requests')) {
    return {
      category: 'RATE_LIMITED',
      sanitisedMessage: 'Gemini API rate limit reached. Wait briefly before retrying.',
      retryEligible: true,
    };
  }
  if (lower.includes('404') || lower.includes('model') && (lower.includes('not found') || lower.includes('unavailable') || lower.includes('not supported'))) {
    return {
      category: 'MODEL_UNAVAILABLE',
      sanitisedMessage: 'Requested Gemini model is unavailable or unsupported for this credential.',
      retryEligible: true,
    };
  }
  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('aborted') || lower.includes('etimedout')) {
    return {
      category: 'REQUEST_TIMEOUT',
      sanitisedMessage: 'The AI generation request timed out before completion.',
      retryEligible: true,
    };
  }
  if (lower.includes('fetch failed') || lower.includes('econnrefused') || lower.includes('enotfound') || lower.includes('network')) {
    return {
      category: 'NETWORK_ERROR',
      sanitisedMessage: 'Network connectivity error reaching Gemini API endpoint.',
      retryEligible: true,
    };
  }
  if (lower.includes('validation schema') || lower.includes('json') || lower.includes('unexpected token')) {
    return {
      category: 'INVALID_AI_OUTPUT',
      sanitisedMessage: 'Model returned malformed output that failed scholarly validation.',
      retryEligible: true,
    };
  }
  if (lower.includes('source') || lower.includes('arabicmatn') || lower.includes('insufficient')) {
    return {
      category: 'SOURCE_VALIDATION_FAILED',
      sanitisedMessage: clean,
      retryEligible: false,
    };
  }
  return {
    category: 'UNKNOWN_ERROR',
    sanitisedMessage: clean || 'Unexpected error during AI service execution.',
    retryEligible: true,
  };
}

export function getDerivedAiHealthState(): AiHealthState {
  if (!isGeminiKeyPresent()) {
    return 'NOT_CONFIGURED';
  }
  const cat = healthDiagnosticsState.lastErrorCategory;
  if (
    healthDiagnosticsState.lastFailedCheckAt &&
    (!healthDiagnosticsState.lastSuccessfulCheckAt ||
      healthDiagnosticsState.lastFailedCheckAt >= healthDiagnosticsState.lastSuccessfulCheckAt)
  ) {
    if (cat === 'AUTHENTICATION_FAILED') return 'AUTHENTICATION_FAILED';
    if (cat === 'RATE_LIMITED' || cat === 'QUOTA_EXCEEDED') return 'RATE_LIMITED';
    if (cat === 'MODEL_UNAVAILABLE') return 'MODEL_UNAVAILABLE';
    return 'DEGRADED';
  }
  if (healthDiagnosticsState.operationalConfirmed) return 'OPERATIONAL';
  if (healthDiagnosticsState.connectivityVerified) return 'CONNECTIVITY_VERIFIED';
  return 'CONFIGURED_NOT_TESTED';
}

export function getAdminAiHealthSnapshot(): AiHealthSnapshot {
  const keyPresent = isGeminiKeyPresent();
  const cfg = getActiveAiModelConfig();
  const status = getDerivedAiHealthState();

  let requiredAdminAction = 'No action required.';
  if (status === 'NOT_CONFIGURED') {
    requiredAdminAction =
      'Add GEMINI_API_KEY in AI Studio Secrets or Cloud Run environment variables, then restart or redeploy the backend server. Never paste keys into source files or UI fields.';
  } else if (status === 'CONFIGURED_NOT_TESTED') {
    requiredAdminAction =
      'Secret is present on the server. Click "Test Gemini Connection" to verify live API connectivity.';
  } else if (status === 'AUTHENTICATION_FAILED') {
    requiredAdminAction =
      'Verify that the server GEMINI_API_KEY is active and has Generative Language API permissions, then re-test connectivity.';
  } else if (status === 'MODEL_UNAVAILABLE') {
    requiredAdminAction =
      'Switch model tier (Flash/Pro) or verify model access for the active project key.';
  } else if (status === 'RATE_LIMITED' || status === 'DEGRADED') {
    requiredAdminAction =
      'Check Gemini API quota/rate limits and retry failed jobs after cooldown.';
  }

  return {
    providerName: 'Google Gemini API (@google/genai)',
    configurationStatus: status,
    keyPresent,
    configuredModelId: cfg.modelId,
    activeModelTier: cfg.tier,
    ttsModelId: TTS_MODEL_ID,
    lastSuccessfulCheckAt: healthDiagnosticsState.lastSuccessfulCheckAt,
    lastFailedCheckAt: healthDiagnosticsState.lastFailedCheckAt,
    lastErrorCategory: healthDiagnosticsState.lastErrorCategory,
    lastSanitisedError: healthDiagnosticsState.lastSanitisedError,
    requiredAdminAction,
    totalCallsLogged: usageLogsMemory.length,
    failedJobsCount: generationJobsMemory.filter((j) => j.status === 'failed').length,
  };
}

export async function runAdminGeminiConnectionTest(): Promise<AiHealthSnapshot> {
  const nowIso = new Date().toISOString();
  const ai = getGeminiClient();
  if (!ai) {
    healthDiagnosticsState.lastFailedCheckAt = nowIso;
    healthDiagnosticsState.lastErrorCategory = 'BACKEND_NOT_CONFIGURED';
    healthDiagnosticsState.lastSanitisedError = 'GEMINI_API_KEY is missing from server environment.';
    healthDiagnosticsState.connectivityVerified = false;
    return getAdminAiHealthSnapshot();
  }

  const cfg = getActiveAiModelConfig();
  try {
    const resp = await ai.models.generateContent({
      model: cfg.modelId,
      contents: 'Respond with the single word OK.',
      config: {
        maxOutputTokens: 8,
      },
    });
    const text = (resp.text ?? '').trim();
    if (!text) {
      throw new Error('Empty response returned by Gemini connectivity check.');
    }
    healthDiagnosticsState.lastSuccessfulCheckAt = nowIso;
    healthDiagnosticsState.connectivityVerified = true;
    healthDiagnosticsState.lastErrorCategory = undefined;
    healthDiagnosticsState.lastSanitisedError = undefined;
  } catch (err) {
    const classified = classifyGeminiFailure(err);
    healthDiagnosticsState.lastFailedCheckAt = nowIso;
    healthDiagnosticsState.lastErrorCategory = classified.category;
    healthDiagnosticsState.lastSanitisedError = classified.sanitisedMessage;
    healthDiagnosticsState.connectivityVerified = false;
  }
  return getAdminAiHealthSnapshot();
}

export function getActiveAiModelConfig(): { tier: AiModelTier; modelId: string } {
  return {
    tier: activeModelTierState,
    modelId: MODEL_BY_TIER[activeModelTierState],
  };
}

export function setActiveAiModelTier(tier: AiModelTier): { tier: AiModelTier; modelId: string } {
  activeModelTierState = tier;
  return getActiveAiModelConfig();
}

export function getUsageLogsForPrincipal(userId: string, isAdmin: boolean): AiUsageLogEntry[] {
  if (isAdmin) return usageLogsMemory.slice(0, 100);
  return usageLogsMemory.filter((l) => l.userId === userId).slice(0, 100);
}

export function getGenerationJobsForPrincipal(
  userId: string,
  isAdmin: boolean,
  masterHadithId?: string
): GenerationJobRecord[] {
  const scoped = isAdmin
    ? generationJobsMemory
    : generationJobsMemory.filter((j) => j.userId === userId);
  const filtered = masterHadithId
    ? scoped.filter((j) => j.masterHadithId === masterHadithId)
    : scoped;
  return filtered.slice(0, 120);
}

export function recordGenerationFailureJob(params: {
  resourceTypeId: ResourceTypeId;
  masterHadithId: string;
  userId: string;
  tenantId?: string;
  error: unknown;
  attemptNumber?: number;
  parentJobId?: string;
  modelId?: string;
}): GenerationJobRecord {
  const nowIso = new Date().toISOString();
  const classified = classifyGeminiFailure(params.error);
  healthDiagnosticsState.lastFailedCheckAt = nowIso;
  healthDiagnosticsState.lastErrorCategory = classified.category;
  healthDiagnosticsState.lastSanitisedError = classified.sanitisedMessage;

  const job: GenerationJobRecord = {
    id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    resourceTypeId: params.resourceTypeId,
    masterHadithId: params.masterHadithId,
    userId: params.userId,
    tenantId: params.tenantId,
    status: 'failed',
    failureCategory: classified.category,
    sanitisedError: classified.sanitisedMessage,
    retryEligible: classified.retryEligible,
    attemptNumber: params.attemptNumber ?? 1,
    parentJobId: params.parentJobId,
    modelId: params.modelId,
    createdAt: nowIso,
    lastAttemptedAt: nowIso,
  };
  generationJobsMemory.unshift(job);
  return job;
}

export function getGenerationJobById(jobId: string): GenerationJobRecord | undefined {
  return generationJobsMemory.find((j) => j.id === jobId);
}

export function checkRateLimit(key: string, maxRequests = 30, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const timestamps = (rateLimitWindow.get(key) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateLimitWindow.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitWindow.set(key, timestamps);
  return true;
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/* ------------------------------------------------------------------ */
/* 2. INPUT & PER-RESOURCE ZOD SCHEMAS                                */
/* ------------------------------------------------------------------ */

export const HadithContextInputSchema = z.object({
  id: z.string().min(1).max(128),
  code: z.string().max(64).optional(),
  title: z.string().max(240).optional(),
  banglaTitle: z.string().max(240).optional(),
  arabicMatn: z.string().min(2).max(12000),
  banglaTranslation: z.string().max(12000).optional(),
  narrator: z.string().max(240).optional(),
  book: z.string().max(200).optional(),
  chapter: z.string().max(240).optional(),
  hadithNumber: z.string().max(64).optional(),
  gradeLabel: z.string().max(120).optional(),
  verificationStatus: z.enum(['Verified', 'Unverified']).optional(),
});

export const GenerationOptionsInputSchema = z.object({
  language: z.enum(['ar', 'bn', 'ar-bn', 'en']).default('ar-bn'),
  modelTier: z.enum(['flash', 'pro']).optional(),
  mcqCount: z.number().int().min(1).max(10).default(4),
  mcqDifficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  qaCount: z.number().int().min(1).max(10).default(4),
  qaLevel: z.enum(['basic', 'intermediate', 'advanced', 'research']).default('intermediate'),
  customFocus: z.string().max(400).optional(),
  idempotencyKey: z.string().max(128).optional(),
});

export const GenerateBatchRequestSchema = z.object({
  hadith: HadithContextInputSchema,
  resourceTypes: z
    .array(
      z.object({
        id: z.enum([
          'fiqh-note',
          'rawi-profile',
          'vocabulary',
          'hadith-grading',
          'scholarly-views',
          'qa-bank',
          'mcq-bank',
          'flashcards',
          'visual-note',
          'audio-revision',
        ]),
        number: z.string().max(10).optional(),
        title: z.string().max(120).optional(),
        banglaTitle: z.string().max(120).optional(),
        description: z.string().max(300).optional(),
      })
    )
    .min(1)
    .max(10),
  options: GenerationOptionsInputSchema.optional(),
});

const GeneratedItemZodSchema = z.object({
  resourceId: z.string(),
  summary: z.string().min(1),
  arabicHighlights: z.string().default(''),
  banglaContent: z.string().default(''),
  bulletPoints: z.array(z.string()).default([]),
  evidenceClassification: z
    .enum([
      'primary_source_text',
      'recorded_classical_grading',
      'established_classical_commentary',
      'secondary_scholarly_view',
      'preliminary_ai_note',
      'requires_scholar_verification',
      'insufficient_evidence',
    ])
    .optional(),
  insufficientEvidenceNote: z.string().optional(),
  fiqhExplicitWording: z.array(z.string()).optional(),
  fiqhScholarlyInterpretation: z.array(z.string()).optional(),
  fiqhJuristicInference: z.array(z.string()).optional(),
  fiqhAiExplanation: z.string().optional(),
  rawiEntries: z
    .array(
      z.object({
        nameArabic: z.string(),
        nameBangla: z.string(),
        nameEnglish: z.string(),
        generationTabakah: z.string(),
        reliabilityGrade: z.string(),
        teachers: z.array(z.string()).default([]),
        students: z.array(z.string()).default([]),
        datesOrLocation: z.string().default('Requires Verification'),
        verificationNeeded: z.boolean().default(true),
        evidenceNote: z.string().default(''),
      })
    )
    .optional(),
  vocabularyEntries: z
    .array(
      z.object({
        arabicWord: z.string(),
        rootLetters: z.string(),
        morphology: z.string(),
        banglaMeaning: z.string(),
        englishGloss: z.string(),
        contextUsage: z.string(),
        difficulty: z.enum(['basic', 'intermediate', 'advanced']).default('intermediate'),
      })
    )
    .optional(),
  gradingCategory: z
    .enum([
      'source_recorded',
      'scholar_attributed',
      'secondary_reported',
      'disputed',
      'preliminary_ai_note',
      'insufficient_evidence',
    ])
    .optional(),
  gradingStatement: z.string().optional(),
  scholarlyPositions: z
    .array(
      z.object({
        scholarOrSchool: z.string(),
        positionTitle: z.string(),
        citationType: z.enum(['direct_quote', 'paraphrase', 'summary']).default('summary'),
        sourceReference: z.string(),
        arabicQuote: z.string().optional(),
        banglaSummary: z.string(),
        status: z.enum(['agreed', 'differed']).default('differed'),
      })
    )
    .optional(),
  qaItems: z
    .array(
      z.object({
        level: z.enum(['basic', 'intermediate', 'advanced', 'research']).default('intermediate'),
        questionArabic: z.string().optional(),
        questionBangla: z.string(),
        answerArabic: z.string().optional(),
        answerBangla: z.string(),
        sourceRef: z.string().default('Master Hadith Matn'),
      })
    )
    .optional(),
  quizItems: z
    .array(
      z.object({
        difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
        question: z.string(),
        questionArabic: z.string().optional(),
        options: z.array(z.string()).min(2).max(5),
        correctIndex: z.number().int().min(0).max(4),
        explanation: z.string(),
        sourceRef: z.string().optional(),
      })
    )
    .optional(),
  flashcardItems: z
    .array(
      z.object({
        category: z
          .enum(['vocabulary', 'meaning', 'narrator', 'fiqh', 'memorisation'])
          .default('meaning'),
        difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
        front: z.string(),
        back: z.string(),
        reference: z.string().default('Master Hadith'),
      })
    )
    .optional(),
  visualDiagram: z
    .object({
      diagramType: z
        .enum(['concept_map', 'relationship_flow', 'comparison_chart', 'transmission_overview'])
        .default('concept_map'),
      title: z.string(),
      titleBangla: z.string(),
      nodes: z
        .array(
          z.object({
            id: z.string(),
            labelArabic: z.string().optional(),
            labelBangla: z.string(),
            role: z
              .enum(['source_supported', 'scholarly_interpretation', 'ai_visual_arrangement'])
              .default('ai_visual_arrangement'),
            detail: z.string(),
          })
        )
        .default([]),
      edges: z
        .array(
          z.object({
            fromId: z.string(),
            toId: z.string(),
            relationLabel: z.string(),
          })
        )
        .default([]),
    })
    .optional(),
  audioSections: z
    .array(
      z.object({
        heading: z.string(),
        textArabic: z.string().optional(),
        textBangla: z.string(),
      })
    )
    .optional(),
});

/* ------------------------------------------------------------------ */
/* 3. MODULAR DOMAIN SERVICES                                         */
/* ------------------------------------------------------------------ */

export type HadithContextInput = z.infer<typeof HadithContextInputSchema>;
export type GenerationOptionsInput = z.infer<typeof GenerationOptionsInputSchema>;

export const HadithContextService = {
  prepareContext(hadith: HadithContextInput) {
    return {
      id: hadith.id,
      code: hadith.code || hadith.id,
      title: hadith.title || 'Untitled Master Hadith',
      banglaTitle: hadith.banglaTitle || '',
      arabicMatn: hadith.arabicMatn.trim(),
      banglaTranslation: (hadith.banglaTranslation || '').trim(),
      narrator: (hadith.narrator || '').trim() || 'Unspecified',
      book: (hadith.book || '').trim() || 'Unspecified',
      chapter: (hadith.chapter || '').trim() || 'Unspecified',
      hadithNumber: (hadith.hadithNumber || '').trim() || 'Unspecified',
      gradeLabel: (hadith.gradeLabel || '').trim(),
      verificationStatus: hadith.verificationStatus || 'Unverified',
    };
  },
};

export const SourceRetrievalService = {
  buildSourceGroundSummary(ctx: ReturnType<typeof HadithContextService.prepareContext>): string {
    const hasCanonicalCollection =
      ctx.book !== 'Unspecified' && ctx.hadithNumber !== 'Unspecified';
    const hasExplicitGrade =
      Boolean(ctx.gradeLabel) &&
      !['pending', 'unverified', 'unknown', 'requires verification'].includes(
        ctx.gradeLabel.toLowerCase()
      );
    return [
      `Canonical ID: ${ctx.id}`,
      `Collection / Book: ${ctx.book}, Chapter: ${ctx.chapter}, Hadith #${ctx.hadithNumber}`,
      `Primary Narrator Field: ${ctx.narrator}`,
      `Recorded Grade Metadata: ${hasExplicitGrade ? ctx.gradeLabel : 'NONE RECORDED'}`,
      `Verification Status: ${ctx.verificationStatus}`,
      `Source Grounding Completeness: ${hasCanonicalCollection ? 'Collection citation supplied' : 'Partial citation only — do NOT extrapolate missing references'}`,
    ].join('\n');
  },
};

const LANGUAGE_DIRECTIVES: Record<GenerationLanguage, string> = {
  ar: 'Produce primary explanations in Classical/Modern Standard Scholarly Arabic (preserving full Tashkeel), with brief Bangla labels only where structural.',
  bn: 'Produce explanations in clear scholarly Bangla (Islamic Foundation Bangladesh terminology) alongside preserved Arabic quotes.',
  'ar-bn':
    'Produce balanced bilingual Arabic + Bangla output: preserve full Arabic Tashkeel in arabicHighlights and quotes, and write clear scholarly Bangla prose in banglaContent and bullets.',
  en: 'Produce clear academic English explanations alongside preserved Arabic quotes and concise Bangla reference terms where helpful.',
};

const PER_RESOURCE_PROMPT_SPECS: Record<ResourceTypeId, string> = {
  'fiqh-note': `01. Fiqh Note:
- NEVER issue or sound like an authoritative fatwa. Explicitly label as an educational study summary.
- Separate: fiqhExplicitWording (what the Hadith text explicitly says), fiqhScholarlyInterpretation (established classical commentary), fiqhJuristicInference (usul/juristic principles), and fiqhAiExplanation (synthetic educational summary).
- If the Hadith wording lacks support for a legal ruling, state insufficient evidence clearly.`,
  'rawi-profile': `02. Rawi Profile:
- Populate rawiEntries ONLY for narrators explicitly present in the supplied matn/sanad or firmly established for that exact canonical citation.
- NEVER guess ambiguous narrator identities, invented death dates, teachers, or students. Set verificationNeeded: true and datesOrLocation: "Requires Verification" whenever uncertain.`,
  vocabulary: `03. Vocabulary:
- Populate vocabularyEntries prioritizing difficult or context-sensitive words from the Arabic matn.
- Include exact diacritized Arabic word, trilateral/quadrilateral root letters, morphology (Sarf/Nahw), accurate Bangla meaning, English gloss, and usage in context.`,
  'hadith-grading': `04. Hadith Grading:
- NEVER independently classify a Hadith as Sahih/Hasan/Daif solely by AI prediction.
- Distinguish gradingCategory: "source_recorded" (when supplied canonical collection grading exists), "scholar_attributed", "secondary_reported", "disputed", "preliminary_ai_note", or "insufficient_evidence".
- If Recorded Grade Metadata is NONE RECORDED and no established grading is explicitly verified in the source context, you MUST set gradingCategory="insufficient_evidence" and insufficientEvidenceNote="Insufficient verified sources for a reliable grading conclusion."`,
  'scholarly-views': `05. Scholarly Views:
- Populate scholarlyPositions summarizing classical scholarly views (e.g. Nawawi, Ibn Hajar, Hanafi/Shafi'i/Maliki/Hanbali positions) strictly when supported by well-known classical commentary on this Hadith.
- Distinguish citationType ("direct_quote" vs "paraphrase" vs "summary"). Never fabricate verbatim Arabic quotes or invent disagreements.`,
  'qa-bank': `06. Q&A Bank:
- Populate qaItems covering basic understanding through advanced scholarly research.
- Pair questionBangla and answerBangla cleanly with Arabic script anchors (questionArabic/answerArabic) and sourceRef.`,
  'mcq-bank': `07. MCQ Bank:
- Populate quizItems with exactly 4 realistic, non-trivial options per question and a valid 0-based correctIndex (0..3).
- Include clear educational explanation grounded in the Hadith text and sourceRef.`,
  flashcards: `08. Flashcards:
- Populate flashcardItems pairing Arabic phrases/vocabulary on front with Bangla scholarly meaning/context on back, plus category, difficulty, and reference.`,
  'visual-note': `09. Visual Note:
- Populate visualDiagram (diagramType, title, titleBangla, nodes, edges) representing concept relationships, transmission flow, or juristic comparison cleanly as structured JSON nodes & edges.
- Label each node role honestly: "source_supported", "scholarly_interpretation", or "ai_visual_arrangement".`,
  'audio-revision': `10. Audio Revision:
- Populate audioSections (3-5 structured spoken sections: Opening Matn Recitation, Literal Meaning, Key Rulings/Lessons, Memorisation Recap) suitable for narration.
- Keep textArabic fully vocalized and textBangla natural, clear, and concise for voice synthesis.`,
};

export const ResourcePromptService = {
  buildPrompt(
    ctx: ReturnType<typeof HadithContextService.prepareContext>,
    sourceSummary: string,
    requestedTypes: ResourceTypeId[],
    options: GenerationOptionsInput
  ): string {
    const langRule = LANGUAGE_DIRECTIVES[options.language];
    const perTypeSpecs = requestedTypes
      .map((id) => PER_RESOURCE_PROMPT_SPECS[id])
      .join('\n\n');

    return `You are a senior Islamic Hadith researcher (Muhaddith) and Arabic-Bangla curriculum designer.
${langRule}
${options.customFocus ? `Special Instructional Focus: ${options.customFocus}\n` : ''}

MASTER HADITH CONTEXT:
${sourceSummary}

Arabic Matn:
${ctx.arabicMatn}

Bangla Translation:
${ctx.banglaTranslation || 'Not provided'}

TASK PARAMETERS:
- For mcq-bank: generate ${options.mcqCount} items at "${options.mcqDifficulty}" difficulty (each with 4 options).
- For qa-bank: generate ${options.qaCount} items around "${options.qaLevel}" depth.
- For flashcards: generate 4 bilingual spaced-repetition cards.
- Requested resourceIds ONLY: ${requestedTypes.join(', ')}

PER-RESOURCE GUIDELINES & SAFEGUARDS:
${perTypeSpecs}

CRITICAL INTEGRITY RULES:
1. Never invent Hadith numbers, narrator chains, death years, or scholarly quotes.
2. When evidence is partial or missing, set insufficientEvidenceNote explicitly and choose evidenceClassification="insufficient_evidence" or "requires_scholar_verification".
3. Preserve all Arabic Tashkeel (diacritics) faithfully.
4. Return a JSON array with one object per requested resourceId.`;
  },
};

export const EvidenceValidationService = {
  validateAndNormalize(
    rawItem: z.infer<typeof GeneratedItemZodSchema>,
    ctx: ReturnType<typeof HadithContextService.prepareContext>,
    modelId: string,
    language: GenerationLanguage
  ): GeneratedResource {
    const resourceTypeId = rawItem.resourceId as ResourceTypeId;
    const hasExplicitGrade =
      Boolean(ctx.gradeLabel) &&
      !['pending', 'unverified', 'unknown', 'requires verification'].includes(
        ctx.gradeLabel.toLowerCase()
      );

    let evidenceClassification: EvidenceClassification =
      rawItem.evidenceClassification ?? 'preliminary_ai_note';
    let insufficientNote = rawItem.insufficientEvidenceNote?.trim() || undefined;

    // Enforce strict Hadith Grading safeguard
    let gradingCategory = rawItem.gradingCategory ?? (hasExplicitGrade ? 'source_recorded' : 'insufficient_evidence');
    let gradingStatement = rawItem.gradingStatement || rawItem.summary;

    if (resourceTypeId === 'hadith-grading' && !hasExplicitGrade && ctx.verificationStatus !== 'Verified') {
      gradingCategory = 'insufficient_evidence';
      evidenceClassification = 'insufficient_evidence';
      insufficientNote = 'Insufficient verified sources for a reliable grading conclusion.';
      gradingStatement = insufficientNote;
    }

    // Enforce strict Fiqh non-fatwa disclaimer
    const nonFatwaNotice =
      'Educational Study Draft (Not a Fatwa): Fiqh notes summarize juristic perspectives for study and must not be treated as a binding religious ruling without qualified scholar verification.';

    const structured: GeneratedResource['structured'] = {};

    if (resourceTypeId === 'fiqh-note') {
      structured.fiqhNote = {
        explicitWording: rawItem.fiqhExplicitWording?.length
          ? rawItem.fiqhExplicitWording
          : rawItem.bulletPoints.slice(0, 2),
        scholarlyInterpretation: rawItem.fiqhScholarlyInterpretation ?? [],
        juristicInference: rawItem.fiqhJuristicInference ?? [],
        aiExplanation: rawItem.fiqhAiExplanation || rawItem.banglaContent,
        nonFatwaNotice,
      };
    }

    if (resourceTypeId === 'rawi-profile' && rawItem.rawiEntries?.length) {
      structured.rawiProfile = {
        narrators: rawItem.rawiEntries,
        chainContinuityNote:
          ctx.narrator === 'Unspecified'
            ? 'Partial narrator metadata supplied; verify full chain against canonical Tabaqat works.'
            : rawItem.summary,
      };
    }

    if (resourceTypeId === 'vocabulary' && rawItem.vocabularyEntries?.length) {
      structured.vocabulary = {
        entries: rawItem.vocabularyEntries,
      };
    }

    if (resourceTypeId === 'hadith-grading') {
      structured.hadithGrading = {
        classificationCategory: gradingCategory,
        gradingStatement,
        recordedSources: hasExplicitGrade
          ? [
              {
                sourceName: `${ctx.book} #${ctx.hadithNumber}`,
                ruling: ctx.gradeLabel,
                attributionType: 'primary_collection',
              },
            ]
          : [],
        scholarlyNotes: rawItem.banglaContent,
        insufficientSourcesWarning: insufficientNote,
      };
    }

    if (resourceTypeId === 'scholarly-views' && rawItem.scholarlyPositions?.length) {
      structured.scholarlyViews = {
        positions: rawItem.scholarlyPositions,
      };
    }

    if (resourceTypeId === 'visual-note') {
      structured.visualNote = rawItem.visualDiagram ?? {
        diagramType: 'concept_map',
        title: `${ctx.title} — Concept Structure`,
        titleBangla: ctx.banglaTitle || ctx.title,
        nodes: [
          {
            id: 'node-root',
            labelArabic: rawItem.arabicHighlights || ctx.arabicMatn.slice(0, 80),
            labelBangla: ctx.banglaTitle || rawItem.summary,
            role: 'source_supported',
            detail: rawItem.banglaContent,
          },
          ...rawItem.bulletPoints.slice(0, 4).map((pt, i) => ({
            id: `node-${i + 1}`,
            labelBangla: pt,
            role: 'ai_visual_arrangement' as const,
            detail: 'Structured study branch generated from canonical Hadith text.',
          })),
        ],
        edges: rawItem.bulletPoints.slice(0, 4).map((_, i) => ({
          fromId: 'node-root',
          toId: `node-${i + 1}`,
          relationLabel: 'Elaborates',
        })),
      };
    }

    if (resourceTypeId === 'audio-revision') {
      structured.audioRevision = {
        audioKind: 'synthetic_tts',
        voiceName: 'Kore',
        ttsModel: TTS_MODEL_ID,
        sections:
          rawItem.audioSections?.length
            ? rawItem.audioSections.map((sec, idx) => ({
                id: `sec-${Date.now()}-${idx}`,
                heading: sec.heading,
                textArabic: sec.textArabic,
                textBangla: sec.textBangla,
              }))
            : [
                {
                  id: `sec-${Date.now()}-0`,
                  heading: 'Arabic Recitation & Bangla Summary',
                  textArabic: rawItem.arabicHighlights || ctx.arabicMatn,
                  textBangla: rawItem.banglaContent || rawItem.summary,
                },
              ],
      };
    }

    const nowIso = new Date().toISOString();

    return {
      id: `res-${ctx.id}-${resourceTypeId}`,
      masterHadithId: ctx.id,
      resourceTypeId,
      status: 'generated',
      selected: true,
      provenance: 'ai_generated',
      evidenceClassification,
      language,
      modelId,
      promptVersion: PROMPT_VERSION,
      versionNumber: 1,
      summary: rawItem.summary,
      arabicHighlights: rawItem.arabicHighlights,
      banglaContent: rawItem.banglaContent,
      bulletPoints: rawItem.bulletPoints,
      structured,
      qaItems: rawItem.qaItems?.map((q, idx) => ({
        id: `qa-${Date.now()}-${idx}`,
        level: q.level,
        questionArabic: q.questionArabic,
        questionBangla: q.questionBangla,
        answerArabic: q.answerArabic,
        answerBangla: q.answerBangla,
        sourceRef: q.sourceRef,
        difficult: false,
        practiced: false,
      })),
      flashcardItems: rawItem.flashcardItems?.map((fc, idx) => ({
        id: `fc-${Date.now()}-${idx}`,
        category: fc.category,
        difficulty: fc.difficulty,
        front: fc.front,
        back: fc.back,
        reference: fc.reference,
        mastered: false,
        needsRevision: false,
        markedForReview: false,
        reviewCount: 0,
      })),
      quizItems: rawItem.quizItems?.map((mcq, idx) => ({
        id: `mcq-${Date.now()}-${idx}`,
        difficulty: mcq.difficulty,
        question: mcq.question,
        questionArabic: mcq.questionArabic,
        options: mcq.options,
        correctIndex: Math.min(Math.max(0, mcq.correctIndex), Math.max(0, mcq.options.length - 1)),
        explanation: mcq.explanation,
        sourceRef: mcq.sourceRef,
      })),
      insufficientEvidenceNote: insufficientNote,
      updatedAt: nowIso,
      isDemoData: false,
    };
  },
};

/* ------------------------------------------------------------------ */
/* 4. GEMINI GENERATION + TTS ORCHESTRATION                           */
/* ------------------------------------------------------------------ */

export async function executeStep3Generation(params: {
  request: z.infer<typeof GenerateBatchRequestSchema>;
  userId: string;
  tenantId?: string;
  isAdmin: boolean;
  attemptNumber?: number;
  parentJobId?: string;
}): Promise<{
  generated: GeneratedResource[];
  jobs: GenerationJobRecord[];
  modelId: string;
  promptVersion: string;
  usage: { inputTokens: number; outputTokens: number; totalTokens: number };
  cachedFromIdempotency?: boolean;
}> {
  const { request, userId, tenantId, isAdmin, attemptNumber = 1, parentJobId } = params;
  const options = request.options ?? {
    language: 'ar-bn' as const,
    mcqCount: 4,
    mcqDifficulty: 'intermediate' as const,
    qaCount: 4,
    qaLevel: 'intermediate' as const,
  };

  // Only admins may override the global model tier per request; standard users use configured tier
  const effectiveTier: AiModelTier =
    isAdmin && options.modelTier ? options.modelTier : activeModelTierState;
  const modelId = MODEL_BY_TIER[effectiveTier];

  const requestedIds = request.resourceTypes.map((r) => r.id);
  const idemKey = options.idempotencyKey
    ? `${userId}:${request.hadith.id}:${requestedIds.slice().sort().join(',')}:${options.idempotencyKey}`
    : null;

  if (idemKey) {
    const cached = idempotencyCache.get(idemKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        generated: cached.generated,
        jobs: [],
        modelId,
        promptVersion: PROMPT_VERSION,
        usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
        cachedFromIdempotency: true,
      };
    }
  }

  const ai = getGeminiClient();
  if (!ai) {
    for (const rId of requestedIds) {
      recordGenerationFailureJob({
        resourceTypeId: rId,
        masterHadithId: request.hadith.id,
        userId,
        tenantId,
        error: new Error('GEMINI_API_KEY is not configured on the server.'),
        attemptNumber,
        parentJobId,
        modelId,
      });
    }
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const ctx = HadithContextService.prepareContext(request.hadith);
  const sourceSummary = SourceRetrievalService.buildSourceGroundSummary(ctx);
  const prompt = ResourcePromptService.buildPrompt(ctx, sourceSummary, requestedIds, options);

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              resourceId: { type: Type.STRING },
              summary: { type: Type.STRING },
              arabicHighlights: { type: Type.STRING },
              banglaContent: { type: Type.STRING },
              bulletPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              evidenceClassification: { type: Type.STRING },
              insufficientEvidenceNote: { type: Type.STRING },
              fiqhExplicitWording: { type: Type.ARRAY, items: { type: Type.STRING } },
              fiqhScholarlyInterpretation: { type: Type.ARRAY, items: { type: Type.STRING } },
              fiqhJuristicInference: { type: Type.ARRAY, items: { type: Type.STRING } },
              fiqhAiExplanation: { type: Type.STRING },
              rawiEntries: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    nameArabic: { type: Type.STRING },
                    nameBangla: { type: Type.STRING },
                    nameEnglish: { type: Type.STRING },
                    generationTabakah: { type: Type.STRING },
                    reliabilityGrade: { type: Type.STRING },
                    teachers: { type: Type.ARRAY, items: { type: Type.STRING } },
                    students: { type: Type.ARRAY, items: { type: Type.STRING } },
                    datesOrLocation: { type: Type.STRING },
                    verificationNeeded: { type: Type.BOOLEAN },
                    evidenceNote: { type: Type.STRING },
                  },
                },
              },
              vocabularyEntries: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    arabicWord: { type: Type.STRING },
                    rootLetters: { type: Type.STRING },
                    morphology: { type: Type.STRING },
                    banglaMeaning: { type: Type.STRING },
                    englishGloss: { type: Type.STRING },
                    contextUsage: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                  },
                },
              },
              gradingCategory: { type: Type.STRING },
              gradingStatement: { type: Type.STRING },
              scholarlyPositions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    scholarOrSchool: { type: Type.STRING },
                    positionTitle: { type: Type.STRING },
                    citationType: { type: Type.STRING },
                    sourceReference: { type: Type.STRING },
                    arabicQuote: { type: Type.STRING },
                    banglaSummary: { type: Type.STRING },
                    status: { type: Type.STRING },
                  },
                },
              },
              qaItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    level: { type: Type.STRING },
                    questionArabic: { type: Type.STRING },
                    questionBangla: { type: Type.STRING },
                    answerArabic: { type: Type.STRING },
                    answerBangla: { type: Type.STRING },
                    sourceRef: { type: Type.STRING },
                  },
                },
              },
              quizItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    difficulty: { type: Type.STRING },
                    question: { type: Type.STRING },
                    questionArabic: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                    sourceRef: { type: Type.STRING },
                  },
                },
              },
              flashcardItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                    reference: { type: Type.STRING },
                  },
                },
              },
              visualDiagram: {
                type: Type.OBJECT,
                properties: {
                  diagramType: { type: Type.STRING },
                  title: { type: Type.STRING },
                  titleBangla: { type: Type.STRING },
                  nodes: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        labelArabic: { type: Type.STRING },
                        labelBangla: { type: Type.STRING },
                        role: { type: Type.STRING },
                        detail: { type: Type.STRING },
                      },
                    },
                  },
                  edges: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        fromId: { type: Type.STRING },
                        toId: { type: Type.STRING },
                        relationLabel: { type: Type.STRING },
                      },
                    },
                  },
                },
              },
              audioSections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    textArabic: { type: Type.STRING },
                    textBangla: { type: Type.STRING },
                  },
                },
              },
            },
            required: ['resourceId', 'summary', 'arabicHighlights', 'banglaContent', 'bulletPoints'],
          },
        },
      },
    });

    const rawJson = JSON.parse((response.text ?? '[]').trim());
    const parsedArray = z.array(GeneratedItemZodSchema).safeParse(rawJson);
    if (!parsedArray.success) {
      throw new Error('Model output failed scholarly resource validation schema.');
    }

    const normalized = parsedArray.data
      .filter((item) => requestedIds.includes(item.resourceId as ResourceTypeId))
      .map((item) =>
        EvidenceValidationService.validateAndNormalize(item, ctx, modelId, options.language)
      );

    const nowIso = new Date().toISOString();
    healthDiagnosticsState.lastSuccessfulCheckAt = nowIso;
    healthDiagnosticsState.connectivityVerified = true;
    healthDiagnosticsState.operationalConfirmed = true;
    healthDiagnosticsState.lastErrorCategory = undefined;
    healthDiagnosticsState.lastSanitisedError = undefined;

    const usageMeta = response.usageMetadata;
    const inputTokens = usageMeta?.promptTokenCount ?? 0;
    const outputTokens = usageMeta?.candidatesTokenCount ?? 0;
    const totalTokens = usageMeta?.totalTokenCount ?? inputTokens + outputTokens;

    const perResourceTokenShare = Math.round(totalTokens / Math.max(1, normalized.length));
    const createdJobs: GenerationJobRecord[] = [];
    for (const resItem of normalized) {
      usageLogsMemory.unshift({
        id: `usage-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId,
        masterHadithId: ctx.id,
        resourceTypeId: resItem.resourceTypeId,
        modelId,
        promptVersion: PROMPT_VERSION,
        language: options.language,
        inputTokens: Math.round(inputTokens / Math.max(1, normalized.length)),
        outputTokens: Math.round(outputTokens / Math.max(1, normalized.length)),
        totalTokens: perResourceTokenShare,
        status: 'completed',
        createdAt: nowIso,
      });

      const job: GenerationJobRecord = {
        id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        resourceTypeId: resItem.resourceTypeId,
        masterHadithId: ctx.id,
        userId,
        tenantId,
        status: 'completed',
        retryEligible: false,
        attemptNumber,
        parentJobId,
        modelId,
        createdAt: nowIso,
        lastAttemptedAt: nowIso,
      };
      generationJobsMemory.unshift(job);
      createdJobs.push(job);
    }

    if (idemKey) {
      idempotencyCache.set(idemKey, {
        expiresAt: Date.now() + 5 * 60 * 1000,
        generated: normalized,
      });
    }

    return {
      generated: normalized,
      jobs: createdJobs,
      modelId,
      promptVersion: PROMPT_VERSION,
      usage: { inputTokens, outputTokens, totalTokens },
    };
  } catch (err) {
    for (const rId of requestedIds) {
      recordGenerationFailureJob({
        resourceTypeId: rId,
        masterHadithId: request.hadith.id,
        userId,
        tenantId,
        error: err,
        attemptNumber,
        parentJobId,
        modelId,
      });
    }
    throw err;
  }
}

export async function retryGenerationJob(params: {
  jobId: string;
  hadith: HadithContextInput;
  resourceMeta?: ResourceType;
  options?: GenerationOptionsInput;
  userId: string;
  tenantId?: string;
  isAdmin: boolean;
}): Promise<{
  originalJob: GenerationJobRecord;
  newAttemptJob?: GenerationJobRecord;
  generated: GeneratedResource[];
  modelId?: string;
}> {
  const originalJob = getGenerationJobById(params.jobId);
  if (!originalJob) {
    throw new Error('Generation job not found.');
  }
  if (!params.isAdmin && originalJob.userId !== params.userId) {
    throw new Error('PERMISSION_DENIED: You are not authorised to retry this generation job.');
  }
  if (originalJob.status !== 'failed' || !originalJob.retryEligible) {
    throw new Error('SOURCE_VALIDATION_FAILED: This generation job is not eligible for retry.');
  }
  if (inFlightJobKeys.has(originalJob.id)) {
    throw new Error('A retry for this job is already in progress.');
  }

  inFlightJobKeys.add(originalJob.id);
  try {
    const result = await executeStep3Generation({
      request: {
        hadith: params.hadith,
        resourceTypes: [
          {
            id: originalJob.resourceTypeId,
            number: params.resourceMeta?.number,
            title: params.resourceMeta?.englishName,
            banglaTitle: params.resourceMeta?.banglaSubtitle,
            description: params.resourceMeta?.shortDescription,
          },
        ],
        options: params.options,
      },
      userId: params.userId,
      tenantId: params.tenantId,
      isAdmin: params.isAdmin,
      attemptNumber: originalJob.attemptNumber + 1,
      parentJobId: originalJob.id,
    });
    return {
      originalJob,
      newAttemptJob: result.jobs[0],
      generated: result.generated,
      modelId: result.modelId,
    };
  } finally {
    inFlightJobKeys.delete(originalJob.id);
  }
}

export const TtsSynthesisRequestSchema = z.object({
  text: z.string().min(4).max(3500),
  voiceName: z.enum(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']).default('Kore'),
  style: z.string().max(160).default('Calm, clear, dignified Islamic teacher reading Hadith study notes'),
});

export async function generateGeminiTtsAudio(params: {
  text: string;
  voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  style: string;
}): Promise<{
  audioBase64: string;
  mimeType: string;
  ttsModel: string;
  voiceName: string;
  syntheticSpeech: boolean;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const response = await ai.models.generateContent({
    model: TTS_MODEL_ID,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: params.text,
            speechMetadata: {
              style: params.style,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: params.voiceName },
        },
      },
    },
  });

  const part = response.candidates?.[0]?.content?.parts?.[0];
  const base64Audio = part?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Speech model returned no audio stream.');
  }

  return {
    audioBase64: base64Audio,
    mimeType: part?.inlineData?.mimeType || 'audio/wav',
    ttsModel: TTS_MODEL_ID,
    voiceName: params.voiceName,
    syntheticSpeech: true,
  };
}
