import {
  DEMO_DOCUMENTS,
  DEMO_HADITHS,
  DEMO_HADITH_SOURCES,
  DEMO_HADITH_VERSIONS,
  DEMO_LEARNING_PACKS,
  DEMO_RESOURCES_BUK_0001,
  INITIAL_SETTINGS,
} from '../data/demoData';
import {
  INITIAL_OCCURRENCES,
  INITIAL_RELATIONSHIPS,
  INITIAL_SOURCES,
} from '../data/collectionsCatalogue';
import {
  AiUsageLogEntry,
  AuditLogEvent,
  Document,
  GeneratedResource,
  HadithOccurrence,
  HadithRelationship,
  HadithSource,
  HadithVersion,
  ImportBatch,
  LearningPack,
  MasterHadith,
  QuizAttemptRecord,
  ReadingStudyNote,
  ResourceVersionSnapshot,
  SourceRecord,
  StudioSettings,
  StudyActivityEvent,
} from '../types';

const USER_STORAGE_KEY = 'hadith_studio_user_records_v3';

export interface PersistedUserStore {
  userHadiths: MasterHadith[];
  hadithOverrides: Record<string, Partial<MasterHadith>>;
  userSources: HadithSource[];
  userVersions: HadithVersion[];
  userDocuments: Document[];
  documentPageState: Record<string, number>;
  resourcesByHadith: Record<string, GeneratedResource[]>;
  userPacks: LearningPack[];
  // Step 2 persistent collections
  userSourceRecords: SourceRecord[];
  userOccurrences: HadithOccurrence[];
  userRelationships: HadithRelationship[];
  importBatches: ImportBatch[];
  auditLogs: AuditLogEvent[];
  // Step 3 persistent collections
  resourceVersions: ResourceVersionSnapshot[];
  quizAttempts: QuizAttemptRecord[];
  studyActivities: StudyActivityEvent[];
  readingNotes: Record<string, ReadingStudyNote>;
  aiUsageLogs: AiUsageLogEntry[];
  activeTenantId?: string;
  settings?: StudioSettings;
}

export const EMPTY_USER_STORE: PersistedUserStore = {
  userHadiths: [],
  hadithOverrides: {},
  userSources: [],
  userVersions: [],
  userDocuments: [],
  documentPageState: {},
  resourcesByHadith: {},
  userPacks: [],
  userSourceRecords: [],
  userOccurrences: [],
  userRelationships: [],
  importBatches: [],
  auditLogs: [],
  resourceVersions: [],
  quizAttempts: [],
  studyActivities: [],
  readingNotes: {},
  aiUsageLogs: [],
  activeTenantId: 'tenant-darul-hikmah',
};

export function loadUserStore(): PersistedUserStore {
  try {
    const raw =
      localStorage.getItem(USER_STORAGE_KEY) ||
      localStorage.getItem('hadith_studio_user_records_v2');
    if (!raw) return EMPTY_USER_STORE;
    const parsed = JSON.parse(raw) as Partial<PersistedUserStore>;
    return {
      userHadiths: Array.isArray(parsed.userHadiths) ? parsed.userHadiths : [],
      hadithOverrides: parsed.hadithOverrides ?? {},
      userSources: Array.isArray(parsed.userSources) ? parsed.userSources : [],
      userVersions: Array.isArray(parsed.userVersions) ? parsed.userVersions : [],
      userDocuments: Array.isArray(parsed.userDocuments) ? parsed.userDocuments : [],
      documentPageState: parsed.documentPageState ?? {},
      resourcesByHadith: parsed.resourcesByHadith ?? {},
      userPacks: Array.isArray(parsed.userPacks) ? parsed.userPacks : [],
      userSourceRecords: Array.isArray(parsed.userSourceRecords)
        ? parsed.userSourceRecords
        : [],
      userOccurrences: Array.isArray(parsed.userOccurrences) ? parsed.userOccurrences : [],
      userRelationships: Array.isArray(parsed.userRelationships)
        ? parsed.userRelationships
        : [],
      importBatches: Array.isArray(parsed.importBatches) ? parsed.importBatches : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      resourceVersions: Array.isArray(parsed.resourceVersions) ? parsed.resourceVersions : [],
      quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
      studyActivities: Array.isArray(parsed.studyActivities) ? parsed.studyActivities : [],
      readingNotes: parsed.readingNotes ?? {},
      aiUsageLogs: Array.isArray(parsed.aiUsageLogs) ? parsed.aiUsageLogs : [],
      activeTenantId: parsed.activeTenantId || 'tenant-darul-hikmah',
      settings: parsed.settings,
    };
  } catch {
    return EMPTY_USER_STORE;
  }
}

export function saveUserStore(store: PersistedUserStore): void {
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore browser quota restrictions
  }
}

export function clearUserStore(): void {
  try {
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem('hadith_studio_user_records_v2');
  } catch {
    // Ignore
  }
}

