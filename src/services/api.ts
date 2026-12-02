import {
  BackendCapabilities,
  CollectionCode,
  ExtractionCandidate,
  HadithCollection,
  HadithOccurrence,
  ImportBatch,
  MasterHadith,
  ManualWorkflowState,
  PublicationScope,
  ResourceType,
  ResourceTypeId,
  SourceRecord,
} from '../types';
import { DuplicateMatchSuggestion } from './arabicNormalizer';

export class ApiServiceError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'API_ERROR', status = 500) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export async function fetchBackendCapabilities(): Promise<BackendCapabilities> {
  try {
    const resp = await fetch('/api/health');
    if (!resp.ok) {
      return { ok: false, aiConfigured: false, ocrConfigured: false };
    }
    return (await resp.json()) as BackendCapabilities;
  } catch {
    return { ok: false, aiConfigured: false, ocrConfigured: false };
  }
}

export interface GenerateResourcesBatchResult {
  generated: import('../types').GeneratedResource[];
  modelId: string;
  promptVersion: string;
  usage: { inputTokens: number; outputTokens: number; totalTokens: number };
  cachedFromIdempotency?: boolean;
}

export async function generateSelectedResourcesApi(
  hadith: MasterHadith,
  resourceTypes: ResourceType[],
  options?: import('../types').GenerationOptions,
  idToken?: string | null,
  signal?: AbortSignal
): Promise<GenerateResourcesBatchResult> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;

  const resp = await fetch('/api/resources/generate', {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      hadith: {
        id: hadith.id,
        code: hadith.code,
        title: hadith.title,
        banglaTitle: hadith.banglaTitle,
        arabicMatn: hadith.arabicMatn,
        banglaTranslation: hadith.banglaTranslation,
        narrator: hadith.narrator,
        book: hadith.book,
        chapter: hadith.chapter,
        hadithNumber: hadith.hadithNumber,
        gradeLabel: hadith.gradeLabel,
        verificationStatus: hadith.verificationStatus,
      },
      resourceTypes: resourceTypes.map((r) => ({
        id: r.id,
        number: r.number,
        title: r.englishName,
        banglaTitle: r.banglaSubtitle,
        description: r.shortDescription,
      })),
      options,
    }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Resource generation backend returned an error.',
      data.code || 'GENERATION_FAILED',
      resp.status
    );
  }
  return {
    generated: (data.generated ?? []) as import('../types').GeneratedResource[],
    modelId: String(data.modelId || 'gemini-4-hydrogen'),
    promptVersion: String(data.promptVersion || 'step3.v1'),
    usage: data.usage ?? { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    cachedFromIdempotency: Boolean(data.cachedFromIdempotency),
  };
}

export async function synthesizeAudioTtsApi(
  text: string,
  voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' = 'Kore',
  idToken?: string | null
): Promise<{
  audioBase64: string;
  mimeType: string;
  ttsModel: string;
  voiceName: string;
  syntheticSpeech: boolean;
}> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;

  const resp = await fetch('/api/resources/audio-tts', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, voiceName }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Audio synthesis failed.',
      data.code || 'TTS_FAILED',
      resp.status
    );
  }
  return data;
}

export async function updateAdminAiModelTierApi(
  tier: import('../types').AiModelTier,
  idToken: string
): Promise<{ tier: import('../types').AiModelTier; modelId: string }> {
  const resp = await fetch('/api/admin/ai-settings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ tier }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Failed to update AI model tier.',
      data.code || 'ADMIN_UPDATE_FAILED',
      resp.status
    );
  }
  return data;
}

export async function fetchUsageLogsApi(
  idToken?: string | null
): Promise<import('../types').AiUsageLogEntry[]> {
  const headers: Record<string, string> = {};
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  const resp = await fetch('/api/usage/logs', { headers });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) return [];
  return (data.logs ?? []) as import('../types').AiUsageLogEntry[];
}

export async function checkQuizAnswerApi(payload: {
  masterHadithId: string;
  questionId: string;
  chosenIndex: number;
  correctIndex: number;
  explanation: string;
}): Promise<{
  questionId: string;
  chosenIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
  verifiedByServer: boolean;
}> {
  const resp = await fetch('/api/quiz/check-answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return {
      ...payload,
      isCorrect: payload.chosenIndex === payload.correctIndex,
      verifiedByServer: false,
    };
  }
  return data;
}

