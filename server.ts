import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { Type } from '@google/genai';
import { DEMO_HADITHS } from './src/data/demoData.ts';
import { isFirebaseAdminConfigured } from './src/lib/firebase-admin.ts';
import {
  AuthenticatedRequest,
  optionalAuth,
  requireAdminOrReviewer,
  requireAuth,
} from './src/middleware/auth.ts';
import {
  DuplicateCheckSchema,
  ImportRunSchema,
  ManualHadithSchema,
  SearchRequestSchema,
  SourceCreateSchema,
  buildManualHadithFromRequest,
  buildSourceFromRequest,
  computeHonestCollections,
  executeCollectionBatchImport,
  executeSearchHadiths,
  findDuplicateHadithSuggestions,
  getInitialCatalogueSnapshot,
  runImportAdapter,
} from './server/step2Service.ts';
import { z } from 'zod';
import {
  CheckAnswerSchema,
  CompleteQuizSchema,
  LearningPackValidationSchema,
  QuizGradingService,
  ResourceReviewService,
  ReviewTransitionSchema,
} from './server/step3PackQuizService.ts';
import {
  GenerateBatchRequestSchema,
  TTS_MODEL_ID,
  TtsSynthesisRequestSchema,
  checkRateLimit,
  classifyGeminiFailure,
  executeStep3Generation,
  generateGeminiTtsAudio,
  getActiveAiModelConfig,
  getAdminAiHealthSnapshot,
  getDerivedAiHealthState,
  getGeminiClient,
  getGenerationJobsForPrincipal,
  getUsageLogsForPrincipal,
  isGeminiKeyPresent,
  retryGenerationJob,
  runAdminGeminiConnectionTest,
  sanitiseErrorText,
  setActiveAiModelTier,
} from './server/step3AiService.ts';
import {
  AssignMembershipSchema,
  CreateAssessmentSchema,
  CreateAssignmentSchema,
  CreateClassSchema,
  CreateLearningPathSchema,
  CreateLessonSchema,
  CreateModuleSchema,
  LessonProgressUpdateSchema,
  ReviewFlashcardSchema,
  TeacherGradeSubjectiveSchema,
  UpdateNotificationPrefsSchema,
  addLessonToModule,
  addModuleToPath,
  createClassAssignment,
  createInstitutionClass,
  createOrUpdateAssessment,
  createOrUpdateLearningPath,
  enrolUserInLearningPath,
  getInstitutionAggregateAnalytics,
  getNotificationPreferencesForUser,
  getNotificationsForUser,
  getRevisionQueuesForUser,
  getStep4StateSnapshot,
  getStudentAnalytics,
  getTeacherWorkspaceSnapshot,
  gradeSubjectiveAttemptByTeacher,
  listTenantMemberships,
  listVisibleAssessments,
  listVisibleLearningPaths,
  logActivityInternal,
  markNotificationRead,
  openEnrolStudentInClass,
  reorderModulesInPath,
  resolveAuthoritativeRole,
  saveAttemptDraftProgress,
  startOrResumeAssessmentAttempt,
  submitAssessmentAttemptTransactional,
  submitFlashcardReview,
  updateNotificationPreferencesForUser,
  updateUserLessonProgress,
  upsertTenantMembership,
} from './server/step4Service.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

function sendStep4Error(res: express.Response, err: unknown, fallbackCode = 'REQUEST_FAILED') {
  const raw = err instanceof Error ? err.message : 'Unexpected server error.';
  if (raw.startsWith('FORBIDDEN:') || raw.startsWith('PERMISSION_DENIED:')) {
    res.status(403).json({ code: 'FORBIDDEN', error: raw.replace(/^[A-Z_]+:\s*/, '') });
    return;
  }
  if (raw.startsWith('NOT_FOUND:')) {
    res.status(404).json({ code: 'NOT_FOUND', error: raw.replace(/^NOT_FOUND:\s*/, '') });
    return;
  }
  if (raw.startsWith('CONFLICT:') || raw.startsWith('DUPLICATE_SUBMISSION:')) {
    res.status(409).json({
      code: raw.startsWith('DUPLICATE_SUBMISSION:') ? 'DUPLICATE_SUBMISSION' : 'CONFLICT',
      error: raw.replace(/^[A-Z_]+:\s*/, ''),
    });
    return;
  }
  if (raw.startsWith('VALIDATION_ERROR:') || raw.startsWith('SOURCE_VALIDATION_FAILED:')) {
    res.status(400).json({ code: 'VALIDATION_ERROR', error: raw.replace(/^[A-Z_]+:\s*/, '') });
    return;
  }
  res.status(400).json({ code: fallbackCode, error: sanitiseErrorText(raw) });
}

