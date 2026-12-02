import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, isFirebaseConfigured, OperationType, handleFirestoreError } from '../lib/firebase';
import { normalizeArabicForSearch } from './arabicNormalizer';
import {
  AiUsageLogEntry,
  AuditLogEvent,
  GeneratedResource,
  HadithOccurrence,
  ImportBatch,
  LearningPack,
  MasterHadith,
  QuizAttemptRecord,
  ResourceVersionSnapshot,
  SourceRecord,
  StudyActivityEvent,
} from '../types';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

export async function syncMasterHadithToFirestore(
  hadith: MasterHadith,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(hadith.id);
  const ref = doc(db, 'masterHadiths', docId);
  const path = `masterHadiths/${docId}`;

  const payload = {
    id: docId,
    code: hadith.code.slice(0, 64),
    ownerId: uid,
    tenantId: (hadith.tenantId || '').slice(0, 128),
    publicationScope: hadith.publicationScope || 'personal_private',
    workflowState: hadith.workflowState || 'personal_draft',
    title: hadith.title.slice(0, 240) || 'Master Hadith',
    banglaTitle: (hadith.banglaTitle || '').slice(0, 240),
    arabicMatn: hadith.arabicMatn.slice(0, 12000),
    normalizedArabicSearch: (
      hadith.normalizedArabicSearch || normalizeArabicForSearch(hadith.arabicMatn)
    ).slice(0, 12000),
    banglaTranslation: (hadith.banglaTranslation || '').slice(0, 12000),
    collectionCode: (hadith.collectionCode || '').slice(0, 32),
    book: (hadith.book || '').slice(0, 200),
    chapter: (hadith.chapter || '').slice(0, 240),
    hadithNumber: (hadith.hadithNumber || '').slice(0, 64),
    verificationStatus: hadith.verificationStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload, { merge: false });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, path);
    } catch {
      // Logged cleanly by handleFirestoreError
    }
  }
}

export async function syncSourceToFirestore(
  source: SourceRecord,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(source.id);
  const ref = doc(db, 'sources', docId);
  try {
    await setDoc(ref, {
      id: docId,
      ownerId: uid,
      publicationScope: 'personal_private',
      sourceTitle: source.sourceTitle.slice(0, 240),
      sourceType: source.sourceType.slice(0, 64),
      collectionCode: (source.collectionCode || '').slice(0, 32),
      licenceStatus: source.licenceStatus,
      verificationStatus: 'Unverified',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `sources/${docId}`);
    } catch {
      // Logged
    }
  }
}

export async function syncOccurrenceToFirestore(
  occurrence: HadithOccurrence,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(occurrence.id);
  const ref = doc(db, 'hadithOccurrences', docId);
  try {
    await setDoc(ref, {
      id: docId,
      hadithId: sanitizeId(occurrence.hadithId),
      ownerId: uid,
      publicationScope: 'personal_private',
      collectionCode: occurrence.collectionCode.slice(0, 32),
      editionId: (occurrence.editionId || '').slice(0, 128),
      sourceHadithNumber: occurrence.sourceHadithNumber.slice(0, 64) || '1',
      originalArabicText: occurrence.originalArabicText.slice(0, 12000),
      verificationStatus: 'Unverified',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `hadithOccurrences/${docId}`);
    } catch {
      // Logged
    }
  }
}

export async function syncImportBatchToFirestore(
  batch: ImportBatch,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(batch.id);
  try {
    await setDoc(doc(db, 'importBatches', docId), {
      id: docId,
      collectionCode: batch.collectionCode,
      providerId: batch.providerId,
      initiatedBy: uid,
      status: batch.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `importBatches/${docId}`);
    } catch {
      // Logged
    }
  }
}

export async function syncAuditLogToFirestore(
  event: AuditLogEvent,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(event.id);
  try {
    await setDoc(doc(db, 'auditLogs', docId), {
      id: docId,
      actorId: uid,
      action: event.action.slice(0, 120),
      targetType: event.targetType.slice(0, 64),
      targetId: event.targetId.slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `auditLogs/${docId}`);
    } catch {
      // Logged
    }
  }
}