export async function completeQuizAttemptApi(
  payload: {
    masterHadithId: string;
    packId?: string;
    difficulty?: string;
    answers: Array<{ questionId: string; chosenIndex: number; correctIndex: number }>;
  },
  idToken?: string | null
): Promise<import('../types').QuizAttemptRecord> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  const resp = await fetch('/api/quiz/complete', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Failed to score quiz attempt.',
      data.code || 'QUIZ_SCORE_FAILED',
      resp.status
    );
  }
  return data.attempt as import('../types').QuizAttemptRecord;
}

export async function validateResourceReviewApi(
  payload: {
    masterHadithId: string;
    resourceTypeId: string;
    nextStatus: string;
    reviewNotes?: string;
    scope?: 'personal' | 'institutional' | 'central';
  },
  idToken?: string | null
): Promise<{ allowed: boolean; reviewerName: string; nextStatus: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  const resp = await fetch('/api/resources/review', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Review transition forbidden.',
      data.code || 'FORBIDDEN_REVIEW_ACTION',
      resp.status
    );
  }
  return data;
}


export async function extractHadithsFromPdfApi(
  documentTitle: string,
  rawText: string,
  pageNumber: number
): Promise<Omit<ExtractionCandidate, 'id' | 'index' | 'label' | 'extractionStatus' | 'linesRange'>[]> {
  const resp = await fetch('/api/pdf/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      documentTitle,
      rawText,
      pageNumber,
    }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'PDF extraction service is not configured or failed.',
      data.code || 'EXTRACTION_FAILED',
      resp.status
    );
  }
  return data.candidates ?? [];
}

export async function correctBanglaTranslationApi(
  arabicMatn: string,
  currentBangla: string
): Promise<string> {
  const resp = await fetch('/api/pdf/correct-bangla', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ arabicMatn, currentBangla }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Bangla translation refinement service failed.',
      data.code || 'REFINE_FAILED',
      resp.status
    );
  }
  return String(data.refinedBangla || currentBangla);
}

/* STEP 2 APIS */

export async function fetchCollectionsApi(): Promise<{ collections: HadithCollection[] }> {
  const resp = await fetch('/api/collections');
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to load collections.', 'COLLECTIONS_FAILED', resp.status);
  }
  return data;
}

export interface SearchHadithsPayload {
  query: string;
  mode: 'all' | 'collection';
  collectionCode?: CollectionCode;
  book?: string;
  chapter?: string;
  language: 'all' | 'arabic' | 'bangla' | 'reference';
  verificationStatus: 'all' | 'Verified' | 'Unverified';
  hadithNumber?: string;
  narrator?: string;
  grading?: string;
  sortBy: 'relevance' | 'hadithNumber' | 'collection';
  page: number;
  pageSize: number;
  normalizeOptions?: {
    stripDiacritics: boolean;
    stripTatweel: boolean;
    normalizeAlef: boolean;
    normalizeAlefMaqsura: boolean;
    normalizeTaaMarbuta: boolean;
  };
  additionalHadiths?: MasterHadith[];
}

export interface SearchHadithsResponse {
  total: number;
  page: number;
  pageSize: number;
  items: Array<{ hadith: MasterHadith; score: number; matchedFields: string[] }>;
}

export async function searchHadithsApi(
  payload: SearchHadithsPayload
): Promise<SearchHadithsResponse> {
  const resp = await fetch('/api/search/hadiths', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Search service returned an error.',
      data.code || 'SEARCH_FAILED',
      resp.status
    );
  }
  return data as SearchHadithsResponse;
}

export async function checkHadithDuplicatesApi(
  arabicMatn: string,
  collectionCode?: CollectionCode,
  hadithNumber?: string,
  additionalHadiths?: MasterHadith[]
): Promise<DuplicateMatchSuggestion[]> {
  const resp = await fetch('/api/hadiths/check-duplicates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      arabicMatn,
      collectionCode,
      hadithNumber,
      additionalHadiths,
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Duplicate check failed.',
      data.code || 'DUPLICATE_CHECK_FAILED',
      resp.status
    );
  }
  return (data.suggestions ?? []) as DuplicateMatchSuggestion[];
}