app.get('/api/health', (_req, res) => {
  const configured = isGeminiKeyPresent();
  const modelCfg = getActiveAiModelConfig();
  const snapshot = getAdminAiHealthSnapshot();
  res.json({
    ok: true,
    aiConfigured: configured,
    ocrConfigured: configured,
    ttsConfigured: configured,
    firebaseConfigured: isFirebaseAdminConfigured,
    activeModelTier: modelCfg.tier,
    activeModelId: modelCfg.modelId,
    ttsModelId: TTS_MODEL_ID,
    aiHealthState: getDerivedAiHealthState(),
    lastErrorCategory: snapshot.lastErrorCategory,
  });
});

app.get('/api/auth/me', optionalAuth, (req: AuthenticatedRequest, res) => {
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : 'tenant-darul-hikmah';
  if (!req.principal) {
    res.json({
      authenticated: false,
      uid: null,
      email: null,
      name: 'Guest Learner',
      role: 'student',
      isAdmin: false,
      isReviewer: false,
      tenantId,
    });
    return;
  }
  const role = resolveAuthoritativeRole(req.principal, tenantId);
  res.json({
    authenticated: true,
    uid: req.principal.uid,
    email: req.principal.email,
    name: req.principal.name,
    role,
    isAdmin: req.principal.isAdmin,
    isReviewer: req.principal.isReviewer,
    tenantId,
  });
});

app.get('/api/admin/ai-settings', optionalAuth, (_req, res) => {
  const modelCfg = getActiveAiModelConfig();
  res.json(modelCfg);
});

app.post(
  '/api/admin/ai-settings',
  requireAuth,
  requireAdminOrReviewer,
  (req, res) => {
    const tier = req.body?.tier === 'pro' ? 'pro' : req.body?.tier === 'flash' ? 'flash' : null;
    if (!tier) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: 'tier must be "flash" or "pro".',
      });
      return;
    }
    const updated = setActiveAiModelTier(tier);
    res.json(updated);
  }
);

app.get(
  '/api/admin/ai-health',
  requireAuth,
  requireAdminOrReviewer,
  (_req, res) => {
    res.json(getAdminAiHealthSnapshot());
  }
);

app.post(
  '/api/admin/ai-test-connection',
  requireAuth,
  requireAdminOrReviewer,
  async (_req, res) => {
    const snapshot = await runAdminGeminiConnectionTest();
    res.json(snapshot);
  }
);

app.get('/api/collections', (_req, res) => {
  const snapshot = getInitialCatalogueSnapshot();
  const collections = computeHonestCollections(DEMO_HADITHS);
  res.json({
    ...snapshot,
    collections,
  });
});

app.post('/api/search/hadiths', optionalAuth, (req, res) => {
  const parsed = SearchRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  const result = executeSearchHadiths(
    parsed.data,
    parsed.data.additionalHadiths ?? []
  );
  res.json(result);
});

app.post('/api/hadiths/check-duplicates', optionalAuth, (req, res) => {
  const parsed = DuplicateCheckSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  const pool = [...DEMO_HADITHS, ...(parsed.data.additionalHadiths ?? [])];
  const suggestions = findDuplicateHadithSuggestions(
    parsed.data.arabicMatn,
    parsed.data.collectionCode,
    parsed.data.hadithNumber,
    pool
  );
  res.json({ suggestions });
});

app.post('/api/hadiths/manual', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = ManualHadithSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  const result = buildManualHadithFromRequest(parsed.data, req.principal!);
  if (result.error) {
    res.status(403).json({
      code: 'FORBIDDEN_WORKFLOW_STATE',
      error: result.error,
    });
    return;
  }
  res.status(201).json({ hadith: result.hadith });
});

app.post('/api/sources', requireAuth, (req, res) => {
  const parsed = SourceCreateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  const source = buildSourceFromRequest(parsed.data);
  res.status(201).json({ source });
});