export function mergeHadithsWithDemo(store: PersistedUserStore): MasterHadith[] {
  const mergedDemo = DEMO_HADITHS.map((h) => ({
    ...h,
    ...(store.hadithOverrides[h.id] ?? {}),
    id: h.id,
  }));
  const seen = new Set(mergedDemo.map((h) => h.id));
  const uniqueUser: MasterHadith[] = [];
  for (const h of store.userHadiths) {
    if (!seen.has(h.id)) {
      seen.add(h.id);
      uniqueUser.push(h);
    }
  }
  return [...uniqueUser, ...mergedDemo];
}

export function mergeDocumentsWithDemo(store: PersistedUserStore): Document[] {
  const byId = new Map<string, Document>();
  for (const d of store.userDocuments) {
    if (!byId.has(d.id)) {
      byId.set(d.id, {
        ...d,
        currentPage: store.documentPageState[d.id] ?? d.currentPage,
      });
    }
  }
  for (const d of DEMO_DOCUMENTS) {
    if (!byId.has(d.id)) {
      byId.set(d.id, {
        ...d,
        currentPage: store.documentPageState[d.id] ?? d.currentPage,
      });
    }
  }
  return Array.from(byId.values());
}

export function mergeSourcesWithDemo(store: PersistedUserStore): HadithSource[] {
  const byId = new Map<string, HadithSource>();
  for (const s of store.userSources) {
    if (!byId.has(s.id)) byId.set(s.id, s);
  }
  for (const s of DEMO_HADITH_SOURCES) {
    if (!byId.has(s.id)) byId.set(s.id, s);
  }
  return Array.from(byId.values());
}

export function mergeVersionsWithDemo(store: PersistedUserStore): HadithVersion[] {
  const byId = new Map<string, HadithVersion>();
  for (const v of store.userVersions) {
    if (!byId.has(v.id)) byId.set(v.id, v);
  }
  for (const v of DEMO_HADITH_VERSIONS) {
    if (!byId.has(v.id)) byId.set(v.id, v);
  }
  return Array.from(byId.values());
}

export function mergeSourceRecordsWithInitial(store: PersistedUserStore): SourceRecord[] {
  const map = new Map<string, SourceRecord>();
  for (const s of INITIAL_SOURCES) map.set(s.id, s);
  for (const s of store.userSourceRecords) map.set(s.id, s);
  return Array.from(map.values());
}

export function mergeOccurrencesWithInitial(
  store: PersistedUserStore
): HadithOccurrence[] {
  const map = new Map<string, HadithOccurrence>();
  for (const o of INITIAL_OCCURRENCES) map.set(o.id, o);
  for (const o of store.userOccurrences) map.set(o.id, o);
  return Array.from(map.values());
}

export function mergeRelationshipsWithInitial(
  store: PersistedUserStore
): HadithRelationship[] {
  const map = new Map<string, HadithRelationship>();
  for (const r of INITIAL_RELATIONSHIPS) map.set(r.id, r);
  for (const r of store.userRelationships) map.set(r.id, r);
  return Array.from(map.values());
}

export function isResourceReady(r: GeneratedResource): boolean {
  return (
    (r.status === 'generated' || r.status === 'approved' || r.status === 'needs_review') &&
    Boolean(r.summary || r.banglaContent)
  );
}

export function mergePacksWithDemo(
  store: PersistedUserStore,
  resourcesByHadith: Record<string, GeneratedResource[]>
): LearningPack[] {
  const map = new Map<string, LearningPack>();
  for (const pk of DEMO_LEARNING_PACKS) {
    map.set(pk.id, {
      ...pk,
      packCategory: pk.packCategory ?? 'individual',
      visibility: pk.visibility ?? 'open_signed_in',
      hadithIds: pk.hadithIds ?? [pk.masterHadithId],
    });
  }
  for (const pk of store.userPacks) {
    map.set(pk.id, {
      ...pk,
      packCategory: pk.packCategory ?? 'thematic',
      visibility: pk.visibility ?? 'open_signed_in',
      hadithIds: pk.hadithIds ?? [pk.masterHadithId],
    });
  }

  return Array.from(map.values()).map((pk) => {
    if (pk.items && pk.items.length > 0) {
      let readyCount = 0;
      let totalSelected = 0;
      for (const item of pk.items) {
        const resList = resourcesByHadith[item.masterHadithId] ?? [];
        const readyIds = new Set(resList.filter(isResourceReady).map((r) => r.resourceTypeId));
        const validIncluded = item.includedResourceTypes.filter((id) => readyIds.has(id));
        readyCount += validIncluded.length;
        totalSelected += Math.max(1, item.includedResourceTypes.length);
      }
      return {
        ...pk,
        generatedCount: readyCount,
        totalCount: totalSelected,
      };
    }

    const resList = resourcesByHadith[pk.masterHadithId];
    if (!resList) return pk;
    const count = resList.filter(isResourceReady).length;
    return {
      ...pk,
      generatedCount: count,
    };
  });
}

export function getInitialResourcesMap(
  store: PersistedUserStore
): Record<string, GeneratedResource[]> {
  return {
    'MH-BUK-0001': DEMO_RESOURCES_BUK_0001,
    ...store.resourcesByHadith,
  };
}

export function getInitialSettings(store: PersistedUserStore): StudioSettings {
  return store.settings ?? INITIAL_SETTINGS;
}