export interface CreateManualHadithInput {
  title: string;
  banglaTitle: string;
  arabicMatn: string;
  banglaTranslation: string;
  collectionCode?: CollectionCode;
  book?: string;
  bookBangla?: string;
  chapter?: string;
  chapterBangla?: string;
  hadithNumber?: string;
  volumePage?: string;
  narrator?: string;
  gradeLabel?: string;
  editionName?: string;
  publicationScope: PublicationScope;
  workflowState: ManualWorkflowState;
  reviewerNotes?: string;
  tenantId?: string;
}

export async function createManualHadithApi(
  input: CreateManualHadithInput,
  idToken: string | null
): Promise<MasterHadith> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;

  const resp = await fetch('/api/hadiths/manual', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Failed to create Master Hadith.',
      data.code || 'MANUAL_CREATE_FAILED',
      resp.status
    );
  }
  return data.hadith as MasterHadith;
}

export async function createSourceApi(
  input: Record<string, unknown>,
  idToken: string | null
): Promise<SourceRecord> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;

  const resp = await fetch('/api/sources', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Failed to save Source Record.',
      data.code || 'SOURCE_CREATE_FAILED',
      resp.status
    );
  }
  return data.source as SourceRecord;
}

export async function previewAdminImportApi(
  payload: {
    collectionCode: CollectionCode;
    providerId: string;
    format: 'json' | 'csv';
    payloadText: string;
    existingExternalIds: string[];
  },
  idToken: string
): Promise<{
  validCount: number;
  duplicateIds: string[];
  parseErrors: Array<{ rowIndex: number; externalId: string; reason: string }>;
  previewRows: Array<Record<string, unknown>>;
}> {
  const resp = await fetch('/api/admin/import/preview', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Import preview failed.',
      data.code || 'IMPORT_PREVIEW_FAILED',
      resp.status
    );
  }
  return data;
}

export async function executeAdminImportApi(
  payload: {
    collectionCode: CollectionCode;
    providerId: string;
    format: 'json' | 'csv';
    payloadText: string;
    existingExternalIds: string[];
  },
  idToken: string
): Promise<{
  batch: ImportBatch;
  importedHadiths: MasterHadith[];
  createdOccurrences: HadithOccurrence[];
}> {
  const resp = await fetch('/api/admin/import/execute', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Import execution failed.',
      data.code || 'IMPORT_EXECUTE_FAILED',
      resp.status
    );
  }
  return data;
}

/* PRIORITY ZERO & STEP 4 APIS */

function authHeaders(idToken?: string | null, json = false): Record<string, string> {
  const h: Record<string, string> = {};
  if (json) h['Content-Type'] = 'application/json';
  if (idToken) h.Authorization = `Bearer ${idToken}`;
  return h;
}

