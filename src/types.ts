export type NavRoute =
  | 'dashboard'
  | 'learning-paths'
  | 'assessments'
  | 'teacher-workspace'
  | 'my-pdf-library'
  | 'hadith-library'
  | 'master-hadith'
  | 'advanced-search'
  | 'manual-entry'
  | 'source-management'
  | 'import-admin'
  | 'generate-resources'
  | 'my-learning-packs'
  | 'reading-workspace'
  | 'revision-workspace'
  | 'review-queue'
  | 'institution-workspace'
  | 'settings';

export type SaasRole =
  | 'student'
  | 'teacher'
  | 'researcher'
  | 'institution_admin'
  | 'content_reviewer'
  | 'platform_admin';

export type ReviewStatus = 'verified' | 'pending_review' | 'needs_revision' | 'draft';

export type PublicationScope = 'personal_private' | 'tenant_shared' | 'central_public';

export type ManualWorkflowState =
  | 'personal_draft'
  | 'personal_published'
  | 'institutional_pending_review'
  | 'central_pending_review'
  | 'central_verified';

export type ResourceStatus =
  | 'not_generated'
  | 'selected'
  | 'queued'
  | 'generating'
  | 'generated'
  | 'needs_review'
  | 'approved'
  | 'rejected'
  | 'failed'
  | 'superseded'
  | 'archived';

export type ContentProvenance =
  | 'source_text'
  | 'translation'
  | 'ai_generated'
  | 'reviewer_approved'
  | 'demo_sample';

export type EvidenceClassification =
  | 'primary_source_text'
  | 'recorded_classical_grading'
  | 'established_classical_commentary'
  | 'secondary_scholarly_view'
  | 'preliminary_ai_note'
  | 'requires_scholar_verification'
  | 'insufficient_evidence';

export type GenerationLanguage = 'ar' | 'bn' | 'ar-bn' | 'en';

export type AiModelTier = 'flash' | 'pro';

export type ResourceTypeId =
  | 'fiqh-note'
  | 'rawi-profile'
  | 'vocabulary'
  | 'hadith-grading'
  | 'scholarly-views'
  | 'qa-bank'
  | 'mcq-bank'
  | 'flashcards'
  | 'visual-note'
  | 'audio-revision';

export type CollectionCode =
  | 'BUKHARI'
  | 'MUSLIM'
  | 'ABU_DAWUD'
  | 'TIRMIDHI'
  | 'NASAI'
  | 'IBN_MAJAH'
  | 'MISHKAT';

export type CollectionAvailabilityStatus =
  | 'collection_configured'
  | 'dataset_not_imported'
  | 'import_in_progress'
  | 'partially_imported'
  | 'import_completed'
  | 'verification_pending'
  | 'verified_publication_ready';

export type LicenceStatus =
  | 'verified_permitted'
  | 'attribution_required'
  | 'restricted_internal'
  | 'pending_clearance';

export type RelationshipType =
  | 'same_narration'
  | 'similar_narration'
  | 'parallel_narration'
  | 'variant_wording'
  | 'related_report'
  | 'uncertain_match';

export interface User {
  id: string;
  name: string;
  email?: string;
  emailVerified?: boolean;
  role: 'Student' | 'Teacher' | 'Researcher' | 'Institution Admin';
  saasRole: SaasRole;
  institution: string;
  avatarUrl: string;
  hijriDateLabel: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: string;
}

export interface TenantMembership {
  id: string;
  userId: string;
  tenantId: string;
  tenantName: string;
  role: SaasRole;
  status: 'active' | 'invited' | 'suspended';
  createdAt: string;
}

export interface HadithCollection {
  id: string;
  code: CollectionCode;
  englishName: string;
  arabicName: string;
  banglaName: string;
  compiler: string;
  category: 'kutub_al_sittah' | 'independent_compilation';
  description: string;
  availabilityStatus: CollectionAvailabilityStatus;
  verifiedBookCount: number | null;
  verifiedChapterCount: number | null;
  verifiedHadithCount: number;
  importedRecordCount: number;
  defaultEditionName: string;
}

