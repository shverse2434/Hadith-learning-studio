import React, { useCallback, useEffect, useState } from 'react';
import { getResourceMeta } from '../data/resourceCatalogue';
import {
  ApiServiceError,
  fetchAdminAiHealthApi,
  fetchInstitutionAnalyticsApi,
  fetchMembershipsApi,
  fetchNotificationPrefsApi,
  testAdminGeminiConnectionApi,
  updateAdminAiModelTierApi,
  updateNotificationPrefsApi,
  upsertMembershipApi,
} from '../services/api';
import { syncNotificationPrefsToFirestore } from '../services/firestoreSync';
import {
  AiHealthSnapshot,
  AiModelTier,
  AiUsageLogEntry,
  BackendCapabilities,
  Document,
  GeneratedResource,
  GenerationLanguage,
  InstitutionTask,
  LearningPack,
  MasterHadith,
  NotificationPreferences,
  QuizAttemptRecord,
  ResourceStatus,
  ResourceTypeId,
  SaasRole,
  StudioSettings,
  TenantMembership,
} from '../types';
import { ResilientImage } from './ResilientImage';
import {
  ClayCard,
  ConfirmationDialog,
  EmptyState,
  EvidenceBadge,
  GenerationStatus,
  PrimaryButton,
  ProvenanceBadge,
  SecondaryButton,
} from './ui/DesignSystem';

/* 1. MY PDF LIBRARY */
interface PdfLibraryViewProps {
  documents: Document[];
  onOpenDocument: (docId: string) => void;
  onOpenUploadModal: () => void;
}

