import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import type { AuthenticatedPrincipal } from '../src/middleware/auth.ts';
import type {
  AppNotification,
  Assessment,
  AssessmentAttempt,
  AssessmentQuestionPrivate,
  AssessmentQuestionPublic,
  AssessmentType,
  AssignmentSubmission,
  ClassMembership,
  FlashcardReviewEvent,
  FlashcardSchedule,
  GradedQuestionFeedback,
  InstitutionClass,
  LearningActivityRecord,
  LearningActivityType,
  LearningAssignment,
  LearningPath,
  LearningPathEnrolment,
  LearningPathLesson,
  LearningPathModule,
  LessonProgressRecord,
  NotificationCategory,
  NotificationPreferences,
  QuestionType,
  RecallRating,
  SaasRole,
  StudentAnswerInput,
  TenantMembership,
} from '../src/types.ts';

const STORE_FILE = path.resolve(process.cwd(), '.step4-runtime-db.json');

export interface Step4DatabaseState {
  tenantMemberships: TenantMembership[];
  learningPaths: LearningPath[];
  modules: LearningPathModule[];
  lessons: LearningPathLesson[];
  enrolments: LearningPathEnrolment[];
  lessonProgress: LessonProgressRecord[];
  classes: InstitutionClass[];
  classMemberships: ClassMembership[];
  assignments: LearningAssignment[];
  assignmentSubmissions: AssignmentSubmission[];
  assessments: Assessment[];
  questions: AssessmentQuestionPrivate[];
  attempts: AssessmentAttempt[];
  flashcardSchedules: FlashcardSchedule[];
  flashcardReviewEvents: FlashcardReviewEvent[];
  activities: LearningActivityRecord[];
  notifications: AppNotification[];
  notificationPreferences: Record<string, NotificationPreferences>;
}

const submissionLocks = new Set<string>();
const reviewIdempotencySeen = new Set<string>();

