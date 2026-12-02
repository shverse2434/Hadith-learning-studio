import React, { useState } from 'react';
import { getResourceMeta } from '../data/resourceCatalogue';
import { isResourceReady } from '../services/storage';
import {
  BackendCapabilities,
  GeneratedResource,
  LearningPack,
  LearningPackItem,
  MasterHadith,
  PackCategory,
  PackVisibility,
  ResourceTypeId,
} from '../types';
import { ResourceStructuredBody } from './ResourceInspectors';
import {
  ClayCard,
  EmptyState,
  PrimaryButton,
  ProgressIndicator,
  SecondaryButton,
} from './ui/DesignSystem';

interface LearningPackWorkspaceProps {
  packs: LearningPack[];
  hadiths: MasterHadith[];
  resourcesByHadith: Record<string, GeneratedResource[]>;
  capabilities: BackendCapabilities;
  idToken?: string | null;
  userId: string;
  activeTenantId?: string;
  onSavePack: (pack: LearningPack) => void;
  onOpenPackGenerator: (hadithId: string) => void;
  onOpenMasterHadith: (hadithId: string) => void;
  onStartRevisionForHadith: (hadithId: string) => void;
  onNotify: (msg: string) => void;
}

const VISIBILITY_LABELS: Record<PackVisibility, string> = {
  open_signed_in: 'Open to Signed-In Learners',
  private_draft: 'Private Draft',
  institution_shared: 'Institution Shared',
  class_assigned: 'Class / Circle Assigned',
};

const CATEGORY_LABELS: Record<PackCategory, string> = {
  individual: 'Single Hadith Pack',
  daily_study: 'Daily Study',
  weekly_lesson: 'Weekly Lesson',
  thematic: 'Thematic Topic Pack',
  classroom_lesson: 'Classroom Lesson',
  research_collection: 'Research Collection',
  exam_prep: 'Exam Preparation',
  memorisation_pack: 'Memorisation Pack',
};

