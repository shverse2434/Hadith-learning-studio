import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { getResourceMeta, RESOURCE_CATALOGUE } from '../data/resourceCatalogue';
import {
  addLessonToModuleApi,
  addModuleToPathApi,
  ApiServiceError,
  enrolInLearningPathApi,
  fetchLearningPathsApi,
  reorderModulesApi,
  saveLearningPathApi,
  updateLessonProgressApi,
} from '../services/api';
import { syncLearningPathToFirestore } from '../services/firestoreSync';
import {
  Assessment,
  GeneratedResource,
  GenerationLanguage,
  LearningDifficulty,
  LearningPack,
  LearningPath,
  LearningPathCategory,
  LearningPathEnrolment,
  LearningPathLesson,
  LearningPathModule,
  LearningPathVisibility,
  LessonProgressRecord,
  MasterHadith,
  ResourceTypeId,
} from '../types';
import {
  ClayCard,
  EmptyState,
  GlassPanel,
  PrimaryButton,
  ProgressIndicator,
  SecondaryButton,
} from './ui/DesignSystem';

const PATH_CATEGORIES: Array<{ value: LearningPathCategory; label: string }> = [
  { value: 'hadith_fundamentals', label: 'Hadith Fundamentals' },
  { value: 'hadith_vocabulary', label: 'Hadith Vocabulary' },
  { value: 'understanding_hadith', label: 'Understanding Hadith' },
  { value: 'hadith_narrators', label: 'Hadith Narrators (Rijal)' },
  { value: 'hadith_sciences', label: 'Hadith Sciences (Mustalah)' },
  { value: 'fiqh_through_hadith', label: 'Fiqh Through Hadith' },
  { value: 'selected_hadith_studies', label: 'Selected Hadith Studies' },
  { value: 'memorisation_revision', label: 'Memorisation & Revision' },
  { value: 'teacher_created_courses', label: 'Teacher-Created Courses' },
  { value: 'research_oriented_learning', label: 'Research-Oriented Learning' },
];

interface LearningPathsViewProps {
  hadiths: MasterHadith[];
  packs: LearningPack[];
  resourcesByHadith: Record<string, GeneratedResource[]>;
  assessments: Assessment[];
  activeTenantId: string;
  userId: string;
  isSignedIn: boolean;
  idToken?: string | null;
  initialPathId?: string | null;
  onOpenMasterHadith: (hadithId: string) => void;
  onOpenAssessment: (assessmentId: string) => void;
  onOpenGenerator: (hadithId: string) => void;
  onActivityRecorded?: () => void;
  onNotify: (msg: string) => void;
}

