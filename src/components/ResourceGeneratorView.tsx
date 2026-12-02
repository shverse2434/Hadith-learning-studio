import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RESOURCE_CATALOGUE } from '../data/resourceCatalogue';
import {
  ApiServiceError,
  fetchGenerationJobsApi,
  generateSelectedResourcesApi,
  retryGenerationJobApi,
} from '../services/api';
import { isResourceReady } from '../services/storage';
import {
  AiModelTier,
  AiUsageLogEntry,
  BackendCapabilities,
  GeneratedResource,
  GenerationJobRecord,
  GenerationLanguage,
  GenerationOptions,
  MasterHadith,
  ResourceStatus,
  ResourceTypeId,
  ResourceVersionSnapshot,
} from '../types';
import { ResourceInspectorModal } from './ResourceInspectors';
import {
  ClayCard,
  ErrorState,
  GlassPanel,
  PrimaryButton,
  ProgressIndicator,
  ResourceSelectionCard,
  SecondaryButton,
} from './ui/DesignSystem';

interface ResourceGeneratorViewProps {
  hadiths: MasterHadith[];
  activeHadith: MasterHadith;
  resources: GeneratedResource[];
  resourceVersions: ResourceVersionSnapshot[];
  capabilities: BackendCapabilities;
  defaultLanguage: GenerationLanguage;
  isAdminOrReviewer: boolean;
  idToken?: string | null;
  editorName: string;
  userId: string;
  onSelectHadith: (hadithId: string) => void;
  onUpdateResources: (hadithId: string, next: GeneratedResource[]) => void;
  onAppendResourceVersions: (snaps: ResourceVersionSnapshot[]) => void;
  onAppendUsageLogs: (logs: AiUsageLogEntry[]) => void;
  onRecordGenerationActivity: (count: number, hadith: MasterHadith) => void;
  onLogAudioListen: (hadithId: string) => void;
  onOpenMasterHadith: () => void;
  onOpenRevision: () => void;
  onOpenPackBuilder: () => void;
  onNotify: (msg: string) => void;
}