app.post(
  '/api/admin/import/preview',
  requireAuth,
  requireAdminOrReviewer,
  (req, res) => {
    const parsed = ImportRunSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }
    try {
      const result = runImportAdapter(parsed.data.format, parsed.data.payloadText);
      const existing = new Set(parsed.data.existingExternalIds);
      const duplicateIds = result.rows
        .filter((r) => existing.has(`${parsed.data.collectionCode}:${r.externalId.trim()}`))
        .map((r) => r.externalId);
      res.json({
        validCount: result.rows.length,
        duplicateIds,
        parseErrors: result.parseErrors,
        previewRows: result.rows.slice(0, 10),
      });
    } catch (err) {
      res.status(400).json({
        code: 'IMPORT_PARSE_ERROR',
        error: err instanceof Error ? err.message : 'Unable to parse dataset.',
      });
    }
  }
);

app.post(
  '/api/admin/import/execute',
  requireAuth,
  requireAdminOrReviewer,
  (req: AuthenticatedRequest, res) => {
    const parsed = ImportRunSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }
    try {
      const outcome = executeCollectionBatchImport(parsed.data, req.principal!);
      res.status(201).json(outcome);
    } catch (err) {
      res.status(400).json({
        code: 'IMPORT_FAILED',
        error: err instanceof Error ? err.message : 'Collection import failed.',
      });
    }
  }
);

app.get('/api/resources/jobs', optionalAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.principal?.uid || 'local-guest';
  const isAdmin = Boolean(req.principal?.isAdmin || req.principal?.isReviewer);
  const masterHadithId =
    typeof req.query.masterHadithId === 'string' ? req.query.masterHadithId : undefined;
  res.json({
    jobs: getGenerationJobsForPrincipal(userId, isAdmin, masterHadithId),
  });
});

app.post('/api/resources/generate', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = GenerateBatchRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'INVALID_REQUEST',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }

  const rateKey = req.principal?.uid || req.ip || 'anonymous';
  if (!checkRateLimit(rateKey)) {
    res.status(429).json({
      code: 'RATE_LIMITED',
      error: 'Too many generation requests in the current window. Please wait a few minutes before retrying.',
    });
    return;
  }

  const userId = req.principal?.uid || 'local-guest';
  const isAdmin = Boolean(req.principal?.isAdmin || req.principal?.isReviewer);

  try {
    const outcome = await executeStep3Generation({
      request: parsed.data,
      userId,
      isAdmin,
    });
    res.json(outcome);
  } catch (err) {
    const classified = classifyGeminiFailure(err);
    const status =
      classified.category === 'BACKEND_NOT_CONFIGURED' || classified.category === 'MODEL_UNAVAILABLE'
        ? 503
        : classified.category === 'AUTHENTICATION_FAILED'
        ? 401
        : classified.category === 'PERMISSION_DENIED'
        ? 403
        : classified.category === 'RATE_LIMITED' || classified.category === 'QUOTA_EXCEEDED'
        ? 429
        : classified.category === 'REQUEST_TIMEOUT'
        ? 504
        : 500;
    console.error('Gemini generate error:', classified.category, classified.sanitisedMessage);
    res.status(status).json({
      code: classified.category,
      error: classified.sanitisedMessage,
      jobs: getGenerationJobsForPrincipal(userId, isAdmin, parsed.data.hadith.id),
    });
  }
});

app.post('/api/resources/jobs/:jobId/retry', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const RetrySchema = z.object({
    hadith: GenerateBatchRequestSchema.shape.hadith,
    resourceMeta: z
      .object({
        id: z.string(),
        number: z.string().optional(),
        englishName: z.string().optional(),
        banglaSubtitle: z.string().optional(),
        shortDescription: z.string().optional(),
      })
      .optional(),
    options: GenerateBatchRequestSchema.shape.options.optional(),
  });

  const parsed = RetrySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }

  const userId = req.principal?.uid || 'local-guest';
  const isAdmin = Boolean(req.principal?.isAdmin || req.principal?.isReviewer);

  try {
    const outcome = await retryGenerationJob({
      jobId: req.params.jobId,
      hadith: parsed.data.hadith,
      resourceMeta: parsed.data.resourceMeta as any,
      options: parsed.data.options,
      userId,
      isAdmin,
    });
    res.json(outcome);
  } catch (err) {
    const classified = classifyGeminiFailure(err);
    const status =
      classified.category === 'BACKEND_NOT_CONFIGURED' || classified.category === 'MODEL_UNAVAILABLE'
        ? 503
        : classified.category === 'PERMISSION_DENIED'
        ? 403
        : classified.category === 'AUTHENTICATION_FAILED'
        ? 401
        : classified.category === 'RATE_LIMITED' || classified.category === 'QUOTA_EXCEEDED'
        ? 429
        : classified.category === 'SOURCE_VALIDATION_FAILED'
        ? 400
        : 500;
    res.status(status).json({
      code: classified.category,
      error: classified.sanitisedMessage,
      jobs: getGenerationJobsForPrincipal(userId, isAdmin, parsed.data.hadith.id),
    });
  }
});