export async function fetchAuthMeApi(
  idToken?: string | null,
  tenantId?: string
): Promise<{
  authenticated: boolean;
  uid: string | null;
  email: string | null;
  name: string;
  role: import('../types').SaasRole;
  isAdmin: boolean;
  isReviewer: boolean;
}> {
  const qs = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
  const resp = await fetch(`/api/auth/me${qs}`, {
    headers: authHeaders(idToken),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return {
      authenticated: false,
      uid: null,
      email: null,
      name: 'Guest Learner',
      role: 'student',
      isAdmin: false,
      isReviewer: false,
    };
  }
  return data;
}

export async function fetchAdminAiHealthApi(
  idToken: string
): Promise<import('../types').AiHealthSnapshot> {
  const resp = await fetch('/api/admin/ai-health', {
    headers: authHeaders(idToken),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Failed to load AI service health diagnostics.',
      data.code || 'AI_HEALTH_FAILED',
      resp.status
    );
  }
  return data as import('../types').AiHealthSnapshot;
}

export async function testAdminGeminiConnectionApi(
  idToken: string
): Promise<import('../types').AiHealthSnapshot> {
  const resp = await fetch('/api/admin/ai-test-connection', {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify({}),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Connection test failed.',
      data.code || 'AI_TEST_FAILED',
      resp.status
    );
  }
  return data as import('../types').AiHealthSnapshot;
}

export async function fetchGenerationJobsApi(
  masterHadithId?: string,
  idToken?: string | null
): Promise<import('../types').GenerationJobRecord[]> {
  const qs = masterHadithId ? `?masterHadithId=${encodeURIComponent(masterHadithId)}` : '';
  const resp = await fetch(`/api/resources/jobs${qs}`, {
    headers: authHeaders(idToken),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) return [];
  return (data.jobs ?? []) as import('../types').GenerationJobRecord[];
}

export async function retryGenerationJobApi(
  jobId: string,
  hadith: MasterHadith,
  resourceMeta: ResourceType,
  options?: import('../types').GenerationOptions,
  idToken?: string | null
): Promise<{
  originalJob: import('../types').GenerationJobRecord;
  newAttemptJob?: import('../types').GenerationJobRecord;
  generated: import('../types').GeneratedResource[];
  modelId?: string;
}> {
  const resp = await fetch(`/api/resources/jobs/${encodeURIComponent(jobId)}/retry`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify({
      hadith: {
        id: hadith.id,
        code: hadith.code,
        title: hadith.title,
        banglaTitle: hadith.banglaTitle,
        arabicMatn: hadith.arabicMatn,
        banglaTranslation: hadith.banglaTranslation,
        narrator: hadith.narrator,
        book: hadith.book,
        chapter: hadith.chapter,
        hadithNumber: hadith.hadithNumber,
        gradeLabel: hadith.gradeLabel,
        verificationStatus: hadith.verificationStatus,
      },
      resourceMeta: {
        id: resourceMeta.id,
        number: resourceMeta.number,
        englishName: resourceMeta.englishName,
        banglaSubtitle: resourceMeta.banglaSubtitle,
        shortDescription: resourceMeta.shortDescription,
      },
      options,
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(
      data.error || 'Retry failed.',
      data.code || 'RETRY_FAILED',
      resp.status
    );
  }
  return data;
}

export async function fetchLearningPathsApi(
  idToken?: string | null,
  tenantId?: string
): Promise<{
  paths: import('../types').LearningPath[];
  modules: import('../types').LearningPathModule[];
  lessons: import('../types').LearningPathLesson[];
  enrolments: import('../types').LearningPathEnrolment[];
  lessonProgress: import('../types').LessonProgressRecord[];
}> {
  const qs = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
  const resp = await fetch(`/api/learning-paths${qs}`, { headers: authHeaders(idToken) });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return { paths: [], modules: [], lessons: [], enrolments: [], lessonProgress: [] };
  }
  return data;
}

export async function saveLearningPathApi(
  payload: Record<string, unknown>,
  idToken: string
): Promise<import('../types').LearningPath> {
  const resp = await fetch('/api/learning-paths', {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to save Learning Path.', data.code || 'PATH_SAVE_FAILED', resp.status);
  }
  return data.learningPath;
}

export async function addModuleToPathApi(
  pathId: string,
  payload: { title: string; banglaTitle?: string; description?: string },
  idToken: string
): Promise<import('../types').LearningPathModule> {
  const resp = await fetch(`/api/learning-paths/${encodeURIComponent(pathId)}/modules`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to add module.', data.code || 'MODULE_ADD_FAILED', resp.status);
  }
  return data.module;
}

export async function reorderModulesApi(
  pathId: string,
  orderedModuleIds: string[],
  idToken: string
): Promise<import('../types').LearningPathModule[]> {
  const resp = await fetch(`/api/learning-paths/${encodeURIComponent(pathId)}/modules/reorder`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify({ orderedModuleIds }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to reorder modules.', data.code || 'MODULE_REORDER_FAILED', resp.status);
  }
  return data.modules;
}

export async function addLessonToModuleApi(
  pathId: string,
  payload: Record<string, unknown>,
  idToken: string
): Promise<import('../types').LearningPathLesson> {
  const resp = await fetch(`/api/learning-paths/${encodeURIComponent(pathId)}/lessons`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to add lesson.', data.code || 'LESSON_ADD_FAILED', resp.status);
  }
  return data.lesson;
}

export async function enrolInLearningPathApi(
  pathId: string,
  idToken: string,
  tenantId?: string
): Promise<import('../types').LearningPathEnrolment> {
  const resp = await fetch(`/api/learning-paths/${encodeURIComponent(pathId)}/enrol`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify({ tenantId }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Enrolment failed.', data.code || 'ENROL_FAILED', resp.status);
  }
  return data.enrolment;
}

export async function updateLessonProgressApi(
  lessonId: string,
  action: 'start' | 'open_resource' | 'mark_practice' | 'complete',
  options?: { resourceTypeId?: string; tenantId?: string; idToken?: string | null }
): Promise<{ progress: import('../types').LessonProgressRecord; activity?: import('../types').LearningActivityRecord }> {
  const resp = await fetch(`/api/lessons/${encodeURIComponent(lessonId)}/progress`, {
    method: 'POST',
    headers: authHeaders(options?.idToken, true),
    body: JSON.stringify({
      action,
      resourceTypeId: options?.resourceTypeId,
      tenantId: options?.tenantId,
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to update lesson progress.', data.code || 'LESSON_PROGRESS_FAILED', resp.status);
  }
  return data;
}

export async function fetchInstitutionClassesApi(
  tenantId: string,
  idToken?: string | null
): Promise<{
  classes: import('../types').InstitutionClass[];
  myMemberships: import('../types').ClassMembership[];
  assignments: import('../types').LearningAssignment[];
}> {
  const resp = await fetch(`/api/classes?tenantId=${encodeURIComponent(tenantId)}`, {
    headers: authHeaders(idToken),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) return { classes: [], myMemberships: [], assignments: [] };
  return data;
}

export async function createInstitutionClassApi(
  payload: Record<string, unknown>,
  idToken: string
): Promise<import('../types').InstitutionClass> {
  const resp = await fetch('/api/classes', {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to create class.', data.code || 'CLASS_CREATE_FAILED', resp.status);
  }
  return data.classRecord;
}

export async function enrolInClassApi(
  classId: string,
  tenantId: string,
  idToken: string
): Promise<import('../types').ClassMembership> {
  const resp = await fetch(`/api/classes/${encodeURIComponent(classId)}/enrol`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify({ tenantId }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to enrol in class.', data.code || 'CLASS_ENROL_FAILED', resp.status);
  }
  return data.membership;
}

export async function createClassAssignmentApi(
  classId: string,
  payload: Record<string, unknown>,
  idToken: string
): Promise<import('../types').LearningAssignment> {
  const resp = await fetch(`/api/classes/${encodeURIComponent(classId)}/assignments`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to create assignment.', data.code || 'ASSIGNMENT_CREATE_FAILED', resp.status);
  }
  return data.assignment;
}

export async function fetchTeacherWorkspaceApi(
  tenantId: string,
  idToken: string
): Promise<{
  classes: import('../types').InstitutionClass[];
  memberships: import('../types').ClassMembership[];
  assignments: import('../types').LearningAssignment[];
  assessments: import('../types').Assessment[];
  submissionsAwaitingReview: import('../types').AssessmentAttempt[];
  recentAttempts: import('../types').AssessmentAttempt[];
  analytics: {
    enrolledStudentsCount: number;
    activeLearnersCount: number;
    assignmentsCount: number;
    pendingSubmissionsCount: number;
    gradedSubmissionsCount: number;
    averageAssessmentPerformance: number | null;
    difficultQuestions: Array<{ questionId: string; prompt: string; missRatePercent: number; attempts: number }>;
  };
}> {
  const resp = await fetch(`/api/teacher/workspace?tenantId=${encodeURIComponent(tenantId)}`, {
    headers: authHeaders(idToken),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Teacher workspace unavailable.', data.code || 'TEACHER_FORBIDDEN', resp.status);
  }
  return data;
}

export async function fetchAssessmentsApi(
  idToken?: string | null,
  tenantId?: string
): Promise<{
  assessments: import('../types').Assessment[];
  myAttempts: import('../types').AssessmentAttempt[];
}> {
  const qs = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
  const resp = await fetch(`/api/assessments${qs}`, { headers: authHeaders(idToken) });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) return { assessments: [], myAttempts: [] };
  return data;
}

export async function saveAssessmentApi(
  payload: Record<string, unknown>,
  idToken: string
): Promise<{ assessment: import('../types').Assessment; questionCount: number }> {
  const resp = await fetch('/api/assessments', {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to create assessment.', data.code || 'ASSESSMENT_CREATE_FAILED', resp.status);
  }
  return data;
}

export async function startAssessmentAttemptApi(
  assessmentId: string,
  idToken: string,
  tenantId?: string
): Promise<{
  assessment: import('../types').Assessment;
  attempt: import('../types').AssessmentAttempt;
  questions: import('../types').AssessmentQuestionPublic[];
}> {
  const resp = await fetch(`/api/assessments/${encodeURIComponent(assessmentId)}/start`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify({ tenantId }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Could not start assessment.', data.code || 'ASSESSMENT_START_FAILED', resp.status);
  }
  return data;
}

export async function saveAttemptDraftApi(
  attemptId: string,
  answers: Record<string, import('../types').StudentAnswerInput>,
  idToken: string
): Promise<import('../types').AssessmentAttempt> {
  const resp = await fetch(`/api/attempts/${encodeURIComponent(attemptId)}/draft`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify({ answers }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Draft save failed.', data.code || 'DRAFT_SAVE_FAILED', resp.status);
  }
  return data.attempt;
}

export async function submitAssessmentAttemptApi(
  attemptId: string,
  answers: Record<string, import('../types').StudentAnswerInput>,
  idToken: string
): Promise<import('../types').AssessmentAttempt> {
  const resp = await fetch(`/api/attempts/${encodeURIComponent(attemptId)}/submit`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify({ answers }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Assessment submission failed.', data.code || 'SUBMIT_FAILED', resp.status);
  }
  return data.attempt;
}

export async function gradeSubjectiveAttemptApi(
  attemptId: string,
  payload: {
    scores: Array<{ questionId: string; marksAwarded: number; feedback?: string; overrideReason?: string }>;
    overallFeedback?: string;
    releaseResult?: boolean;
  },
  idToken: string
): Promise<import('../types').AssessmentAttempt> {
  const resp = await fetch(`/api/teacher/attempts/${encodeURIComponent(attemptId)}/grade`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Grading failed.', data.code || 'GRADE_FAILED', resp.status);
  }
  return data.attempt;
}

export async function fetchRevisionQueuesApi(idToken?: string | null): Promise<{
  schedules: import('../types').FlashcardSchedule[];
  overdue: import('../types').FlashcardSchedule[];
  dueToday: import('../types').FlashcardSchedule[];
  upcoming: import('../types').FlashcardSchedule[];
  difficult: import('../types').FlashcardSchedule[];
  recentlyMastered: import('../types').FlashcardSchedule[];
  history: import('../types').FlashcardReviewEvent[];
}> {
  const resp = await fetch('/api/revision/queues', { headers: authHeaders(idToken) });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return {
      schedules: [],
      overdue: [],
      dueToday: [],
      upcoming: [],
      difficult: [],
      recentlyMastered: [],
      history: [],
    };
  }
  return data;
}

export async function submitFlashcardReviewApi(
  payload: {
    flashcardId: string;
    masterHadithId: string;
    learningPackId?: string;
    front: string;
    back: string;
    reference?: string;
    category?: 'vocabulary' | 'meaning' | 'narrator' | 'fiqh' | 'memorisation';
    rating: import('../types').RecallRating;
    idempotencyKey: string;
    suspend?: boolean;
    tenantId?: string;
  },
  idToken?: string | null
): Promise<{
  schedule: import('../types').FlashcardSchedule;
  event?: import('../types').FlashcardReviewEvent;
  duplicateIgnored: boolean;
}> {
  const resp = await fetch('/api/revision/flashcards/review', {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Flashcard review failed.', data.code || 'REVIEW_FAILED', resp.status);
  }
  return data;
}

export async function logLearningActivityApi(
  payload: {
    activityType: import('../types').LearningActivityType;
    learningPathId?: string;
    lessonId?: string;
    masterHadithId?: string;
    resourceId?: string;
    assessmentId?: string;
    detail: string;
    metricValue?: number;
    tenantId?: string;
  },
  idToken?: string | null
): Promise<void> {
  await fetch('/api/activities', {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(payload),
  }).catch(() => undefined);
}

export async function fetchStudentAnalyticsApi(idToken?: string | null): Promise<{
  enrolledPathsCount: number;
  lessonsStartedCount: number;
  lessonsCompletedCount: number;
  assessmentsAttemptedCount: number;
  averageAssessmentPercentage: number | null;
  flashcardsTrackedCount: number;
  flashcardsDueCount: number;
  flashcardRetentionPercent: number | null;
  activeStudyDaysCount: number;
  recentActivities: import('../types').LearningActivityRecord[];
}> {
  const resp = await fetch('/api/analytics/student', { headers: authHeaders(idToken) });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return {
      enrolledPathsCount: 0,
      lessonsStartedCount: 0,
      lessonsCompletedCount: 0,
      assessmentsAttemptedCount: 0,
      averageAssessmentPercentage: null,
      flashcardsTrackedCount: 0,
      flashcardsDueCount: 0,
      flashcardRetentionPercent: null,
      activeStudyDaysCount: 0,
      recentActivities: [],
    };
  }
  return data;
}

export async function fetchInstitutionAnalyticsApi(
  tenantId: string,
  idToken: string
): Promise<{
  tenantId: string;
  activeLearnersCount: number;
  pathEnrolmentsTotal: number;
  classEnrolmentsTotal: number;
  publishedLearningPathsCount: number;
  activeClassesCount: number;
  assessmentParticipationCount: number;
  aggregatePassRatePercent: number | null;
}> {
  const resp = await fetch(`/api/analytics/institution?tenantId=${encodeURIComponent(tenantId)}`, {
    headers: authHeaders(idToken),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Institution analytics restricted.', data.code || 'FORBIDDEN', resp.status);
  }
  return data;
}

export async function fetchNotificationsApi(
  idToken?: string | null
): Promise<import('../types').AppNotification[]> {
  const resp = await fetch('/api/notifications', { headers: authHeaders(idToken) });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) return [];
  return data.notifications ?? [];
}

export async function markNotificationReadApi(
  notificationId: string,
  idToken?: string | null
): Promise<void> {
  await fetch(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify({}),
  }).catch(() => undefined);
}

export async function fetchNotificationPrefsApi(
  idToken?: string | null
): Promise<import('../types').NotificationPreferences> {
  const resp = await fetch('/api/notification-preferences', { headers: authHeaders(idToken) });
  const data = await resp.json().catch(() => ({}));
  return data as import('../types').NotificationPreferences;
}

export async function updateNotificationPrefsApi(
  prefs: {
    inAppEnabled: boolean;
    dueRevisionReminders: boolean;
    assignmentAlerts: boolean;
    assessmentResultAlerts: boolean;
    emailOptIn: boolean;
    emailDigestFrequency: 'never' | 'daily' | 'weekly';
  },
  idToken?: string | null
): Promise<import('../types').NotificationPreferences> {
  const resp = await fetch('/api/notification-preferences', {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(prefs),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Failed to update notification preferences.', data.code || 'PREF_FAILED', resp.status);
  }
  return data;
}

export async function fetchMembershipsApi(
  tenantId: string,
  idToken: string
): Promise<import('../types').TenantMembership[]> {
  const resp = await fetch(`/api/institution/memberships?tenantId=${encodeURIComponent(tenantId)}`, {
    headers: authHeaders(idToken),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) return [];
  return data.memberships ?? [];
}

export async function upsertMembershipApi(
  payload: {
    userId: string;
    tenantId: string;
    tenantName: string;
    role: import('../types').SaasRole;
    status?: 'active' | 'invited' | 'suspended';
  },
  idToken: string
): Promise<import('../types').TenantMembership> {
  const resp = await fetch('/api/institution/memberships', {
    method: 'POST',
    headers: authHeaders(idToken, true),
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiServiceError(data.error || 'Role update failed.', data.code || 'ROLE_UPDATE_FAILED', resp.status);
  }
  return data.membership;
}