export const ResourceGeneratorView: React.FC<ResourceGeneratorViewProps> = ({
  hadiths,
  activeHadith,
  resources,
  resourceVersions,
  capabilities,
  defaultLanguage,
  isAdminOrReviewer,
  idToken,
  editorName,
  userId,
  onSelectHadith,
  onUpdateResources,
  onAppendResourceVersions,
  onAppendUsageLogs,
  onRecordGenerationActivity,
  onLogAudioListen,
  onOpenMasterHadith,
  onOpenRevision,
  onOpenPackBuilder,
  onNotify,
}) => {
  const [inspectingId, setInspectingId] = useState<ResourceTypeId | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [generationJobs, setGenerationJobs] = useState<GenerationJobRecord[]>([]);
  const [showJobHistory, setShowJobHistory] = useState(false);

  const [language, setLanguage] = useState<GenerationLanguage>(defaultLanguage || 'ar-bn');
  const [modelTier, setModelTier] = useState<AiModelTier>(
    capabilities.activeModelTier || 'flash'
  );
  const [mcqCount, setMcqCount] = useState<number>(4);
  const [mcqDifficulty, setMcqDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>(
    'intermediate'
  );
  const [qaCount, setQaCount] = useState<number>(4);
  const [qaLevel, setQaLevel] = useState<'basic' | 'intermediate' | 'advanced' | 'research'>(
    'intermediate'
  );
  const [customFocus, setCustomFocus] = useState<string>('');

  const abortControllerRef = useRef<AbortController | null>(null);

  const refreshJobs = useCallback(async () => {
    const jobs = await fetchGenerationJobsApi(activeHadith.id, idToken);
    setGenerationJobs(jobs);
  }, [activeHadith.id, idToken]);

  useEffect(() => {
    void refreshJobs();
  }, [refreshJobs]);

  const selectedCount = resources.filter((r) => r.selected).length;
  const generatedCount = resources.filter(isResourceReady).length;
  const isAnyGenerating = resources.some(
    (r) => r.status === 'generating' || r.status === 'queued'
  );

  const toggleSelect = (id: ResourceTypeId) => {
    const next = resources.map((r) => {
      if (r.resourceTypeId !== id) return r;
      const nextSel = !r.selected;
      let nextStatus = r.status;
      if (nextSel && r.status === 'not_generated') nextStatus = 'selected';
      if (!nextSel && r.status === 'selected') nextStatus = 'not_generated';
      return { ...r, selected: nextSel, status: nextStatus };
    });
    onUpdateResources(activeHadith.id, next);
  };

  const selectAll = () => {
    onUpdateResources(
      activeHadith.id,
      resources.map((r) => ({
        ...r,
        selected: true,
        status: r.status === 'not_generated' ? 'selected' : r.status,
      }))
    );
  };

  const deselectAll = () => {
    onUpdateResources(
      activeHadith.id,
      resources.map((r) => ({
        ...r,
        selected: false,
        status: r.status === 'selected' ? 'not_generated' : r.status,
      }))
    );
  };

  const handleCancelGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    onUpdateResources(
      activeHadith.id,
      resources.map((r) =>
        r.status === 'generating' || r.status === 'queued'
          ? {
              ...r,
              status: r.summary ? 'generated' : r.selected ? 'selected' : 'not_generated',
              errorMessage: undefined,
            }
          : r
      )
    );
    onNotify('Cancelled active generation run.');
  };

  const runGenerationForIds = async (targetIds: ResourceTypeId[]) => {
    if (targetIds.length === 0) return;
    setBatchError(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const queuedState = resources.map((r) => {
      const idx = targetIds.indexOf(r.resourceTypeId);
      if (idx === -1) return r;
      return {
        ...r,
        status: (idx === 0 ? 'generating' : 'queued') as ResourceStatus,
        errorMessage: undefined,
      };
    });
    onUpdateResources(activeHadith.id, queuedState);

    const targetMeta = RESOURCE_CATALOGUE.filter((m) => targetIds.includes(m.id));
    const options: GenerationOptions = {
      language,
      modelTier: isAdminOrReviewer ? modelTier : undefined,
      mcqCount,
      mcqDifficulty,
      qaCount,
      qaLevel,
      customFocus: customFocus.trim() || undefined,
      idempotencyKey: `${activeHadith.id}-${language}-${mcqCount}-${qaCount}-${Date.now()}`,
    };

    try {
      const batchResult = await generateSelectedResourcesApi(
        activeHadith,
        targetMeta,
        options,
        idToken,
        controller.signal
      );

      const newSnapshots: ResourceVersionSnapshot[] = [];
      const newUsageLogs: AiUsageLogEntry[] = [];
      const perTokenShare = Math.round(
        batchResult.usage.totalTokens / Math.max(1, batchResult.generated.length)
      );

      const finalState = queuedState.map((r) => {
        if (!targetIds.includes(r.resourceTypeId)) return r;
        const match = batchResult.generated.find((g) => g.resourceTypeId === r.resourceTypeId);
        if (!match) {
          return {
            ...r,
            status: 'failed' as ResourceStatus,
            errorMessage: 'Model did not return content for this resource type. Click Retry.',
          };
        }

        const nextVersion = (r.versionNumber ?? 0) + 1;
        const merged: GeneratedResource = {
          ...match,
          id: r.id,
          masterHadithId: activeHadith.id,
          selected: true,
          versionNumber: nextVersion,
          isDemoData: false,
        };

        newSnapshots.push({
          id: `rver-${Date.now()}-${r.resourceTypeId}`,
          resourceId: merged.id,
          masterHadithId: activeHadith.id,
          resourceTypeId: r.resourceTypeId,
          versionNumber: nextVersion,
          status: merged.status,
          modelId: batchResult.modelId,
          promptVersion: batchResult.promptVersion,
          language,
          summary: merged.summary,
          arabicHighlights: merged.arabicHighlights,
          banglaContent: merged.banglaContent,
          bulletPoints: merged.bulletPoints,
          evidenceClassification: merged.evidenceClassification,
          editorName: 'AI Intelligence Engine',
          changeNote: `Generated via ${batchResult.modelId} (${batchResult.promptVersion})`,
          createdAt: new Date().toISOString(),
        });

        newUsageLogs.push({
          id: `ulog-${Date.now()}-${r.resourceTypeId}`,
          userId,
          masterHadithId: activeHadith.id,
          resourceTypeId: r.resourceTypeId,
          modelId: batchResult.modelId,
          promptVersion: batchResult.promptVersion,
          language,
          inputTokens: Math.round(
            batchResult.usage.inputTokens / Math.max(1, batchResult.generated.length)
          ),
          outputTokens: Math.round(
            batchResult.usage.outputTokens / Math.max(1, batchResult.generated.length)
          ),
          totalTokens: perTokenShare,
          status: 'completed',
          createdAt: new Date().toISOString(),
        });

        return merged;
      });

      onUpdateResources(activeHadith.id, finalState);
      if (newSnapshots.length > 0) onAppendResourceVersions(newSnapshots);
      if (newUsageLogs.length > 0) onAppendUsageLogs(newUsageLogs);
      onRecordGenerationActivity(batchResult.generated.length, activeHadith);
      onNotify(
        `Generated ${batchResult.generated.length} resource(s) using ${batchResult.modelId}.`
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg =
        err instanceof ApiServiceError
          ? err.message
          : 'Resource generation failed due to server error.';
      setBatchError(msg);
      onUpdateResources(
        activeHadith.id,
        queuedState.map((r) =>
          targetIds.includes(r.resourceTypeId)
            ? { ...r, status: 'failed', errorMessage: msg }
            : r
        )
      );
    } finally {
      abortControllerRef.current = null;
      void refreshJobs();
    }
  };

  const handleRetryFailedJob = async (
    resourceTypeId: ResourceTypeId,
    failedJob: GenerationJobRecord
  ) => {
    const meta = RESOURCE_CATALOGUE.find((m) => m.id === resourceTypeId);
    if (!meta) return;
    setBatchError(null);
    onUpdateResources(
      activeHadith.id,
      resources.map((r) =>
        r.resourceTypeId === resourceTypeId
          ? { ...r, status: 'generating', errorMessage: undefined }
          : r
      )
    );
    const options: GenerationOptions = {
      language,
      modelTier: isAdminOrReviewer ? modelTier : undefined,
      mcqCount,
      mcqDifficulty,
      qaCount,
      qaLevel,
      customFocus: customFocus.trim() || undefined,
    };
    try {
      const res = await retryGenerationJobApi(failedJob.id, activeHadith, meta, options, idToken);
      const match = res.generated.find((g) => g.resourceTypeId === resourceTypeId);
      if (match) {
        onUpdateResources(
          activeHadith.id,
          resources.map((r) =>
            r.resourceTypeId === resourceTypeId
              ? {
                  ...match,
                  id: r.id,
                  masterHadithId: activeHadith.id,
                  selected: true,
                  versionNumber: (r.versionNumber ?? 0) + 1,
                  isDemoData: false,
                }
              : r
          )
        );
        onNotify(`Retry succeeded for ${meta.englishName}.`);
      }
    } catch (err) {
      const msg =
        err instanceof ApiServiceError
          ? err.message
          : 'Retry failed due to server error.';
      setBatchError(msg);
      onUpdateResources(
        activeHadith.id,
        resources.map((r) =>
          r.resourceTypeId === resourceTypeId
            ? { ...r, status: 'failed', errorMessage: msg }
            : r
        )
      );
    } finally {
      void refreshJobs();
    }
  };

  const handleGenerateSelected = () => {
    const ids = resources.filter((r) => r.selected).map((r) => r.resourceTypeId);
    runGenerationForIds(ids);
  };

  const handleGenerateMissing = () => {
    const missingIds = resources
      .filter((r) => !isResourceReady(r))
      .map((r) => r.resourceTypeId);
    if (missingIds.length === 0) {
      onNotify('All 10 resources already have generated content.');
      return;
    }
    runGenerationForIds(missingIds);
  };

  const handleSaveEditedResource = (
    resourceTypeId: ResourceTypeId,
    updated: GeneratedResource,
    changeNote: string
  ) => {
    const nextList = resources.map((r) =>
      r.resourceTypeId === resourceTypeId ? updated : r
    );
    onUpdateResources(activeHadith.id, nextList);
    onAppendResourceVersions([
      {
        id: `rver-${Date.now()}-${resourceTypeId}`,
        resourceId: updated.id,
        masterHadithId: activeHadith.id,
        resourceTypeId,
        versionNumber: updated.versionNumber ?? 1,
        status: updated.status,
        modelId: updated.modelId || 'manual-editor',
        promptVersion: updated.promptVersion || 'step3.v1',
        language: updated.language || language,
        summary: updated.summary,
        arabicHighlights: updated.arabicHighlights,
        banglaContent: updated.banglaContent,
        bulletPoints: updated.bulletPoints,
        evidenceClassification: updated.evidenceClassification,
        editorName,
        changeNote,
        createdAt: new Date().toISOString(),
      },
    ]);
    onNotify(`Saved revision v${updated.versionNumber ?? 1}.`);
  };

  const handleTransitionStatus = (
    resourceTypeId: ResourceTypeId,
    nextStatus: ResourceStatus,
    reviewNotes: string
  ) => {
    const nextList = resources.map((r) =>
      r.resourceTypeId === resourceTypeId
        ? {
            ...r,
            status: nextStatus,
            provenance: nextStatus === 'approved' ? ('reviewer_approved' as const) : r.provenance,
            reviewerName: editorName,
            reviewNotes,
            updatedAt: new Date().toISOString(),
          }
        : r
    );
    onUpdateResources(activeHadith.id, nextList);
    onNotify(`Updated status to ${nextStatus.replace('_', ' ')}.`);
  };

  const inspectingResource = inspectingId
    ? resources.find((r) => r.resourceTypeId === inspectingId)
    : null;

  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-10">
      {/* Architecture Banner & Hadith Selector */}
      <GlassPanel className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              ONE MASTER HADITH → TEN LEARNING RESOURCES → ONE COMPLETE LEARNING PACK
            </p>
            <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark leading-tight">
              Selective Resource Generation Studio
            </h1>
            <p className="text-xs text-on-surface-variant">
              Active Canonical Hadith:{' '}
              <button
                type="button"
                onClick={onOpenMasterHadith}
                className="font-mono font-bold text-primary hover:underline"
              >
                {activeHadith.id}
              </button>{' '}
              — {activeHadith.title} ({activeHadith.banglaTitle})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select Master Hadith for Resource Generation"
              value={activeHadith.id}
              onChange={(e) => onSelectHadith(e.target.value)}
              className="rounded-xl bg-card-white border border-outline-variant/40 px-3.5 py-2 text-xs font-semibold text-ink-dark"
            >
              {hadiths.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.id} — {h.title}
                </option>
              ))}
            </select>
            <SecondaryButton size="sm" icon="inventory_2" onClick={onOpenPackBuilder}>
              Pack Builder
            </SecondaryButton>
            <SecondaryButton size="sm" icon="style" onClick={onOpenRevision}>
              Revision Studio
            </SecondaryButton>
          </div>
        </div>
      </GlassPanel>

      {/* Honest Server AI Configuration State */}
      {(!capabilities.aiConfigured || capabilities.aiHealthState === 'NOT_CONFIGURED') && (
        <ErrorState
          title={`AI Service Status: ${capabilities.aiHealthState || 'NOT_CONFIGURED'}`}
          message="GEMINI_API_KEY is not configured on the server. Existing scholarly fixtures can be inspected, edited, reviewed, and bundled into Learning Packs; generation attempts record real failed jobs and structured diagnostics without fabricating AI outputs."
        />
      )}

      {capabilities.aiConfigured &&
        capabilities.aiHealthState &&
        capabilities.aiHealthState !== 'OPERATIONAL' &&
        capabilities.aiHealthState !== 'CONNECTIVITY_VERIFIED' && (
          <ErrorState
            title={`AI Service Health: ${capabilities.aiHealthState}${
              capabilities.lastErrorCategory ? ` (${capabilities.lastErrorCategory})` : ''
            }`}
            message="The Gemini API key is present on the server, but recent health checks or generation requests reported an error or are awaiting an admin connection test in Institution Workspace."
          />
        )}

      {batchError && <ErrorState title="Resource Generation Error" message={batchError} />}

      {/* Step 3 Generation Parameters & Model Controls */}
      <ClayCard className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              Output Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as GenerationLanguage)}
              className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
            >
              <option value="ar-bn">Arabic + Bangla (Default)</option>
              <option value="bn">Bangla Primary</option>
              <option value="ar">Arabic Primary</option>
              <option value="en">English + Arabic</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              MCQ Count &amp; Level
            </label>
            <div className="flex gap-1.5">
              <select
                value={mcqCount}
                onChange={(e) => setMcqCount(Number(e.target.value))}
                className="w-16 rounded-xl bg-surface-container-low px-2 py-2 text-xs font-semibold tabular-nums text-ink-dark"
              >
                <option value={3}>3</option>
                <option value={4}>4</option>
                <option value={6}>6</option>
                <option value={8}>8</option>
              </select>
              <select
                value={mcqDifficulty}
                onChange={(e) =>
                  setMcqDifficulty(e.target.value as 'beginner' | 'intermediate' | 'advanced')
                }
                className="flex-1 min-w-0 rounded-xl bg-surface-container-low px-2 py-2 text-xs font-semibold text-ink-dark"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              Q&amp;A Count &amp; Depth
            </label>
            <div className="flex gap-1.5">
              <select
                value={qaCount}
                onChange={(e) => setQaCount(Number(e.target.value))}
                className="w-16 rounded-xl bg-surface-container-low px-2 py-2 text-xs font-semibold tabular-nums text-ink-dark"
              >
                <option value={3}>3</option>
                <option value={4}>4</option>
                <option value={6}>6</option>
              </select>
              <select
                value={qaLevel}
                onChange={(e) =>
                  setQaLevel(
                    e.target.value as 'basic' | 'intermediate' | 'advanced' | 'research'
                  )
                }
                className="flex-1 min-w-0 rounded-xl bg-surface-container-low px-2 py-2 text-xs font-semibold text-ink-dark"
              >
                <option value="basic">Basic</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="research">Research</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              AI Model Tier
            </label>
            {isAdminOrReviewer ? (
              <select
                value={modelTier}
                onChange={(e) => setModelTier(e.target.value as AiModelTier)}
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
              >
                <option value="flash">Flash (gemini-4-hydrogen)</option>
                <option value="pro">Pro (gemini-4-neon)</option>
              </select>
            ) : (
              <div className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface-variant truncate">
                {capabilities.activeModelId || 'gemini-4-hydrogen'} (Studio Tier)
              </div>
            )}
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              Custom Study Focus
            </label>
            <input
              value={customFocus}
              onChange={(e) => setCustomFocus(e.target.value)}
              placeholder="e.g. Emphasize Sarf & Hanafi vs Shafi'i"
              className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
            />
          </div>
        </div>

        {/* Selection & Generation Action Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-3 border-t border-outline-variant/25">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <span className="px-3 py-1.5 rounded-xl bg-primary-fixed text-on-primary-fixed text-xs font-bold tabular-nums">
              {selectedCount} of 10 Selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAll}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Select All
              </button>
              <span className="text-outline-variant" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={deselectAll}
                className="text-xs font-semibold text-on-surface-variant hover:text-ink-dark"
              >
                Deselect All
              </button>
            </div>
            <div className="w-full sm:w-56 ms-auto lg:ms-4">
              <ProgressIndicator value={generatedCount} max={10} label="Pack Readiness" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAnyGenerating && (
              <SecondaryButton size="sm" icon="cancel" onClick={handleCancelGeneration}>
                Cancel Active Run
              </SecondaryButton>
            )}
            <SecondaryButton
              size="sm"
              icon="playlist_add_check"
              disabled={isAnyGenerating}
              onClick={handleGenerateMissing}
            >
              Generate Missing Only
            </SecondaryButton>
            <PrimaryButton
              size="md"
              icon={isAnyGenerating ? 'progress_activity' : 'auto_awesome'}
              disabled={selectedCount === 0 || isAnyGenerating}
              onClick={handleGenerateSelected}
            >
              {isAnyGenerating
                ? 'Generating Resources…'
                : `Generate Selected (${selectedCount})`}
            </PrimaryButton>
          </div>
        </div>
      </ClayCard>

      {/* 10 Resource Catalogue Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
        {RESOURCE_CATALOGUE.map((meta) => {
          const record = resources.find((r) => r.resourceTypeId === meta.id) ?? {
            id: `res-${activeHadith.id}-${meta.id}`,
            masterHadithId: activeHadith.id,
            resourceTypeId: meta.id,
            status: 'not_generated' as ResourceStatus,
            selected: false,
            provenance: 'ai_generated' as const,
            summary: '',
            arabicHighlights: '',
            banglaContent: '',
            bulletPoints: [],
            updatedAt: 'Not generated yet',
          };

          const latestFailedJob = generationJobs.find(
            (j) => j.resourceTypeId === meta.id && j.status === 'failed'
          );

          return (
            <ResourceSelectionCard
              key={meta.id}
              meta={meta}
              status={record.status}
              selected={record.selected}
              summary={record.summary}
              errorMessage={record.errorMessage}
              failedJob={latestFailedJob}
              onToggleSelect={() => toggleSelect(meta.id)}
              onInspect={() => setInspectingId(meta.id)}
              onRetry={() =>
                record.status === 'failed' && latestFailedJob
                  ? void handleRetryFailedJob(meta.id, latestFailedJob)
                  : void runGenerationForIds([meta.id])
              }
            />
          );
        })}
      </div>

      {/* Generation & Failure Job Lineage Panel */}
      {generationJobs.length > 0 && (
        <ClayCard className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Generation &amp; Failure Job History
              </p>
              <h2 className="font-serif text-lg font-bold text-ink-dark">
                Tracked Attempts for {activeHadith.id} ({generationJobs.length})
              </h2>
            </div>
            <SecondaryButton size="sm" onClick={() => setShowJobHistory((v) => !v)}>
              {showJobHistory ? 'Hide History' : 'Show Job Lineage'}
            </SecondaryButton>
          </div>

          {showJobHistory && (
            <div className="overflow-x-auto rounded-xl border border-outline-variant/30">
              <table className="w-full text-xs text-start">
                <thead className="bg-surface-container-low text-on-surface-variant uppercase text-[10px]">
                  <tr>
                    <th className="p-2.5 text-start">Resource</th>
                    <th className="p-2.5 text-start">Attempt</th>
                    <th className="p-2.5 text-start">Status</th>
                    <th className="p-2.5 text-start">Failure Category</th>
                    <th className="p-2.5 text-start">Sanitised Message</th>
                    <th className="p-2.5 text-start">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25 tabular-nums">
                  {generationJobs.map((job) => (
                    <tr key={job.id}>
                      <td className="p-2.5 font-semibold text-ink-dark">{job.resourceTypeId}</td>
                      <td className="p-2.5 font-mono">
                        #{job.attemptNumber}
                        {job.parentJobId ? ' (Retry)' : ''}
                      </td>
                      <td className="p-2.5 font-semibold">{job.status}</td>
                      <td className="p-2.5 font-mono text-[11px] text-error">
                        {job.failureCategory || '—'}
                      </td>
                      <td className="p-2.5 max-w-xs truncate text-on-surface-variant">
                        {job.sanitisedError || 'Completed'}
                      </td>
                      <td className="p-2.5">
                        {job.status === 'failed' && job.retryEligible && (
                          <button
                            type="button"
                            onClick={() => void handleRetryFailedJob(job.resourceTypeId, job)}
                            className="text-primary font-bold hover:underline"
                          >
                            Retry Job
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ClayCard>
      )}

      {/* Resource Detail Inspection, Inline Editor, Review & Version History Modal */}
      {inspectingResource && (
        <ResourceInspectorModal
          resource={inspectingResource}
          hadith={activeHadith}
          versions={resourceVersions}
          capabilities={capabilities}
          idToken={idToken}
          editorName={editorName}
          onClose={() => setInspectingId(null)}
          onSaveEdit={handleSaveEditedResource}
          onTransitionStatus={handleTransitionStatus}
          onRegenerate={(id) => runGenerationForIds([id])}
          onOpenRevision={onOpenRevision}
          onLogAudioListen={() => onLogAudioListen(activeHadith.id)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