app.post('/api/resources/audio-tts', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'BACKEND_NOT_CONFIGURED',
        error:
          'Server Gemini TTS is not configured (GEMINI_API_KEY missing). Use browser Speech Synthesis or inspect the structured transcript.',
      });
      return;
    }

    const rateKey = `tts:${req.principal?.uid || req.ip || 'anonymous'}`;
    if (!checkRateLimit(rateKey, 20)) {
      res.status(429).json({
        code: 'RATE_LIMIT_EXCEEDED',
        error: 'Audio synthesis rate limit reached. Try again shortly.',
      });
      return;
    }

    const parsed = TtsSynthesisRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }

    const audio = await generateGeminiTtsAudio(parsed.data);
    res.json(audio);
  } catch (err) {
    const classified = classifyGeminiFailure(err);
    console.error('Gemini TTS error:', classified.category, classified.sanitisedMessage);
    res.status(500).json({ code: classified.category, error: classified.sanitisedMessage });
  }
});

app.get('/api/usage/logs', optionalAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.principal?.uid || 'local-guest';
  const isAdmin = Boolean(req.principal?.isAdmin || req.principal?.isReviewer);
  res.json({
    logs: getUsageLogsForPrincipal(userId, isAdmin),
  });
});

app.post('/api/resources/review', optionalAuth, (req: AuthenticatedRequest, res) => {
  const parsed = ReviewTransitionSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  const decision = ResourceReviewService.validateReviewTransition(parsed.data, req.principal);
  if (!decision.allowed) {
    res.status(403).json({
      code: 'FORBIDDEN_REVIEW_ACTION',
      error: decision.reason,
    });
    return;
  }
  res.json(decision);
});

app.post('/api/quiz/check-answer', optionalAuth, (req, res) => {
  const parsed = CheckAnswerSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  res.json(QuizGradingService.checkSingleAnswer(parsed.data));
});

app.post('/api/quiz/complete', optionalAuth, (req: AuthenticatedRequest, res) => {
  const parsed = CompleteQuizSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  const attempt = QuizGradingService.finalizeAttempt(
    parsed.data,
    req.principal?.uid || 'local-guest'
  );
  res.status(201).json({ attempt });
});

app.post('/api/learning-packs/validate', optionalAuth, (req, res) => {
  const parsed = LearningPackValidationSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  res.json({ valid: true, pack: parsed.data });
});

/* ------------------------------------------------------------------ */
/* STEP 4 ROUTES: LEARNING ENGINE, ASSESSMENTS, SM-2 & WORKSPACES     */
/* ------------------------------------------------------------------ */

app.get('/api/institution/memberships', requireAuth, (req: AuthenticatedRequest, res) => {
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined;
  const role = resolveAuthoritativeRole(req.principal, tenantId);
  if (!req.principal?.isAdmin && role !== 'institution_admin' && role !== 'platform_admin') {
    res.status(403).json({
      code: 'FORBIDDEN',
      error: 'Institution or platform admin permissions required to view institution memberships.',
    });
    return;
  }
  res.json({ memberships: listTenantMemberships(tenantId) });
});

app.post('/api/institution/memberships', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = AssignMembershipSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  try {
    const membership = upsertTenantMembership(parsed.data, req.principal!);
    res.status(201).json({ membership });
  } catch (err) {
    sendStep4Error(res, err, 'MEMBERSHIP_UPDATE_FAILED');
  }
});

app.get('/api/learning-paths', optionalAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.principal?.uid || 'local-guest';
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined;
  res.json(listVisibleLearningPaths(userId, tenantId));
});

app.post('/api/learning-paths', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = CreateLearningPathSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  try {
    const learningPath = createOrUpdateLearningPath(parsed.data, req.principal!);
    res.status(201).json({ learningPath });
  } catch (err) {
    sendStep4Error(res, err, 'PATH_SAVE_FAILED');
  }
});