function createInitialStep4State(): Step4DatabaseState {
  const nowIso = '2026-12-01T08:00:00.000Z';
  return {
    tenantMemberships: [
      {
        id: 'mem-admin-darul-hikmah',
        userId: 'shoffice23@gmail.com',
        tenantId: 'tenant-darul-hikmah',
        tenantName: 'Darul Hikmah Hadith Research Circle',
        role: 'platform_admin',
        status: 'active',
        createdAt: nowIso,
      },
      {
        id: 'mem-admin-bangla-madrasah',
        userId: 'shoffice23@gmail.com',
        tenantId: 'tenant-bangla-madrasah',
        tenantName: 'Dhaka Islamic Hadith Academy',
        role: 'institution_admin',
        status: 'active',
        createdAt: nowIso,
      },
    ],
    learningPaths: [
      {
        id: 'path-foundations-niyyah',
        ownerId: 'system-curriculum',
        creatorName: 'Darul Hikmah Curriculum Board',
        tenantId: 'tenant-darul-hikmah',
        title: 'Foundations of Hadith & Intention (Kitab al-Wahy)',
        banglaTitle: 'হাদিসের বুনিয়াদ ও নিয়ত শিক্ষা (কিতাবুল ওয়াহী)',
        description:
          'Structured beginner path linking Bukhari Hadith #1 (Niyyah) and Tirmidhi Hadith #2616 (Essentials of Faith) across bilingual reading, vocabulary, flashcards, and assessment.',
        category: 'hadith_fundamentals',
        language: 'ar-bn',
        difficulty: 'beginner',
        objectives: [
          'Read and preserve Arabic Matn with full Tashkeel for foundational Hadiths.',
          'Master key Bangla scholarly meanings and Fiqh principles of intention.',
          'Complete flashcard revision and pass the foundational Lesson Assessment.',
        ],
        visibility: 'open_signed_in',
        status: 'published',
        packIds: ['pack-MH-BUK-0001'],
        hadithIds: ['MH-BUK-0001', 'MH-BUK-0002', 'MH-TIR-2616'],
        isDemoData: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    modules: [
      {
        id: 'mod-niyyah-01',
        learningPathId: 'path-foundations-niyyah',
        orderIndex: 1,
        title: 'Module 1: Sincerity of Intention (Al-Niyyah)',
        banglaTitle: 'অধ্যায় ১: নিয়তের ইখলাস ও বিশুদ্ধতা',
        description: 'Foundational text study, narrators, vocabulary roots, and comprehension.',
        createdAt: nowIso,
      },
      {
        id: 'mod-revelation-02',
        learningPathId: 'path-foundations-niyyah',
        orderIndex: 2,
        title: 'Module 2: Revelation & Pillars of Worship',
        banglaTitle: 'অধ্যায় ২: ওহীর সূচনা ও আমলের ভিত্তি',
        description: 'Study of revelation experiences and core duties from authentic collections.',
        createdAt: nowIso,
      },
    ],
    lessons: [
      {
        id: 'les-buk-0001',
        learningPathId: 'path-foundations-niyyah',
        moduleId: 'mod-niyyah-01',
        orderIndex: 1,
        title: 'Lesson 1: Deeds Are Judged By Intentions',
        banglaTitle: 'পাঠ ১: সকল আমল নিয়তের ওপর নির্ভরশীল',
        masterHadithId: 'MH-BUK-0001',
        learningPackId: 'pack-MH-BUK-0001',
        includedResourceTypes: [
          'fiqh-note',
          'vocabulary',
          'scholarly-views',
          'qa-bank',
          'mcq-bank',
          'flashcards',
          'audio-revision',
        ],
        teacherNotes:
          'Focus on separating the explicit wording of the Matn from juristic inferences (istinbat) in Hanafi and Shafi’i commentary.',
        objectives: [
          'Memorize the Arabic Matn of Hadith #1.',
          'Identify three core Arabic morphological roots in the Hadith.',
        ],
        assessmentId: 'assess-niyyah-01',
        createdAt: nowIso,
      },
      {
        id: 'les-buk-0002',
        learningPathId: 'path-foundations-niyyah',
        moduleId: 'mod-revelation-02',
        orderIndex: 1,
        title: 'Lesson 2: How Divine Revelation Began',
        banglaTitle: 'পাঠ ২: ওহী নাযিলের সূচনা ও ধরন',
        masterHadithId: 'MH-BUK-0002',
        includedResourceTypes: ['fiqh-note', 'vocabulary', 'qa-bank'],
        objectives: ['Compare the modes of Wahi described by Aisha (RA).'],
        createdAt: nowIso,
      },
    ],
    enrolments: [],
    lessonProgress: [],
    classes: [
      {
        id: 'cls-hikmah-101',
        tenantId: 'tenant-darul-hikmah',
        teacherId: 'shoffice23@gmail.com',
        teacherName: 'Dr. Abdullah al-Mamun',
        title: 'Usul al-Hadith & Sahih al-Bukhari Cohort',
        banglaTitle: 'উসূলুল হাদিস ও সহীহ বুখারী পাঠচক্র',
        description:
          'Open institutional study circle for Darul Hikmah members studying Sahih al-Bukhari foundations with guided assessments.',
        studyGroupType: 'class',
        enrolmentPolicy: 'institution_open',
        learningPathIds: ['path-foundations-niyyah'],
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    classMemberships: [],
    assignments: [],
    assignmentSubmissions: [],
    assessments: [
      {
        id: 'assess-niyyah-01',
        tenantId: 'tenant-darul-hikmah',
        creatorId: 'system-curriculum',
        creatorName: 'Darul Hikmah Curriculum Board',
        title: 'Hadith of Intention — Lesson Assessment',
        banglaTitle: 'নিয়তের হাদিস — পাঠ মূল্যায়ন পরীক্ষা',
        instructions:
          'Answer all bilingual Arabic and Bangla questions carefully. Objective questions are scored automatically on the server; short answers are reviewed by a verified teacher.',
        assessmentType: 'lesson_assessment',
        isOfficialExam: false,
        learningPathId: 'path-foundations-niyyah',
        moduleId: 'mod-niyyah-01',
        lessonId: 'les-buk-0001',
        classId: 'cls-hikmah-101',
        totalMarks: 15,
        passingScore: 9,
        timeLimitMinutes: 15,
        shuffleQuestions: false,
        allowedAttempts: 3,
        resultVisibility: 'immediate_objective',
        status: 'published',
        questionCount: 4,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    questions: [
      {
        id: 'aq-niyyah-1',
        assessmentId: 'assess-niyyah-01',
        orderIndex: 1,
        questionType: 'single_mcq',
        promptBangla: 'সহীহ বুখারীর প্রথম হাদিস "ইন্নামাল আমালু বিন্নিয়্যাত"-এর প্রধান বর্ণনাকারী সাহাবী কে?',
        promptArabic: 'مَنْ رَاوِي حَدِيثِ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ»؟',
        options: [
          'উমর ইবনুল খাত্তাব (রা.)',
          'আবু হুরাইরা (রা.)',
          'আবদুল্লাহ ইবনে মাসউদ (রা.)',
          'আনাস ইবনে মালিক (রা.)',
        ],
        correctIndex: 0,
        marks: 3,
        masterHadithId: 'MH-BUK-0001',
        sourceProvenance: 'reviewer_approved',
        reviewApproved: true,
        explanation:
          'হাদিসটি আমীরুল মুমিনীন হযরত উমর ইবনুল খাত্তাব (রা.) মিম্বর থেকে বর্ণনা করেছেন (সহীহ বুখারী ১)।',
        sourceRef: 'Sahih al-Bukhari #1',
      },
      {
        id: 'aq-niyyah-2',
        assessmentId: 'assess-niyyah-01',
        orderIndex: 2,
        questionType: 'true_false',
        promptBangla: 'ইমাম শাফিঈ (রহ.) ও ইমাম আহমাদ (রহ.)-এর মতে এই হাদিসটি ইসলামের এক-তৃতীয়াংশ জ্ঞানের অন্তর্ভুক্ত।',
        correctBoolean: true,
        marks: 2,
        masterHadithId: 'MH-BUK-0001',
        sourceProvenance: 'reviewer_approved',
        reviewApproved: true,
        explanation:
          'মানুষের আমল অন্তর, জবান ও অঙ্গপ্রত্যঙ্গ দ্বারা সংঘটিত হয়; আর নিয়ত অন্তরের আমলের মূল।',
        sourceRef: 'Fath al-Bari commentary on Bukhari #1',
      },
      {
        id: 'aq-niyyah-3',
        assessmentId: 'assess-niyyah-01',
        orderIndex: 3,
        questionType: 'vocabulary_matching',
        promptBangla: 'নিচের আরবি শব্দগুলোর সাথে সঠিক বাংলা অর্থ মিলান:',
        matchingPairs: [
          { id: 'pair-1', leftPrompt: 'النِّيَّاتُ' },
          { id: 'pair-2', leftPrompt: 'هِجْرَتُهُ' },
        ],
        matchingChoices: ['সংকল্পসমূহ / উদ্দেশ্যসমূহ', 'তাঁর হিজরত', 'দুনিয়াবী সম্পদ'],
        correctMatching: {
          'pair-1': 'সংকল্পসমূহ / উদ্দেশ্যসমূহ',
          'pair-2': 'তাঁর হিজরত',
        },
        marks: 4,
        masterHadithId: 'MH-BUK-0001',
        sourceProvenance: 'reviewer_approved',
        reviewApproved: true,
        explanation: 'النِّيَّاتُ অর্থ সংকল্পসমূহ এবং هِجْرَتُهُ অর্থ তাঁর হিজরত।',
      },
      {
        id: 'aq-niyyah-4',
        assessmentId: 'assess-niyyah-01',
        orderIndex: 4,
        questionType: 'hadith_reference_id',
        promptBangla: 'কোন প্রসিদ্ধ হাদিস গ্রন্থের প্রথম অধ্যায় "বাদউল ওহী"-তে হাদিসটি সংকলিত হয়েছে?',
        options: ['সহীহ আল-বুখারী', 'সুনান ইবনে মাজাহ', 'মুয়াত্তা মালিক', 'সুনান আন-নাসায়ী'],
        correctIndex: 0,
        marks: 6,
        masterHadithId: 'MH-BUK-0001',
        sourceProvenance: 'reviewer_approved',
        reviewApproved: true,
        explanation: 'ইমাম বুখারী (রহ.) তাঁর সহীহ গ্রন্থের "কিতাবু বাদইল ওহী"-এর শুরুতেই হাদিসটি এনেছেন।',
      },
    ],
    attempts: [],
    flashcardSchedules: [],
    flashcardReviewEvents: [],
    activities: [],
    notifications: [],
    notificationPreferences: {},
  };
}

function loadState(): Step4DatabaseState {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<Step4DatabaseState>;
      const base = createInitialStep4State();
      return {
        tenantMemberships: parsed.tenantMemberships ?? base.tenantMemberships,
        learningPaths: parsed.learningPaths ?? base.learningPaths,
        modules: parsed.modules ?? base.modules,
        lessons: parsed.lessons ?? base.lessons,
        enrolments: parsed.enrolments ?? [],
        lessonProgress: parsed.lessonProgress ?? [],
        classes: parsed.classes ?? base.classes,
        classMemberships: parsed.classMemberships ?? [],
        assignments: parsed.assignments ?? [],
        assignmentSubmissions: parsed.assignmentSubmissions ?? [],
        assessments: parsed.assessments ?? base.assessments,
        questions: parsed.questions ?? base.questions,
        attempts: parsed.attempts ?? [],
        flashcardSchedules: parsed.flashcardSchedules ?? [],
        flashcardReviewEvents: parsed.flashcardReviewEvents ?? [],
        activities: parsed.activities ?? [],
        notifications: parsed.notifications ?? [],
        notificationPreferences: parsed.notificationPreferences ?? {},
      };
    }
  } catch {
    // Fall back cleanly
  }
  const initial = createInitialStep4State();
  persistState(initial);
  return initial;
}

function persistState(state: Step4DatabaseState): void {
  try {
    const tmp = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmp, STORE_FILE);
  } catch {
    // Non-fatal in read-only filesystem edge cases
  }
}

const dbState: Step4DatabaseState = loadState();

export function getStep4StateSnapshot(): Step4DatabaseState {
  return dbState;
}

/* ------------------------------------------------------------------ */
/* 1. SERVER-SIDE ROLE & TENANT AUTHORISATION                         */
/* ------------------------------------------------------------------ */

export function resolveAuthoritativeRole(
  principal: AuthenticatedPrincipal | undefined,
  tenantId?: string
): SaasRole {
  if (!principal) return 'student';
  if (principal.isAdmin) return 'platform_admin';

  const membership = dbState.tenantMemberships.find(
    (m) =>
      (m.userId === principal.uid || m.userId.toLowerCase() === principal.email) &&
      (!tenantId || m.tenantId === tenantId) &&
      m.status === 'active'
  );
  if (membership) return membership.role;
  if (principal.isReviewer) return 'content_reviewer';
  return 'student';
}

export function isAuthorisedTeacherOrAdmin(
  principal: AuthenticatedPrincipal | undefined,
  tenantId?: string
): boolean {
  if (!principal) return false;
  if (principal.isAdmin) return true;
  const role = resolveAuthoritativeRole(principal, tenantId);
  return role === 'teacher' || role === 'institution_admin' || role === 'platform_admin';
}

export function listTenantMemberships(tenantId?: string): TenantMembership[] {
  return tenantId
    ? dbState.tenantMemberships.filter((m) => m.tenantId === tenantId)
    : dbState.tenantMemberships;
}

export const AssignMembershipSchema = z.object({
  userId: z.string().min(2).max(160),
  tenantId: z.string().min(2).max(128),
  tenantName: z.string().min(2).max(160),
  role: z.enum([
    'student',
    'teacher',
    'researcher',
    'institution_admin',
    'content_reviewer',
    'platform_admin',
  ]),
  status: z.enum(['active', 'invited', 'suspended']).default('active'),
});

export function upsertTenantMembership(
  input: z.infer<typeof AssignMembershipSchema>,
  actor: AuthenticatedPrincipal
): TenantMembership {
  const actorRole = resolveAuthoritativeRole(actor, input.tenantId);
  if (
    !actor.isAdmin &&
    actorRole !== 'institution_admin' &&
    actorRole !== 'platform_admin'
  ) {
    throw new Error('FORBIDDEN: Only platform or institution admins can assign tenant roles.');
  }
  if (input.role === 'platform_admin' && !actor.isAdmin) {
    throw new Error('FORBIDDEN: Only a verified platform admin can grant platform_admin role.');
  }

  const nowIso = new Date().toISOString();
  const existingIdx = dbState.tenantMemberships.findIndex(
    (m) => m.userId === input.userId && m.tenantId === input.tenantId
  );
  if (existingIdx >= 0) {
    const updated: TenantMembership = {
      ...dbState.tenantMemberships[existingIdx],
      role: input.role,
      status: input.status,
      tenantName: input.tenantName,
    };
    dbState.tenantMemberships[existingIdx] = updated;
    persistState(dbState);
    return updated;
  }

  const created: TenantMembership = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: input.userId,
    tenantId: input.tenantId,
    tenantName: input.tenantName,
    role: input.role,
    status: input.status,
    createdAt: nowIso,
  };
  dbState.tenantMemberships.unshift(created);
  persistState(dbState);
  return created;
}

/* ------------------------------------------------------------------ */
/* 2. LEARNING PATHS, MODULES, LESSONS, ENROLMENTS & PROGRESS         */
/* ------------------------------------------------------------------ */

export const CreateLearningPathSchema = z.object({
  id: z.string().max(128).optional(),
  title: z.string().min(2).max(240),
  banglaTitle: z.string().max(240).default(''),
  description: z.string().min(4).max(2000),
  category: z.enum([
    'hadith_fundamentals',
    'hadith_vocabulary',
    'understanding_hadith',
    'hadith_narrators',
    'hadith_sciences',
    'fiqh_through_hadith',
    'selected_hadith_studies',
    'memorisation_revision',
    'teacher_created_courses',
    'research_oriented_learning',
  ]),
  language: z.enum(['ar', 'bn', 'ar-bn', 'en']).default('ar-bn'),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced', 'research']).default('beginner'),
  objectives: z.array(z.string().max(240)).max(12).default([]),
  visibility: z.enum(['private_draft', 'open_signed_in', 'institution_shared']).default('open_signed_in'),
  status: z.enum(['draft', 'published']).default('published'),
  targetCompletionDate: z.string().max(40).optional(),
  tenantId: z.string().max(128).optional(),
  packIds: z.array(z.string().max(128)).max(50).default([]),
  hadithIds: z.array(z.string().max(128)).max(100).default([]),
});

export function listVisibleLearningPaths(userId: string, tenantId?: string) {
  const paths = dbState.learningPaths.filter(
    (p) =>
      p.visibility === 'open_signed_in' ||
      p.ownerId === userId ||
      (p.visibility === 'institution_shared' && tenantId && p.tenantId === tenantId)
  );
  return {
    paths,
    modules: dbState.modules.filter((m) => paths.some((p) => p.id === m.learningPathId)),
    lessons: dbState.lessons.filter((l) => paths.some((p) => p.id === l.learningPathId)),
    enrolments: dbState.enrolments.filter((e) => e.userId === userId),
    lessonProgress: dbState.lessonProgress.filter((lp) => lp.userId === userId),
  };
}

export function createOrUpdateLearningPath(
  input: z.infer<typeof CreateLearningPathSchema>,
  principal: AuthenticatedPrincipal
): LearningPath {
  const nowIso = new Date().toISOString();
  if (input.id) {
    const existing = dbState.learningPaths.find((p) => p.id === input.id);
    if (existing) {
      if (existing.ownerId !== principal.uid && !principal.isAdmin) {
        throw new Error('FORBIDDEN: Only the path creator or platform admin can modify this learning path.');
      }
      const updated: LearningPath = {
        ...existing,
        ...input,
        id: existing.id,
        ownerId: existing.ownerId,
        updatedAt: nowIso,
      };
      dbState.learningPaths = dbState.learningPaths.map((p) =>
        p.id === existing.id ? updated : p
      );
      notifyPathSubscribers(updated);
      persistState(dbState);
      return updated;
    }
  }

  const created: LearningPath = {
    id: input.id || `path-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ownerId: principal.uid,
    creatorName: principal.name,
    tenantId: input.tenantId || 'tenant-darul-hikmah',
    title: input.title,
    banglaTitle: input.banglaTitle,
    description: input.description,
    category: input.category,
    language: input.language,
    difficulty: input.difficulty,
    objectives: input.objectives,
    visibility: input.visibility,
    status: input.status,
    targetCompletionDate: input.targetCompletionDate,
    packIds: input.packIds,
    hadithIds: input.hadithIds,
    isDemoData: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  dbState.learningPaths.unshift(created);
  persistState(dbState);
  return created;
}

export const CreateModuleSchema = z.object({
  learningPathId: z.string().min(1).max(128),
  title: z.string().min(2).max(200),
  banglaTitle: z.string().max(200).optional(),
  description: z.string().max(800).default(''),
});

export function addModuleToPath(
  input: z.infer<typeof CreateModuleSchema>,
  principal: AuthenticatedPrincipal
): LearningPathModule {
  const pathObj = dbState.learningPaths.find((p) => p.id === input.learningPathId);
  if (!pathObj) throw new Error('NOT_FOUND: Learning path does not exist.');
  if (pathObj.ownerId !== principal.uid && !principal.isAdmin) {
    throw new Error('FORBIDDEN: You do not own this learning path.');
  }
  const existingCount = dbState.modules.filter(
    (m) => m.learningPathId === input.learningPathId
  ).length;
  const mod: LearningPathModule = {
    id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    learningPathId: input.learningPathId,
    orderIndex: existingCount + 1,
    title: input.title,
    banglaTitle: input.banglaTitle,
    description: input.description,
    createdAt: new Date().toISOString(),
  };
  dbState.modules.push(mod);
  persistState(dbState);
  return mod;
}

export function reorderModulesInPath(
  learningPathId: string,
  orderedModuleIds: string[],
  principal: AuthenticatedPrincipal
): LearningPathModule[] {
  const pathObj = dbState.learningPaths.find((p) => p.id === learningPathId);
  if (!pathObj) throw new Error('NOT_FOUND: Learning path does not exist.');
  if (pathObj.ownerId !== principal.uid && !principal.isAdmin) {
    throw new Error('FORBIDDEN: You do not own this learning path.');
  }
  const orderMap = new Map<string, number>();
  orderedModuleIds.forEach((id, idx) => orderMap.set(id, idx + 1));
  dbState.modules = dbState.modules.map((m) =>
    m.learningPathId === learningPathId && orderMap.has(m.id)
      ? { ...m, orderIndex: orderMap.get(m.id)! }
      : m
  );
  persistState(dbState);
  return dbState.modules
    .filter((m) => m.learningPathId === learningPathId)
    .sort((a, b) => a.orderIndex - b.orderIndex);
}

export const CreateLessonSchema = z.object({
  learningPathId: z.string().min(1).max(128),
  moduleId: z.string().min(1).max(128),
  title: z.string().min(2).max(200),
  banglaTitle: z.string().max(200).optional(),
  masterHadithId: z.string().min(1).max(128),
  learningPackId: z.string().max(128).optional(),
  includedResourceTypes: z.array(z.string()).max(10).default([]),
  teacherNotes: z.string().max(1500).optional(),
  objectives: z.array(z.string().max(240)).max(10).default([]),
  assessmentId: z.string().max(128).optional(),
});

export function addLessonToModule(
  input: z.infer<typeof CreateLessonSchema>,
  principal: AuthenticatedPrincipal
): LearningPathLesson {
  const pathObj = dbState.learningPaths.find((p) => p.id === input.learningPathId);
  const modObj = dbState.modules.find(
    (m) => m.id === input.moduleId && m.learningPathId === input.learningPathId
  );
  if (!pathObj || !modObj) {
    throw new Error('NOT_FOUND: Learning path or module not found.');
  }
  if (pathObj.ownerId !== principal.uid && !principal.isAdmin) {
    throw new Error('FORBIDDEN: You do not own this learning path.');
  }
  const siblingCount = dbState.lessons.filter((l) => l.moduleId === input.moduleId).length;
  const lesson: LearningPathLesson = {
    id: `les-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    learningPathId: input.learningPathId,
    moduleId: input.moduleId,
    orderIndex: siblingCount + 1,
    title: input.title,
    banglaTitle: input.banglaTitle,
    masterHadithId: input.masterHadithId,
    learningPackId: input.learningPackId,
    includedResourceTypes: input.includedResourceTypes as LearningPathLesson['includedResourceTypes'],
    teacherNotes: input.teacherNotes,
    objectives: input.objectives,
    assessmentId: input.assessmentId,
    createdAt: new Date().toISOString(),
  };
  dbState.lessons.push(lesson);
  if (!pathObj.hadithIds.includes(input.masterHadithId)) {
    pathObj.hadithIds.push(input.masterHadithId);
  }
  persistState(dbState);
  return lesson;
}

export function enrolUserInLearningPath(
  learningPathId: string,
  userId: string,
  tenantId?: string
): LearningPathEnrolment {
  const pathObj = dbState.learningPaths.find((p) => p.id === learningPathId);
  if (!pathObj) {
    throw new Error('NOT_FOUND: Learning path does not exist.');
  }
  if (pathObj.visibility === 'private_draft' && pathObj.ownerId !== userId) {
    throw new Error('FORBIDDEN: Private draft learning paths cannot be enrolled by other learners.');
  }
  if (
    pathObj.visibility === 'institution_shared' &&
    pathObj.tenantId &&
    tenantId &&
    pathObj.tenantId !== tenantId
  ) {
    throw new Error('FORBIDDEN: Tenant mismatch for institutional learning path.');
  }

  const existing = dbState.enrolments.find(
    (e) => e.userId === userId && e.learningPathId === learningPathId
  );
  if (existing) return existing;

  const enrolment: LearningPathEnrolment = {
    id: `enr-${userId}-${learningPathId}`,
    userId,
    learningPathId,
    tenantId: pathObj.tenantId || tenantId,
    status: 'active',
    enrolledAt: new Date().toISOString(),
  };
  dbState.enrolments.unshift(enrolment);
  persistState(dbState);
  return enrolment;
}

export const LessonProgressUpdateSchema = z.object({
  lessonId: z.string().min(1).max(128),
  action: z.enum(['start', 'open_resource', 'mark_practice', 'complete']),
  resourceTypeId: z.string().max(64).optional(),
});

export function updateUserLessonProgress(
  input: z.infer<typeof LessonProgressUpdateSchema>,
  userId: string,
  tenantId?: string
): { progress: LessonProgressRecord; activity?: LearningActivityRecord } {
  const lesson = dbState.lessons.find((l) => l.id === input.lessonId);
  if (!lesson) {
    throw new Error('NOT_FOUND: Lesson does not exist.');
  }
  const enrolment = enrolUserInLearningPath(lesson.learningPathId, userId, tenantId);
  const nowIso = new Date().toISOString();

  const keyId = `lp-${userId}-${lesson.id}`;
  let record = dbState.lessonProgress.find((r) => r.id === keyId);
  if (!record) {
    record = {
      id: keyId,
      userId,
      learningPathId: lesson.learningPathId,
      moduleId: lesson.moduleId,
      lessonId: lesson.id,
      masterHadithId: lesson.masterHadithId,
      status: 'in_progress',
      openedResources: [],
      practiceCompleted: false,
      assessmentPassed: false,
      startedAt: nowIso,
      updatedAt: nowIso,
    };
    dbState.lessonProgress.unshift(record);
  }

  let activity: LearningActivityRecord | undefined;

  if (input.action === 'start') {
    if (record.status === 'not_started') record.status = 'in_progress';
    record.startedAt = record.startedAt || nowIso;
    activity = logActivityInternal({
      userId,
      tenantId,
      activityType: 'lesson_started',
      learningPathId: lesson.learningPathId,
      lessonId: lesson.id,
      masterHadithId: lesson.masterHadithId,
      detail: `Started lesson: ${lesson.title}`,
    });
  } else if (input.action === 'open_resource' && input.resourceTypeId) {
    const rt = input.resourceTypeId as LearningPathLesson['includedResourceTypes'][number];
    if (!record.openedResources.includes(rt)) {
      record.openedResources.push(rt);
    }
    if (record.status === 'not_started') record.status = 'in_progress';
    activity = logActivityInternal({
      userId,
      tenantId,
      activityType: 'resource_opened',
      learningPathId: lesson.learningPathId,
      lessonId: lesson.id,
      masterHadithId: lesson.masterHadithId,
      resourceId: input.resourceTypeId,
      detail: `Studied ${input.resourceTypeId} in ${lesson.title}`,
    });
  } else if (input.action === 'mark_practice') {
    record.practiceCompleted = true;
    if (record.status === 'not_started') record.status = 'in_progress';
  } else if (input.action === 'complete') {
    // Require explicit study engagement or completion confirmation (never accidental page-load completion)
    record.status = 'completed';
    record.completedAt = nowIso;
    activity = logActivityInternal({
      userId,
      tenantId,
      activityType: 'lesson_completed',
      learningPathId: lesson.learningPathId,
      lessonId: lesson.id,
      masterHadithId: lesson.masterHadithId,
      detail: `Completed lesson: ${lesson.title}`,
    });
  }

  record.updatedAt = nowIso;
  enrolment.lastStudiedAt = nowIso;
  enrolment.lastLessonId = lesson.id;

  // Update path enrolment status if all lessons in path are completed
  const allPathLessons = dbState.lessons.filter((l) => l.learningPathId === lesson.learningPathId);
  const completedCount = allPathLessons.filter((l) =>
    dbState.lessonProgress.some(
      (lp) => lp.userId === userId && lp.lessonId === l.id && lp.status === 'completed'
    )
  ).length;
  if (allPathLessons.length > 0 && completedCount >= allPathLessons.length) {
    enrolment.status = 'completed';
  }

  persistState(dbState);
  return { progress: record, activity };
}

/* ------------------------------------------------------------------ */
/* 3. TEACHER WORKSPACE, CLASSES & ASSIGNMENTS                        */
/* ------------------------------------------------------------------ */

export const CreateClassSchema = z.object({
  tenantId: z.string().min(2).max(128),
  title: z.string().min(2).max(200),
  banglaTitle: z.string().max(200).optional(),
  description: z.string().max(1000).default(''),
  studyGroupType: z.enum(['class', 'study_group']).default('class'),
  learningPathIds: z.array(z.string().max(128)).max(25).default([]),
});

export function createInstitutionClass(
  input: z.infer<typeof CreateClassSchema>,
  principal: AuthenticatedPrincipal
): InstitutionClass {
  if (!isAuthorisedTeacherOrAdmin(principal, input.tenantId)) {
    throw new Error('FORBIDDEN: Verified teacher or institution admin privileges are required to create a class.');
  }
  const nowIso = new Date().toISOString();
  const cls: InstitutionClass = {
    id: `cls-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    tenantId: input.tenantId,
    teacherId: principal.uid,
    teacherName: principal.name,
    title: input.title,
    banglaTitle: input.banglaTitle,
    description: input.description,
    studyGroupType: input.studyGroupType,
    enrolmentPolicy: 'institution_open',
    learningPathIds: input.learningPathIds,
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  dbState.classes.unshift(cls);
  // Register teacher membership automatically
  dbState.classMemberships.unshift({
    id: `cm-${cls.id}-${principal.uid}`,
    classId: cls.id,
    tenantId: cls.tenantId,
    userId: principal.uid,
    userName: principal.name,
    role: 'teacher',
    status: 'active',
    joinedAt: nowIso,
  });
  persistState(dbState);
  return cls;
}

export function openEnrolStudentInClass(
  classId: string,
  userId: string,
  userName: string,
  userTenantId?: string
): ClassMembership {
  const cls = dbState.classes.find((c) => c.id === classId && c.status === 'active');
  if (!cls) {
    throw new Error('NOT_FOUND: Class does not exist or is archived.');
  }
  // Open enrolment for members of the same institution
  if (userTenantId && cls.tenantId !== userTenantId) {
    throw new Error('FORBIDDEN: Open class enrolment is restricted to members of the same institution.');
  }
  const existing = dbState.classMemberships.find(
    (m) => m.classId === classId && m.userId === userId && m.status === 'active'
  );
  if (existing) return existing;

  const membership: ClassMembership = {
    id: `cm-${classId}-${userId}`,
    classId,
    tenantId: cls.tenantId,
    userId,
    userName,
    role: 'student',
    status: 'active',
    joinedAt: new Date().toISOString(),
  };
  dbState.classMemberships.unshift(membership);
  // Auto-enrol into class learning paths
  for (const pathId of cls.learningPathIds) {
    try {
      enrolUserInLearningPath(pathId, userId, cls.tenantId);
    } catch {
      // Skip invalid path IDs
    }
  }
  persistState(dbState);
  return membership;
}

export const CreateAssignmentSchema = z.object({
  classId: z.string().min(1).max(128),
  title: z.string().min(2).max(200),
  instructions: z.string().max(1500).optional(),
  learningPathId: z.string().max(128).optional(),
  learningPackId: z.string().max(128).optional(),
  assessmentId: z.string().max(128).optional(),
  availableFrom: z.string().max(40).optional(),
  dueDate: z.string().max(40).optional(),
  attemptLimit: z.number().int().min(1).max(20).optional(),
});

export function createClassAssignment(
  input: z.infer<typeof CreateAssignmentSchema>,
  principal: AuthenticatedPrincipal
): LearningAssignment {
  const cls = dbState.classes.find((c) => c.id === input.classId);
  if (!cls) throw new Error('NOT_FOUND: Class does not exist.');
  if (!principal.isAdmin && cls.teacherId !== principal.uid && !isAuthorisedTeacherOrAdmin(principal, cls.tenantId)) {
    throw new Error('FORBIDDEN: You are not authorised to assign materials to this class.');
  }

  const assignment: LearningAssignment = {
    id: `asgn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    tenantId: cls.tenantId,
    classId: cls.id,
    teacherId: principal.uid,
    title: input.title,
    instructions: input.instructions,
    learningPathId: input.learningPathId,
    learningPackId: input.learningPackId,
    assessmentId: input.assessmentId,
    availableFrom: input.availableFrom,
    dueDate: input.dueDate,
    attemptLimit: input.attemptLimit,
    status: 'active',
    createdAt: new Date().toISOString(),
  };
  dbState.assignments.unshift(assignment);

  // Notify enrolled students in the class
  const studentMembers = dbState.classMemberships.filter(
    (m) => m.classId === cls.id && m.role === 'student' && m.status === 'active'
  );
  for (const sm of studentMembers) {
    createNotificationInternal({
      userId: sm.userId,
      tenantId: cls.tenantId,
      category: 'assignment_published',
      title: `New Assignment: ${assignment.title}`,
      message: `${cls.title}${assignment.dueDate ? ` · Due ${assignment.dueDate.slice(0, 10)}` : ''}`,
      targetRoute: assignment.assessmentId ? 'assessments' : 'learning-paths',
      targetId: assignment.assessmentId || assignment.learningPathId,
    });
  }
  persistState(dbState);
  return assignment;
}

/* ------------------------------------------------------------------ */
/* 4. ASSESSMENT & EXAMINATION ENGINE (SECURE ANSWER KEY VAULT)       */
/* ------------------------------------------------------------------ */

export const QuestionInputSchema = z.object({
  id: z.string().max(128).optional(),
  questionType: z.enum([
    'single_mcq',
    'multi_mcq',
    'true_false',
    'short_answer',
    'vocabulary_matching',
    'fill_blank',
    'arabic_phrase_matching',
    'hadith_reference_id',
  ]),
  promptBangla: z.string().min(2).max(2000),
  promptArabic: z.string().max(2000).optional(),
  options: z.array(z.string().max(500)).max(8).optional(),
  matchingPairs: z.array(z.object({ id: z.string(), leftPrompt: z.string() })).max(10).optional(),
  matchingChoices: z.array(z.string().max(400)).max(12).optional(),
  marks: z.number().int().min(1).max(100).default(2),
  masterHadithId: z.string().max(128).optional(),
  sourceResourceId: z.string().max(160).optional(),
  sourceProvenance: z
    .enum(['source_text', 'translation', 'ai_generated', 'reviewer_approved', 'demo_sample'])
    .optional(),
  reviewApproved: z.boolean().default(false),
  correctIndex: z.number().int().min(0).max(7).optional(),
  correctIndices: z.array(z.number().int().min(0).max(7)).optional(),
  correctBoolean: z.boolean().optional(),
  correctText: z.string().max(1000).optional(),
  acceptableAnswers: z.array(z.string().max(400)).max(10).optional(),
  correctMatching: z.record(z.string(), z.string()).optional(),
  modelAnswerRubric: z.string().max(2000).optional(),
  explanation: z.string().max(2000).optional(),
  sourceRef: z.string().max(240).optional(),
});

export const CreateAssessmentSchema = z.object({
  id: z.string().max(128).optional(),
  tenantId: z.string().max(128).optional(),
  title: z.string().min(2).max(240),
  banglaTitle: z.string().max(240).optional(),
  instructions: z.string().max(2000).default('Read each question carefully before submitting.'),
  assessmentType: z.enum([
    'practice_quiz',
    'topic_test',
    'lesson_assessment',
    'module_examination',
    'final_examination',
    'vocabulary_test',
    'hadith_comprehension_test',
    'flashcard_revision_test',
  ]),
  isOfficialExam: z.boolean().default(false),
  learningPathId: z.string().max(128).optional(),
  moduleId: z.string().max(128).optional(),
  lessonId: z.string().max(128).optional(),
  classId: z.string().max(128).optional(),
  passingScore: z.number().int().min(0).max(1000).default(5),
  timeLimitMinutes: z.number().int().min(1).max(240).default(20),
  shuffleQuestions: z.boolean().default(false),
  allowedAttempts: z.number().int().min(1).max(20).default(2),
  resultVisibility: z
    .enum(['immediate_objective', 'after_teacher_review', 'after_close'])
    .default('immediate_objective'),
  availableFrom: z.string().max(40).optional(),
  dueDate: z.string().max(40).optional(),
  status: z.enum(['draft', 'published', 'closed']).default('published'),
  questions: z.array(QuestionInputSchema).min(1).max(100),
});

export function createOrUpdateAssessment(
  input: z.infer<typeof CreateAssessmentSchema>,
  principal: AuthenticatedPrincipal
): { assessment: Assessment; questionCount: number } {
  const tenantId = input.tenantId || 'tenant-darul-hikmah';
  const isOfficial =
    input.isOfficialExam ||
    input.assessmentType === 'module_examination' ||
    input.assessmentType === 'final_examination';

  // Practice quizzes can be created by learners for personal practice; official/class assessments require teacher/admin
  if (isOfficial || input.classId) {
    if (!isAuthorisedTeacherOrAdmin(principal, tenantId)) {
      throw new Error(
        'FORBIDDEN: Verified teacher or institution admin permissions are required to create official or class assessments.'
      );
    }
  }

  // CRITICAL SAFEGUARD (Part 6.2): Never automatically add unreviewed AI-generated questions to official exams
  if (isOfficial) {
    const unreviewedAi = input.questions.find(
      (q) => q.sourceProvenance === 'ai_generated' && !q.reviewApproved
    );
    if (unreviewedAi) {
      throw new Error(
        'VALIDATION_ERROR: Unreviewed AI-generated questions cannot be added to official module or final examinations. Approve them in the Scholarly Review Queue first.'
      );
    }
  }

  const nowIso = new Date().toISOString();
  const assessmentId =
    input.id || `assess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const totalMarks = input.questions.reduce((acc, q) => acc + q.marks, 0);

  const assessment: Assessment = {
    id: assessmentId,
    tenantId,
    creatorId: principal.uid,
    creatorName: principal.name,
    title: input.title,
    banglaTitle: input.banglaTitle,
    instructions: input.instructions,
    assessmentType: input.assessmentType as AssessmentType,
    isOfficialExam: isOfficial,
    learningPathId: input.learningPathId,
    moduleId: input.moduleId,
    lessonId: input.lessonId,
    classId: input.classId,
    totalMarks,
    passingScore: Math.min(input.passingScore, totalMarks),
    timeLimitMinutes: input.timeLimitMinutes,
    shuffleQuestions: input.shuffleQuestions,
    allowedAttempts: input.allowedAttempts,
    resultVisibility: input.resultVisibility,
    availableFrom: input.availableFrom,
    dueDate: input.dueDate,
    status: input.status,
    questionCount: input.questions.length,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  dbState.assessments = [
    assessment,
    ...dbState.assessments.filter((a) => a.id !== assessmentId),
  ];

  // Store private questions WITH answer keys strictly on server
  dbState.questions = dbState.questions.filter((q) => q.assessmentId !== assessmentId);
  const newQuestions: AssessmentQuestionPrivate[] = input.questions.map((q, idx) => ({
    id: q.id || `aq-${assessmentId}-${idx + 1}`,
    assessmentId,
    orderIndex: idx + 1,
    questionType: q.questionType as QuestionType,
    promptBangla: q.promptBangla,
    promptArabic: q.promptArabic,
    options: q.options,
    matchingPairs: q.matchingPairs,
    matchingChoices: q.matchingChoices,
    marks: q.marks,
    masterHadithId: q.masterHadithId,
    sourceResourceId: q.sourceResourceId,
    sourceProvenance: q.sourceProvenance ?? 'reviewer_approved',
    reviewApproved: q.reviewApproved,
    correctIndex: q.correctIndex,
    correctIndices: q.correctIndices,
    correctBoolean: q.correctBoolean,
    correctText: q.correctText,
    acceptableAnswers: q.acceptableAnswers,
    correctMatching: q.correctMatching,
    modelAnswerRubric: q.modelAnswerRubric,
    explanation: q.explanation,
    sourceRef: q.sourceRef,
  }));
  dbState.questions.push(...newQuestions);

  if (assessment.classId && assessment.status === 'published') {
    const students = dbState.classMemberships.filter(
      (m) => m.classId === assessment.classId && m.role === 'student' && m.status === 'active'
    );
    for (const s of students) {
      createNotificationInternal({
        userId: s.userId,
        tenantId,
        category: 'assessment_available',
        title: `Assessment Published: ${assessment.title}`,
        message: `${assessment.timeLimitMinutes} min · ${assessment.totalMarks} marks`,
        targetRoute: 'assessments',
        targetId: assessment.id,
      });
    }
  }

  persistState(dbState);
  return { assessment, questionCount: newQuestions.length };
}

export function stripAnswerKeysForStudent(
  q: AssessmentQuestionPrivate
): AssessmentQuestionPublic {
  return {
    id: q.id,
    assessmentId: q.assessmentId,
    orderIndex: q.orderIndex,
    questionType: q.questionType,
    promptBangla: q.promptBangla,
    promptArabic: q.promptArabic,
    options: q.options,
    matchingPairs: q.matchingPairs,
    matchingChoices: q.matchingChoices,
    marks: q.marks,
    masterHadithId: q.masterHadithId,
    sourceResourceId: q.sourceResourceId,
    sourceProvenance: q.sourceProvenance,
    reviewApproved: q.reviewApproved,
  };
}

export function listVisibleAssessments(principal: AuthenticatedPrincipal | undefined, tenantId?: string) {
  const userId = principal?.uid || 'guest';
  const assessments = dbState.assessments.filter(
    (a) =>
      a.status === 'published' ||
      a.creatorId === userId ||
      Boolean(principal?.isAdmin)
  );
  const myAttempts = principal
    ? dbState.attempts.filter((att) => att.userId === principal.uid)
    : [];
  const filtered = tenantId
    ? assessments.filter((a) => !a.tenantId || a.tenantId === tenantId || a.creatorId === userId)
    : assessments;
  return { assessments: filtered, myAttempts };
}

export function startOrResumeAssessmentAttempt(
  assessmentId: string,
  principal: AuthenticatedPrincipal,
  userTenantId?: string
): {
  assessment: Assessment;
  attempt: AssessmentAttempt;
  questions: AssessmentQuestionPublic[];
} {
  const assessment = dbState.assessments.find((a) => a.id === assessmentId);
  if (!assessment) throw new Error('NOT_FOUND: Assessment not found.');
  if (assessment.status !== 'published' && assessment.creatorId !== principal.uid && !principal.isAdmin) {
    throw new Error('FORBIDDEN: This assessment is not currently open for attempts.');
  }

  const nowMs = Date.now();
  if (assessment.availableFrom && Date.parse(assessment.availableFrom) > nowMs) {
    throw new Error('FORBIDDEN: Assessment availability window has not opened yet.');
  }
  if (assessment.dueDate && Date.parse(assessment.dueDate) < nowMs) {
    throw new Error('FORBIDDEN: The submission deadline for this assessment has passed.');
  }

  // Verify class membership if class-bound
  if (assessment.classId && !principal.isAdmin && assessment.creatorId !== principal.uid) {
    const enrolled = dbState.classMemberships.some(
      (m) => m.classId === assessment.classId && m.userId === principal.uid && m.status === 'active'
    );
    if (!enrolled && userTenantId && assessment.tenantId && assessment.tenantId !== userTenantId) {
      throw new Error('FORBIDDEN: You must be enrolled in this institutional class to take this exam.');
    }
  }

  // Resume existing in-progress attempt safely if one exists
  const activeAttempt = dbState.attempts.find(
    (att) =>
      att.assessmentId === assessmentId &&
      att.userId === principal.uid &&
      att.status === 'in_progress'
  );
  const rawQuestions = dbState.questions
    .filter((q) => q.assessmentId === assessmentId)
    .sort((a, b) => a.orderIndex - b.orderIndex);

  if (activeAttempt) {
    const orderedQs = activeAttempt.questionOrder
      .map((qid) => rawQuestions.find((q) => q.id === qid))
      .filter((q): q is AssessmentQuestionPrivate => Boolean(q))
      .map(stripAnswerKeysForStudent);
    return { assessment, attempt: activeAttempt, questions: orderedQs };
  }

  const priorAttempts = dbState.attempts.filter(
    (att) => att.assessmentId === assessmentId && att.userId === principal.uid
  );
  if (priorAttempts.length >= assessment.allowedAttempts) {
    throw new Error(
      `FORBIDDEN: Attempt limit reached (${assessment.allowedAttempts} allowed).`
    );
  }

  const orderedIds = rawQuestions.map((q) => q.id);
  if (assessment.shuffleQuestions) {
    for (let i = orderedIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [orderedIds[i], orderedIds[j]] = [orderedIds[j], orderedIds[i]];
    }
  }

  const nowIso = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + assessment.timeLimitMinutes * 60 * 1000).toISOString();
  const attempt: AssessmentAttempt = {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    assessmentId,
    userId: principal.uid,
    userName: principal.name,
    tenantId: assessment.tenantId,
    attemptNumber: priorAttempts.length + 1,
    status: 'in_progress',
    questionOrder: orderedIds,
    draftAnswers: {},
    startedAt: nowIso,
    expiresAt,
    objectiveScore: 0,
    subjectiveScore: 0,
    totalScore: 0,
    totalPossible: assessment.totalMarks,
    percentage: 0,
    passed: false,
    subjectivePendingCount: 0,
  };
  dbState.attempts.unshift(attempt);
  persistState(dbState);

  const publicQuestions = orderedIds
    .map((qid) => rawQuestions.find((q) => q.id === qid)!)
    .map(stripAnswerKeysForStudent);

  return { assessment, attempt, questions: publicQuestions };
}

export function saveAttemptDraftProgress(
  attemptId: string,
  answers: Record<string, StudentAnswerInput>,
  principal: AuthenticatedPrincipal
): AssessmentAttempt {
  const attempt = dbState.attempts.find((a) => a.id === attemptId);
  if (!attempt) throw new Error('NOT_FOUND: Assessment attempt not found.');
  if (attempt.userId !== principal.uid) throw new Error('FORBIDDEN: Not your attempt.');
  if (attempt.status !== 'in_progress') {
    throw new Error('CONFLICT: Attempt has already been submitted.');
  }
  attempt.draftAnswers = { ...attempt.draftAnswers, ...answers };
  persistState(dbState);
  return attempt;
}

function normalizeAnswerText(val: string | undefined): string {
  return (val || '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\s+/g, ' ');
}

export function submitAssessmentAttemptTransactional(
  attemptId: string,
  answersInput: Record<string, StudentAnswerInput>,
  principal: AuthenticatedPrincipal
): AssessmentAttempt {
  if (submissionLocks.has(attemptId)) {
    throw new Error('CONFLICT: Assessment submission is already processing.');
  }
  submissionLocks.add(attemptId);
  try {
    const attempt = dbState.attempts.find((a) => a.id === attemptId);
    if (!attempt) throw new Error('NOT_FOUND: Assessment attempt not found.');
    if (attempt.userId !== principal.uid) {
      throw new Error('FORBIDDEN: Cannot submit an attempt owned by another learner.');
    }
    if (attempt.status !== 'in_progress') {
      throw new Error('DUPLICATE_SUBMISSION: This attempt has already been submitted and locked.');
    }

    const assessment = dbState.assessments.find((a) => a.id === attempt.assessmentId);
    if (!assessment) throw new Error('NOT_FOUND: Parent assessment missing.');

    const mergedAnswers = { ...attempt.draftAnswers, ...answersInput };
    attempt.draftAnswers = mergedAnswers;

    const rawQuestions = dbState.questions.filter(
      (q) => q.assessmentId === assessment.id
    );

    let objectiveScore = 0;
    let totalPossible = 0;
    let subjectivePendingCount = 0;
    const feedback: GradedQuestionFeedback[] = [];

    for (const q of rawQuestions) {
      totalPossible += q.marks;
      const ans = mergedAnswers[q.id];

      if (q.questionType === 'short_answer') {
        subjectivePendingCount += 1;
        feedback.push({
          questionId: q.id,
          questionType: q.questionType,
          marksPossible: q.marks,
          marksAwarded: 0,
          isCorrect: null,
          pendingTeacherReview: true,
          explanation: q.modelAnswerRubric
            ? `Awaiting teacher review · Rubric: ${q.modelAnswerRubric}`
            : 'Held for verified teacher evaluation.',
        });
        continue;
      }

      let isCorrect = false;
      let correctPreview = '';

      if (q.questionType === 'single_mcq' || q.questionType === 'hadith_reference_id') {
        isCorrect = ans?.chosenIndex !== undefined && ans.chosenIndex === q.correctIndex;
        correctPreview =
          q.options && q.correctIndex !== undefined ? q.options[q.correctIndex] ?? '' : '';
      } else if (q.questionType === 'multi_mcq') {
        const expected = [...(q.correctIndices ?? [])].sort((a, b) => a - b);
        const chosen = [...(ans?.chosenIndices ?? [])].sort((a, b) => a - b);
        isCorrect =
          expected.length > 0 &&
          expected.length === chosen.length &&
          expected.every((v, idx) => v === chosen[idx]);
        correctPreview =
          q.options && expected.length > 0
            ? expected.map((i) => q.options![i]).join(', ')
            : '';
      } else if (q.questionType === 'true_false') {
        isCorrect = ans?.chosenBoolean !== undefined && ans.chosenBoolean === q.correctBoolean;
        correctPreview = q.correctBoolean ? 'True (সত্য)' : 'False (মিথ্যা)';
      } else if (q.questionType === 'fill_blank') {
        const given = normalizeAnswerText(ans?.textAnswer);
        const pool = [q.correctText, ...(q.acceptableAnswers ?? [])]
          .filter(Boolean)
          .map(normalizeAnswerText);
        isCorrect = Boolean(given) && pool.includes(given);
        correctPreview = q.correctText ?? '';
      } else if (
        q.questionType === 'vocabulary_matching' ||
        q.questionType === 'arabic_phrase_matching'
      ) {
        const expectedMap = q.correctMatching ?? {};
        const givenMap = ans?.matchingAnswers ?? {};
        const keys = Object.keys(expectedMap);
        isCorrect =
          keys.length > 0 &&
          keys.every(
            (k) =>
              normalizeAnswerText(givenMap[k]) === normalizeAnswerText(expectedMap[k])
          );
        correctPreview = keys
          .map((k) => `${k}: ${expectedMap[k]}`)
          .join(' · ');
      }

      const awarded = isCorrect ? q.marks : 0;
      objectiveScore += awarded;

      feedback.push({
        questionId: q.id,
        questionType: q.questionType,
        marksPossible: q.marks,
        marksAwarded: awarded,
        isCorrect,
        pendingTeacherReview: false,
        explanation: q.explanation,
        correctPreview:
          assessment.resultVisibility === 'immediate_objective' && subjectivePendingCount === 0
            ? correctPreview
            : undefined,
      });
    }

    const nowIso = new Date().toISOString();
    attempt.submittedAt = nowIso;
    attempt.objectiveScore = objectiveScore;
    attempt.subjectiveScore = 0;
    attempt.totalScore = objectiveScore;
    attempt.totalPossible = Math.max(1, totalPossible);
    attempt.percentage = Math.round((objectiveScore / Math.max(1, totalPossible)) * 100);
    attempt.subjectivePendingCount = subjectivePendingCount;
    attempt.status =
      subjectivePendingCount > 0 ? 'awaiting_teacher_review' : 'graded';
    attempt.passed =
      subjectivePendingCount === 0 && objectiveScore >= assessment.passingScore;
    attempt.questionFeedback = feedback;

    // If linked to a lesson and passed, record lesson assessment pass
    if (assessment.lessonId && attempt.passed) {
      const lp = dbState.lessonProgress.find(
        (r) => r.userId === principal.uid && r.lessonId === assessment.lessonId
      );
      if (lp) {
        lp.assessmentPassed = true;
        lp.updatedAt = nowIso;
      }
    }

    logActivityInternal({
      userId: principal.uid,
      tenantId: assessment.tenantId,
      activityType: 'assessment_submitted',
      learningPathId: assessment.learningPathId,
      lessonId: assessment.lessonId,
      assessmentId: assessment.id,
      detail: `Submitted ${assessment.title} (Objective ${objectiveScore}/${totalPossible})`,
      metricValue: attempt.percentage,
    });

    if (subjectivePendingCount > 0 && assessment.creatorId !== principal.uid) {
      createNotificationInternal({
        userId: assessment.creatorId,
        tenantId: assessment.tenantId,
        category: 'assignment_published',
        title: `Submission Awaiting Review: ${assessment.title}`,
        message: `${principal.name} submitted ${subjectivePendingCount} short-answer response(s).`,
        targetRoute: 'teacher-workspace',
        targetId: attempt.id,
      });
    } else if (attempt.status === 'graded') {
      createNotificationInternal({
        userId: principal.uid,
        tenantId: assessment.tenantId,
        category: 'assessment_result_released',
        title: `Result Released: ${assessment.title}`,
        message: `Final Score: ${attempt.totalScore}/${attempt.totalPossible} (${attempt.percentage}%)`,
        targetRoute: 'assessments',
        targetId: attempt.id,
      });
    }

    persistState(dbState);
    return attempt;
  } finally {
    submissionLocks.delete(attemptId);
  }
}

export const TeacherGradeSubjectiveSchema = z.object({
  scores: z.array(
    z.object({
      questionId: z.string().min(1).max(128),
      marksAwarded: z.number().min(0).max(100),
      feedback: z.string().max(1000).optional(),
      overrideReason: z.string().max(300).optional(),
    })
  ),
  overallFeedback: z.string().max(2000).optional(),
  releaseResult: z.boolean().default(true),
});

export function gradeSubjectiveAttemptByTeacher(
  attemptId: string,
  input: z.infer<typeof TeacherGradeSubjectiveSchema>,
  principal: AuthenticatedPrincipal
): AssessmentAttempt {
  const attempt = dbState.attempts.find((a) => a.id === attemptId);
  if (!attempt) throw new Error('NOT_FOUND: Assessment attempt not found.');
  const assessment = dbState.assessments.find((a) => a.id === attempt.assessmentId);
  if (!assessment) throw new Error('NOT_FOUND: Parent assessment missing.');

  if (
    !principal.isAdmin &&
    assessment.creatorId !== principal.uid &&
    !isAuthorisedTeacherOrAdmin(principal, assessment.tenantId)
  ) {
    throw new Error('FORBIDDEN: Only verified teachers or institution admins may grade or override attempt scores.');
  }

  const nowIso = new Date().toISOString();
  const feedback = attempt.questionFeedback ?? [];
  const overrides = attempt.overrides ?? [];

  for (const item of input.scores) {
    const fb = feedback.find((f) => f.questionId === item.questionId);
    if (!fb) continue;
    const boundedMarks = Math.min(fb.marksPossible, Math.max(0, Math.round(item.marksAwarded)));
    if (!fb.pendingTeacherReview && fb.marksAwarded !== boundedMarks) {
      overrides.push({
        questionId: item.questionId,
        previousMarks: fb.marksAwarded,
        newMarks: boundedMarks,
        reason: item.overrideReason || 'Teacher score adjustment',
        actorId: principal.uid,
        actorName: principal.name,
        timestamp: nowIso,
      });
    }
    fb.marksAwarded = boundedMarks;
    fb.pendingTeacherReview = false;
    fb.isCorrect = boundedMarks >= fb.marksPossible * 0.5;
    if (item.feedback) fb.teacherFeedback = item.feedback;
  }

  const objectiveSum = feedback
    .filter((f) => f.questionType !== 'short_answer')
    .reduce((acc, f) => acc + f.marksAwarded, 0);
  const subjectiveSum = feedback
    .filter((f) => f.questionType === 'short_answer')
    .reduce((acc, f) => acc + f.marksAwarded, 0);

  attempt.objectiveScore = objectiveSum;
  attempt.subjectiveScore = subjectiveSum;
  attempt.totalScore = objectiveSum + subjectiveSum;
  attempt.percentage = Math.round((attempt.totalScore / Math.max(1, attempt.totalPossible)) * 100);
  attempt.subjectivePendingCount = feedback.filter((f) => f.pendingTeacherReview).length;
  attempt.overrides = overrides;
  attempt.teacherFeedback = input.overallFeedback;
  attempt.reviewedBy = principal.name;
  attempt.reviewedAt = nowIso;

  if (attempt.subjectivePendingCount === 0 && input.releaseResult) {
    attempt.status = 'graded';
    attempt.passed = attempt.totalScore >= assessment.passingScore;
    createNotificationInternal({
      userId: attempt.userId,
      tenantId: assessment.tenantId,
      category: 'assessment_result_released',
      title: `Exam Graded & Released: ${assessment.title}`,
      message: `Score: ${attempt.totalScore}/${attempt.totalPossible} (${attempt.percentage}%) · Reviewed by ${principal.name}`,
      targetRoute: 'assessments',
      targetId: attempt.id,
    });
    if (input.overallFeedback) {
      createNotificationInternal({
        userId: attempt.userId,
        tenantId: assessment.tenantId,
        category: 'teacher_feedback_available',
        title: `Teacher Feedback Available`,
        message: input.overallFeedback.slice(0, 160),
        targetRoute: 'assessments',
        targetId: attempt.id,
      });
    }
  }

  persistState(dbState);
  return attempt;
}

/* ------------------------------------------------------------------ */
/* 5. SPACED REPETITION ENGINE (SM-2 INSPIRED)                        */
/* ------------------------------------------------------------------ */

export const ReviewFlashcardSchema = z.object({
  flashcardId: z.string().min(1).max(160),
  masterHadithId: z.string().min(1).max(128),
  learningPackId: z.string().max(128).optional(),
  front: z.string().min(1).max(2000),
  back: z.string().min(1).max(4000),
  reference: z.string().max(240).default('Master Hadith'),
  category: z
    .enum(['vocabulary', 'meaning', 'narrator', 'fiqh', 'memorisation'])
    .optional(),
  rating: z.enum(['again', 'hard', 'good', 'easy']),
  idempotencyKey: z.string().min(4).max(128),
  suspend: z.boolean().optional(),
});

const QUALITY_MAP: Record<RecallRating, number> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
};

export function submitFlashcardReview(
  input: z.infer<typeof ReviewFlashcardSchema>,
  userId: string,
  tenantId?: string
): {
  schedule: FlashcardSchedule;
  event?: FlashcardReviewEvent;
  duplicateIgnored: boolean;
} {
  const dedupeKey = `${userId}:${input.flashcardId}:${input.idempotencyKey}`;
  const scheduleId = `fsched-${userId}-${input.flashcardId}`;
  let schedule = dbState.flashcardSchedules.find((s) => s.id === scheduleId);

  if (
    reviewIdempotencySeen.has(dedupeKey) ||
    dbState.flashcardReviewEvents.some((e) => e.idempotencyKey === dedupeKey)
  ) {
    if (schedule) {
      return { schedule, duplicateIgnored: true };
    }
  }
  reviewIdempotencySeen.add(dedupeKey);

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (!schedule) {
    schedule = {
      id: scheduleId,
      userId,
      flashcardId: input.flashcardId,
      masterHadithId: input.masterHadithId,
      learningPackId: input.learningPackId,
      front: input.front,
      back: input.back,
      reference: input.reference,
      category: input.category,
      easeFactor: 2.5,
      intervalDays: 0,
      consecutiveSuccesses: 0,
      difficultyRating: input.rating,
      reviewCount: 0,
      nextReviewDate: nowIso,
      suspended: false,
    };
    dbState.flashcardSchedules.unshift(schedule);
  }

  const prevInterval = schedule.intervalDays;
  const q = QUALITY_MAP[input.rating];

  let nextEF = schedule.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  nextEF = Math.max(1.3, Number(nextEF.toFixed(2)));

  let nextIntervalDays = 1;
  let nextStreak = schedule.consecutiveSuccesses;

  if (input.rating === 'again') {
    nextStreak = 0;
    nextIntervalDays = 0.5; // 12 hours repeat queue
  } else {
    nextStreak += 1;
    if (nextStreak === 1) {
      nextIntervalDays = input.rating === 'easy' ? 4 : 1;
    } else if (nextStreak === 2) {
      nextIntervalDays = input.rating === 'hard' ? 3 : input.rating === 'easy' ? 8 : 6;
    } else {
      const factor = input.rating === 'hard' ? 1.2 : input.rating === 'easy' ? nextEF * 1.3 : nextEF;
      nextIntervalDays = Math.max(1, Math.round(schedule.intervalDays * factor));
    }
  }

  const nextReviewDate = new Date(
    nowMs + nextIntervalDays * 24 * 60 * 60 * 1000
  ).toISOString();

  schedule.easeFactor = nextEF;
  schedule.intervalDays = nextIntervalDays;
  schedule.consecutiveSuccesses = nextStreak;
  schedule.difficultyRating = input.rating;
  schedule.reviewCount += 1;
  schedule.lastReviewedAt = nowIso;
  schedule.nextReviewDate = nextReviewDate;
  if (typeof input.suspend === 'boolean') {
    schedule.suspended = input.suspend;
  }

  const event: FlashcardReviewEvent = {
    id: `frev-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
    userId,
    flashcardId: input.flashcardId,
    masterHadithId: input.masterHadithId,
    learningPackId: input.learningPackId,
    rating: input.rating,
    previousIntervalDays: prevInterval,
    newIntervalDays: nextIntervalDays,
    idempotencyKey: dedupeKey,
    reviewedAt: nowIso,
  };
  dbState.flashcardReviewEvents.unshift(event);

  logActivityInternal({
    userId,
    tenantId,
    activityType: 'flashcard_reviewed',
    masterHadithId: input.masterHadithId,
    detail: `Reviewed flashcard (${input.rating}) · next in ${nextIntervalDays}d`,
    metricValue: nextIntervalDays,
  });

  persistState(dbState);
  return { schedule, event, duplicateIgnored: false };
}

export function getRevisionQueuesForUser(userId: string) {
  const schedules = dbState.flashcardSchedules.filter(
    (s) => s.userId === userId && !s.suspended
  );
  const now = Date.now();
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const endOfTodayMs = endOfToday.getTime();

  const overdue = schedules.filter((s) => Date.parse(s.nextReviewDate) < now);
  const dueToday = schedules.filter((s) => {
    const t = Date.parse(s.nextReviewDate);
    return t >= now && t <= endOfTodayMs;
  });
  const upcoming = schedules.filter((s) => Date.parse(s.nextReviewDate) > endOfTodayMs);
  const difficult = schedules.filter(
    (s) => s.difficultyRating === 'again' || s.difficultyRating === 'hard' || s.easeFactor < 2.0
  );
  const recentlyMastered = schedules.filter(
    (s) => s.consecutiveSuccesses >= 2 && s.intervalDays >= 3
  );
  const history = dbState.flashcardReviewEvents
    .filter((e) => e.userId === userId)
    .slice(0, 80);

  return {
    schedules,
    overdue,
    dueToday,
    upcoming,
    difficult,
    recentlyMastered,
    history,
  };
}

/* ------------------------------------------------------------------ */
/* 6. ACTIVITY TRACKING, ANALYTICS & NOTIFICATIONS                    */
/* ------------------------------------------------------------------ */

export function logActivityInternal(params: {
  userId: string;
  tenantId?: string;
  activityType: LearningActivityType;
  learningPathId?: string;
  lessonId?: string;
  masterHadithId?: string;
  resourceId?: string;
  assessmentId?: string;
  detail: string;
  metricValue?: number;
}): LearningActivityRecord {
  const rec: LearningActivityRecord = {
    id: `lact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: params.userId,
    tenantId: params.tenantId,
    activityType: params.activityType,
    learningPathId: params.learningPathId,
    lessonId: params.lessonId,
    masterHadithId: params.masterHadithId,
    resourceId: params.resourceId,
    assessmentId: params.assessmentId,
    detail: params.detail.slice(0, 240),
    metricValue: params.metricValue,
    timestamp: new Date().toISOString(),
  };
  dbState.activities.unshift(rec);
  return rec;
}

export function createNotificationInternal(params: {
  userId: string;
  tenantId?: string;
  category: NotificationCategory;
  title: string;
  message: string;
  targetRoute?: AppNotification['targetRoute'];
  targetId?: string;
}): AppNotification | null {
  const prefs = dbState.notificationPreferences[params.userId];
  if (prefs && !prefs.inAppEnabled) return null;
  if (prefs && params.category === 'revision_due' && !prefs.dueRevisionReminders) return null;
  if (
    prefs &&
    (params.category === 'assignment_published' || params.category === 'assignment_due_soon') &&
    !prefs.assignmentAlerts
  ) {
    return null;
  }

  const notif: AppNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: params.userId,
    tenantId: params.tenantId,
    category: params.category,
    title: params.title,
    message: params.message,
    targetRoute: params.targetRoute,
    targetId: params.targetId,
    read: false,
    createdAt: new Date().toISOString(),
  };
  dbState.notifications.unshift(notif);
  return notif;
}

function notifyPathSubscribers(pathObj: LearningPath): void {
  const enrolledUsers = dbState.enrolments
    .filter((e) => e.learningPathId === pathObj.id)
    .map((e) => e.userId);
  for (const uid of enrolledUsers) {
    createNotificationInternal({
      userId: uid,
      tenantId: pathObj.tenantId,
      category: 'learning_path_updated',
      title: `Learning Path Updated`,
      message: `${pathObj.title} has updated lessons or objectives.`,
      targetRoute: 'learning-paths',
      targetId: pathObj.id,
    });
  }
}

export function getStudentAnalytics(userId: string) {
  const enrolments = dbState.enrolments.filter((e) => e.userId === userId);
  const progress = dbState.lessonProgress.filter((lp) => lp.userId === userId);
  const completedLessons = progress.filter((lp) => lp.status === 'completed');
  const attempts = dbState.attempts.filter(
    (a) => a.userId === userId && a.status !== 'in_progress'
  );
  const graded = attempts.filter((a) => a.status === 'graded');
  const averageScore =
    graded.length > 0
      ? Math.round(graded.reduce((acc, a) => acc + a.percentage, 0) / graded.length)
      : null;

  const queues = getRevisionQueuesForUser(userId);
  const userActivities = dbState.activities.filter((a) => a.userId === userId);

  const daySet = new Set(userActivities.map((a) => a.timestamp.slice(0, 10)));
  const retentionIndicator =
    queues.schedules.length > 0
      ? Math.round((queues.recentlyMastered.length / queues.schedules.length) * 100)
      : null;

  return {
    enrolledPathsCount: enrolments.length,
    lessonsStartedCount: progress.length,
    lessonsCompletedCount: completedLessons.length,
    assessmentsAttemptedCount: attempts.length,
    averageAssessmentPercentage: averageScore,
    flashcardsTrackedCount: queues.schedules.length,
    flashcardsDueCount: queues.dueToday.length + queues.overdue.length,
    flashcardRetentionPercent: retentionIndicator,
    activeStudyDaysCount: daySet.size,
    recentActivities: userActivities.slice(0, 40),
  };
}

export function getTeacherWorkspaceSnapshot(
  principal: AuthenticatedPrincipal,
  tenantId: string
) {
  if (!isAuthorisedTeacherOrAdmin(principal, tenantId)) {
    throw new Error('FORBIDDEN: Teacher or institution admin permissions required.');
  }

  const classes = dbState.classes.filter(
    (c) =>
      c.tenantId === tenantId &&
      (principal.isAdmin || c.teacherId === principal.uid)
  );
  const classIds = new Set(classes.map((c) => c.id));
  const memberships = dbState.classMemberships.filter((m) => classIds.has(m.classId));
  const assignments = dbState.assignments.filter((a) => classIds.has(a.classId));
  const assessments = dbState.assessments.filter(
    (a) => a.tenantId === tenantId && (principal.isAdmin || a.creatorId === principal.uid)
  );
  const assessmentIds = new Set(assessments.map((a) => a.id));
  const attempts = dbState.attempts.filter(
    (att) => assessmentIds.has(att.assessmentId) && att.status !== 'in_progress'
  );

  const studentIds = new Set(
    memberships.filter((m) => m.role === 'student' && m.status === 'active').map((m) => m.userId)
  );
  const activeLearnerIds = new Set(
    dbState.activities
      .filter((a) => studentIds.has(a.userId))
      .map((a) => a.userId)
  );
  const gradedAttempts = attempts.filter((a) => a.status === 'graded');
  const avgAssessmentPerformance =
    gradedAttempts.length > 0
      ? Math.round(
          gradedAttempts.reduce((acc, a) => acc + a.percentage, 0) / gradedAttempts.length
        )
      : null;

  // Question-level miss rates
  const questionMissStats = new Map<string, { total: number; incorrect: number; prompt: string }>();
  for (const att of gradedAttempts) {
    for (const fb of att.questionFeedback ?? []) {
      if (fb.isCorrect === null) continue;
      const qObj = dbState.questions.find((q) => q.id === fb.questionId);
      const entry = questionMissStats.get(fb.questionId) ?? {
        total: 0,
        incorrect: 0,
        prompt: qObj?.promptBangla || fb.questionId,
      };
      entry.total += 1;
      if (!fb.isCorrect) entry.incorrect += 1;
      questionMissStats.set(fb.questionId, entry);
    }
  }
  const difficultQuestions = Array.from(questionMissStats.entries())
    .map(([questionId, st]) => ({
      questionId,
      prompt: st.prompt,
      missRatePercent: Math.round((st.incorrect / Math.max(1, st.total)) * 100),
      attempts: st.total,
    }))
    .filter((d) => d.missRatePercent >= 40)
    .sort((a, b) => b.missRatePercent - a.missRatePercent)
    .slice(0, 6);

  return {
    classes,
    memberships,
    assignments,
    assessments,
    submissionsAwaitingReview: attempts.filter(
      (a) => a.status === 'awaiting_teacher_review'
    ),
    recentAttempts: attempts.slice(0, 40),
    analytics: {
      enrolledStudentsCount: studentIds.size,
      activeLearnersCount: activeLearnerIds.size,
      assignmentsCount: assignments.length,
      pendingSubmissionsCount: attempts.filter(
        (a) => a.status === 'awaiting_teacher_review'
      ).length,
      gradedSubmissionsCount: gradedAttempts.length,
      averageAssessmentPerformance,
      difficultQuestions,
    },
  };
}

export function getInstitutionAggregateAnalytics(
  principal: AuthenticatedPrincipal,
  tenantId: string
) {
  const role = resolveAuthoritativeRole(principal, tenantId);
  if (
    !principal.isAdmin &&
    role !== 'institution_admin' &&
    role !== 'platform_admin'
  ) {
    throw new Error('FORBIDDEN: Institution admin permissions required for tenant analytics.');
  }

  const tenantClasses = dbState.classes.filter((c) => c.tenantId === tenantId);
  const tenantClassIds = new Set(tenantClasses.map((c) => c.id));
  const tenantEnrolments = dbState.enrolments.filter((e) => e.tenantId === tenantId);
  const tenantClassMembers = dbState.classMemberships.filter(
    (m) => tenantClassIds.has(m.classId) && m.role === 'student'
  );
  const publishedPaths = dbState.learningPaths.filter(
    (p) => (p.tenantId === tenantId || p.visibility === 'open_signed_in') && p.status === 'published'
  );
  const tenantAttempts = dbState.attempts.filter(
    (a) => a.tenantId === tenantId && a.status !== 'in_progress'
  );
  const graded = tenantAttempts.filter((a) => a.status === 'graded');
  const activeLearnerIds = new Set([
    ...dbState.activities.filter((a) => a.tenantId === tenantId).map((a) => a.userId),
    ...tenantClassMembers.map((m) => m.userId),
  ]);

  return {
    tenantId,
    activeLearnersCount: activeLearnerIds.size,
    pathEnrolmentsTotal: tenantEnrolments.length,
    classEnrolmentsTotal: tenantClassMembers.length,
    publishedLearningPathsCount: publishedPaths.length,
    activeClassesCount: tenantClasses.filter((c) => c.status === 'active').length,
    assessmentParticipationCount: tenantAttempts.length,
    aggregatePassRatePercent:
      graded.length > 0
        ? Math.round((graded.filter((a) => a.passed).length / graded.length) * 100)
        : null,
  };
}

export function getNotificationsForUser(userId: string): AppNotification[] {
  return dbState.notifications.filter((n) => n.userId === userId).slice(0, 50);
}

export function markNotificationRead(notificationId: string, userId: string): boolean {
  const n = dbState.notifications.find((item) => item.id === notificationId && item.userId === userId);
  if (!n) return false;
  n.read = true;
  persistState(dbState);
  return true;
}

export function getNotificationPreferencesForUser(userId: string): NotificationPreferences {
  return (
    dbState.notificationPreferences[userId] ?? {
      userId,
      inAppEnabled: true,
      dueRevisionReminders: true,
      assignmentAlerts: true,
      assessmentResultAlerts: true,
      emailOptIn: false,
      emailDigestFrequency: 'never',
      emailProviderConfigured: Boolean(process.env.EMAIL_PROVIDER_API_KEY),
      updatedAt: new Date().toISOString(),
    }
  );
}

export const UpdateNotificationPrefsSchema = z.object({
  inAppEnabled: z.boolean(),
  dueRevisionReminders: z.boolean(),
  assignmentAlerts: z.boolean(),
  assessmentResultAlerts: z.boolean(),
  emailOptIn: z.boolean(),
  emailDigestFrequency: z.enum(['never', 'daily', 'weekly']),
});

export function updateNotificationPreferencesForUser(
  userId: string,
  input: z.infer<typeof UpdateNotificationPrefsSchema>
): NotificationPreferences {
  const emailProviderConfigured = Boolean(process.env.EMAIL_PROVIDER_API_KEY);
  const next: NotificationPreferences = {
    userId,
    inAppEnabled: input.inAppEnabled,
    dueRevisionReminders: input.dueRevisionReminders,
    assignmentAlerts: input.assignmentAlerts,
    assessmentResultAlerts: input.assessmentResultAlerts,
    emailOptIn: input.emailOptIn,
    emailDigestFrequency: input.emailOptIn ? input.emailDigestFrequency : 'never',
    emailProviderConfigured,
    updatedAt: new Date().toISOString(),
  };
  dbState.notificationPreferences[userId] = next;
  persistState(dbState);
  return next;
}
