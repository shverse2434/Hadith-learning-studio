import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdvancedSearchView } from './components/AdvancedSearchView';
import { AppShell } from './components/AppShell';
import { AssessmentWorkspace } from './components/AssessmentWorkspace';
import { CentralLibraryView } from './components/CentralLibraryView';
import { DashboardView } from './components/DashboardView';
import { ImportAdminView } from './components/ImportAdminView';
import { LearningPackWorkspace } from './components/LearningPackWorkspace';
import { LearningPathsView } from './components/LearningPathsView';
import { ManualHadithEntryView } from './components/ManualHadithEntryView';
import { MasterHadithView } from './components/MasterHadithView';
import {
  AddHadithModal,
  FindHadithModal,
  MobileSearchModal,
  UploadPdfModal,
} from './components/Modals';
import { PdfReadingView } from './components/PdfReadingView';
import { ResourceGeneratorView } from './components/ResourceGeneratorView';
import { RevisionWorkspace } from './components/RevisionWorkspace';
import {
  InstitutionWorkspaceView,
  PdfLibraryView,
  ReviewQueueView,
  SettingsView,
} from './components/SecondaryViews';
import { SourceManagementView } from './components/SourceManagementView';
import { TeacherWorkspaceView } from './components/TeacherWorkspaceView';
import { useAuth } from './contexts/AuthContext';
import { INITIAL_TENANTS } from './data/collectionsCatalogue';
import {
  DEMO_ACTIVITIES,
  DEMO_INSTITUTION_TASKS,
  DEMO_USER,
  buildEmptyResourcesForHadith,
} from './data/demoData';
import {
  fetchAssessmentsApi,
  fetchBackendCapabilities,
  fetchLearningPathsApi,
  fetchNotificationsApi,
  fetchStudentAnalyticsApi,
  fetchUsageLogsApi,
  logLearningActivityApi,
  markNotificationReadApi,
  validateResourceReviewApi,
} from './services/api';
import {
  loadUserMasterHadithsFromFirestore,
  syncAiUsageLogToFirestore,
  syncAuditLogToFirestore,
  syncGeneratedResourceToFirestore,
  syncImportBatchToFirestore,
  syncLearningPackToFirestore,
  syncMasterHadithToFirestore,
  syncOccurrenceToFirestore,
  syncQuizAttemptToFirestore,
  syncResourceVersionToFirestore,
  syncSourceToFirestore,
  syncStudyActivityToFirestore,
} from './services/firestoreSync';
import {
  EMPTY_USER_STORE,
  PersistedUserStore,
  clearUserStore,
  getInitialResourcesMap,
  getInitialSettings,
  loadUserStore,
  mergeDocumentsWithDemo,
  mergeHadithsWithDemo,
  mergeOccurrencesWithInitial,
  mergePacksWithDemo,
  mergeRelationshipsWithInitial,
  mergeSourceRecordsWithInitial,
  mergeSourcesWithDemo,
  mergeVersionsWithDemo,
  saveUserStore,
} from './services/storage';
import {
  ActivityItem,
  AiUsageLogEntry,
  AppNotification,
  Assessment,
  AuditLogEvent,
  BackendCapabilities,
  CollectionCode,
  Document,
  ExtractionCandidate,
  FlashcardItem,
  GeneratedResource,
  HadithOccurrence,
  HadithRelationship,
  HadithSource,
  HadithVersion,
  ImportBatch,
  InstitutionTask,
  LearningPack,
  LearningPath,
  MasterHadith,
  NavRoute,
  QaItem,
  QuizAttemptRecord,
  ReadingStudyNote,
  ResourceStatus,
  ResourceTypeId,
  ResourceVersionSnapshot,
  SourceRecord,
  StudioSettings,
  StudyActivityEvent,
} from './types';