app.post('/api/learning-paths/:pathId/modules', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = CreateModuleSchema.safeParse({
    ...(req.body ?? {}),
    learningPathId: req.params.pathId,
  });
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  try {
    const mod = addModuleToPath(parsed.data, req.principal!);
    res.status(201).json({ module: mod });
  } catch (err) {
    sendStep4Error(res, err, 'MODULE_CREATE_FAILED');
  }
});

app.post(
  '/api/learning-paths/:pathId/modules/reorder',
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const ReorderSchema = z.object({ orderedModuleIds: z.array(z.string().min(1)).min(1) });
    const parsed = ReorderSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }
    try {
      const modules = reorderModulesInPath(
        req.params.pathId,
        parsed.data.orderedModuleIds,
        req.principal!
      );
      res.json({ modules });
    } catch (err) {
      sendStep4Error(res, err, 'MODULE_REORDER_FAILED');
    }
  }
);

app.post('/api/learning-paths/:pathId/lessons', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = CreateLessonSchema.safeParse({
    ...(req.body ?? {}),
    learningPathId: req.params.pathId,
  });
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  try {
    const lesson = addLessonToModule(parsed.data, req.principal!);
    res.status(201).json({ lesson });
  } catch (err) {
    sendStep4Error(res, err, 'LESSON_CREATE_FAILED');
  }
});

app.post('/api/learning-paths/:pathId/enrol', requireAuth, (req: AuthenticatedRequest, res) => {
  const tenantId = typeof req.body?.tenantId === 'string' ? req.body.tenantId : undefined;
  try {
    const enrolment = enrolUserInLearningPath(req.params.pathId, req.principal!.uid, tenantId);
    res.status(201).json({ enrolment });
  } catch (err) {
    sendStep4Error(res, err, 'ENROL_FAILED');
  }
});

app.post('/api/lessons/:lessonId/progress', optionalAuth, (req: AuthenticatedRequest, res) => {
  const parsed = LessonProgressUpdateSchema.safeParse({
    ...(req.body ?? {}),
    lessonId: req.params.lessonId,
  });
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  const userId = req.principal?.uid || 'local-guest';
  const tenantId = typeof req.body?.tenantId === 'string' ? req.body.tenantId : undefined;
  try {
    const outcome = updateUserLessonProgress(parsed.data, userId, tenantId);
    res.json(outcome);
  } catch (err) {
    sendStep4Error(res, err, 'LESSON_PROGRESS_FAILED');
  }
});

app.get('/api/classes', optionalAuth, (req: AuthenticatedRequest, res) => {
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : 'tenant-darul-hikmah';
  const userId = req.principal?.uid || 'local-guest';
  const snap = getStep4StateSnapshot();
  const classes = snap.classes.filter((c) => c.status === 'active' && c.tenantId === tenantId);
  const myMemberships = snap.classMemberships.filter((m) => m.userId === userId);
  const myClassIds = new Set(myMemberships.map((m) => m.classId));
  const assignments = snap.assignments.filter(
    (a) => a.tenantId === tenantId && (myClassIds.has(a.classId) || a.teacherId === userId)
  );
  res.json({ classes, myMemberships, assignments });
});

app.post('/api/classes', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = CreateClassSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  try {
    const cls = createInstitutionClass(parsed.data, req.principal!);
    res.status(201).json({ classRecord: cls });
  } catch (err) {
    sendStep4Error(res, err, 'CLASS_CREATE_FAILED');
  }
});

app.post('/api/classes/:classId/enrol', requireAuth, (req: AuthenticatedRequest, res) => {
  const tenantId = typeof req.body?.tenantId === 'string' ? req.body.tenantId : undefined;
  try {
    const membership = openEnrolStudentInClass(
      req.params.classId,
      req.principal!.uid,
      req.principal!.name,
      tenantId
    );
    res.status(201).json({ membership });
  } catch (err) {
    sendStep4Error(res, err, 'CLASS_ENROL_FAILED');
  }
});

app.post('/api/classes/:classId/assignments', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = CreateAssignmentSchema.safeParse({
    ...(req.body ?? {}),
    classId: req.params.classId,
  });
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  try {
    const assignment = createClassAssignment(parsed.data, req.principal!);
    res.status(201).json({ assignment });
  } catch (err) {
    sendStep4Error(res, err, 'ASSIGNMENT_CREATE_FAILED');
  }
});