export interface CollectionBook {
  id: string;
  collectionCode: CollectionCode;
  bookNumber: string;
  englishName: string;
  arabicName: string;
  banglaName: string;
}

export interface CollectionChapter {
  id: string;
  collectionCode: CollectionCode;
  bookId: string;
  chapterNumber: string;
  englishName: string;
  arabicName: string;
  banglaName: string;
}

export interface SourceRecord {
  id: string;
  sourceTitle: string;
  sourceType:
    | 'Classical Print Edition'
    | 'Verified Digital Corpus'
    | 'Bangla Translation Edition'
    | 'Personal PDF Upload'
    | 'Direct Scholarly Entry';
  collectionCode?: CollectionCode;
  publisher: string;
  editor: string;
  editionName: string;
  editionNumber: string;
  publicationYear: string;
  language: 'ar' | 'bn' | 'ar-bn' | 'en';
  sourceUrl: string;
  licenceType: string;
  licenceStatus: LicenceStatus;
  attributionRequirement: string;
  importProvider: string;
  importBatchId?: string;
  verificationStatus: 'Verified' | 'Unverified';
  reviewerNotes: string;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HadithOccurrence {
  id: string;
  hadithId: string;
  collectionCode: CollectionCode;
  collectionName: string;
  bookName: string;
  chapterName: string;
  editionId: string;
  editionName: string;
  sourceHadithNumber: string;
  volumeNumber: string;
  pageNumber: string;
  originalArabicText: string;
  translationReference: string;
  sourceDocumentId?: string;
  sourcePageNumber?: number;
  verificationStatus: 'Verified' | 'Unverified';
}

export interface HadithRelationship {
  id: string;
  sourceHadithId: string;
  targetHadithId: string;
  relationshipType: RelationshipType;
  sourceReference: string;
  reviewerName: string;
  confidence: 'Confirmed' | 'Provisional' | 'Under Review';
  notes: string;
  createdAt: string;
}

export interface ImportProvider {
  id: string;
  name: string;
  adapterType: 'licensed_api' | 'json_dataset' | 'csv_dataset' | 'xml_dataset' | 'manual_review';
  description: string;
  licenceStatus: 'permitted' | 'pending_licence_approval' | 'api_key_required';
  supportedCollections: CollectionCode[];
  attributionRequired: string;
}

export interface ImportBatch {
  id: string;
  collectionCode: CollectionCode;
  providerId: string;
  providerName: string;
  initiatedBy: string;
  status: 'queued' | 'processing' | 'completed' | 'partial_error' | 'failed' | 'rolled_back';
  totalRecords: number;
  importedCount: number;
  skippedDuplicates: number;
  errorCount: number;
  errors: Array<{ rowIndex: number; externalId: string; reason: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEvent {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: string;
  createdAt: string;
}

export interface ResourceType {
  id: ResourceTypeId;
  number: string;
  icon: string;
  englishName: string;
  banglaSubtitle: string;
  shortDescription: string;
  requiresEditorialDisclaimer?: boolean;
}

/* STEP 3 STRUCTURED PER-RESOURCE PAYLOADS */

export interface FiqhNoteStructured {
  explicitWording: string[];
  scholarlyInterpretation: string[];
  juristicInference: string[];
  aiExplanation: string;
  nonFatwaNotice: string;
}

export interface RawiEntry {
  nameArabic: string;
  nameBangla: string;
  nameEnglish: string;
  generationTabakah: string;
  reliabilityGrade: string;
  teachers: string[];
  students: string[];
  datesOrLocation: string;
  verificationNeeded: boolean;
  evidenceNote: string;
}

export interface RawiProfileStructured {
  narrators: RawiEntry[];
  chainContinuityNote: string;
}

export interface VocabularyEntry {
  arabicWord: string;
  rootLetters: string;
  morphology: string;
  banglaMeaning: string;
  englishGloss: string;
  contextUsage: string;
  difficulty: 'basic' | 'intermediate' | 'advanced';
}

export interface VocabularyStructured {
  entries: VocabularyEntry[];
}

export interface HadithGradingStructured {
  classificationCategory:
    | 'source_recorded'
    | 'scholar_attributed'
    | 'secondary_reported'
    | 'disputed'
    | 'preliminary_ai_note'
    | 'insufficient_evidence';
  gradingStatement: string;
  recordedSources: Array<{
    sourceName: string;
    ruling: string;
    attributionType: 'primary_collection' | 'classical_scholar' | 'secondary_report';
  }>;
  scholarlyNotes: string;
  insufficientSourcesWarning?: string;
}

export interface ScholarlyViewEntry {
  scholarOrSchool: string;
  positionTitle: string;
  citationType: 'direct_quote' | 'paraphrase' | 'summary';
  sourceReference: string;
  arabicQuote?: string;
  banglaSummary: string;
  status: 'agreed' | 'differed';
}

export interface ScholarlyViewsStructured {
  positions: ScholarlyViewEntry[];
}

export interface QaItem {
  id: string;
  level: 'basic' | 'intermediate' | 'advanced' | 'research';
  questionArabic?: string;
  questionBangla: string;
  answerArabic?: string;
  answerBangla: string;
  sourceRef: string;
  difficult?: boolean;
  practiced?: boolean;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  reference: string;
  category?: 'vocabulary' | 'meaning' | 'narrator' | 'fiqh' | 'memorisation';
  difficulty?: 'easy' | 'medium' | 'hard';
  mastered?: boolean;
  needsRevision?: boolean;
  markedForReview?: boolean;
  reviewCount?: number;
  lastReviewedAt?: string;
  nextReviewAt?: string;
}

export interface McqItem {
  id: string;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
  question: string;
  questionArabic?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceRef?: string;
}

export interface VisualNoteNode {
  id: string;
  labelArabic?: string;
  labelBangla: string;
  role: 'source_supported' | 'scholarly_interpretation' | 'ai_visual_arrangement';
  detail: string;
}

export interface VisualNoteEdge {
  fromId: string;
  toId: string;
  relationLabel: string;
}

export interface VisualNoteStructured {
  diagramType: 'concept_map' | 'relationship_flow' | 'comparison_chart' | 'transmission_overview';
  title: string;
  titleBangla: string;
  nodes: VisualNoteNode[];
  edges: VisualNoteEdge[];
  comparisonRows?: Array<{
    aspect: string;
    columnA: string;
    columnB: string;
    evidenceBasis: EvidenceClassification;
  }>;
}

export interface AudioSection {
  id: string;
  heading: string;
  textArabic?: string;
  textBangla: string;
  durationHintSec?: number;
}

export interface AudioRevisionStructured {
  audioKind: 'synthetic_tts' | 'licensed_narration' | 'authentic_recording';
  voiceName: string;
  ttsModel?: string;
  mimeType?: string;
  audioDataUrl?: string;
  sections: AudioSection[];
}

export interface ResourceStructuredPayload {
  fiqhNote?: FiqhNoteStructured;
  rawiProfile?: RawiProfileStructured;
  vocabulary?: VocabularyStructured;
  hadithGrading?: HadithGradingStructured;
  scholarlyViews?: ScholarlyViewsStructured;
  visualNote?: VisualNoteStructured;
  audioRevision?: AudioRevisionStructured;
}

export interface ResourceVersionSnapshot {
  id: string;
  resourceId: string;
  masterHadithId: string;
  resourceTypeId: ResourceTypeId;
  versionNumber: number;
  status: ResourceStatus;
  modelId: string;
  promptVersion: string;
  language: GenerationLanguage;
  summary: string;
  arabicHighlights: string;
  banglaContent: string;
  bulletPoints: string[];
  evidenceClassification?: EvidenceClassification;
  editorName: string;
  changeNote: string;
  createdAt: string;
}

export interface GeneratedResource {
  id: string;
  masterHadithId: string;
  resourceTypeId: ResourceTypeId;
  status: ResourceStatus;
  selected: boolean;
  provenance: ContentProvenance;
  evidenceClassification?: EvidenceClassification;
  language?: GenerationLanguage;
  modelId?: string;
  promptVersion?: string;
  versionNumber?: number;
  summary: string;
  arabicHighlights: string;
  banglaContent: string;
  bulletPoints: string[];
  structured?: ResourceStructuredPayload;
  qaItems?: QaItem[];
  flashcardItems?: FlashcardItem[];
  quizItems?: McqItem[];
  errorMessage?: string;
  insufficientEvidenceNote?: string;
  updatedAt: string;
  reviewerName?: string;
  reviewNotes?: string;
  isDemoData?: boolean;
}

export interface ExtractionCandidate {
  id: string;
  index: number;
  label: string;
  title: string;
  banglaTitle: string;
  rawExtractedArabic: string;
  arabicMatn: string;
  banglaTranslation: string;
  sanadPreview: string;
  isnadGrade: string;
  narrator: string;
  book: string;
  chapter: string;
  hadithNumber: string;
  grading: string;
  scholarlyNote: string;
  linesRange: string;
  extractionStatus: 'extracted' | 'edited' | 'linked_to_master';
  linkedMasterHadithId?: string;
}

export interface DocumentPage {
  pageNumber: number;
  bookHeaderArabic: string;
  bookNameArabic: string;
  folioCode: string;
  manuscriptRef: string;
  editionLabel: string;
  ocrStatus: 'completed' | 'pending' | 'not_configured';
  paragraphs: Array<{
    id: string;
    candidateIndex?: number;
    arabicText: string;
    label?: string;
    grade?: string;
  }>;
  candidates: ExtractionCandidate[];
}

export interface Document {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  totalPages: number;
  currentPage: number;
  category: string;
  uploadedAt: string;
  thumbnail: string;
  confidence: string;
  accessScope: 'personal' | 'institution';
  ownerId: string;
  tenantId?: string;
  hasOriginalFileBlob: boolean;
  originalFileName: string;
  pages: Record<number, DocumentPage>;
  isDemoData?: boolean;
}

export interface HadithSource {
  id: string;
  masterHadithId: string;
  documentId: string;
  documentTitle: string;
  sourcePage: number;
  sourceType: 'PDF Extraction' | 'Direct Scholarly Entry' | 'Library Import';
  rawExtractedArabic: string;
  rawExtractedBangla?: string;
  sanadLineage: string;
  manuscriptReference: string;
  extractedAt: string;
}

export interface HadithVersion {
  id: string;
  masterHadithId: string;
  versionNumber: number;
  summary: string;
  editorName: string;
  timestamp: string;
  arabicSnapshot: string;
  banglaSnapshot: string;
  notesSnapshot: string;
}

export interface MasterHadith {
  /** Stable canonical ID (e.g. MH-BUK-0001) that never changes across edits */
  id: string;
  code: string;
  title: string;
  banglaTitle: string;
  arabicMatn: string;
  normalizedArabicSearch?: string;
  banglaTranslation: string;
  narrator: string;
  collectionCode?: CollectionCode;
  book: string;
  bookBangla: string;
  chapter: string;
  chapterBangla: string;
  hadithNumber: string;
  volumePage: string;
  editionName?: string;
  sourceDocumentId: string;
  sourceDocumentTitle: string;
  sourcePage: number;
  verificationStatus: 'Verified' | 'Unverified';
  reviewStatus: ReviewStatus;
  publicationScope?: PublicationScope;
  workflowState?: ManualWorkflowState;
  ownerId?: string;
  tenantId?: string;
  gradeLabel: string;
  gradeBangla: string;
  bookmarked: boolean;
  hadithIndexText: string;
  accessScope: 'personal' | 'institution';
  reviewerNotes: string;
  sourceReferences: Array<{
    icon: string;
    title: string;
    description: string;
  }>;
  relatedEditions: Array<{
    title: string;
    subtitle: string;
    tag: string;
  }>;
  isDemoData?: boolean;
}

export type PackCategory =
  | 'individual'
  | 'daily_study'
  | 'weekly_lesson'
  | 'thematic'
  | 'classroom_lesson'
  | 'research_collection'
  | 'exam_prep'
  | 'memorisation_pack';

export type PackVisibility =
  | 'open_signed_in'
  | 'private_draft'
  | 'institution_shared'
  | 'class_assigned';

export interface LearningPackItem {
  masterHadithId: string;
  includedResourceTypes: ResourceTypeId[];
  order: number;
}

export interface LearningPack {
  id: string;
  masterHadithId: string;
  hadithIds?: string[];
  items?: LearningPackItem[];
  title: string;
  banglaTitle: string;
  description?: string;
  learningObjectives?: string[];
  packCategory?: PackCategory;
  visibility?: PackVisibility;
  assignedCircle?: string;
  dueDate?: string;
  arabicExcerpt: string;
  generatedCount: number;
  totalCount: number;
  featured?: boolean;
  lastStudied: string;
  ownerId?: string;
  tenantId?: string;
  createdAt?: string;
  updatedAt?: string;
  isDemoData?: boolean;
}

export interface QuizAttemptAnswer {
  questionId: string;
  chosenIndex: number;
  correctIndex: number;
  isCorrect: boolean;
}

export interface QuizAttemptRecord {
  id: string;
  userId: string;
  masterHadithId: string;
  packId?: string;
  difficulty?: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  answers: QuizAttemptAnswer[];
  completedAt: string;
}

export interface ReadingStudyNote {
  masterHadithId: string;
  bookmarked: boolean;
  personalNotes: string;
  highlights: Array<{
    id: string;
    text: string;
    note?: string;
    createdAt: string;
  }>;
  updatedAt: string;
}

export interface StudyActivityEvent {
  id: string;
  userId: string;
  eventType:
    | 'reading_session'
    | 'qa_practice'
    | 'mcq_attempt'
    | 'flashcard_review'
    | 'audio_listen'
    | 'resource_generated'
    | 'resource_reviewed';
  masterHadithId: string;
  packId?: string;
  detail: string;
  metricValue?: number;
  createdAt: string;
}

export interface AiUsageLogEntry {
  id: string;
  userId: string;
  masterHadithId: string;
  resourceTypeId: ResourceTypeId;
  modelId: string;
  promptVersion: string;
  language: GenerationLanguage;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  status: 'completed' | 'failed';
  createdAt: string;
}

export interface GenerationOptions {
  language: GenerationLanguage;
  modelTier?: AiModelTier;
  mcqCount?: number;
  mcqDifficulty?: 'beginner' | 'intermediate' | 'advanced';
  qaCount?: number;
  qaLevel?: 'basic' | 'intermediate' | 'advanced' | 'research';
  customFocus?: string;
  idempotencyKey?: string;
}

export interface ActivityItem {
  id: string;
  icon: string;
  tone: 'primary' | 'secondary' | 'tertiary' | 'neutral';
  title: string;
  detail: string;
  timestamp: string;
}

export interface InstitutionTask {
  id: string;
  hadithCode: string;
  title: string;
  assignee: string;
  role: string;
  status: 'Verified' | 'In Review' | 'Assigned';
  dueLabel: string;
}

export interface StudioSettings {
  scholarName: string;
  institutionName: string;
  defaultArabicSize: number;
  defaultBanglaSize: number;
  banglaStandard: 'Islamic Foundation Bangladesh' | 'Tauhid Publication' | 'Darussalam Bangla';
  preserveTashkeel: boolean;
  dailyGoalCards: number;
  defaultGenerationLanguage?: GenerationLanguage;
}

export type AiHealthState =
  | 'NOT_CONFIGURED'
  | 'CONFIGURED_NOT_TESTED'
  | 'CONNECTIVITY_VERIFIED'
  | 'OPERATIONAL'
  | 'DEGRADED'
  | 'RATE_LIMITED'
  | 'AUTHENTICATION_FAILED'
  | 'MODEL_UNAVAILABLE';

export type GenerationFailureCategory =
  | 'BACKEND_NOT_CONFIGURED'
  | 'AUTHENTICATION_FAILED'
  | 'QUOTA_EXCEEDED'
  | 'RATE_LIMITED'
  | 'MODEL_UNAVAILABLE'
  | 'REQUEST_TIMEOUT'
  | 'NETWORK_ERROR'
  | 'INVALID_AI_OUTPUT'
  | 'SOURCE_VALIDATION_FAILED'
  | 'PERMISSION_DENIED'
  | 'UNKNOWN_ERROR';

export interface AiHealthSnapshot {
  providerName: string;
  configurationStatus: AiHealthState;
  keyPresent: boolean;
  configuredModelId: string;
  activeModelTier: AiModelTier;
  ttsModelId: string;
  lastSuccessfulCheckAt?: string;
  lastFailedCheckAt?: string;
  lastErrorCategory?: GenerationFailureCategory;
  lastSanitisedError?: string;
  requiredAdminAction?: string;
  totalCallsLogged: number;
  failedJobsCount: number;
}

export interface GenerationJobRecord {
  id: string;
  resourceTypeId: ResourceTypeId;
  masterHadithId: string;
  userId: string;
  tenantId?: string;
  status: 'queued' | 'generating' | 'completed' | 'failed';
  failureCategory?: GenerationFailureCategory;
  sanitisedError?: string;
  retryEligible: boolean;
  attemptNumber: number;
  parentJobId?: string;
  modelId?: string;
  createdAt: string;
  lastAttemptedAt: string;
}

export interface BackendCapabilities {
  ok: boolean;
  aiConfigured: boolean;
  ocrConfigured: boolean;
  ttsConfigured?: boolean;
  firebaseConfigured?: boolean;
  activeModelTier?: AiModelTier;
  activeModelId?: string;
  ttsModelId?: string;
  aiHealthState?: AiHealthState;
  lastErrorCategory?: GenerationFailureCategory;
}

/* ------------------------------------------------------------------ */
/* STEP 4 — LEARNING PATHS, ASSESSMENTS, SPACED REPETITION, ANALYTICS */
/* ------------------------------------------------------------------ */

export type LearningPathCategory =
  | 'hadith_fundamentals'
  | 'hadith_vocabulary'
  | 'understanding_hadith'
  | 'hadith_narrators'
  | 'hadith_sciences'
  | 'fiqh_through_hadith'
  | 'selected_hadith_studies'
  | 'memorisation_revision'
  | 'teacher_created_courses'
  | 'research_oriented_learning';

export type LearningPathVisibility =
  | 'private_draft'
  | 'open_signed_in'
  | 'institution_shared';

export type LearningDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'research';

export interface LearningPath {
  id: string;
  ownerId: string;
  creatorName: string;
  tenantId?: string;
  title: string;
  banglaTitle: string;
  description: string;
  category: LearningPathCategory;
  language: GenerationLanguage;
  difficulty: LearningDifficulty;
  objectives: string[];
  visibility: LearningPathVisibility;
  status: 'draft' | 'published';
  targetCompletionDate?: string;
  packIds: string[];
  hadithIds: string[];
  isDemoData?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LearningPathModule {
  id: string;
  learningPathId: string;
  orderIndex: number;
  title: string;
  banglaTitle?: string;
  description: string;
  createdAt: string;
}

export interface LearningPathLesson {
  id: string;
  learningPathId: string;
  moduleId: string;
  orderIndex: number;
  title: string;
  banglaTitle?: string;
  masterHadithId: string;
  learningPackId?: string;
  includedResourceTypes: ResourceTypeId[];
  teacherNotes?: string;
  objectives: string[];
  assessmentId?: string;
  createdAt: string;
}

export interface LearningPathEnrolment {
  id: string;
  userId: string;
  learningPathId: string;
  tenantId?: string;
  status: 'active' | 'completed' | 'paused';
  enrolledAt: string;
  lastStudiedAt?: string;
  lastLessonId?: string;
}

export type LessonProgressStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'needs_revision'
  | 'overdue';

export interface LessonProgressRecord {
  id: string;
  userId: string;
  learningPathId: string;
  moduleId: string;
  lessonId: string;
  masterHadithId: string;
  status: LessonProgressStatus;
  openedResources: ResourceTypeId[];
  practiceCompleted: boolean;
  assessmentPassed: boolean;
  startedAt?: string;
  completedAt?: string;
  updatedAt: string;
}

/* TEACHER WORKSPACE & CLASS MANAGEMENT */
export interface InstitutionClass {
  id: string;
  tenantId: string;
  teacherId: string;
  teacherName: string;
  title: string;
  banglaTitle?: string;
  description: string;
  studyGroupType: 'class' | 'study_group';
  enrolmentPolicy: 'institution_open';
  learningPathIds: string[];
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface ClassMembership {
  id: string;
  classId: string;
  tenantId: string;
  userId: string;
  userName: string;
  role: 'student' | 'teacher';
  status: 'active' | 'removed';
  joinedAt: string;
}

export interface LearningAssignment {
  id: string;
  tenantId: string;
  classId: string;
  teacherId: string;
  title: string;
  instructions?: string;
  learningPathId?: string;
  learningPackId?: string;
  assessmentId?: string;
  availableFrom?: string;
  dueDate?: string;
  attemptLimit?: number;
  status: 'active' | 'closed';
  createdAt: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  classId: string;
  userId: string;
  userName: string;
  status: 'not_started' | 'in_progress' | 'submitted' | 'reviewed';
  assessmentAttemptId?: string;
  teacherFeedback?: string;
  reviewedBy?: string;
  submittedAt?: string;
  reviewedAt?: string;
}

/* ASSESSMENT & EXAMINATION ENGINE */
export type AssessmentType =
  | 'practice_quiz'
  | 'topic_test'
  | 'lesson_assessment'
  | 'module_examination'
  | 'final_examination'
  | 'vocabulary_test'
  | 'hadith_comprehension_test'
  | 'flashcard_revision_test';

export type QuestionType =
  | 'single_mcq'
  | 'multi_mcq'
  | 'true_false'
  | 'short_answer'
  | 'vocabulary_matching'
  | 'fill_blank'
  | 'arabic_phrase_matching'
  | 'hadith_reference_id';

export interface MatchingPair {
  id: string;
  leftPrompt: string;
  rightMatch: string;
}

export interface AssessmentQuestionPublic {
  id: string;
  assessmentId: string;
  orderIndex: number;
  questionType: QuestionType;
  promptBangla: string;
  promptArabic?: string;
  options?: string[];
  matchingPairs?: Array<{ id: string; leftPrompt: string }>;
  matchingChoices?: string[];
  marks: number;
  masterHadithId?: string;
  sourceResourceId?: string;
  sourceProvenance?: ContentProvenance;
  reviewApproved: boolean;
}

export interface AssessmentQuestionPrivate extends AssessmentQuestionPublic {
  correctIndex?: number;
  correctIndices?: number[];
  correctBoolean?: boolean;
  correctText?: string;
  acceptableAnswers?: string[];
  correctMatching?: Record<string, string>;
  modelAnswerRubric?: string;
  explanation?: string;
  sourceRef?: string;
}

export type ResultVisibilityMode =
  | 'immediate_objective'
  | 'after_teacher_review'
  | 'after_close';

export interface Assessment {
  id: string;
  tenantId?: string;
  creatorId: string;
  creatorName: string;
  title: string;
  banglaTitle?: string;
  instructions: string;
  assessmentType: AssessmentType;
  isOfficialExam: boolean;
  learningPathId?: string;
  moduleId?: string;
  lessonId?: string;
  classId?: string;
  totalMarks: number;
  passingScore: number;
  timeLimitMinutes: number;
  shuffleQuestions: boolean;
  allowedAttempts: number;
  resultVisibility: ResultVisibilityMode;
  availableFrom?: string;
  dueDate?: string;
  status: 'draft' | 'published' | 'closed';
  questionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudentAnswerInput {
  questionId: string;
  chosenIndex?: number;
  chosenIndices?: number[];
  chosenBoolean?: boolean;
  textAnswer?: string;
  matchingAnswers?: Record<string, string>;
  flaggedForReview?: boolean;
}

export interface GradedQuestionFeedback {
  questionId: string;
  questionType: QuestionType;
  marksPossible: number;
  marksAwarded: number;
  isCorrect: boolean | null;
  pendingTeacherReview: boolean;
  explanation?: string;
  teacherFeedback?: string;
  correctPreview?: string;
}

export interface AssessmentAttempt {
  id: string;
  assessmentId: string;
  userId: string;
  userName: string;
  tenantId?: string;
  attemptNumber: number;
  status: 'in_progress' | 'submitted' | 'awaiting_teacher_review' | 'graded';
  questionOrder: string[];
  draftAnswers: Record<string, StudentAnswerInput>;
  startedAt: string;
  expiresAt?: string;
  submittedAt?: string;
  objectiveScore: number;
  subjectiveScore: number;
  totalScore: number;
  totalPossible: number;
  percentage: number;
  passed: boolean;
  subjectivePendingCount: number;
  questionFeedback?: GradedQuestionFeedback[];
  teacherFeedback?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  overrides?: Array<{
    questionId: string;
    previousMarks: number;
    newMarks: number;
    reason: string;
    actorId: string;
    actorName: string;
    timestamp: string;
  }>;
}

/* SPACED REPETITION ENGINE (SM-2 INSPIRED) */
export type RecallRating = 'again' | 'hard' | 'good' | 'easy';

export interface FlashcardSchedule {
  id: string;
  userId: string;
  flashcardId: string;
  masterHadithId: string;
  learningPackId?: string;
  front: string;
  back: string;
  reference: string;
  category?: FlashcardItem['category'];
  easeFactor: number;
  intervalDays: number;
  consecutiveSuccesses: number;
  difficultyRating: RecallRating;
  reviewCount: number;
  lastReviewedAt?: string;
  nextReviewDate: string;
  suspended: boolean;
}

export interface FlashcardReviewEvent {
  id: string;
  userId: string;
  flashcardId: string;
  masterHadithId: string;
  learningPackId?: string;
  rating: RecallRating;
  previousIntervalDays: number;
  newIntervalDays: number;
  idempotencyKey: string;
  reviewedAt: string;
}

/* STEP 4 LEARNING ACTIVITY, ANALYTICS & NOTIFICATIONS */
export type LearningActivityType =
  | 'lesson_started'
  | 'lesson_completed'
  | 'hadith_studied'
  | 'resource_opened'
  | 'qa_answered'
  | 'mcq_submitted'
  | 'assessment_submitted'
  | 'flashcard_reviewed'
  | 'audio_revision_completed'
  | 'learning_pack_completed'
  | 'bookmark_created';

export interface LearningActivityRecord {
  id: string;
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
  timestamp: string;
}

export type NotificationCategory =
  | 'assignment_published'
  | 'assignment_due_soon'
  | 'assessment_available'
  | 'assessment_result_released'
  | 'revision_due'
  | 'learning_path_updated'
  | 'teacher_feedback_available';

export interface AppNotification {
  id: string;
  userId: string;
  tenantId?: string;
  category: NotificationCategory;
  title: string;
  message: string;
  targetRoute?: NavRoute;
  targetId?: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  userId: string;
  inAppEnabled: boolean;
  dueRevisionReminders: boolean;
  assignmentAlerts: boolean;
  assessmentResultAlerts: boolean;
  emailOptIn: boolean;
  emailDigestFrequency: 'never' | 'daily' | 'weekly';
  emailProviderConfigured: boolean;
  updatedAt: string;
}