export default function App() {
  const { firebaseUser, isSignedIn, isAdmin, isReviewer, saasRole, getIdToken } = useAuth();
  const [userStore, setUserStore] = useState<PersistedUserStore>(() => loadUserStore());
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');
  const [searchCollectionSeed, setSearchCollectionSeed] = useState<
    CollectionCode | undefined
  >(undefined);
  const [capabilities, setCapabilities] = useState<BackendCapabilities>({
    ok: true,
    aiConfigured: false,
    ocrConfigured: false,
    ttsConfigured: false,
    firebaseConfigured: true,
    activeModelTier: 'flash',
    activeModelId: 'gemini-4-hydrogen',
  });
  const [idToken, setIdToken] = useState<string | null>(null);
  const [serverUsageLogs, setServerUsageLogs] = useState<AiUsageLogEntry[]>([]);
  const [learningPaths, setLearningPaths] = useState<LearningPath[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [studentAnalytics, setStudentAnalytics] = useState<{
    enrolledPathsCount: number;
    lessonsStartedCount: number;
    lessonsCompletedCount: number;
    assessmentsAttemptedCount: number;
    averageAssessmentPercentage: number | null;
    flashcardsTrackedCount: number;
    flashcardsDueCount: number;
    flashcardRetentionPercent: number | null;
    activeStudyDaysCount: number;
  } | undefined>(undefined);
  const [navPathId, setNavPathId] = useState<string | null>(null);
  const [navAssessmentId, setNavAssessmentId] = useState<string | null>(null);

  const [activities, setActivities] = useState<ActivityItem[]>(DEMO_ACTIVITIES);
  const [institutionTasks, setInstitutionTasks] = useState<InstitutionTask[]>(
    DEMO_INSTITUTION_TASKS
  );

  const isTeacherOrAdmin =
    isAdmin || saasRole === 'teacher' || saasRole === 'institution_admin';

  const hadiths = useMemo(() => mergeHadithsWithDemo(userStore), [userStore]);
  const documents = useMemo(() => mergeDocumentsWithDemo(userStore), [userStore]);
  const sources = useMemo(() => mergeSourcesWithDemo(userStore), [userStore]);
  const versions = useMemo(() => mergeVersionsWithDemo(userStore), [userStore]);
  const sourceRecords = useMemo(
    () => mergeSourceRecordsWithInitial(userStore),
    [userStore]
  );
  const occurrences = useMemo(
    () => mergeOccurrencesWithInitial(userStore),
    [userStore]
  );
  const relationships = useMemo(
    () => mergeRelationshipsWithInitial(userStore),
    [userStore]
  );
  const resourcesByHadith = useMemo(
    () => getInitialResourcesMap(userStore),
    [userStore]
  );
  const packs = useMemo(
    () => mergePacksWithDemo(userStore, resourcesByHadith),
    [userStore, resourcesByHadith]
  );
  const settings = useMemo(() => getInitialSettings(userStore), [userStore]);

  const activeUser = useMemo(
    () => ({
      ...DEMO_USER,
      id: firebaseUser?.uid || DEMO_USER.id,
      name: firebaseUser?.displayName || settings.scholarName,
      email: firebaseUser?.email || DEMO_USER.email,
      emailVerified: firebaseUser?.emailVerified ?? DEMO_USER.emailVerified,
      saasRole,
      institution:
        INITIAL_TENANTS.find((t) => t.id === userStore.activeTenantId)?.name ||
        settings.institutionName,
    }),
    [
      firebaseUser,
      saasRole,
      settings.scholarName,
      settings.institutionName,
      userStore.activeTenantId,
    ]
  );

  const [activeHadithId, setActiveHadithId] = useState<string>(
    hadiths[0]?.id ?? 'MH-BUK-0001'
  );
  const [activeDocumentId, setActiveDocumentId] = useState<string>(
    documents[0]?.id ?? 'pdf-bukhari-wahy'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [showAddHadithModal, setShowAddHadithModal] = useState(false);
  const [showUploadPdfModal, setShowUploadPdfModal] = useState(false);
  const [showFindHadithModal, setShowFindHadithModal] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Genuine user-derived study analytics (0 when no study activity exists yet)
  const { streakDays, revisionPercent, practicedCardsCount } = useMemo(() => {
    const daySet = new Set<string>();
    for (const ev of userStore.studyActivities) {
      daySet.add(ev.createdAt.slice(0, 10));
    }
    for (const qa of userStore.quizAttempts) {
      daySet.add(qa.completedAt.slice(0, 10));
    }

    const allCards = Object.values(resourcesByHadith)
      .flat()
      .filter((r) => r.resourceTypeId === 'flashcards')
      .flatMap((r) => r.flashcardItems ?? []);
    const reviewedCards = allCards.filter((c) => (c.reviewCount ?? 0) > 0);
    const masteredReviewed = reviewedCards.filter((c) => c.mastered).length;

    let computedPct = 0;
    if (userStore.quizAttempts.length > 0 && reviewedCards.length > 0) {
      const quizAvg =
        userStore.quizAttempts.reduce((acc, a) => acc + a.percentage, 0) /
        userStore.quizAttempts.length;
      const cardPct = (masteredReviewed / reviewedCards.length) * 100;
      computedPct = Math.round((quizAvg + cardPct) / 2);
    } else if (userStore.quizAttempts.length > 0) {
      computedPct = Math.round(
        userStore.quizAttempts.reduce((acc, a) => acc + a.percentage, 0) /
          userStore.quizAttempts.length
      );
    } else if (reviewedCards.length > 0) {
      computedPct = Math.round((masteredReviewed / reviewedCards.length) * 100);
    }

    return {
      streakDays: daySet.size,
      revisionPercent: computedPct,
      practicedCardsCount: reviewedCards.length,
    };
  }, [userStore.studyActivities, userStore.quizAttempts, resourcesByHadith]);

  const mergedUsageLogs = useMemo(() => {
    const map = new Map<string, AiUsageLogEntry>();
    for (const l of serverUsageLogs) map.set(l.id, l);
    for (const l of userStore.aiUsageLogs) map.set(l.id, l);
    return Array.from(map.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }, [serverUsageLogs, userStore.aiUsageLogs]);

  const refreshCapabilities = useCallback(() => {
    fetchBackendCapabilities().then(setCapabilities);
  }, []);

  const refreshStep4Summary = useCallback(async () => {
    const [lpRes, assessRes, analyticsRes, notifRes] = await Promise.all([
      fetchLearningPathsApi(idToken, userStore.activeTenantId),
      fetchAssessmentsApi(idToken, userStore.activeTenantId),
      fetchStudentAnalyticsApi(idToken),
      fetchNotificationsApi(idToken),
    ]);
    setLearningPaths(lpRes.paths);
    setAssessments(assessRes.assessments);
    setStudentAnalytics(analyticsRes);
    setNotifications(notifRes);
  }, [idToken, userStore.activeTenantId]);

  useEffect(() => {
    refreshCapabilities();
  }, [refreshCapabilities]);

  useEffect(() => {
    let active = true;
    if (!firebaseUser) {
      setIdToken(null);
      return;
    }
    getIdToken().then((tok) => {
      if (active) setIdToken(tok);
    });
    return () => {
      active = false;
    };
  }, [firebaseUser, getIdToken]);

  useEffect(() => {
    fetchUsageLogsApi(idToken).then((logs) => {
      if (logs.length > 0) setServerUsageLogs(logs);
    });
    void refreshStep4Summary();
  }, [idToken, refreshStep4Summary]);

  useEffect(() => {
    saveUserStore(userStore);
  }, [userStore]);

  // Load user's saved Master Hadiths from Firestore when signed in
  useEffect(() => {
    if (!firebaseUser?.uid) return;
    loadUserMasterHadithsFromFirestore(firebaseUser.uid).then((cloudItems) => {
      if (cloudItems.length === 0) return;
      setUserStore((prev) => {
        const existingIds = new Set(prev.userHadiths.map((h) => h.id));
        const additions: MasterHadith[] = cloudItems
          .filter((c) => c.id && !existingIds.has(c.id))
          .map((c) => ({
            id: c.id!,
            code: c.code || c.id!,
            title: c.title || 'Synced Master Hadith',
            banglaTitle: c.banglaTitle || '',
            arabicMatn: c.arabicMatn || '',
            normalizedArabicSearch: c.normalizedArabicSearch,
            banglaTranslation: c.banglaTranslation || '',
            narrator: 'Synced Record',
            collectionCode: c.collectionCode,
            book: c.book || 'Personal Workspace',
            bookBangla: c.book || '',
            chapter: c.chapter || 'General',
            chapterBangla: '',
            hadithNumber: c.hadithNumber || 'N/A',
            volumePage: 'Cloud Record',
            sourceDocumentId: '',
            sourceDocumentTitle: 'Cloud Firestore Sync',
            sourcePage: 1,
            verificationStatus: c.verificationStatus || 'Unverified',
            reviewStatus: c.verificationStatus === 'Verified' ? 'verified' : 'draft',
            publicationScope: c.publicationScope || 'personal_private',
            workflowState: c.workflowState || 'personal_draft',
            ownerId: c.ownerId,
            gradeLabel: 'Pending Review',
            gradeBangla: 'পর্যালোচনা অপেক্ষমাণ',
            bookmarked: true,
            hadithIndexText: 'Synced Hadith',
            accessScope: 'personal',
            reviewerNotes: '',
            sourceReferences: [],
            relatedEditions: [],
            isDemoData: false,
          }));
        if (additions.length === 0) return prev;
        return { ...prev, userHadiths: [...additions, ...prev.userHadiths] };
      });
    });
  }, [firebaseUser?.uid]);

  const notify = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  };

  const pushActivity = (
    icon: string,
    tone: ActivityItem['tone'],
    title: string,
    detail: string
  ) => {
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        icon,
        tone,
        title,
        detail,
        timestamp: 'Just now',
      },
      ...prev,
    ]);
  };

  const appendAuditEvent = (
    action: string,
    targetType: string,
    targetId: string,
    detail: string
  ) => {
    const ev: AuditLogEvent = {
      id: `audit-${Date.now()}`,
      actorId: activeUser.id,
      actorName: activeUser.name,
      action,
      targetType,
      targetId,
      detail,
      createdAt: new Date().toISOString(),
    };
    setUserStore((prev) => ({
      ...prev,
      auditLogs: [ev, ...prev.auditLogs],
    }));
    if (isSignedIn && firebaseUser?.uid) {
      void syncAuditLogToFirestore(ev, firebaseUser.uid);
    }
  };

  const handleLogStudyActivity = (
    ev: Omit<StudyActivityEvent, 'id' | 'userId' | 'createdAt'>
  ) => {
    const record: StudyActivityEvent = {
      id: `study-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: activeUser.id,
      createdAt: new Date().toISOString(),
      ...ev,
    };
    setUserStore((prev) => ({
      ...prev,
      studyActivities: [record, ...prev.studyActivities],
    }));
    if (isSignedIn && firebaseUser?.uid) {
      void syncStudyActivityToFirestore(record, firebaseUser.uid);
    }
    const activityTypeMap: Record<StudyActivityEvent['eventType'], import('./types').LearningActivityType> = {
      reading_session: 'hadith_studied',
      qa_practice: 'qa_answered',
      mcq_attempt: 'mcq_submitted',
      flashcard_review: 'flashcard_reviewed',
      audio_listen: 'audio_revision_completed',
      resource_generated: 'resource_opened',
      resource_reviewed: 'resource_opened',
    };
    void logLearningActivityApi(
      {
        activityType: activityTypeMap[ev.eventType],
        masterHadithId: ev.masterHadithId,
        detail: ev.detail,
        metricValue: ev.metricValue,
        tenantId: userStore.activeTenantId,
      },
      idToken
    ).then(() => {
      void refreshStep4Summary();
    });
  };

  const activeHadith = hadiths.find((h) => h.id === activeHadithId) ?? hadiths[0];
  const activeDocument =
    documents.find((d) => d.id === activeDocumentId) ?? documents[0];
  const activeHadithResources =
    resourcesByHadith[activeHadith.id] ??
    buildEmptyResourcesForHadith(activeHadith.id);

  const awaitingReviewCount =
    Object.values(resourcesByHadith)
      .flat()
      .filter((r) => r.status === 'needs_review').length +
    hadiths.filter(
      (h) => h.verificationStatus === 'Unverified' || h.reviewStatus === 'pending_review'
    ).length;

  const navigate = (route: NavRoute) => {
    setActiveRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const ensurePackForHadith = (
    store: PersistedUserStore,
    hadith: MasterHadith
  ): LearningPack[] => {
    const exists =
      store.userPacks.some((p) => p.masterHadithId === hadith.id) ||
      hadith.id === 'MH-BUK-0001' ||
      hadith.id === 'MH-BUK-0002' ||
      hadith.id === 'MH-TIR-2616';
    if (exists) return store.userPacks;
    return [
      {
        id: `pack-${hadith.id}`,
        masterHadithId: hadith.id,
        hadithIds: [hadith.id],
        packCategory: 'individual',
        visibility: 'open_signed_in',
        title: hadith.title,
        banglaTitle: hadith.banglaTitle,
        arabicExcerpt: hadith.arabicMatn,
        generatedCount: 0,
        totalCount: 10,
        lastStudied: 'Just now',
        isDemoData: false,
      },
      ...store.userPacks,
    ];
  };

  const handleSaveNewHadith = (payload: {
    hadith: MasterHadith;
    source: HadithSource;
    version: HadithVersion;
  }) => {
    setUserStore((prev) => ({
      ...prev,
      userHadiths: [payload.hadith, ...prev.userHadiths],
      userSources: [payload.source, ...prev.userSources],
      userVersions: [payload.version, ...prev.userVersions],
      resourcesByHadith: {
        ...prev.resourcesByHadith,
        [payload.hadith.id]: buildEmptyResourcesForHadith(payload.hadith.id),
      },
      userPacks: ensurePackForHadith(prev, payload.hadith),
    }));
    if (isSignedIn && firebaseUser?.uid) {
      void syncMasterHadithToFirestore(payload.hadith, firebaseUser.uid);
    }
    appendAuditEvent(
      'CREATE_MASTER_HADITH',
      'masterHadith',
      payload.hadith.id,
      `Created ${payload.hadith.title} (${payload.hadith.workflowState || 'draft'})`
    );
    setActiveHadithId(payload.hadith.id);
    pushActivity(
      'edit_document',
      'secondary',
      'Created Master Hadith',
      `${payload.hadith.id} — ${payload.hadith.title}`
    );
    navigate('master-hadith');
    notify(`Saved canonical Master Hadith ${payload.hadith.id}.`);
  };

  const handleImportDocument = (doc: Document) => {
    setUserStore((prev) => ({
      ...prev,
      userDocuments: [doc, ...prev.userDocuments],
    }));
    setActiveDocumentId(doc.id);
    pushActivity('upload_file', 'primary', 'Uploaded PDF manuscript', doc.title);
    navigate('reading-workspace');
    notify(`Opened ${doc.title} in PDF Reading Workspace.`);
  };

  const handleUpdateDocumentPage = (docId: string, pageNumber: number) => {
    setUserStore((prev) => ({
      ...prev,
      documentPageState: {
        ...prev.documentPageState,
        [docId]: pageNumber,
      },
    }));
  };

  const handleUpdateCandidate = (
    docId: string,
    pageNumber: number,
    candidate: ExtractionCandidate
  ) => {
    setUserStore((prev) => {
      const updateDocList = (list: Document[]) =>
        list.map((d) => {
          if (d.id !== docId) return d;
          const page = d.pages[pageNumber];
          if (!page) return d;
          return {
            ...d,
            pages: {
              ...d.pages,
              [pageNumber]: {
                ...page,
                candidates: page.candidates.map((c) =>
                  c.id === candidate.id ? candidate : c
                ),
              },
            },
          };
        });

      const inUser = prev.userDocuments.some((d) => d.id === docId);
      if (inUser) {
        return { ...prev, userDocuments: updateDocList(prev.userDocuments) };
      }
      const demoDoc = documents.find((d) => d.id === docId);
      if (!demoDoc) return prev;
      const cloned = updateDocList([demoDoc])[0];
      return { ...prev, userDocuments: [cloned, ...prev.userDocuments] };
    });
  };

  const handlePromoteCandidateToMasterHadith = (payload: {
    hadith: MasterHadith;
    source: HadithSource;
    version: HadithVersion;
    docId: string;
    pageNumber: number;
    candidateId: string;
  }) => {
    setUserStore((prev) => {
      const updatedDocs = prev.userDocuments.map((d) => {
        if (d.id !== payload.docId) return d;
        const page = d.pages[payload.pageNumber];
        if (!page) return d;
        return {
          ...d,
          pages: {
            ...d.pages,
            [payload.pageNumber]: {
              ...page,
              candidates: page.candidates.map((c) =>
                c.id === payload.candidateId
                  ? {
                      ...c,
                      extractionStatus: 'linked_to_master' as const,
                      linkedMasterHadithId: payload.hadith.id,
                    }
                  : c
              ),
            },
          },
        };
      });

      return {
        ...prev,
        userDocuments: updatedDocs,
        userHadiths: [payload.hadith, ...prev.userHadiths],
        userSources: [payload.source, ...prev.userSources],
        userVersions: [payload.version, ...prev.userVersions],
        resourcesByHadith: {
          ...prev.resourcesByHadith,
          [payload.hadith.id]: buildEmptyResourcesForHadith(payload.hadith.id),
        },
        userPacks: ensurePackForHadith(prev, payload.hadith),
      };
    });
    if (isSignedIn && firebaseUser?.uid) {
      void syncMasterHadithToFirestore(payload.hadith, firebaseUser.uid);
    }
    setActiveHadithId(payload.hadith.id);
    pushActivity(
      'auto_stories',
      'secondary',
      'Linked Extraction to Master Hadith',
      `${payload.hadith.id} from p. ${payload.pageNumber}`
    );
    navigate('master-hadith');
    notify(`Created Master Hadith ${payload.hadith.id} linked to PDF page ${payload.pageNumber}.`);
  };

  const handleSaveHadithEdit = (
    updated: MasterHadith,
    newVersion: HadithVersion
  ) => {
    setUserStore((prev) => {
      const isUserCreated = prev.userHadiths.some((h) => h.id === updated.id);
      return {
        ...prev,
        userHadiths: isUserCreated
          ? prev.userHadiths.map((h) => (h.id === updated.id ? updated : h))
          : prev.userHadiths,
        hadithOverrides: isUserCreated
          ? prev.hadithOverrides
          : {
              ...prev.hadithOverrides,
              [updated.id]: {
                arabicMatn: updated.arabicMatn,
                banglaTranslation: updated.banglaTranslation,
                book: updated.book,
                chapter: updated.chapter,
                hadithNumber: updated.hadithNumber,
                volumePage: updated.volumePage,
                narrator: updated.narrator,
                gradeLabel: updated.gradeLabel,
                verificationStatus: updated.verificationStatus,
                reviewStatus: updated.reviewStatus,
                reviewerNotes: updated.reviewerNotes,
                bookmarked: updated.bookmarked,
              },
            },
        userVersions: [newVersion, ...prev.userVersions],
      };
    });
  };

  const handleToggleBookmark = (hadithId: string) => {
    const target = hadiths.find((h) => h.id === hadithId);
    if (!target) return;
    setUserStore((prev) => {
      const isUserCreated = prev.userHadiths.some((h) => h.id === hadithId);
      if (isUserCreated) {
        return {
          ...prev,
          userHadiths: prev.userHadiths.map((h) =>
            h.id === hadithId ? { ...h, bookmarked: !h.bookmarked } : h
          ),
        };
      }
      return {
        ...prev,
        hadithOverrides: {
          ...prev.hadithOverrides,
          [hadithId]: {
            ...(prev.hadithOverrides[hadithId] ?? {}),
            bookmarked: !target.bookmarked,
          },
        },
      };
    });
  };

  const handleUpdateResources = (
    hadithId: string,
    next: GeneratedResource[]
  ) => {
    const targetHadith = hadiths.find((h) => h.id === hadithId);
    setUserStore((prev) => ({
      ...prev,
      resourcesByHadith: {
        ...prev.resourcesByHadith,
        [hadithId]: next,
      },
      userPacks: targetHadith ? ensurePackForHadith(prev, targetHadith) : prev.userPacks,
    }));
    if (isSignedIn && firebaseUser?.uid) {
      for (const r of next) {
        if (r.status === 'generated' || r.status === 'approved' || r.status === 'needs_review') {
          void syncGeneratedResourceToFirestore(r, firebaseUser.uid);
        }
      }
    }
  };

  const handleAppendResourceVersions = (snaps: ResourceVersionSnapshot[]) => {
    setUserStore((prev) => ({
      ...prev,
      resourceVersions: [...snaps, ...prev.resourceVersions],
    }));
    if (isSignedIn && firebaseUser?.uid) {
      for (const s of snaps) {
        void syncResourceVersionToFirestore(s, firebaseUser.uid);
      }
    }
  };

  const handleAppendUsageLogs = (logs: AiUsageLogEntry[]) => {
    setUserStore((prev) => ({
      ...prev,
      aiUsageLogs: [...logs, ...prev.aiUsageLogs],
    }));
    if (isSignedIn && firebaseUser?.uid) {
      for (const l of logs) {
        void syncAiUsageLogToFirestore(l, firebaseUser.uid);
      }
    }
  };

  const handleSavePack = (pack: LearningPack) => {
    setUserStore((prev) => ({
      ...prev,
      userPacks: [pack, ...prev.userPacks.filter((p) => p.id !== pack.id)],
    }));
    if (isSignedIn && firebaseUser?.uid) {
      void syncLearningPackToFirestore(pack, firebaseUser.uid);
    }
    appendAuditEvent('SAVE_LEARNING_PACK', 'learningPack', pack.id, pack.title);
  };

  const handleRecordQuizAttempt = (attempt: QuizAttemptRecord) => {
    setUserStore((prev) => ({
      ...prev,
      quizAttempts: [attempt, ...prev.quizAttempts],
    }));
    if (isSignedIn && firebaseUser?.uid) {
      void syncQuizAttemptToFirestore(attempt, firebaseUser.uid);
    }
    handleLogStudyActivity({
      eventType: 'mcq_attempt',
      masterHadithId: attempt.masterHadithId,
      detail: `Scored ${attempt.score}/${attempt.totalQuestions} (${attempt.percentage}%)`,
      metricValue: attempt.percentage,
    });
    pushActivity(
      'checklist',
      'neutral',
      'Completed MCQ Quiz',
      `${attempt.masterHadithId} · ${attempt.score}/${attempt.totalQuestions} (${attempt.percentage}%)`
    );
  };

  const handleUpdateFlashcards = (hadithId: string, items: FlashcardItem[]) => {
    const list = resourcesByHadith[hadithId] ?? buildEmptyResourcesForHadith(hadithId);
    handleUpdateResources(
      hadithId,
      list.map((r) =>
        r.resourceTypeId === 'flashcards'
          ? { ...r, flashcardItems: items, updatedAt: new Date().toISOString() }
          : r
      )
    );
  };

  const handleUpdateQaItems = (hadithId: string, items: QaItem[]) => {
    const list = resourcesByHadith[hadithId] ?? buildEmptyResourcesForHadith(hadithId);
    handleUpdateResources(
      hadithId,
      list.map((r) =>
        r.resourceTypeId === 'qa-bank'
          ? { ...r, qaItems: items, updatedAt: new Date().toISOString() }
          : r
      )
    );
  };

  const handleSaveReadingNote = (note: ReadingStudyNote) => {
    setUserStore((prev) => ({
      ...prev,
      readingNotes: {
        ...prev.readingNotes,
        [note.masterHadithId]: note,
      },
    }));
  };

  const handleTransitionResourceInQueue = async (
    hadithId: string,
    resourceTypeId: ResourceTypeId,
    nextStatus: ResourceStatus,
    reviewNotes?: string
  ) => {
    try {
      await validateResourceReviewApi(
        {
          masterHadithId: hadithId,
          resourceTypeId,
          nextStatus,
          reviewNotes,
          scope: idToken ? 'institutional' : 'personal',
        },
        idToken
      );
    } catch (err) {
      if (idToken) {
        notify(
          err instanceof Error
            ? err.message
            : 'Insufficient permissions for institutional review action.'
        );
        return;
      }
    }
    const list = resourcesByHadith[hadithId] ?? buildEmptyResourcesForHadith(hadithId);
    handleUpdateResources(
      hadithId,
      list.map((r) =>
        r.resourceTypeId === resourceTypeId
          ? {
              ...r,
              status: nextStatus,
              provenance: nextStatus === 'approved' ? 'reviewer_approved' : r.provenance,
              reviewerName: activeUser.name,
              reviewNotes: reviewNotes || r.reviewNotes,
              updatedAt: new Date().toISOString(),
            }
          : r
      )
    );
    handleLogStudyActivity({
      eventType: 'resource_reviewed',
      masterHadithId: hadithId,
      detail: `${resourceTypeId} set to ${nextStatus}`,
    });
    notify(`Updated ${resourceTypeId} status to ${nextStatus.replace('_', ' ')}.`);
  };

  const handleAddSourceRecord = (src: SourceRecord) => {
    setUserStore((prev) => ({
      ...prev,
      userSourceRecords: [src, ...prev.userSourceRecords],
    }));
    if (isSignedIn && firebaseUser?.uid) {
      void syncSourceToFirestore(src, firebaseUser.uid);
    }
    appendAuditEvent('REGISTER_SOURCE', 'source', src.id, src.sourceTitle);
  };

  const handleToggleVerifySource = (sourceId: string) => {
    const existing = sourceRecords.find((s) => s.id === sourceId);
    if (!existing) return;
    const nextStatus =
      existing.verificationStatus === 'Verified' ? 'Unverified' : 'Verified';
    const updated: SourceRecord = {
      ...existing,
      verificationStatus: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    setUserStore((prev) => ({
      ...prev,
      userSourceRecords: [
        updated,
        ...prev.userSourceRecords.filter((s) => s.id !== sourceId),
      ],
    }));
    appendAuditEvent('TOGGLE_SOURCE_VERIFY', 'source', sourceId, `Set to ${nextStatus}`);
    notify(`Source marked ${nextStatus}.`);
  };

  const handleArchiveSource = (sourceId: string) => {
    const existing = sourceRecords.find((s) => s.id === sourceId);
    if (!existing) return;
    const updated: SourceRecord = {
      ...existing,
      archived: !existing.archived,
      updatedAt: new Date().toISOString(),
    };
    setUserStore((prev) => ({
      ...prev,
      userSourceRecords: [
        updated,
        ...prev.userSourceRecords.filter((s) => s.id !== sourceId),
      ],
    }));
    notify(updated.archived ? 'Source archived.' : 'Source restored.');
  };

  const handleAddRelationship = (rel: HadithRelationship) => {
    setUserStore((prev) => ({
      ...prev,
      userRelationships: [rel, ...prev.userRelationships],
    }));
    appendAuditEvent(
      'LINK_HADITH_RELATIONSHIP',
      'hadithRelationship',
      rel.id,
      `${rel.sourceHadithId} ↔ ${rel.targetHadithId} (${rel.relationshipType})`
    );
    notify('Linked parallel/variant narration relationship (records kept distinct).');
  };

  const handleImportCompleted = (payload: {
    batch: ImportBatch;
    importedHadiths: MasterHadith[];
    createdOccurrences: HadithOccurrence[];
  }) => {
    setUserStore((prev) => ({
      ...prev,
      userHadiths: [...payload.importedHadiths, ...prev.userHadiths],
      userOccurrences: [...payload.createdOccurrences, ...prev.userOccurrences],
      importBatches: [payload.batch, ...prev.importBatches],
    }));
    if (isSignedIn && firebaseUser?.uid) {
      void syncImportBatchToFirestore(payload.batch, firebaseUser.uid);
      for (const h of payload.importedHadiths) {
        void syncMasterHadithToFirestore(h, firebaseUser.uid);
      }
      for (const o of payload.createdOccurrences) {
        void syncOccurrenceToFirestore(o, firebaseUser.uid);
      }
    }
    appendAuditEvent(
      'BATCH_IMPORT_EXECUTED',
      'collectionImport',
      payload.batch.id,
      `${payload.batch.collectionCode}: imported ${payload.batch.importedCount}, skipped ${payload.batch.skippedDuplicates}`
    );
  };

  const handleUpdateSettings = (next: StudioSettings) => {
    setUserStore((prev) => ({ ...prev, settings: next }));
    notify('Studio preferences saved.');
  };

  const handleResetWorkspace = () => {
    clearUserStore();
    setUserStore(EMPTY_USER_STORE);
    setActiveHadithId('MH-BUK-0001');
    setActiveDocumentId('pdf-bukhari-wahy');
    notify('Cleared local user edits; demonstration fixtures restored.');
  };

  return (
    <AppShell
      activeRoute={activeRoute}
      onNavigate={navigate}
      user={activeUser}
      tenants={INITIAL_TENANTS}
      activeTenantId={userStore.activeTenantId}
      onChangeTenant={(tenantId) => {
        setUserStore((prev) => ({ ...prev, activeTenantId: tenantId }));
        notify('Switched active workspace tenant.');
      }}
      awaitingReviewCount={awaitingReviewCount}
      notifications={notifications}
      onMarkNotificationRead={(id) => {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, read: true } : n))
        );
        void markNotificationReadApi(id, idToken);
      }}
      capabilities={capabilities}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      hadiths={hadiths}
      documents={documents}
      packs={packs}
      onSelectHadith={(id) => {
        setActiveHadithId(id);
        navigate('master-hadith');
      }}
      onSelectDocument={(id) => {
        setActiveDocumentId(id);
        navigate('reading-workspace');
      }}
      onSelectPack={(hadithId) => {
        setActiveHadithId(hadithId);
        navigate('generate-resources');
      }}
      searchInputRef={searchInputRef}
      onOpenMobileSearch={() => setShowMobileSearch(true)}
    >
      {activeRoute === 'dashboard' && (
        <DashboardView
          user={activeUser}
          streakDays={streakDays}
          revisionPercent={revisionPercent}
          quizAttemptsCount={userStore.quizAttempts.length}
          practicedCardsCount={practicedCardsCount}
          studentAnalytics={studentAnalytics}
          learningPaths={learningPaths}
          hadiths={hadiths}
          documents={documents}
          activeHadith={activeHadith}
          activeDocument={activeDocument}
          packs={packs}
          awaitingReviewCount={awaitingReviewCount}
          activities={activities}
          onNavigate={navigate}
          onOpenLearningPath={(pathId) => {
            setNavPathId(pathId);
            navigate('learning-paths');
          }}
          onOpenUploadModal={() => setShowUploadPdfModal(true)}
          onOpenFindHadithModal={() => navigate('hadith-library')}
          onOpenAddHadithModal={() => navigate('manual-entry')}
          onResumeHadith={(id) => {
            setActiveHadithId(id);
            navigate('master-hadith');
          }}
          onResumeDocument={(id) => {
            setActiveDocumentId(id);
            navigate('reading-workspace');
          }}
          onOpenPack={(hadithId) => {
            setActiveHadithId(hadithId);
            navigate('generate-resources');
          }}
        />
      )}

      {activeRoute === 'learning-paths' && (
        <LearningPathsView
          hadiths={hadiths}
          packs={packs}
          resourcesByHadith={resourcesByHadith}
          assessments={assessments}
          activeTenantId={userStore.activeTenantId}
          userId={activeUser.id}
          isSignedIn={isSignedIn}
          idToken={idToken}
          initialPathId={navPathId}
          onOpenMasterHadith={(hadithId) => {
            setActiveHadithId(hadithId);
            navigate('master-hadith');
          }}
          onOpenAssessment={(assessId) => {
            setNavAssessmentId(assessId);
            navigate('assessments');
          }}
          onOpenGenerator={(hadithId) => {
            setActiveHadithId(hadithId);
            navigate('generate-resources');
          }}
          onActivityRecorded={() => void refreshStep4Summary()}
          onNotify={notify}
        />
      )}

      {activeRoute === 'assessments' && (
        <AssessmentWorkspace
          hadiths={hadiths}
          resourcesByHadith={resourcesByHadith}
          activeTenantId={userStore.activeTenantId}
          isSignedIn={isSignedIn}
          isTeacherOrAdmin={isTeacherOrAdmin}
          idToken={idToken}
          initialAssessmentId={navAssessmentId}
          onActivityRecorded={() => void refreshStep4Summary()}
          onNotify={notify}
        />
      )}

      {activeRoute === 'teacher-workspace' && (
        <TeacherWorkspaceView
          activeTenantId={userStore.activeTenantId}
          tenantName={activeUser.institution}
          packs={packs}
          learningPaths={learningPaths}
          assessments={assessments}
          isSignedIn={isSignedIn}
          isTeacherOrAdmin={isTeacherOrAdmin}
          idToken={idToken}
          onOpenLearningPath={(pathId) => {
            setNavPathId(pathId);
            navigate('learning-paths');
          }}
          onOpenAssessment={(assessId) => {
            setNavAssessmentId(assessId);
            navigate('assessments');
          }}
          onNotify={notify}
        />
      )}

      {activeRoute === 'hadith-library' && (
        <CentralLibraryView
          hadiths={hadiths}
          isAdminOrReviewer={isAdmin || isReviewer}
          onSelectMasterHadith={(id) => {
            setActiveHadithId(id);
            navigate('master-hadith');
          }}
          onOpenResourceGenerator={(id) => {
            setActiveHadithId(id);
            navigate('generate-resources');
          }}
          onNavigateSearchWithCollection={(code) => {
            setSearchCollectionSeed(code);
            navigate('advanced-search');
          }}
          onNavigate={navigate}
        />
      )}

      {activeRoute === 'advanced-search' && (
        <AdvancedSearchView
          hadiths={hadiths}
          initialCollectionCode={searchCollectionSeed}
          onSelectMasterHadith={(id) => {
            setActiveHadithId(id);
            navigate('master-hadith');
          }}
          onOpenResourceGenerator={(id) => {
            setActiveHadithId(id);
            navigate('generate-resources');
          }}
        />
      )}

      {activeRoute === 'manual-entry' && (
        <ManualHadithEntryView
          existingHadiths={hadiths}
          sourcesCatalogue={sourceRecords}
          user={activeUser}
          activeTenantId={userStore.activeTenantId}
          onSaveMasterHadith={handleSaveNewHadith}
          onLinkDuplicateRelationship={(targetId) => {
            setActiveHadithId(targetId);
            navigate('master-hadith');
            notify(`Opened ${targetId} for side-by-side comparison without auto-merging.`);
          }}
          onNotify={notify}
        />
      )}

      {activeRoute === 'source-management' && (
        <SourceManagementView
          sources={sourceRecords}
          onAddSource={handleAddSourceRecord}
          onToggleVerifySource={handleToggleVerifySource}
          onArchiveSource={handleArchiveSource}
          onNotify={notify}
        />
      )}

      {activeRoute === 'import-admin' && (
        <ImportAdminView
          hadiths={hadiths}
          importBatches={userStore.importBatches}
          auditLogs={userStore.auditLogs}
          onImportCompleted={handleImportCompleted}
          onNotify={notify}
        />
      )}

      {activeRoute === 'reading-workspace' && (
        <PdfReadingView
          documents={documents}
          activeDocument={activeDocument}
          user={activeUser}
          capabilities={capabilities}
          onSelectDocument={setActiveDocumentId}
          onUpdateDocumentPage={handleUpdateDocumentPage}
          onUpdateCandidate={handleUpdateCandidate}
          onPromoteToMasterHadith={handlePromoteCandidateToMasterHadith}
          onOpenExistingMasterHadith={(hadithId) => {
            setActiveHadithId(hadithId);
            navigate('master-hadith');
          }}
          onOpenUploadModal={() => setShowUploadPdfModal(true)}
          onNotify={notify}
        />
      )}

      {activeRoute === 'master-hadith' && (
        <MasterHadithView
          hadiths={hadiths}
          activeHadith={activeHadith}
          sources={sources}
          versions={versions}
          resources={activeHadithResources}
          occurrences={occurrences}
          relationships={relationships}
          readingNote={userStore.readingNotes[activeHadith.id]}
          user={activeUser}
          defaultArabicSize={settings.defaultArabicSize}
          defaultBanglaSize={settings.defaultBanglaSize}
          banglaStandard={settings.banglaStandard}
          onSelectHadith={setActiveHadithId}
          onSaveHadithEdit={handleSaveHadithEdit}
          onSaveReadingNote={handleSaveReadingNote}
          onLogReadingSession={(hadithId) =>
            handleLogStudyActivity({
              eventType: 'reading_session',
              masterHadithId: hadithId,
              detail: `Completed reading review for ${hadithId}`,
            })
          }
          onToggleBookmark={handleToggleBookmark}
          onAddRelationship={handleAddRelationship}
          onOpenResourceGenerator={() => navigate('generate-resources')}
          onOpenPdfSource={(docId, page) => {
            const target = documents.find((d) => d.id === docId) ?? documents[0];
            setActiveDocumentId(target.id);
            handleUpdateDocumentPage(target.id, page);
            navigate('reading-workspace');
          }}
          onOpenAddModal={() => navigate('manual-entry')}
          onNotify={notify}
        />
      )}

      {activeRoute === 'generate-resources' && (
        <ResourceGeneratorView
          hadiths={hadiths}
          activeHadith={activeHadith}
          resources={activeHadithResources}
          resourceVersions={userStore.resourceVersions}
          capabilities={capabilities}
          defaultLanguage={settings.defaultGenerationLanguage || 'ar-bn'}
          isAdminOrReviewer={isAdmin || isReviewer}
          idToken={idToken}
          editorName={activeUser.name}
          userId={activeUser.id}
          onSelectHadith={setActiveHadithId}
          onUpdateResources={handleUpdateResources}
          onAppendResourceVersions={handleAppendResourceVersions}
          onAppendUsageLogs={handleAppendUsageLogs}
          onRecordGenerationActivity={(count, h) => {
            handleLogStudyActivity({
              eventType: 'resource_generated',
              masterHadithId: h.id,
              detail: `Generated ${count} resources`,
              metricValue: count,
            });
            pushActivity(
              'auto_awesome',
              'tertiary',
              `Generated ${count} Resource${count > 1 ? 's' : ''}`,
              `${h.id} · ${h.title}`
            );
          }}
          onLogAudioListen={(hadithId) =>
            handleLogStudyActivity({
              eventType: 'audio_listen',
              masterHadithId: hadithId,
              detail: `Played Audio Revision for ${hadithId}`,
            })
          }
          onOpenMasterHadith={() => navigate('master-hadith')}
          onOpenRevision={() => navigate('revision-workspace')}
          onOpenPackBuilder={() => navigate('my-learning-packs')}
          onNotify={notify}
        />
      )}

      {activeRoute === 'my-pdf-library' && (
        <PdfLibraryView
          documents={documents}
          onOpenDocument={(id) => {
            setActiveDocumentId(id);
            navigate('reading-workspace');
          }}
          onOpenUploadModal={() => setShowUploadPdfModal(true)}
        />
      )}

      {activeRoute === 'my-learning-packs' && (
        <LearningPackWorkspace
          packs={packs}
          hadiths={hadiths}
          resourcesByHadith={resourcesByHadith}
          capabilities={capabilities}
          idToken={idToken}
          userId={activeUser.id}
          activeTenantId={userStore.activeTenantId}
          onSavePack={handleSavePack}
          onOpenPackGenerator={(hadithId) => {
            setActiveHadithId(hadithId);
            navigate('generate-resources');
          }}
          onOpenMasterHadith={(hadithId) => {
            setActiveHadithId(hadithId);
            navigate('master-hadith');
          }}
          onStartRevisionForHadith={(hadithId) => {
            setActiveHadithId(hadithId);
            navigate('revision-workspace');
          }}
          onNotify={notify}
        />
      )}

      {activeRoute === 'revision-workspace' && (
        <RevisionWorkspace
          hadiths={hadiths}
          activeHadith={activeHadith}
          resources={activeHadithResources}
          quizAttempts={userStore.quizAttempts}
          capabilities={capabilities}
          idToken={idToken}
          userId={activeUser.id}
          onSelectHadith={setActiveHadithId}
          onUpdateFlashcards={handleUpdateFlashcards}
          onUpdateQaItems={handleUpdateQaItems}
          onRecordQuizAttempt={handleRecordQuizAttempt}
          onLogStudyActivity={handleLogStudyActivity}
          onOpenGenerator={() => navigate('generate-resources')}
          onNotify={notify}
        />
      )}

      {activeRoute === 'review-queue' && (
        <ReviewQueueView
          resourcesByHadith={resourcesByHadith}
          hadiths={hadiths}
          onTransitionResourceStatus={handleTransitionResourceInQueue}
          onApproveHadith={(hadithId) => {
            const target = hadiths.find((h) => h.id === hadithId);
            if (!target) return;
            handleSaveHadithEdit(
              {
                ...target,
                verificationStatus: 'Verified',
                reviewStatus: 'verified',
                workflowState: 'central_verified',
              },
              {
                id: `ver-${Date.now()}`,
                masterHadithId: hadithId,
                versionNumber:
                  versions.filter((v) => v.masterHadithId === hadithId).length + 1,
                summary: 'Approved via Scholarly Review Queue',
                editorName: activeUser.name,
                timestamp: 'Just now',
                arabicSnapshot: target.arabicMatn,
                banglaSnapshot: target.banglaTranslation,
                notesSnapshot: target.reviewerNotes,
              }
            );
            notify(`Master Hadith ${hadithId} verified.`);
          }}
        />
      )}

      {activeRoute === 'institution-workspace' && (
        <InstitutionWorkspaceView
          tasks={institutionTasks}
          institutionName={activeUser.institution}
          activeTenantId={userStore.activeTenantId}
          packs={packs}
          quizAttempts={userStore.quizAttempts}
          awaitingReviewCount={awaitingReviewCount}
          aiUsageLogs={mergedUsageLogs}
          capabilities={capabilities}
          isAdmin={isAdmin}
          isReviewer={isReviewer}
          idToken={idToken}
          onModelTierUpdated={(tier, modelId) =>
            setCapabilities((prev) => ({
              ...prev,
              activeModelTier: tier,
              activeModelId: modelId,
            }))
          }
          onCapabilitiesRefresh={refreshCapabilities}
          onToggleTaskStatus={(id) => {
            setInstitutionTasks((prev) =>
              prev.map((t) => {
                if (t.id !== id) return t;
                const nextStatus =
                  t.status === 'Assigned'
                    ? 'In Review'
                    : t.status === 'In Review'
                      ? 'Verified'
                      : 'Assigned';
                return { ...t, status: nextStatus };
              })
            );
            notify('Updated editorial task status.');
          }}
          onAddTask={(title, code, assignee) => {
            setInstitutionTasks((prev) => [
              {
                id: `inst-${Date.now()}`,
                hadithCode: code,
                title,
                assignee,
                role: 'Research Fellow',
                status: 'Assigned',
                dueLabel: 'Due This Week',
              },
              ...prev,
            ]);
            notify('Assigned new institutional task.');
          }}
          onNotify={notify}
        />
      )}

      {activeRoute === 'settings' && (
        <SettingsView
          settings={settings}
          capabilities={capabilities}
          idToken={idToken}
          userId={activeUser.id}
          onUpdateSettings={handleUpdateSettings}
          onResetWorkspace={handleResetWorkspace}
          onNotify={notify}
        />
      )}

      {/* Modals */}
      <AddHadithModal
        open={showAddHadithModal}
        user={activeUser}
        onClose={() => setShowAddHadithModal(false)}
        onSave={handleSaveNewHadith}
      />

      <UploadPdfModal
        open={showUploadPdfModal}
        user={activeUser}
        capabilities={capabilities}
        onClose={() => setShowUploadPdfModal(false)}
        onImportDocument={handleImportDocument}
      />

      <FindHadithModal
        open={showFindHadithModal}
        hadiths={hadiths}
        onClose={() => setShowFindHadithModal(false)}
        onSelectHadith={(id) => {
          setActiveHadithId(id);
          navigate('master-hadith');
        }}
        onGenerateForHadith={(id) => {
          setActiveHadithId(id);
          navigate('generate-resources');
        }}
      />

      <MobileSearchModal
        open={showMobileSearch}
        onClose={() => setShowMobileSearch(false)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        hadiths={hadiths}
        documents={documents}
        onSelectHadith={(id) => {
          setActiveHadithId(id);
          navigate('master-hadith');
        }}
        onSelectDocument={(id) => {
          setActiveDocumentId(id);
          navigate('reading-workspace');
        }}
      />

      {/* Global Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[95] bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-full shadow-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px] text-primary-fixed">
            check_circle
          </span>
          <span>{toastMsg}</span>
        </div>
      )}
    </AppShell>
  );
}