export const LearningPathsView: React.FC<LearningPathsViewProps> = ({
  hadiths,
  packs,
  resourcesByHadith,
  assessments,
  activeTenantId,
  userId,
  isSignedIn,
  idToken,
  initialPathId,
  onOpenMasterHadith,
  onOpenAssessment,
  onOpenGenerator,
  onActivityRecorded,
  onNotify,
}) => {
  const [subView, setSubView] = useState<'catalogue' | 'detail' | 'create'>('catalogue');
  const [loading, setLoading] = useState(true);
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [modules, setModules] = useState<LearningPathModule[]>([]);
  const [lessons, setLessons] = useState<LearningPathLesson[]>([]);
  const [enrolments, setEnrolments] = useState<LearningPathEnrolment[]>([]);
  const [lessonProgress, setLessonProgress] = useState<LessonProgressRecord[]>([]);

  const [categoryFilter, setCategoryFilter] = useState<'all' | LearningPathCategory>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | LearningDifficulty>('all');
  const [selectedPathId, setSelectedPathId] = useState<string | null>(initialPathId || null);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [activeStudyResourceId, setActiveStudyResourceId] = useState<ResourceTypeId | null>(null);

  // Path Creator Form
  const [pathTitle, setPathTitle] = useState('');
  const [pathBanglaTitle, setPathBanglaTitle] = useState('');
  const [pathDescription, setPathDescription] = useState('');
  const [pathCategory, setPathCategory] = useState<LearningPathCategory>('hadith_fundamentals');
  const [pathDifficulty, setPathDifficulty] = useState<LearningDifficulty>('beginner');
  const [pathLanguage, setPathLanguage] = useState<GenerationLanguage>('ar-bn');
  const [pathVisibility, setPathVisibility] = useState<LearningPathVisibility>('open_signed_in');
  const [pathObjectivesText, setPathObjectivesText] = useState(
    'Memorise authentic Arabic Matn\nUnderstand primary Bangla Fiqh principles'
  );
  const [targetCompletionDate, setTargetCompletionDate] = useState('');
  const [savingPath, setSavingPath] = useState(false);

  // Module / Lesson Inline Creators
  const [newModTitle, setNewModTitle] = useState('');
  const [newModDesc, setNewModDesc] = useState('');
  const [lessonTargetModId, setLessonTargetModId] = useState<string>('');
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonBanglaTitle, setNewLessonBanglaTitle] = useState('');
  const [newLessonHadithId, setNewLessonHadithId] = useState(hadiths[0]?.id || 'MH-BUK-0001');
  const [newLessonPackId, setNewLessonPackId] = useState('');
  const [newLessonAssessmentId, setNewLessonAssessmentId] = useState('');
  const [newLessonNotes, setNewLessonNotes] = useState('');
  const [newLessonResources, setNewLessonResources] = useState<ResourceTypeId[]>([
    'fiqh-note',
    'vocabulary',
    'flashcards',
  ]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchLearningPathsApi(idToken, activeTenantId);
      setPaths(res.paths);
      setModules(res.modules);
      setLessons(res.lessons);
      setEnrolments(res.enrolments);
      setLessonProgress(res.lessonProgress);
    } finally {
      setLoading(false);
    }
  }, [idToken, activeTenantId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (initialPathId) {
      setSelectedPathId(initialPathId);
      setSubView('detail');
    }
  }, [initialPathId]);

  const filteredPaths = useMemo(() => {
    return paths.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [paths, categoryFilter, difficultyFilter]);

  const activePath = useMemo(
    () => paths.find((p) => p.id === selectedPathId) ?? paths[0] ?? null,
    [paths, selectedPathId]
  );

  const activePathModules = useMemo(() => {
    if (!activePath) return [];
    return modules
      .filter((m) => m.learningPathId === activePath.id)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }, [modules, activePath]);

  const activePathLessons = useMemo(() => {
    if (!activePath) return [];
    return lessons
      .filter((l) => l.learningPathId === activePath.id)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }, [lessons, activePath]);

  useEffect(() => {
    if (activePath && activePathLessons.length > 0 && !activePathLessons.some((l) => l.id === selectedLessonId)) {
      setSelectedLessonId(activePathLessons[0].id);
    }
    if (activePathModules.length > 0 && !lessonTargetModId) {
      setLessonTargetModId(activePathModules[0].id);
    }
  }, [activePath, activePathLessons, selectedLessonId, activePathModules, lessonTargetModId]);

  const activeLesson = useMemo(
    () => activePathLessons.find((l) => l.id === selectedLessonId) ?? activePathLessons[0] ?? null,
    [activePathLessons, selectedLessonId]
  );

  const activeHadithForLesson = useMemo(
    () => (activeLesson ? hadiths.find((h) => h.id === activeLesson.masterHadithId) ?? null : null),
    [hadiths, activeLesson]
  );

  const activeResourcesForLesson = useMemo(() => {
    if (!activeLesson) return [];
    const list = resourcesByHadith[activeLesson.masterHadithId] ?? [];
    // Only display generated/approved/needs_review resources inside lessons
    return list.filter(
      (r) =>
        (activeLesson.includedResourceTypes.length === 0 ||
          activeLesson.includedResourceTypes.includes(r.resourceTypeId)) &&
        (r.status === 'generated' || r.status === 'approved' || r.status === 'needs_review')
    );
  }, [activeLesson, resourcesByHadith]);

  const getPathProgress = (pathId: string) => {
    const pathLessons = lessons.filter((l) => l.learningPathId === pathId);
    const completed = pathLessons.filter((l) =>
      lessonProgress.some((lp) => lp.lessonId === l.id && lp.status === 'completed')
    ).length;
    return { total: pathLessons.length, completed };
  };

  const getLessonProgressRecord = (lessonId: string): LessonProgressRecord | undefined =>
    lessonProgress.find((lp) => lp.lessonId === lessonId);

  const isEnrolled = (pathId: string) =>
    enrolments.some((e) => e.learningPathId === pathId);

  const canEditActivePath =
    Boolean(activePath) && (activePath!.ownerId === userId || isSignedIn);

  const handleEnrol = async (pathId: string) => {
    if (!idToken) {
      onNotify('Sign in with Google to enrol in structured Learning Paths.');
      return;
    }
    try {
      const enr = await enrolInLearningPathApi(pathId, idToken, activeTenantId);
      setEnrolments((prev) => [enr, ...prev.filter((e) => e.id !== enr.id)]);
      setSelectedPathId(pathId);
      setSubView('detail');
      onNotify('Enrolled in Learning Path.');
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Enrolment failed.');
    }
  };

  const handleCreatePath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idToken) {
      onNotify('Sign in with Google to create or edit Learning Paths.');
      return;
    }
    setSavingPath(true);
    try {
      const created = await saveLearningPathApi(
        {
          title: pathTitle.trim(),
          banglaTitle: pathBanglaTitle.trim(),
          description: pathDescription.trim(),
          category: pathCategory,
          difficulty: pathDifficulty,
          language: pathLanguage,
          visibility: pathVisibility,
          status: 'published',
          targetCompletionDate: targetCompletionDate || undefined,
          tenantId: activeTenantId,
          objectives: pathObjectivesText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
        },
        idToken
      );
      if (userId) void syncLearningPathToFirestore(created, userId);
      setPaths((prev) => [created, ...prev]);
      setSelectedPathId(created.id);
      setPathTitle('');
      setPathBanglaTitle('');
      setPathDescription('');
      setSubView('detail');
      onNotify(`Created Learning Path "${created.title}". Now add modules and lessons.`);
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Failed to create path.');
    } finally {
      setSavingPath(false);
    }
  };

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePath || !idToken || !newModTitle.trim()) return;
    try {
      const mod = await addModuleToPathApi(
        activePath.id,
        { title: newModTitle.trim(), description: newModDesc.trim() },
        idToken
      );
      setModules((prev) => [...prev, mod]);
      setLessonTargetModId(mod.id);
      setNewModTitle('');
      setNewModDesc('');
      onNotify(`Added module "${mod.title}".`);
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Failed to add module.');
    }
  };

  const handleMoveModule = async (modId: string, dir: -1 | 1) => {
    if (!activePath || !idToken) return;
    const ordered = [...activePathModules];
    const idx = ordered.findIndex((m) => m.id === modId);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= ordered.length) return;
    [ordered[idx], ordered[swapIdx]] = [ordered[swapIdx], ordered[idx]];
    try {
      const updated = await reorderModulesApi(
        activePath.id,
        ordered.map((m) => m.id),
        idToken
      );
      setModules((prev) => [
        ...prev.filter((m) => m.learningPathId !== activePath.id),
        ...updated,
      ]);
      onNotify('Updated module order.');
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Reorder failed.');
    }
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePath || !idToken || !lessonTargetModId || !newLessonTitle.trim()) return;
    try {
      const lesson = await addLessonToModuleApi(
        activePath.id,
        {
          learningPathId: activePath.id,
          moduleId: lessonTargetModId,
          title: newLessonTitle.trim(),
          banglaTitle: newLessonBanglaTitle.trim() || undefined,
          masterHadithId: newLessonHadithId,
          learningPackId: newLessonPackId || undefined,
          includedResourceTypes: newLessonResources,
          teacherNotes: newLessonNotes.trim() || undefined,
          assessmentId: newLessonAssessmentId || undefined,
          objectives: [],
        },
        idToken
      );
      setLessons((prev) => [...prev, lesson]);
      setSelectedLessonId(lesson.id);
      setNewLessonTitle('');
      setNewLessonBanglaTitle('');
      setNewLessonNotes('');
      onNotify(`Added lesson "${lesson.title}".`);
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Failed to add lesson.');
    }
  };

  const handleLessonAction = async (
    lessonId: string,
    action: 'start' | 'open_resource' | 'mark_practice' | 'complete',
    resourceTypeId?: ResourceTypeId
  ) => {
    if (!idToken) {
      onNotify('Sign in with Google to save structured lesson progress.');
      return;
    }
    try {
      const res = await updateLessonProgressApi(lessonId, action, {
        resourceTypeId,
        tenantId: activeTenantId,
        idToken,
      });
      setLessonProgress((prev) => [
        res.progress,
        ...prev.filter((lp) => lp.id !== res.progress.id),
      ]);
      if (action === 'complete') {
        onNotify('Lesson marked as completed.');
      } else if (action === 'mark_practice') {
        onNotify('Marked practice step complete.');
      } else if (action === 'start') {
        onNotify('Lesson started.');
      }
      onActivityRecorded?.();
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Progress update failed.');
    }
  };

  const activeStudyResource = activeStudyResourceId
    ? activeResourcesForLesson.find((r) => r.resourceTypeId === activeStudyResourceId) ?? null
    : null;

  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-12">
      {/* Header */}
      <GlassPanel className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Structured Curriculum Engine · Path → Module → Lesson → Master Hadith
            </p>
            <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark">
              Learning Paths &amp; Study Tracks
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton
              size="sm"
              icon="view_list"
              onClick={() => setSubView('catalogue')}
              className={subView === 'catalogue' ? 'ring-2 ring-primary/35' : ''}
            >
              Path Catalogue ({paths.length})
            </SecondaryButton>
            {activePath && (
              <SecondaryButton
                size="sm"
                icon="menu_book"
                onClick={() => setSubView('detail')}
                className={subView === 'detail' ? 'ring-2 ring-primary/35' : ''}
              >
                Active Curriculum
              </SecondaryButton>
            )}
            <PrimaryButton
              size="sm"
              icon="add_circle"
              onClick={() => setSubView('create')}
            >
              Create Learning Path
            </PrimaryButton>
          </div>
        </div>
      </GlassPanel>

      {/* 1. PATH CATALOGUE */}
      {subView === 'catalogue' && (
        <div className="space-y-5">
          <ClayCard className="p-4 flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by Path Category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | LearningPathCategory)}
              className="rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
            >
              <option value="all">All 10 Path Categories</option>
              {PATH_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as 'all' | LearningDifficulty)}
              className="rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
            >
              <option value="all">All Difficulty Levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="research">Research</option>
            </select>

            <span className="ms-auto text-xs text-on-surface-variant tabular-nums">
              {filteredPaths.length} structured track{filteredPaths.length === 1 ? '' : 's'}
            </span>
          </ClayCard>

          {loading ? (
            <ClayCard className="p-6 text-sm text-on-surface-variant">
              Loading Learning Paths…
            </ClayCard>
          ) : filteredPaths.length === 0 ? (
            <EmptyState
              icon="route"
              title="No Learning Paths Match Filter"
              description="Try clearing your filters or create a new bilingual Hadith Learning Path."
              actionLabel="Create Learning Path"
              onAction={() => setSubView('create')}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredPaths.map((path) => {
                const modCount = modules.filter((m) => m.learningPathId === path.id).length;
                const { total, completed } = getPathProgress(path.id);
                const enrolled = isEnrolled(path.id);
                const catLabel =
                  PATH_CATEGORIES.find((c) => c.value === path.category)?.label || path.category;

                return (
                  <ClayCard key={path.id} raised className="p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed text-[10px] font-bold uppercase">
                          {catLabel}
                        </span>
                        <span className="text-[10px] font-semibold uppercase text-secondary">
                          {path.difficulty} · {path.language.toUpperCase()}
                        </span>
                      </div>

                      <div>
                        <h2 className="text-[17px] font-bold text-ink-dark leading-snug">
                          {path.title}
                        </h2>
                        {path.banglaTitle && (
                          <p dir="ltr" lang="bn" className="font-bangla-script text-xs text-primary font-medium mt-0.5">
                            {path.banglaTitle}
                          </p>
                        )}
                      </div>

                      <p className="text-xs text-on-surface-variant leading-relaxed line-clamp-3">
                        {path.description}
                      </p>

                      <div className="flex items-center gap-4 text-[11px] font-semibold text-on-surface-variant tabular-nums">
                        <span>{modCount} Module{modCount === 1 ? '' : 's'}</span>
                        <span>·</span>
                        <span>{total} Lesson{total === 1 ? '' : 's'}</span>
                        <span>·</span>
                        <span>By {path.creatorName}</span>
                      </div>

                      {total > 0 && (
                        <ProgressIndicator value={completed} max={total} label="Your Progress" />
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-outline-variant/25">
                      {!enrolled && (
                        <PrimaryButton
                          size="sm"
                          icon="how_to_reg"
                          onClick={() => void handleEnrol(path.id)}
                          className="flex-1"
                        >
                          Enrol in Path
                        </PrimaryButton>
                      )}
                      <SecondaryButton
                        size="sm"
                        icon="arrow_forward"
                        onClick={() => {
                          setSelectedPathId(path.id);
                          setSubView('detail');
                        }}
                        className={enrolled ? 'w-full' : ''}
                      >
                        {enrolled ? 'Continue Path' : 'Inspect'}
                      </SecondaryButton>
                    </div>
                  </ClayCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. CREATE LEARNING PATH FORM */}
      {subView === 'create' && (
        <ClayCard className="p-6 max-w-3xl">
          <h2 className="font-serif text-xl font-bold text-ink-dark mb-4">
            Create New Structured Learning Path
          </h2>
          {!isSignedIn && (
            <div className="mb-4 rounded-xl bg-tertiary-fixed/60 p-3 text-xs text-on-tertiary-fixed">
              Sign in with Google from the sidebar or top bar to persist new Learning Paths to your account.
            </div>
          )}
          <form onSubmit={handleCreatePath} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Path Title (English)
                </label>
                <input
                  required
                  value={pathTitle}
                  onChange={(e) => setPathTitle(e.target.value)}
                  placeholder="e.g. Foundations of Hadith Sciences"
                  className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm text-ink-dark"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Bangla Title (বাংলা শিরোনাম)
                </label>
                <input
                  dir="ltr"
                  lang="bn"
                  value={pathBanglaTitle}
                  onChange={(e) => setPathBanglaTitle(e.target.value)}
                  placeholder="হাদিস শাস্ত্রের মৌলিক পাঠক্রম"
                  className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm font-bangla-script text-ink-dark"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Curriculum Description
              </label>
              <textarea
                required
                rows={3}
                value={pathDescription}
                onChange={(e) => setPathDescription(e.target.value)}
                placeholder="Describe target audience, Arabic + Bangla focus, and scholarly scope..."
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm text-ink-dark"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Category
                </label>
                <select
                  value={pathCategory}
                  onChange={(e) => setPathCategory(e.target.value as LearningPathCategory)}
                  className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
                >
                  {PATH_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Difficulty
                </label>
                <select
                  value={pathDifficulty}
                  onChange={(e) => setPathDifficulty(e.target.value as LearningDifficulty)}
                  className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="research">Research</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Language
                </label>
                <select
                  value={pathLanguage}
                  onChange={(e) => setPathLanguage(e.target.value as GenerationLanguage)}
                  className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
                >
                  <option value="ar-bn">Arabic + Bangla</option>
                  <option value="bn">Bangla Primary</option>
                  <option value="ar">Arabic Primary</option>
                  <option value="en">English + Arabic</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Visibility
                </label>
                <select
                  value={pathVisibility}
                  onChange={(e) => setPathVisibility(e.target.value as LearningPathVisibility)}
                  className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
                >
                  <option value="open_signed_in">Open to Signed-in Learners</option>
                  <option value="institution_shared">Institution Shared</option>
                  <option value="private_draft">Private Draft</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Learning Objectives (one per line)
                </label>
                <textarea
                  rows={3}
                  value={pathObjectivesText}
                  onChange={(e) => setPathObjectivesText(e.target.value)}
                  className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Optional Target Completion Date
                </label>
                <input
                  type="date"
                  value={targetCompletionDate}
                  onChange={(e) => setTargetCompletionDate(e.target.value)}
                  className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm text-ink-dark"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <PrimaryButton type="submit" size="md" icon="save" disabled={savingPath}>
                {savingPath ? 'Saving Path…' : 'Publish Learning Path'}
              </PrimaryButton>
              <SecondaryButton size="md" onClick={() => setSubView('catalogue')}>
                Cancel
              </SecondaryButton>
            </div>
          </form>
        </ClayCard>
      )}

      {/* 3. PATH DETAIL & LESSON WORKSPACE */}
      {subView === 'detail' && activePath && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left 4 cols: Curriculum Modules, Lessons & Editor */}
          <div className="xl:col-span-4 space-y-4">
            <ClayCard className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                    {PATH_CATEGORIES.find((c) => c.value === activePath.category)?.label}
                  </span>
                  <h2 className="font-serif text-xl font-bold text-ink-dark mt-0.5">
                    {activePath.title}
                  </h2>
                  {activePath.banglaTitle && (
                    <p dir="ltr" lang="bn" className="font-bangla-script text-xs text-primary font-medium">
                      {activePath.banglaTitle}
                    </p>
                  )}
                </div>
                {!isEnrolled(activePath.id) && (
                  <PrimaryButton size="sm" onClick={() => void handleEnrol(activePath.id)}>
                    Enrol
                  </PrimaryButton>
                )}
              </div>

              <ProgressIndicator
                value={getPathProgress(activePath.id).completed}
                max={Math.max(1, getPathProgress(activePath.id).total)}
                label="Curriculum Completion"
              />

              {activePath.objectives.length > 0 && (
                <ul className="space-y-1 text-xs text-on-surface-variant pt-1">
                  {activePath.objectives.map((obj, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="material-symbols-outlined text-[14px] text-primary mt-0.5">
                        check_circle
                      </span>
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              )}
            </ClayCard>

            {/* Module & Ordered Lesson Tree */}
            <div className="space-y-3">
              {activePathModules.map((mod, idx) => {
                const modLessons = activePathLessons.filter((l) => l.moduleId === mod.id);
                return (
                  <ClayCard key={mod.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                          Module {mod.orderIndex}
                        </p>
                        <h3 className="text-sm font-bold text-ink-dark">{mod.title}</h3>
                      </div>
                      {canEditActivePath && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void handleMoveModule(mod.id, -1)}
                            aria-label="Move module up"
                            className="p-1 rounded bg-surface-container-low text-on-surface-variant disabled:opacity-30"
                          >
                            <span className="material-symbols-outlined text-[15px]">arrow_upward</span>
                          </button>
                          <button
                            type="button"
                            disabled={idx === activePathModules.length - 1}
                            onClick={() => void handleMoveModule(mod.id, 1)}
                            aria-label="Move module down"
                            className="p-1 rounded bg-surface-container-low text-on-surface-variant disabled:opacity-30"
                          >
                            <span className="material-symbols-outlined text-[15px]">arrow_downward</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {modLessons.map((les) => {
                        const lp = getLessonProgressRecord(les.id);
                        const status = lp?.status || 'not_started';
                        const selected = activeLesson?.id === les.id;
                        return (
                          <button
                            key={les.id}
                            type="button"
                            onClick={() => {
                              setSelectedLessonId(les.id);
                              setActiveStudyResourceId(null);
                            }}
                            className={`w-full text-start p-2.5 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                              selected
                                ? 'bg-primary text-on-primary shadow-xs'
                                : 'bg-surface-container-low hover:bg-surface-container text-ink-dark'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate">
                                {les.orderIndex}. {les.title}
                              </p>
                              <p
                                className={`text-[10px] font-mono ${
                                  selected ? 'text-on-primary/80' : 'text-on-surface-variant'
                                }`}
                              >
                                {les.masterHadithId} · {status.replace('_', ' ')}
                              </p>
                            </div>
                            <span className="material-symbols-outlined text-[16px] shrink-0">
                              {status === 'completed'
                                ? 'task_alt'
                                : status === 'in_progress'
                                  ? 'pending'
                                  : 'play_circle'}
                            </span>
                          </button>
                        );
                      })}
                      {modLessons.length === 0 && (
                        <p className="text-xs text-on-surface-variant italic">
                          No lessons added to this module yet.
                        </p>
                      )}
                    </div>
                  </ClayCard>
                );
              })}
            </div>

            {/* Owner / Signed-In Module & Lesson Editor */}
            {activePath.ownerId === userId && (
              <ClayCard className="p-4 space-y-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Curriculum Builder
                </p>

                <form onSubmit={handleAddModule} className="space-y-2 border-b border-outline-variant/25 pb-3">
                  <p className="text-xs font-bold text-ink-dark">Add Module</p>
                  <input
                    required
                    value={newModTitle}
                    onChange={(e) => setNewModTitle(e.target.value)}
                    placeholder="Module title..."
                    className="w-full rounded-lg bg-surface-container-low px-3 py-1.5 text-xs text-ink-dark"
                  />
                  <input
                    value={newModDesc}
                    onChange={(e) => setNewModDesc(e.target.value)}
                    placeholder="Short module summary..."
                    className="w-full rounded-lg bg-surface-container-low px-3 py-1.5 text-xs text-ink-dark"
                  />
                  <SecondaryButton type="submit" size="sm" icon="add" className="w-full">
                    Add Module
                  </SecondaryButton>
                </form>

                {activePathModules.length > 0 && (
                  <form onSubmit={handleAddLesson} className="space-y-2">
                    <p className="text-xs font-bold text-ink-dark">Add Lesson</p>
                    <select
                      value={lessonTargetModId}
                      onChange={(e) => setLessonTargetModId(e.target.value)}
                      className="w-full rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs text-ink-dark"
                    >
                      {activePathModules.map((m) => (
                        <option key={m.id} value={m.id}>
                          Module {m.orderIndex}: {m.title}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      value={newLessonTitle}
                      onChange={(e) => setNewLessonTitle(e.target.value)}
                      placeholder="Lesson title..."
                      className="w-full rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs text-ink-dark"
                    />
                    <input
                      dir="ltr"
                      lang="bn"
                      value={newLessonBanglaTitle}
                      onChange={(e) => setNewLessonBanglaTitle(e.target.value)}
                      placeholder="Bangla lesson subtitle (optional)"
                      className="w-full rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs font-bangla-script text-ink-dark"
                    />
                    <select
                      value={newLessonHadithId}
                      onChange={(e) => setNewLessonHadithId(e.target.value)}
                      className="w-full rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs text-ink-dark"
                    >
                      {hadiths.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.id} — {h.title}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newLessonPackId}
                      onChange={(e) => setNewLessonPackId(e.target.value)}
                      className="w-full rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs text-ink-dark"
                    >
                      <option value="">Optional Learning Pack</option>
                      {packs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newLessonAssessmentId}
                      onChange={(e) => setNewLessonAssessmentId(e.target.value)}
                      className="w-full rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs text-ink-dark"
                    >
                      <option value="">Optional Linked Assessment</option>
                      {assessments.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                    </select>
                    <textarea
                      rows={2}
                      value={newLessonNotes}
                      onChange={(e) => setNewLessonNotes(e.target.value)}
                      placeholder="Teacher scholarly guidance notes..."
                      className="w-full rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs text-ink-dark"
                    />
                    <div className="flex flex-wrap gap-1">
                      {RESOURCE_CATALOGUE.map((r) => {
                        const checked = newLessonResources.includes(r.id);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() =>
                              setNewLessonResources((prev) =>
                                checked ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                              )
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              checked
                                ? 'bg-primary text-on-primary'
                                : 'bg-surface-container-low text-on-surface-variant'
                            }`}
                          >
                            {r.englishName}
                          </button>
                        );
                      })}
                    </div>
                    <PrimaryButton type="submit" size="sm" icon="post_add" className="w-full">
                      Add Lesson to Module
                    </PrimaryButton>
                  </form>
                )}
              </ClayCard>
            )}
          </div>

          {/* Right 8 cols: Active Lesson Workspace */}
          <div className="xl:col-span-8 space-y-5">
            {!activeLesson ? (
              <EmptyState
                icon="menu_book"
                title="Select or Create a Lesson"
                description="Choose a lesson from the curriculum tree on the left to study the Arabic Matn, Bangla translation, and generated resources."
              />
            ) : (
              <>
                <ClayCard raised className="p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-mono font-bold text-primary bg-primary-fixed/60 px-2 py-0.5 rounded">
                        {activeLesson.masterHadithId} · Lesson {activeLesson.orderIndex}
                      </span>
                      <h2 className="font-serif text-2xl font-bold text-ink-dark mt-1.5">
                        {activeLesson.title}
                      </h2>
                      {activeLesson.banglaTitle && (
                        <p dir="ltr" lang="bn" className="font-bangla-script text-sm text-primary font-medium mt-0.5">
                          {activeLesson.banglaTitle}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const lp = getLessonProgressRecord(activeLesson.id);
                        const status = lp?.status || 'not_started';
                        return (
                          <>
                            <span className="px-2.5 py-1 rounded-lg bg-surface-container-low text-xs font-bold uppercase text-ink-dark">
                              Status: {status.replace('_', ' ')}
                            </span>
                            {status === 'not_started' && (
                              <SecondaryButton
                                size="sm"
                                icon="play_arrow"
                                onClick={() => void handleLessonAction(activeLesson.id, 'start')}
                              >
                                Start Lesson
                              </SecondaryButton>
                            )}
                            {!lp?.practiceCompleted && (
                              <SecondaryButton
                                size="sm"
                                icon="checklist"
                                onClick={() =>
                                  void handleLessonAction(activeLesson.id, 'mark_practice')
                                }
                              >
                                Mark Practice Done
                              </SecondaryButton>
                            )}
                            {status !== 'completed' && (
                              <PrimaryButton
                                size="sm"
                                icon="task_alt"
                                onClick={() => void handleLessonAction(activeLesson.id, 'complete')}
                              >
                                Complete Lesson
                              </PrimaryButton>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {activeLesson.teacherNotes && (
                    <div className="rounded-xl bg-tertiary-fixed/40 border border-champagne-accent/30 p-3.5 text-xs text-ink-dark">
                      <span className="font-bold uppercase tracking-wider text-[10px] text-champagne-accent block mb-1">
                        Teacher Guidance Note
                      </span>
                      <p dir="ltr" lang="bn" className="font-bangla-script leading-relaxed">
                        {activeLesson.teacherNotes}
                      </p>
                    </div>
                  )}

                  {activeHadithForLesson && (
                    <div className="space-y-3">
                      <div className="rounded-xl bg-surface-container-low/70 p-4 border border-outline-variant/25">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-primary mb-2">
                          Arabic Original Matn · {activeHadithForLesson.book} #{activeHadithForLesson.hadithNumber}
                        </p>
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic-script text-xl sm:text-2xl text-ink-dark leading-[2.05]"
                        >
                          {activeHadithForLesson.arabicMatn}
                        </p>
                      </div>

                      <div className="rounded-xl bg-card-white p-4 border border-outline-variant/25">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-secondary mb-1.5">
                          Bangla Scholarly Translation
                        </p>
                        <p
                          dir="ltr"
                          lang="bn"
                          className="font-bangla-script text-sm sm:text-base text-ink-dark leading-[1.85]"
                        >
                          {activeHadithForLesson.banglaTranslation}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <SecondaryButton
                          size="sm"
                          icon="library_books"
                          onClick={() => onOpenMasterHadith(activeHadithForLesson.id)}
                        >
                          Open Full Master Hadith
                        </SecondaryButton>
                        <SecondaryButton
                          size="sm"
                          icon="auto_awesome"
                          onClick={() => onOpenGenerator(activeHadithForLesson.id)}
                        >
                          Generate / Manage 10 Resources
                        </SecondaryButton>
                        {activeLesson.assessmentId && (
                          <PrimaryButton
                            size="sm"
                            icon="quiz"
                            onClick={() => onOpenAssessment(activeLesson.assessmentId!)}
                          >
                            Take Lesson Assessment
                          </PrimaryButton>
                        )}
                      </div>
                    </div>
                  )}
                </ClayCard>

                {/* Included Step 3 Resources Inside Lesson */}
                <ClayCard className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-lg font-bold text-ink-dark">
                      Lesson Study Resources ({activeResourcesForLesson.length})
                    </h3>
                    <span className="text-xs text-on-surface-variant">
                      Only generated or approved Step 3 resources are shown
                    </span>
                  </div>

                  {activeResourcesForLesson.length === 0 ? (
                    <p className="text-xs text-on-surface-variant">
                      No generated resources match this lesson yet. Open the Resource Generator to produce them.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {activeResourcesForLesson.map((r) => {
                        const meta = getResourceMeta(r.resourceTypeId);
                        const opened = getLessonProgressRecord(activeLesson.id)?.openedResources.includes(
                          r.resourceTypeId
                        );
                        const active = activeStudyResourceId === r.resourceTypeId;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => {
                              setActiveStudyResourceId(r.resourceTypeId);
                              void handleLessonAction(activeLesson.id, 'open_resource', r.resourceTypeId);
                            }}
                            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                              active
                                ? 'bg-primary text-on-primary shadow-xs'
                                : 'bg-surface-container-low text-ink-dark hover:bg-surface-container'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]">{meta.icon}</span>
                            <span>{meta.englishName}</span>
                            {opened && (
                              <span className="material-symbols-outlined text-[14px]">check_circle</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeStudyResource && (
                    <div className="rounded-xl bg-surface-container-low p-4 space-y-2.5 border border-outline-variant/30">
                      <p className="text-xs font-bold text-primary">
                        {getResourceMeta(activeStudyResource.resourceTypeId).englishName} —{' '}
                        {getResourceMeta(activeStudyResource.resourceTypeId).banglaSubtitle}
                      </p>
                      {activeStudyResource.arabicHighlights && (
                        <p dir="rtl" lang="ar" className="font-arabic-script text-lg text-ink-dark">
                          {activeStudyResource.arabicHighlights}
                        </p>
                      )}
                      {activeStudyResource.banglaContent && (
                        <p dir="ltr" lang="bn" className="font-bangla-script text-sm text-ink-dark leading-relaxed">
                          {activeStudyResource.banglaContent}
                        </p>
                      )}
                      {activeStudyResource.bulletPoints.length > 0 && (
                        <ul className="list-disc ps-5 text-xs text-ink-dark space-y-1 font-bangla-script">
                          {activeStudyResource.bulletPoints.map((b, idx) => (
                            <li key={idx}>{b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </ClayCard>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