app.get('/api/teacher/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : 'tenant-darul-hikmah';
  try {
    const snapshot = getTeacherWorkspaceSnapshot(req.principal!, tenantId);
    res.json(snapshot);
  } catch (err) {
    sendStep4Error(res, err, 'TEACHER_WORKSPACE_FORBIDDEN');
  }
});

app.get('/api/assessments', optionalAuth, (req: AuthenticatedRequest, res) => {
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined;
  res.json(listVisibleAssessments(req.principal, tenantId));
});

app.post('/api/assessments', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = CreateAssessmentSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  try {
    const created = createOrUpdateAssessment(parsed.data, req.principal!);
    res.status(201).json(created);
  } catch (err) {
    sendStep4Error(res, err, 'ASSESSMENT_CREATE_FAILED');
  }
});

app.post('/api/assessments/:id/start', requireAuth, (req: AuthenticatedRequest, res) => {
  const tenantId = typeof req.body?.tenantId === 'string' ? req.body.tenantId : undefined;
  try {
    const started = startOrResumeAssessmentAttempt(req.params.id, req.principal!, tenantId);
    res.status(201).json(started);
  } catch (err) {
    sendStep4Error(res, err, 'ASSESSMENT_START_FAILED');
  }
});

app.post('/api/attempts/:attemptId/draft', requireAuth, (req: AuthenticatedRequest, res) => {
  const DraftSchema = z.object({
    answers: z.record(z.string(), z.any()),
  });
  const parsed = DraftSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  try {
    const attempt = saveAttemptDraftProgress(
      req.params.attemptId,
      parsed.data.answers,
      req.principal!
    );
    res.json({ attempt });
  } catch (err) {
    sendStep4Error(res, err, 'DRAFT_SAVE_FAILED');
  }
});

app.post('/api/attempts/:attemptId/submit', requireAuth, (req: AuthenticatedRequest, res) => {
  const SubmitSchema = z.object({
    answers: z.record(z.string(), z.any()).default({}),
  });
  const parsed = SubmitSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  try {
    const attempt = submitAssessmentAttemptTransactional(
      req.params.attemptId,
      parsed.data.answers,
      req.principal!
    );
    res.json({ attempt });
  } catch (err) {
    sendStep4Error(res, err, 'ASSESSMENT_SUBMIT_FAILED');
  }
});

app.post(
  '/api/teacher/attempts/:attemptId/grade',
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const parsed = TeacherGradeSubjectiveSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }
    try {
      const attempt = gradeSubjectiveAttemptByTeacher(
        req.params.attemptId,
        parsed.data,
        req.principal!
      );
      res.json({ attempt });
    } catch (err) {
      sendStep4Error(res, err, 'TEACHER_GRADE_FAILED');
    }
  }
);

app.get('/api/revision/queues', optionalAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.principal?.uid || 'local-guest';
  res.json(getRevisionQueuesForUser(userId));
});

app.post('/api/revision/flashcards/review', optionalAuth, (req: AuthenticatedRequest, res) => {
  const parsed = ReviewFlashcardSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  const userId = req.principal?.uid || 'local-guest';
  const tenantId = typeof req.body?.tenantId === 'string' ? req.body.tenantId : undefined;
  const result = submitFlashcardReview(parsed.data, userId, tenantId);
  res.json(result);
});

app.post('/api/activities', optionalAuth, (req: AuthenticatedRequest, res) => {
  const ActivitySchema = z.object({
    activityType: z.enum([
      'hadith_viewed',
      'lesson_started',
      'lesson_completed',
      'resource_opened',
      'flashcard_reviewed',
      'quiz_attempted',
      'assessment_submitted',
      'audio_played',
    ]),
    learningPathId: z.string().max(128).optional(),
    lessonId: z.string().max(128).optional(),
    masterHadithId: z.string().max(128).optional(),
    resourceId: z.string().max(160).optional(),
    assessmentId: z.string().max(128).optional(),
    detail: z.string().min(1).max(240),
    metricValue: z.number().optional(),
    tenantId: z.string().max(128).optional(),
  });
  const parsed = ActivitySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  const rec = logActivityInternal({
    ...parsed.data,
    userId: req.principal?.uid || 'local-guest',
  });
  res.status(201).json({ activity: rec });
});

app.get('/api/analytics/student', optionalAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.principal?.uid || 'local-guest';
  res.json(getStudentAnalytics(userId));
});