export async function syncGeneratedResourceToFirestore(
  resource: GeneratedResource,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(resource.id);
  try {
    await setDoc(doc(db, 'generatedResources', docId), {
      id: docId,
      masterHadithId: sanitizeId(resource.masterHadithId),
      ownerId: uid,
      resourceTypeId: resource.resourceTypeId.slice(0, 64),
      status: resource.status,
      evidenceClassification: (resource.evidenceClassification || 'preliminary_ai_note').slice(0, 64),
      language: resource.language || 'ar-bn',
      modelId: (resource.modelId || 'gemini-4-hydrogen').slice(0, 64),
      promptVersion: (resource.promptVersion || 'step3.v1').slice(0, 32),
      versionNumber: resource.versionNumber ?? 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Master Hadith parent may exist locally only before cloud sync; ignore gracefully
  }
}

export async function syncResourceVersionToFirestore(
  snap: ResourceVersionSnapshot,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(snap.id);
  try {
    await setDoc(doc(db, 'resourceVersions', docId), {
      id: docId,
      resourceId: sanitizeId(snap.resourceId),
      masterHadithId: sanitizeId(snap.masterHadithId),
      ownerId: uid,
      resourceTypeId: snap.resourceTypeId.slice(0, 64),
      versionNumber: snap.versionNumber,
      status: snap.status,
      modelId: snap.modelId.slice(0, 64),
      promptVersion: snap.promptVersion.slice(0, 32),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Graceful sync
  }
}

export async function syncLearningPackToFirestore(
  pack: LearningPack,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(pack.id);
  try {
    await setDoc(doc(db, 'learningPacks', docId), {
      id: docId,
      ownerId: uid,
      tenantId: (pack.tenantId || '').slice(0, 128),
      title: pack.title.slice(0, 240),
      banglaTitle: (pack.banglaTitle || '').slice(0, 240),
      packCategory: pack.packCategory || 'thematic',
      visibility: pack.visibility || 'open_signed_in',
      hadithCount: Math.max(1, pack.items?.length ?? pack.hadithIds?.length ?? 1),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `learningPacks/${docId}`);
    } catch {
      // Logged
    }
  }
}

export async function syncQuizAttemptToFirestore(
  attempt: QuizAttemptRecord,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(attempt.id);
  try {
    await setDoc(doc(db, 'quizAttempts', docId), {
      id: docId,
      ownerId: uid,
      masterHadithId: sanitizeId(attempt.masterHadithId),
      score: attempt.score,
      totalQuestions: Math.max(1, attempt.totalQuestions),
      percentage: Math.min(100, Math.max(0, attempt.percentage)),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Graceful sync
  }
}

export async function syncStudyActivityToFirestore(
  event: StudyActivityEvent,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(event.id);
  try {
    await setDoc(doc(db, 'studyActivities', docId), {
      id: docId,
      ownerId: uid,
      eventType: event.eventType,
      masterHadithId: sanitizeId(event.masterHadithId),
      detail: event.detail.slice(0, 240) || 'Study session',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Graceful sync
  }
}

export async function syncAiUsageLogToFirestore(
  log: AiUsageLogEntry,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(log.id);
  try {
    await setDoc(doc(db, 'aiUsageLogs', docId), {
      id: docId,
      ownerId: uid,
      masterHadithId: sanitizeId(log.masterHadithId),
      resourceTypeId: log.resourceTypeId.slice(0, 64),
      modelId: log.modelId.slice(0, 64),
      totalTokens: Math.max(0, log.totalTokens),
      status: log.status,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Graceful sync
  }
}

export async function loadUserMasterHadithsFromFirestore(
  uid: string
): Promise<Partial<MasterHadith>[]> {
  if (!isFirebaseConfigured || !uid) return [];
  try {
    const qOwned = query(collection(db, 'masterHadiths'), where('ownerId', '==', uid));
    const snap = await getDocs(qOwned);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id),
        code: String(data.code),
        title: String(data.title),
        banglaTitle: String(data.banglaTitle || ''),
        arabicMatn: String(data.arabicMatn),
        normalizedArabicSearch: String(data.normalizedArabicSearch || ''),
        banglaTranslation: String(data.banglaTranslation || ''),
        collectionCode: data.collectionCode || undefined,
        book: String(data.book || ''),
        chapter: String(data.chapter || ''),
        hadithNumber: String(data.hadithNumber || ''),
        verificationStatus:
          data.verificationStatus === 'Verified' ? 'Verified' : 'Unverified',
        publicationScope: data.publicationScope,
        workflowState: data.workflowState,
        ownerId: String(data.ownerId),
        isDemoData: false,
      };
    });
  } catch {
    return [];
  }
}

export async function syncLearningPathToFirestore(
  pathObj: import('../types').LearningPath,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(pathObj.id);
  try {
    await setDoc(doc(db, 'learningPaths', docId), {
      id: docId,
      ownerId: uid,
      tenantId: (pathObj.tenantId || '').slice(0, 128),
      title: pathObj.title.slice(0, 240),
      banglaTitle: (pathObj.banglaTitle || '').slice(0, 240),
      category: pathObj.category,
      difficulty: pathObj.difficulty,
      visibility: pathObj.visibility,
      status: pathObj.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `learningPaths/${docId}`);
    } catch {
      // Logged
    }
  }
}

export async function syncFlashcardScheduleToFirestore(
  sched: import('../types').FlashcardSchedule,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(sched.id);
  try {
    await setDoc(doc(db, 'flashcardProgress', docId), {
      id: docId,
      userId: uid,
      flashcardId: sched.flashcardId.slice(0, 160),
      masterHadithId: sanitizeId(sched.masterHadithId),
      easeFactor: sched.easeFactor,
      intervalDays: sched.intervalDays,
      consecutiveSuccesses: sched.consecutiveSuccesses,
      reviewCount: sched.reviewCount,
      nextReviewDate: new Date(sched.nextReviewDate),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking cloud backup
  }
}

export async function syncLearningActivityToFirestore(
  act: import('../types').LearningActivityRecord,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(act.id);
  try {
    await setDoc(doc(db, 'learningActivities', docId), {
      id: docId,
      userId: uid,
      activityType: act.activityType,
      detail: act.detail.slice(0, 240),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking cloud backup
  }
}

export async function syncNotificationPrefsToFirestore(
  prefs: import('../types').NotificationPreferences,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !uid) return;
  const docId = sanitizeId(uid);
  try {
    await setDoc(doc(db, 'notificationPreferences', docId), {
      userId: uid,
      inAppEnabled: prefs.inAppEnabled,
      dueRevisionReminders: prefs.dueRevisionReminders,
      assignmentAlerts: prefs.assignmentAlerts,
      assessmentResultAlerts: prefs.assessmentResultAlerts,
      emailOptIn: prefs.emailOptIn,
      emailDigestFrequency: prefs.emailDigestFrequency,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking cloud backup
  }
}