export const LearningPackWorkspace: React.FC<LearningPackWorkspaceProps> = ({
  packs,
  hadiths,
  resourcesByHadith,
  capabilities,
  idToken,
  userId,
  activeTenantId,
  onSavePack,
  onOpenPackGenerator,
  onOpenMasterHadith,
  onStartRevisionForHadith,
  onNotify,
}) => {
  const [studyingPackId, setStudyingPackId] = useState<string | null>(null);
  const [studyHadithIdx, setStudyHadithIdx] = useState(0);
  const [studyResTab, setStudyResTab] = useState<ResourceTypeId | null>(null);

  const [showBuilder, setShowBuilder] = useState(false);
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [banglaTitle, setBanglaTitle] = useState('');
  const [description, setDescription] = useState('');
  const [packCategory, setPackCategory] = useState<PackCategory>('thematic');
  const [visibility, setVisibility] = useState<PackVisibility>('open_signed_in');
  const [assignedCircle, setAssignedCircle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [objectivesText, setObjectivesText] = useState('');
  const [builderItems, setBuilderItems] = useState<LearningPackItem[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  const openNewBuilder = () => {
    const firstHadith = hadiths[0];
    const readyIds = firstHadith
      ? (resourcesByHadith[firstHadith.id] ?? [])
          .filter(isResourceReady)
          .map((r) => r.resourceTypeId)
      : [];
    setEditingPackId(null);
    setTitle('');
    setBanglaTitle('');
    setDescription('');
    setPackCategory('thematic');
    setVisibility('open_signed_in');
    setAssignedCircle('');
    setDueDate('');
    setObjectivesText('');
    setBuilderItems(
      firstHadith && readyIds.length > 0
        ? [{ masterHadithId: firstHadith.id, includedResourceTypes: readyIds, order: 0 }]
        : []
    );
    setValidationError(null);
    setShowBuilder(true);
  };

  const openEditBuilder = (pack: LearningPack) => {
    setEditingPackId(pack.id);
    setTitle(pack.title);
    setBanglaTitle(pack.banglaTitle);
    setDescription(pack.description || '');
    setPackCategory(pack.packCategory || 'thematic');
    setVisibility(pack.visibility || 'open_signed_in');
    setAssignedCircle(pack.assignedCircle || '');
    setDueDate(pack.dueDate || '');
    setObjectivesText((pack.learningObjectives || []).join('\n'));
    if (pack.items && pack.items.length > 0) {
      setBuilderItems(pack.items);
    } else {
      const readyIds = (resourcesByHadith[pack.masterHadithId] ?? [])
        .filter(isResourceReady)
        .map((r) => r.resourceTypeId);
      setBuilderItems([
        {
          masterHadithId: pack.masterHadithId,
          includedResourceTypes: readyIds,
          order: 0,
        },
      ]);
    }
    setValidationError(null);
    setShowBuilder(true);
  };

  const toggleHadithInPack = (hadithId: string) => {
    const exists = builderItems.some((i) => i.masterHadithId === hadithId);
    if (exists) {
      setBuilderItems((prev) =>
        prev
          .filter((i) => i.masterHadithId !== hadithId)
          .map((item, idx) => ({ ...item, order: idx }))
      );
      return;
    }
    const readyIds = (resourcesByHadith[hadithId] ?? [])
      .filter(isResourceReady)
      .map((r) => r.resourceTypeId);
    setBuilderItems((prev) => [
      ...prev,
      {
        masterHadithId: hadithId,
        includedResourceTypes: readyIds,
        order: prev.length,
      },
    ]);
  };

  const toggleResourceInItem = (hadithId: string, resourceTypeId: ResourceTypeId) => {
    setBuilderItems((prev) =>
      prev.map((item) => {
        if (item.masterHadithId !== hadithId) return item;
        const has = item.includedResourceTypes.includes(resourceTypeId);
        return {
          ...item,
          includedResourceTypes: has
            ? item.includedResourceTypes.filter((id) => id !== resourceTypeId)
            : [...item.includedResourceTypes, resourceTypeId],
        };
      })
    );
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= builderItems.length) return;
    const copy = [...builderItems];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setBuilderItems(copy.map((item, i) => ({ ...item, order: i })));
  };

  const handleSaveBuilder = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (!title.trim()) {
      setValidationError('Pack title is required.');
      return;
    }
    if (builderItems.length === 0) {
      setValidationError('Select at least one Master Hadith for the Learning Pack.');
      return;
    }
    const sanitizedItems = builderItems.filter((i) => i.includedResourceTypes.length > 0);
    if (sanitizedItems.length === 0) {
      setValidationError(
        'Each included Hadith must have at least one generated/saved resource selected. Generate resources first in Selective Resource Studio.'
      );
      return;
    }

    const primaryHadith = hadiths.find((h) => h.id === sanitizedItems[0].masterHadithId);
    const packPayload: LearningPack = {
      id: editingPackId || `pack-${Date.now()}`,
      masterHadithId: sanitizedItems[0].masterHadithId,
      hadithIds: sanitizedItems.map((i) => i.masterHadithId),
      items: sanitizedItems,
      title: title.trim(),
      banglaTitle: banglaTitle.trim() || primaryHadith?.banglaTitle || '',
      description: description.trim(),
      learningObjectives: objectivesText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      packCategory,
      visibility,
      assignedCircle: assignedCircle.trim() || undefined,
      dueDate: dueDate || undefined,
      arabicExcerpt: primaryHadith?.arabicMatn || '',
      generatedCount: sanitizedItems.reduce((a, i) => a + i.includedResourceTypes.length, 0),
      totalCount: sanitizedItems.reduce((a, i) => a + i.includedResourceTypes.length, 0),
      lastStudied: 'Just now',
      ownerId: userId,
      tenantId: activeTenantId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isDemoData: false,
    };

    try {
      const resp = await fetch('/api/learning-packs/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(packPayload),
      });
      if (!resp.ok) {
        const d = await resp.json().catch(() => ({}));
        setValidationError(d.error || 'Learning Pack validation failed.');
        return;
      }
    } catch {
      // Allow local validation fallback if offline
    }

    onSavePack(packPayload);
    setShowBuilder(false);
    onNotify(`Saved Learning Pack "${packPayload.title}".`);
  };

  const studyingPack = studyingPackId ? packs.find((p) => p.id === studyingPackId) : null;

  if (studyingPack) {
    const packItems: LearningPackItem[] =
      studyingPack.items && studyingPack.items.length > 0
        ? studyingPack.items
        : [
            {
              masterHadithId: studyingPack.masterHadithId,
              includedResourceTypes: (resourcesByHadith[studyingPack.masterHadithId] ?? [])
                .filter(isResourceReady)
                .map((r) => r.resourceTypeId),
              order: 0,
            },
          ];

    const currentItem = packItems[studyHadithIdx] ?? packItems[0];
    const currentHadith = hadiths.find((h) => h.id === currentItem.masterHadithId);
    const availableResources = (resourcesByHadith[currentItem.masterHadithId] ?? []).filter(
      (r) =>
        isResourceReady(r) &&
        (currentItem.includedResourceTypes.length === 0 ||
          currentItem.includedResourceTypes.includes(r.resourceTypeId))
    );
    const selectedResource =
      availableResources.find((r) => r.resourceTypeId === studyResTab) ?? availableResources[0];

    return (
      <div className="flex flex-col w-full pb-12 pt-5 lg:pt-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => setStudyingPackId(null)}
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline mb-1"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Back to All Learning Packs</span>
            </button>
            <h1 className="font-serif text-[26px] font-bold text-ink-dark">
              {studyingPack.title} —{' '}
              <span className="font-bangla-script">{studyingPack.banglaTitle}</span>
            </h1>
            <p className="text-xs text-on-surface-variant">
              {CATEGORY_LABELS[studyingPack.packCategory || 'individual']} ·{' '}
              {VISIBILITY_LABELS[studyingPack.visibility || 'open_signed_in']} ·{' '}
              {packItems.length} Master Hadith{packItems.length > 1 ? 's' : ''}
            </p>
          </div>
          {currentHadith && (
            <PrimaryButton
              size="sm"
              icon="style"
              onClick={() => onStartRevisionForHadith(currentHadith.id)}
            >
              Practice in Revision Studio
            </PrimaryButton>
          )}
        </div>

        {/* Multi-Hadith Navigation Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {packItems.map((item, idx) => {
            const h = hadiths.find((x) => x.id === item.masterHadithId);
            return (
              <button
                key={item.masterHadithId}
                type="button"
                onClick={() => {
                  setStudyHadithIdx(idx);
                  setStudyResTab(null);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap ${
                  idx === studyHadithIdx
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-card-white border border-outline-variant/40 text-ink-dark'
                }`}
              >
                {idx + 1}. {h?.id || item.masterHadithId} {h ? `— ${h.title}` : ''}
              </button>
            );
          })}
        </div>

        {currentHadith && (
          <ClayCard className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-primary">{currentHadith.id}</span>
              <span className="text-xs text-on-surface-variant">
                {currentHadith.book} #{currentHadith.hadithNumber} · {currentHadith.gradeLabel}
              </span>
            </div>
            <p dir="rtl" lang="ar" className="font-arabic-script text-2xl text-ink-dark leading-[2.1]">
              {currentHadith.arabicMatn}
            </p>
            <p
              dir="ltr"
              lang="bn"
              className="font-bangla-script text-base text-on-surface-variant leading-relaxed"
            >
              {currentHadith.banglaTranslation}
            </p>
          </ClayCard>
        )}

        {/* Attached Resources Tabs & Unified Body */}
        {availableResources.length === 0 ? (
          <EmptyState
            icon="auto_awesome"
            title="No Generated Resources Attached Yet"
            description="Generate resources in Selective Resource Studio for this Master Hadith to study them inside this pack."
            actionLabel="Open Resource Studio"
            onAction={() => onOpenPackGenerator(currentItem.masterHadithId)}
          />
        ) : (
          <ClayCard className="p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-1.5 border-b border-outline-variant/25 pb-3">
              {availableResources.map((r) => {
                const meta = getResourceMeta(r.resourceTypeId);
                const active = selectedResource?.resourceTypeId === r.resourceTypeId;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setStudyResTab(r.resourceTypeId)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface-variant hover:text-ink-dark'
                    }`}
                  >
                    {meta.number} · {meta.englishName}
                  </button>
                );
              })}
            </div>

            {selectedResource && (
              <ResourceStructuredBody
                resource={selectedResource}
                capabilities={capabilities}
                idToken={idToken}
                onOpenRevision={() => onStartRevisionForHadith(currentItem.masterHadithId)}
                onNotify={onNotify}
              />
            )}
          </ClayCard>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full pb-12 pt-5 lg:pt-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
            Single &amp; Multi-Hadith Complete Study Bundles
          </p>
          <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark">
            My Learning Packs
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SecondaryButton
            size="md"
            icon="history_edu"
            onClick={() => onStartRevisionForHadith(hadiths[0]?.id || 'MH-BUK-0001')}
          >
            Revision Studio
          </SecondaryButton>
          <PrimaryButton size="md" icon="add" onClick={openNewBuilder}>
            Create Complete Pack
          </PrimaryButton>
        </div>
      </div>

      {/* Pack Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {packs.map((pack) => {
          const hadithCount = pack.items?.length ?? pack.hadithIds?.length ?? 1;
          return (
            <ClayCard key={pack.id} className="p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-champagne-accent">
                    {CATEGORY_LABELS[pack.packCategory || 'individual']} · {hadithCount} Hadith
                    {hadithCount > 1 ? 's' : ''}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-surface-container-low text-[10px] font-semibold text-on-surface-variant">
                    {VISIBILITY_LABELS[pack.visibility || 'open_signed_in']}
                  </span>
                </div>

                <div>
                  <h2 className="text-[19px] font-bold text-ink-dark">
                    {pack.title} —{' '}
                    <span className="font-bangla-script">{pack.banglaTitle}</span>
                  </h2>
                  {pack.assignedCircle && (
                    <p className="text-xs text-primary mt-0.5">
                      Circle: {pack.assignedCircle} {pack.dueDate ? `· Due ${pack.dueDate}` : ''}
                    </p>
                  )}
                </div>

                {pack.arabicExcerpt && (
                  <div className="bg-surface-container-low/80 rounded-xl p-4">
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic-script text-[18px] text-ink-dark text-start leading-[1.9] line-clamp-2"
                    >
                      {pack.arabicExcerpt}
                    </p>
                  </div>
                )}

                <ProgressIndicator
                  value={pack.generatedCount}
                  max={pack.totalCount}
                  label="Ready Resources"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <PrimaryButton
                  size="sm"
                  icon="menu_book"
                  onClick={() => {
                    setStudyingPackId(pack.id);
                    setStudyHadithIdx(0);
                    setStudyResTab(null);
                  }}
                  className="flex-1"
                >
                  Study Complete Pack
                </PrimaryButton>
                <SecondaryButton
                  size="sm"
                  icon="edit"
                  onClick={() => openEditBuilder(pack)}
                >
                  Configure Pack
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  icon="auto_awesome"
                  onClick={() => onOpenPackGenerator(pack.masterHadithId)}
                >
                  Studio
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  icon="article"
                  onClick={() => onOpenMasterHadith(pack.masterHadithId)}
                >
                  Hadith
                </SecondaryButton>
              </div>
            </ClayCard>
          );
        })}
      </div>

      {/* Multi-Hadith Complete Learning Pack Builder Modal */}
      {showBuilder && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-ink-dark/45 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-card-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-outline-variant/40 my-auto max-h-[92vh] overflow-y-auto space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-serif text-2xl font-bold text-ink-dark">
                  {editingPackId ? 'Edit Learning Pack' : 'Create Complete Learning Pack'}
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Bundle one or multiple Master Hadiths with their verified &amp; generated
                  resources.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="w-8 h-8 rounded-lg hover:bg-surface-container-low flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {validationError && (
              <div className="rounded-xl bg-error-container/70 p-3 text-xs font-semibold text-on-error-container">
                {validationError}
              </div>
            )}

            <form onSubmit={handleSaveBuilder} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Pack Title (English)
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Foundations of Sincerity & Revelation"
                    className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-xs text-ink-dark"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Bangla Title (বাংলা শিরোনাম)
                  </label>
                  <input
                    value={banglaTitle}
                    onChange={(e) => setBanglaTitle(e.target.value)}
                    placeholder="ইখলাস ও ওহীর মৌলিক পাঠ"
                    className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-xs font-bangla-script text-ink-dark"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Pack Category
                  </label>
                  <select
                    value={packCategory}
                    onChange={(e) => setPackCategory(e.target.value as PackCategory)}
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Visibility &amp; Sharing
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as PackVisibility)}
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                  >
                    {Object.entries(VISIBILITY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Assigned Circle / Class (Optional)
                  </label>
                  <input
                    value={assignedCircle}
                    onChange={(e) => setAssignedCircle(e.target.value)}
                    placeholder="e.g. Bukhari Seminar Circle A"
                    className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-xs text-ink-dark"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Target / Due Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-xs text-ink-dark"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Learning Objectives (one per line)
                </label>
                <textarea
                  rows={2}
                  value={objectivesText}
                  onChange={(e) => setObjectivesText(e.target.value)}
                  placeholder="Understand juristic rulings on Niyyah&#10;Master vocabulary roots in Bukhari #1"
                  className="w-full rounded-xl bg-surface-container-low p-3 text-xs text-ink-dark"
                />
              </div>

              {/* Multi-Hadith & Ready Resource Picker */}
              <div className="space-y-3 pt-2 border-t border-outline-variant/25">
                <p className="text-xs font-bold text-ink-dark">
                  Select Master Hadiths &amp; Ready Resources (only generated/saved resources may
                  be attached)
                </p>

                <div className="flex flex-wrap gap-2">
                  {hadiths.map((h) => {
                    const included = builderItems.some((i) => i.masterHadithId === h.id);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => toggleHadithInPack(h.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                          included
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container-low text-ink-dark border-outline-variant/35'
                        }`}
                      >
                        {included ? '✓ ' : '+ '}
                        {h.id} — {h.title}
                      </button>
                    );
                  })}
                </div>

                {builderItems.map((item, idx) => {
                  const h = hadiths.find((x) => x.id === item.masterHadithId);
                  const resList = resourcesByHadith[item.masterHadithId] ?? [];
                  const readyResources = resList.filter(isResourceReady);
                  return (
                    <div
                      key={item.masterHadithId}
                      className="rounded-xl bg-surface-container-low/75 p-4 border border-outline-variant/35 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-primary">
                          #{idx + 1} · {item.masterHadithId} — {h?.title}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveItem(idx, -1)}
                            className="px-2 py-0.5 rounded bg-card-white text-[11px] font-semibold disabled:opacity-40"
                          >
                            Up
                          </button>
                          <button
                            type="button"
                            disabled={idx === builderItems.length - 1}
                            onClick={() => moveItem(idx, 1)}
                            className="px-2 py-0.5 rounded bg-card-white text-[11px] font-semibold disabled:opacity-40"
                          >
                            Down
                          </button>
                        </div>
                      </div>

                      {readyResources.length === 0 ? (
                        <div className="flex items-center justify-between text-xs text-error">
                          <span>No generated resources ready for {item.masterHadithId}.</span>
                          <button
                            type="button"
                            onClick={() => {
                              setShowBuilder(false);
                              onOpenPackGenerator(item.masterHadithId);
                            }}
                            className="font-bold text-primary hover:underline"
                          >
                            Generate in Studio →
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {readyResources.map((r) => {
                            const meta = getResourceMeta(r.resourceTypeId);
                            const checked = item.includedResourceTypes.includes(r.resourceTypeId);
                            return (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() =>
                                  toggleResourceInItem(item.masterHadithId, r.resourceTypeId)
                                }
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                                  checked
                                    ? 'bg-primary-fixed text-on-primary-fixed border-primary/35'
                                    : 'bg-card-white text-on-surface-variant border-outline-variant/35'
                                }`}
                              >
                                {checked ? '✓ ' : ''}
                                {meta.number} {meta.englishName}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-outline-variant/25">
                <SecondaryButton size="sm" onClick={() => setShowBuilder(false)}>
                  Cancel
                </SecondaryButton>
                <PrimaryButton type="submit" size="md" icon="save">
                  Save Complete Learning Pack
                </PrimaryButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