app.get('/api/analytics/institution', requireAuth, (req: AuthenticatedRequest, res) => {
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : 'tenant-darul-hikmah';
  try {
    res.json(getInstitutionAggregateAnalytics(req.principal!, tenantId));
  } catch (err) {
    sendStep4Error(res, err, 'INSTITUTION_ANALYTICS_FORBIDDEN');
  }
});

app.get('/api/notifications', optionalAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.principal?.uid || 'local-guest';
  res.json({ notifications: getNotificationsForUser(userId) });
});

app.post('/api/notifications/:id/read', optionalAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.principal?.uid || 'local-guest';
  const ok = markNotificationRead(req.params.id, userId);
  res.json({ updated: ok });
});

app.get('/api/notification-preferences', optionalAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.principal?.uid || 'local-guest';
  res.json(getNotificationPreferencesForUser(userId));
});

app.post('/api/notification-preferences', optionalAuth, (req: AuthenticatedRequest, res) => {
  const parsed = UpdateNotificationPrefsSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return;
  }
  const userId = req.principal?.uid || 'local-guest';
  res.json(updateNotificationPreferencesForUser(userId, parsed.data));
});

app.post('/api/pdf/extract', async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'BACKEND_NOT_CONFIGURED',
        error:
          'Backend PDF/OCR extraction service is not configured (GEMINI_API_KEY missing). Original manuscript text is preserved without fabricated extraction.',
      });
      return;
    }

    const { documentTitle, rawText, pageNumber } = req.body as {
      documentTitle?: string;
      rawText?: string;
      pageNumber?: number;
    };

    if (!rawText || rawText.trim().length < 10) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        error: 'Please provide at least 10 characters of manuscript or Hadith text to extract.',
      });
      return;
    }

    const prompt = `You are a classical Arabic Hadith extraction and Bangla translation specialist.
Analyze the following text from "${documentTitle || 'Uploaded Document'}" (Page ${pageNumber ?? 1}) and segment up to 3 candidate Hadiths.
Preserve the original Arabic diacritics (tashkeel) faithfully in both "rawExtractedArabic" and "arabicMatn". Do NOT fabricate narrator chains or grades that are not present—use "Requires Verification" if uncertain.

Source Text:
${rawText.slice(0, 8000)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              banglaTitle: { type: Type.STRING },
              rawExtractedArabic: { type: Type.STRING },
              arabicMatn: { type: Type.STRING },
              banglaTranslation: { type: Type.STRING },
              sanadPreview: { type: Type.STRING },
              isnadGrade: { type: Type.STRING },
              narrator: { type: Type.STRING },
              book: { type: Type.STRING },
              chapter: { type: Type.STRING },
              hadithNumber: { type: Type.STRING },
              grading: { type: Type.STRING },
              scholarlyNote: { type: Type.STRING },
            },
            required: [
              'title',
              'banglaTitle',
              'rawExtractedArabic',
              'arabicMatn',
              'banglaTranslation',
              'narrator',
              'grading',
            ],
          },
        },
      },
    });

    const candidates = JSON.parse((response.text ?? '[]').trim());
    res.json({ candidates });
  } catch (err) {
    const classified = classifyGeminiFailure(err);
    console.error('Gemini extract error:', classified.category, classified.sanitisedMessage);
    res.status(500).json({ code: classified.category, error: classified.sanitisedMessage });
  }
});

app.post('/api/pdf/correct-bangla', async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'BACKEND_NOT_CONFIGURED',
        error: 'Bangla AI refinement is not configured (GEMINI_API_KEY missing).',
      });
      return;
    }

    const { arabicMatn, currentBangla } = req.body as {
      arabicMatn?: string;
      currentBangla?: string;
    };

    if (!arabicMatn?.trim()) {
      res.status(400).json({ code: 'INVALID_REQUEST', error: 'Arabic Matn is required.' });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Refine and verify the following Bangla Hadith translation against the classical Arabic Matn. Follow standard Islamic Foundation Bangladesh scholarly Bangla prose. Return ONLY the refined Bangla translation text.

Arabic Matn:
${arabicMatn}

Current Bangla Translation:
${currentBangla ?? ''}`,
    });

    res.json({ refinedBangla: (response.text ?? currentBangla ?? '').trim() });
  } catch (err) {
    const classified = classifyGeminiFailure(err);
    console.error('Gemini refine error:', classified.category, classified.sanitisedMessage);
    res.status(500).json({ code: classified.category, error: classified.sanitisedMessage });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hadith Learning Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