export const PdfLibraryView: React.FC<PdfLibraryViewProps> = ({
  documents,
  onOpenDocument,
  onOpenUploadModal,
}) => {
  const [filter, setFilter] = useState<'all' | 'classical' | 'commentary' | 'user'>('all');

  const filtered = documents.filter((doc) => {
    if (filter === 'all') return true;
    if (filter === 'user') return !doc.isDemoData;
    if (filter === 'commentary') {
      return (
        doc.title.toLowerCase().includes('fath') ||
        doc.title.toLowerCase().includes('sharh') ||
        doc.category.toLowerCase().includes('commentary')
      );
    }
    return !doc.category.toLowerCase().includes('commentary');
  });

  return (
    <div className="flex flex-col w-full pb-12 pt-5 lg:pt-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
            Personal &amp; Institutional Manuscript Archive
          </p>
          <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark">
            My PDF Library
          </h1>
        </div>
        <PrimaryButton size="md" icon="upload_file" onClick={onOpenUploadModal}>
          Upload Hadith PDF
        </PrimaryButton>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-container-low rounded-xl w-fit mb-6">
        {(
          [
            ['all', 'All Books'],
            ['classical', 'Primary Collections'],
            ['commentary', 'Commentaries (Shuruh)'],
            ['user', 'My Uploads'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === key
                ? 'bg-card-white text-primary shadow-xs'
                : 'text-on-surface-variant hover:text-ink-dark'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="picture_as_pdf"
          title="No PDFs in This Category"
          description="Upload a personal Arabic or bilingual Hadith PDF to preserve source pages and segment Hadiths."
          actionLabel="Upload Hadith PDF"
          onAction={onOpenUploadModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((doc) => (
            <ClayCard key={doc.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-4">
                <ResilientImage
                  src={doc.thumbnail}
                  alt={doc.title}
                  className="w-16 h-22 rounded-xl object-cover shrink-0 shadow-xs"
                  fallbackIcon="picture_as_pdf"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-secondary truncate">
                      {doc.category}
                    </p>
                    {doc.isDemoData && (
                      <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-surface-container-low text-on-surface-variant shrink-0">
                        Demo
                      </span>
                    )}
                  </div>
                  <h2 className="text-[16px] font-bold text-ink-dark mt-0.5 line-clamp-2">
                    {doc.title}
                  </h2>
                  <p className="text-xs text-on-surface-variant mt-1 truncate">{doc.subtitle}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-outline-variant/25 text-xs text-on-surface-variant">
                <span className="tabular-nums">
                  Page {doc.currentPage} / {doc.totalPages} · {doc.uploadedAt}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenDocument(doc.id)}
                  className="inline-flex items-center gap-1 font-bold text-primary hover:underline whitespace-nowrap"
                >
                  <span>Open Reader</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>
            </ClayCard>
          ))}
        </div>
      )}
    </div>
  );
};

/* 2. REVIEW QUEUE (WITH INLINE NOTE & STATUS FILTERS) */
interface ReviewQueueViewProps {
  resourcesByHadith: Record<string, GeneratedResource[]>;
  hadiths: MasterHadith[];
  onTransitionResourceStatus: (
    hadithId: string,
    resourceTypeId: ResourceTypeId,
    nextStatus: ResourceStatus,
    reviewNotes?: string
  ) => void;
  onApproveHadith: (hadithId: string) => void;
}

export const ReviewQueueView: React.FC<ReviewQueueViewProps> = ({
  resourcesByHadith,
  hadiths,
  onTransitionResourceStatus,
  onApproveHadith,
}) => {
  const [filter, setFilter] = useState<'pending' | 'needs_review' | 'generated' | 'rejected'>(
    'pending'
  );
  const [noteByKey, setNoteByKey] = useState<Record<string, string>>({});

  const allResources = Object.entries(resourcesByHadith).flatMap(([hadithId, list]) =>
    list.map((r) => ({ hadithId, resource: r }))
  );

  const filteredResources = allResources.filter(({ resource }) => {
    if (filter === 'needs_review') return resource.status === 'needs_review';
    if (filter === 'generated') return resource.status === 'generated';
    if (filter === 'rejected') return resource.status === 'rejected';
    return resource.status === 'needs_review' || resource.status === 'generated';
  });

  const pendingHadiths = hadiths.filter(
    (h) => h.verificationStatus === 'Unverified' || h.reviewStatus === 'pending_review'
  );

  return (
    <div className="flex flex-col w-full pb-12 pt-5 lg:pt-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-champagne-accent mb-1">
            Scholarly Quality Assurance
          </p>
          <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark">
            Scholarly Review Queue
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-container-low rounded-xl w-fit">
          {(
            [
              ['pending', 'All Pending'],
              ['needs_review', 'Needs Review'],
              ['generated', 'Newly Generated'],
              ['rejected', 'Rejected'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                filter === key
                  ? 'bg-card-white text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-ink-dark'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filteredResources.length === 0 && pendingHadiths.length === 0 ? (
        <EmptyState
          icon="verified_user"
          title="No Items Matching Filter"
          description="No learning resources or Master Hadith records match the selected review filter."
        />
      ) : (
        <div className="space-y-4">
          {filteredResources.map(({ hadithId, resource }) => {
            const meta = getResourceMeta(resource.resourceTypeId);
            const noteKey = `${hadithId}:${resource.resourceTypeId}`;
            return (
              <ClayCard key={resource.id} className="p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-tertiary-fixed text-on-tertiary-fixed flex items-center justify-center">
                      <span className="material-symbols-outlined text-[20px]">
                        {meta.icon}
                      </span>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-primary">
                          {hadithId}
                        </span>
                        <GenerationStatus status={resource.status} />
                        <ProvenanceBadge provenance={resource.provenance} />
                        <EvidenceBadge classification={resource.evidenceClassification} />
                      </div>
                      <h2 className="text-lg font-bold text-ink-dark mt-0.5">
                        {meta.number} · {meta.englishName} — {meta.banglaSubtitle}
                      </h2>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PrimaryButton
                      size="sm"
                      icon="verified"
                      onClick={() =>
                        onTransitionResourceStatus(
                          hadithId,
                          resource.resourceTypeId,
                          'approved',
                          noteByKey[noteKey]
                        )
                      }
                    >
                      Approve
                    </PrimaryButton>
                    <SecondaryButton
                      size="sm"
                      icon="cancel"
                      onClick={() =>
                        onTransitionResourceStatus(
                          hadithId,
                          resource.resourceTypeId,
                          'rejected',
                          noteByKey[noteKey]
                        )
                      }
                    >
                      Reject
                    </SecondaryButton>
                  </div>
                </div>

                {resource.banglaContent && (
                  <div className="bg-surface-container-low rounded-xl p-4 space-y-2 text-sm">
                    <p dir="ltr" lang="bn" className="font-bangla-script text-ink-dark">
                      {resource.banglaContent}
                    </p>
                  </div>
                )}

                <input
                  value={noteByKey[noteKey] ?? ''}
                  onChange={(e) =>
                    setNoteByKey((prev) => ({ ...prev, [noteKey]: e.target.value }))
                  }
                  placeholder="Optional reviewer note recorded on approval/rejection..."
                  className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                />
              </ClayCard>
            );
          })}

          {pendingHadiths.map((h) => (
            <ClayCard key={h.id} className="p-6 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-primary font-bold">{h.id}</p>
                  <h2 className="text-lg font-bold text-ink-dark">
                    {h.title} — <span className="font-bangla-script">{h.banglaTitle}</span>
                  </h2>
                </div>
                <PrimaryButton
                  size="sm"
                  icon="verified"
                  onClick={() => onApproveHadith(h.id)}
                >
                  Mark Verified
                </PrimaryButton>
              </div>
              <p dir="rtl" lang="ar" className="font-arabic-script text-xl text-ink-dark">
                {h.arabicMatn}
              </p>
            </ClayCard>
          ))}
        </div>
      )}
    </div>
  );
};

/* 3. INSTITUTION WORKSPACE (COHORT ANALYTICS, ADMIN DIAGNOSTICS, RBAC & USAGE LOGS) */
interface InstitutionWorkspaceViewProps {
  tasks: InstitutionTask[];
  institutionName: string;
  activeTenantId?: string;
  packs: LearningPack[];
  quizAttempts: QuizAttemptRecord[];
  awaitingReviewCount: number;
  aiUsageLogs: AiUsageLogEntry[];
  capabilities: BackendCapabilities;
  isAdmin: boolean;
  isReviewer?: boolean;
  idToken?: string | null;
  onModelTierUpdated: (tier: AiModelTier, modelId: string) => void;
  onCapabilitiesRefresh?: () => void;
  onToggleTaskStatus: (id: string) => void;
  onAddTask: (title: string, hadithCode: string, assignee: string) => void;
  onNotify: (msg: string) => void;
}

export const InstitutionWorkspaceView: React.FC<InstitutionWorkspaceViewProps> = ({
  tasks,
  institutionName,
  activeTenantId = 'tenant-darul-hikmah',
  packs,
  quizAttempts,
  awaitingReviewCount,
  aiUsageLogs,
  capabilities,
  isAdmin,
  isReviewer = false,
  idToken,
  onModelTierUpdated,
  onCapabilitiesRefresh,
  onToggleTaskStatus,
  onAddTask,
  onNotify,
}) => {
  const [title, setTitle] = useState('');
  const [hadithCode, setHadithCode] = useState('MH-BUK-0001');
  const [assignee, setAssignee] = useState('Ustadha Fatema Begum');
  const [updatingTier, setUpdatingTier] = useState(false);

  const [aiHealth, setAiHealth] = useState<AiHealthSnapshot | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [instAnalytics, setInstAnalytics] = useState<{
    activeLearnersCount: number;
    pathEnrolmentsTotal: number;
    classEnrolmentsTotal: number;
    publishedLearningPathsCount: number;
    activeClassesCount: number;
    assessmentParticipationCount: number;
    aggregatePassRatePercent: number | null;
  } | null>(null);
  const [memberships, setMemberships] = useState<TenantMembership[]>([]);
  const [roleUserId, setRoleUserId] = useState('');
  const [roleValue, setRoleValue] = useState<SaasRole>('teacher');

  const canInspectDiagnostics = isAdmin || isReviewer;

  const loadDiagnostics = useCallback(async () => {
    if (!idToken || !canInspectDiagnostics) return;
    try {
      const snap = await fetchAdminAiHealthApi(idToken);
      setAiHealth(snap);
    } catch {
      // Non-admin stays hidden
    }
    try {
      const agg = await fetchInstitutionAnalyticsApi(activeTenantId, idToken);
      setInstAnalytics(agg);
    } catch {
      // Non-admin stays hidden
    }
    if (isAdmin) {
      const list = await fetchMembershipsApi(activeTenantId, idToken);
      setMemberships(list);
    }
  }, [idToken, canInspectDiagnostics, isAdmin, activeTenantId]);

  useEffect(() => {
    void loadDiagnostics();
  }, [loadDiagnostics]);

  const handleTestConnection = async () => {
    if (!idToken) return;
    setTestingConn(true);
    try {
      const snap = await testAdminGeminiConnectionApi(idToken);
      setAiHealth(snap);
      onCapabilitiesRefresh?.();
      onNotify(`Gemini connection test status: ${snap.configurationStatus}`);
    } catch (err) {
      onNotify(
        err instanceof ApiServiceError
          ? err.message
          : 'Failed to execute Gemini connection test.'
      );
    } finally {
      setTestingConn(false);
    }
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idToken || !roleUserId.trim()) return;
    try {
      const updated = await upsertMembershipApi(
        {
          userId: roleUserId.trim(),
          tenantId: activeTenantId,
          tenantName: institutionName,
          role: roleValue,
          status: 'active',
        },
        idToken
      );
      setMemberships((prev) => [updated, ...prev.filter((m) => m.id !== updated.id)]);
      setRoleUserId('');
      onNotify(`Assigned role "${updated.role}" to ${updated.userId}.`);
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Role update failed.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask(title.trim(), hadithCode, assignee);
    setTitle('');
  };

  const completePacksCount = packs.filter(
    (p) => p.totalCount > 0 && p.generatedCount >= p.totalCount
  ).length;
  const avgQuizScore =
    quizAttempts.length > 0
      ? Math.round(
          quizAttempts.reduce((acc, a) => acc + a.percentage, 0) / quizAttempts.length
        )
      : 0;

  const handleSwitchTier = async (tier: AiModelTier) => {
    if (!idToken) {
      onNotify('Sign in as platform admin to update global AI model tier.');
      return;
    }
    setUpdatingTier(true);
    try {
      const res = await updateAdminAiModelTierApi(tier, idToken);
      onModelTierUpdated(res.tier, res.modelId);
      onNotify(`Active server AI tier switched to ${res.modelId}.`);
    } catch (err) {
      onNotify(
        err instanceof ApiServiceError
          ? err.message
          : 'Failed to update server AI model tier.'
      );
    } finally {
      setUpdatingTier(false);
    }
  };

  return (
    <div className="flex flex-col w-full pb-12 pt-5 lg:pt-7 space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
          Collaborative Research Circle &amp; Cohort Governance
        </p>
        <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark">
          {institutionName}
        </h1>
      </div>

      {/* Aggregate Cohort Metrics (Never exposing private student reading notes) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ClayCard className="p-4">
          <p className="text-[11px] font-semibold text-on-surface-variant">
            Complete Packs Ready
          </p>
          <p className="text-2xl font-bold text-primary tabular-nums mt-1">
            {completePacksCount} / {packs.length}
          </p>
        </ClayCard>
        <ClayCard className="p-4">
          <p className="text-[11px] font-semibold text-on-surface-variant">
            Review Backlog
          </p>
          <p className="text-2xl font-bold text-on-tertiary-fixed tabular-nums mt-1">
            {awaitingReviewCount}
          </p>
        </ClayCard>
        <ClayCard className="p-4">
          <p className="text-[11px] font-semibold text-on-surface-variant">
            Aggregate Quiz Score
          </p>
          <p className="text-2xl font-bold text-ink-dark tabular-nums mt-1">
            {quizAttempts.length === 0 ? '—' : `${avgQuizScore}%`}
          </p>
          <p className="text-[10px] text-on-surface-variant mt-0.5 tabular-nums">
            {quizAttempts.length} recorded attempt{quizAttempts.length === 1 ? '' : 's'}
          </p>
        </ClayCard>
        <ClayCard className="p-4">
          <p className="text-[11px] font-semibold text-on-surface-variant">
            AI Generations Logged
          </p>
          <p className="text-2xl font-bold text-primary tabular-nums mt-1">
            {aiUsageLogs.length}
          </p>
        </ClayCard>
      </div>

      {/* Admin AI Model Tier Toggle + AI Usage Log Table */}
      <ClayCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Server Intelligence Engine Configuration
            </p>
            <h2 className="font-serif text-lg font-bold text-ink-dark">
              Active Model: {capabilities.activeModelId || 'gemini-4-hydrogen'} · TTS:{' '}
              {capabilities.ttsModelId || 'gemini-3.8-flash-lite-tts'}
            </h2>
          </div>

          {isAdmin ? (
            <div className="flex items-center gap-1.5 p-1 bg-surface-container-low rounded-xl">
              <button
                type="button"
                disabled={updatingTier}
                onClick={() => handleSwitchTier('flash')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  (capabilities.activeModelTier || 'flash') === 'flash'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant'
                }`}
              >
                Flash Tier (Default)
              </button>
              <button
                type="button"
                disabled={updatingTier}
                onClick={() => handleSwitchTier('pro')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  capabilities.activeModelTier === 'pro'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant'
                }`}
              >
                Pro Tier (Deep Analysis)
              </button>
            </div>
          ) : (
            <span className="text-xs text-on-surface-variant">
              Managed by Platform Admin (Flash default)
            </span>
          )}
        </div>

        {aiUsageLogs.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-outline-variant/35">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-container-low text-on-surface-variant uppercase text-[10px]">
                <tr>
                  <th className="p-2.5 text-start">Hadith</th>
                  <th className="p-2.5 text-start">Resource</th>
                  <th className="p-2.5 text-start">Model</th>
                  <th className="p-2.5 text-start">Lang</th>
                  <th className="p-2.5 text-start">Tokens</th>
                  <th className="p-2.5 text-start">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25 tabular-nums">
                {aiUsageLogs.slice(0, 10).map((log) => (
                  <tr key={log.id}>
                    <td className="p-2.5 font-mono font-bold text-primary">
                      {log.masterHadithId}
                    </td>
                    <td className="p-2.5">{log.resourceTypeId}</td>
                    <td className="p-2.5 font-mono">{log.modelId}</td>
                    <td className="p-2.5">{log.language}</td>
                    <td className="p-2.5">{log.totalTokens}</td>
                    <td className="p-2.5">{log.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ClayCard>

      {/* Priority Zero: Admin Gemini Service Diagnostics & Connection Test */}
      {canInspectDiagnostics && aiHealth && (
        <ClayCard raised className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Admin Diagnostics · Zero-Secret Health Probe
              </p>
              <h2 className="font-serif text-lg font-bold text-ink-dark">
                {aiHealth.providerName} — {aiHealth.configurationStatus}
              </h2>
            </div>
            <PrimaryButton
              size="sm"
              icon="network_check"
              disabled={testingConn}
              onClick={() => void handleTestConnection()}
            >
              {testingConn ? 'Testing Connection…' : 'Test Gemini Connection'}
            </PrimaryButton>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-on-surface-variant">Server Key Present</p>
              <p className="font-bold text-ink-dark mt-0.5">
                {aiHealth.keyPresent ? 'Yes (Server Env)' : 'No (Unset)'}
              </p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-on-surface-variant">Configured Model</p>
              <p className="font-mono font-bold text-primary mt-0.5 truncate">
                {aiHealth.configuredModelId}
              </p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-on-surface-variant">Failed Jobs</p>
              <p className="font-bold text-error mt-0.5">{aiHealth.failedJobsCount}</p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-on-surface-variant">Last Error Category</p>
              <p className="font-mono font-bold text-ink-dark mt-0.5 truncate">
                {aiHealth.lastErrorCategory || 'NONE'}
              </p>
            </div>
          </div>

          {(aiHealth.lastSanitisedError || aiHealth.requiredAdminAction) && (
            <div className="rounded-xl bg-tertiary-fixed/50 p-3.5 text-xs space-y-1 text-on-tertiary-fixed">
              {aiHealth.lastSanitisedError && (
                <p>
                  <span className="font-bold">Last Sanitised Diagnostic: </span>
                  {aiHealth.lastSanitisedError}
                </p>
              )}
              {aiHealth.requiredAdminAction && (
                <p>
                  <span className="font-bold">Required Admin Action: </span>
                  {aiHealth.requiredAdminAction}
                </p>
              )}
            </div>
          )}
        </ClayCard>
      )}

      {/* Institution Aggregate Analytics & RBAC Role Assignment */}
      {canInspectDiagnostics && instAnalytics && (
        <ClayCard className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                Privacy-Preserving Institution Aggregate Analytics
              </p>
              <h2 className="font-serif text-lg font-bold text-ink-dark">
                Tenant Learning &amp; Assessment Summary
              </h2>
            </div>
            <span className="text-[11px] text-on-surface-variant">
              Private student reading notes are excluded
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs tabular-nums">
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-on-surface-variant">Active Learners</p>
              <p className="text-lg font-bold text-primary mt-0.5">{instAnalytics.activeLearnersCount}</p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-on-surface-variant">Published Paths</p>
              <p className="text-lg font-bold text-ink-dark mt-0.5">{instAnalytics.publishedLearningPathsCount}</p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-on-surface-variant">Path Enrolments</p>
              <p className="text-lg font-bold text-ink-dark mt-0.5">{instAnalytics.pathEnrolmentsTotal}</p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-on-surface-variant">Active Classes</p>
              <p className="text-lg font-bold text-ink-dark mt-0.5">{instAnalytics.activeClassesCount}</p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-on-surface-variant">Exam Attempts</p>
              <p className="text-lg font-bold text-ink-dark mt-0.5">{instAnalytics.assessmentParticipationCount}</p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-on-surface-variant">Aggregate Pass Rate</p>
              <p className="text-lg font-bold text-primary mt-0.5">
                {instAnalytics.aggregatePassRatePercent !== null
                  ? `${instAnalytics.aggregatePassRatePercent}%`
                  : '—'}
              </p>
            </div>
          </div>

          {isAdmin && (
            <form onSubmit={handleAssignRole} className="pt-3 border-t border-outline-variant/25 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Server RBAC Role Assignment ({memberships.length} member records)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={roleUserId}
                  onChange={(e) => setRoleUserId(e.target.value)}
                  placeholder="User UID or Email..."
                  className="flex-1 min-w-[180px] rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                />
                <select
                  value={roleValue}
                  onChange={(e) => setRoleValue(e.target.value as SaasRole)}
                  className="rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                  <option value="researcher">Researcher</option>
                  <option value="content_reviewer">Content Reviewer</option>
                  <option value="institution_admin">Institution Admin</option>
                </select>
                <PrimaryButton type="submit" size="sm">
                  Assign Role
                </PrimaryButton>
              </div>
            </form>
          )}
        </ClayCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3">
          {tasks.map((task) => (
            <ClayCard
              key={task.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-on-surface-variant mb-1">
                  <span className="font-mono font-bold text-primary">{task.hadithCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{task.dueLabel}</span>
                </div>
                <h2 className="text-[16px] font-bold text-ink-dark">{task.title}</h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {task.assignee} · {task.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleTaskStatus(task.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                  task.status === 'Verified'
                    ? 'bg-primary-fixed text-on-primary-fixed'
                    : task.status === 'In Review'
                      ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                      : 'bg-surface-container-low text-ink-dark'
                }`}
              >
                {task.status}
              </button>
            </ClayCard>
          ))}
        </div>

        <ClayCard className="lg:col-span-4 p-5 h-fit">
          <form onSubmit={handleSubmit} className="space-y-4">
            <h2 className="font-serif text-lg font-bold text-ink-dark">
              Assign Editorial Task
            </h2>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Task Title
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Verify Bangla Fiqh Footnotes"
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-sm text-ink-dark focus:outline-none focus:ring-2 focus:ring-primary/35"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Master Hadith ID
              </label>
              <input
                value={hadithCode}
                onChange={(e) => setHadithCode(e.target.value)}
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-sm font-mono text-ink-dark"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Faculty Reviewer
              </label>
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-sm text-ink-dark"
              >
                <option>Ustadh Tariq Mahmud</option>
                <option>Ustadha Fatema Begum</option>
                <option>Dr. Abdullah al-Mamun</option>
              </select>
            </div>
            <PrimaryButton type="submit" size="md" className="w-full">
              Assign Task
            </PrimaryButton>
          </form>
        </ClayCard>
      </div>
    </div>
  );
};

/* 4. SETTINGS */
interface SettingsViewProps {
  settings: StudioSettings;
  capabilities: BackendCapabilities;
  idToken?: string | null;
  userId?: string;
  onUpdateSettings: (next: StudioSettings) => void;
  onResetWorkspace: () => void;
  onNotify?: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  capabilities,
  idToken,
  userId,
  onUpdateSettings,
  onResetWorkspace,
  onNotify,
}) => {
  const [form, setForm] = useState<StudioSettings>(settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    fetchNotificationPrefsApi(idToken).then((p) => {
      if (p && p.userId) setNotifPrefs(p);
    });
  }, [idToken]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(form);
  };

  const handleSaveNotifPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifPrefs) return;
    setSavingPrefs(true);
    try {
      const updated = await updateNotificationPrefsApi(
        {
          inAppEnabled: notifPrefs.inAppEnabled,
          dueRevisionReminders: notifPrefs.dueRevisionReminders,
          assignmentAlerts: notifPrefs.assignmentAlerts,
          assessmentResultAlerts: notifPrefs.assessmentResultAlerts,
          emailOptIn: notifPrefs.emailOptIn,
          emailDigestFrequency: notifPrefs.emailDigestFrequency,
        },
        idToken
      );
      setNotifPrefs(updated);
      if (userId && userId !== 'user-guest') {
        void syncNotificationPrefsToFirestore(updated, userId);
      }
      onNotify?.('Notification preferences saved.');
    } catch (err) {
      onNotify?.(
        err instanceof ApiServiceError
          ? err.message
          : 'Failed to save notification preferences.'
      );
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <div className="flex flex-col w-full pb-12 pt-5 lg:pt-7 max-w-3xl space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
          Scholarly Preferences
        </p>
        <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark">
          Studio Settings
        </h1>
      </div>

      <ClayCard className="p-6">
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Scholar Display Name
              </label>
              <input
                value={form.scholarName}
                onChange={(e) => setForm({ ...form, scholarName: e.target.value })}
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm text-ink-dark"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Research Institution
              </label>
              <input
                value={form.institutionName}
                onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm text-ink-dark"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Default Arabic Font (px)
              </label>
              <input
                type="number"
                min={18}
                max={36}
                value={form.defaultArabicSize}
                onChange={(e) =>
                  setForm({ ...form, defaultArabicSize: Number(e.target.value) || 24 })
                }
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm tabular-nums text-ink-dark"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Default Bangla Font (px)
              </label>
              <input
                type="number"
                min={14}
                max={26}
                value={form.defaultBanglaSize}
                onChange={(e) =>
                  setForm({ ...form, defaultBanglaSize: Number(e.target.value) || 18 })
                }
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm tabular-nums text-ink-dark"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Daily Card Target
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={form.dailyGoalCards}
                onChange={(e) =>
                  setForm({ ...form, dailyGoalCards: Number(e.target.value) || 20 })
                }
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm tabular-nums text-ink-dark"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Bangla Translation Terminology Standard
              </label>
              <select
                value={form.banglaStandard}
                onChange={(e) =>
                  setForm({
                    ...form,
                    banglaStandard: e.target.value as StudioSettings['banglaStandard'],
                  })
                }
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm text-ink-dark"
              >
                <option value="Islamic Foundation Bangladesh">
                  Islamic Foundation Bangladesh
                </option>
                <option value="Tauhid Publication">Tauhid Publication</option>
                <option value="Darussalam Bangla">Darussalam Bangla</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Default Resource Generation Language
              </label>
              <select
                value={form.defaultGenerationLanguage || 'ar-bn'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    defaultGenerationLanguage: e.target.value as GenerationLanguage,
                  })
                }
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm text-ink-dark"
              >
                <option value="ar-bn">Arabic + Bangla (Bilingual)</option>
                <option value="bn">Bangla Primary</option>
                <option value="ar">Arabic Primary</option>
                <option value="en">English + Arabic</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-low p-3.5 text-xs text-on-surface-variant">
            <span className="font-bold text-ink-dark">Backend AI &amp; TTS Status: </span>
            {capabilities.aiConfigured
              ? `Configured (${capabilities.activeModelId || 'gemini-4-hydrogen'} · TTS: ${capabilities.ttsModelId || 'gemini-3.8-flash-lite-tts'})`
              : `Health: ${capabilities.aiHealthState || 'NOT_CONFIGURED'} — browser speech fallback remains available.`}
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.preserveTashkeel}
              onChange={(e) => setForm({ ...form, preserveTashkeel: e.target.checked })}
              className="w-4 h-4 accent-primary"
            />
            <span className="text-sm text-ink-dark">
              Always preserve full Arabic diacritics (Tashkeel) during extraction &amp; edits
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-outline-variant/25">
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs font-semibold text-error hover:underline"
            >
              Clear Local User Records
            </button>
            <PrimaryButton type="submit" size="md" icon="save">
              Save Preferences
            </PrimaryButton>
          </div>
        </form>
      </ClayCard>

      {/* Step 4 Notification & Email Digest Preferences */}
      {notifPrefs && (
        <ClayCard className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Reminders &amp; Alerts
              </p>
              <h2 className="font-serif text-lg font-bold text-ink-dark">
                Notification Preferences
              </h2>
            </div>
            {!notifPrefs.emailProviderConfigured && (
              <span className="px-2.5 py-1 rounded-lg bg-tertiary-fixed/60 text-on-tertiary-fixed text-[11px] font-semibold">
                Email delivery not configured on server
              </span>
            )}
          </div>

          <form onSubmit={handleSaveNotifPrefs} className="space-y-3 text-sm text-ink-dark">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={notifPrefs.inAppEnabled}
                onChange={(e) =>
                  setNotifPrefs({ ...notifPrefs, inAppEnabled: e.target.checked })
                }
                className="accent-primary"
              />
              <span>Enable In-App Notifications</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={notifPrefs.dueRevisionReminders}
                onChange={(e) =>
                  setNotifPrefs({ ...notifPrefs, dueRevisionReminders: e.target.checked })
                }
                className="accent-primary"
              />
              <span>SM-2 Due Revision Reminders</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={notifPrefs.assignmentAlerts}
                onChange={(e) =>
                  setNotifPrefs({ ...notifPrefs, assignmentAlerts: e.target.checked })
                }
                className="accent-primary"
              />
              <span>Class Assignment &amp; Deadline Alerts</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={notifPrefs.assessmentResultAlerts}
                onChange={(e) =>
                  setNotifPrefs({ ...notifPrefs, assessmentResultAlerts: e.target.checked })
                }
                className="accent-primary"
              />
              <span>Teacher Feedback &amp; Assessment Result Alerts</span>
            </label>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <select
                value={notifPrefs.emailDigestFrequency}
                onChange={(e) =>
                  setNotifPrefs({
                    ...notifPrefs,
                    emailDigestFrequency: e.target.value as 'never' | 'daily' | 'weekly',
                  })
                }
                className="rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
              >
                <option value="never">Email Digest: Off</option>
                <option value="daily">Email Digest: Daily</option>
                <option value="weekly">Email Digest: Weekly</option>
              </select>
              <PrimaryButton type="submit" size="sm" disabled={savingPrefs}>
                {savingPrefs ? 'Saving…' : 'Save Notification Settings'}
              </PrimaryButton>
            </div>
          </form>
        </ClayCard>
      )}

      <ConfirmationDialog
        open={confirmReset}
        title="Clear Local User Records?"
        message="This will remove all locally created Hadiths, uploaded documents, edits, and generated resource overrides, restoring only the initial demonstration fixtures."
        confirmLabel="Clear User Records"
        onConfirm={() => {
          setConfirmReset(false);
          onResetWorkspace();
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
