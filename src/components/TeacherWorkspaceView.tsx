import React, { useCallback, useEffect, useState } from 'react';
import {
  ApiServiceError,
  createClassAssignmentApi,
  createInstitutionClassApi,
  enrolInClassApi,
  fetchInstitutionClassesApi,
  fetchTeacherWorkspaceApi,
  gradeSubjectiveAttemptApi,
} from '../services/api';
import {
  Assessment,
  AssessmentAttempt,
  ClassMembership,
  InstitutionClass,
  LearningAssignment,
  LearningPack,
  LearningPath,
} from '../types';
import {
  ClayCard,
  EmptyState,
  GlassPanel,
  PrimaryButton,
  SecondaryButton,
} from './ui/DesignSystem';

interface TeacherWorkspaceViewProps {
  activeTenantId: string;
  tenantName: string;
  packs: LearningPack[];
  learningPaths: LearningPath[];
  assessments: Assessment[];
  isSignedIn: boolean;
  isTeacherOrAdmin: boolean;
  idToken?: string | null;
  onOpenLearningPath: (pathId: string) => void;
  onOpenAssessment: (assessmentId: string) => void;
  onNotify: (msg: string) => void;
}

export const TeacherWorkspaceView: React.FC<TeacherWorkspaceViewProps> = ({
  activeTenantId,
  tenantName,
  packs,
  learningPaths,
  assessments,
  isSignedIn,
  isTeacherOrAdmin,
  idToken,
  onOpenLearningPath,
  onOpenAssessment,
  onNotify,
}) => {
  const [tab, setTab] = useState<'classes' | 'grading' | 'analytics'>('classes');
  const [loading, setLoading] = useState(true);

  const [classes, setClasses] = useState<InstitutionClass[]>([]);
  const [myMemberships, setMyMemberships] = useState<ClassMembership[]>([]);
  const [assignments, setAssignments] = useState<LearningAssignment[]>([]);

  // Teacher-only full payload
  const [allMemberships, setAllMemberships] = useState<ClassMembership[]>([]);
  const [submissionsAwaitingReview, setSubmissionsAwaitingReview] = useState<AssessmentAttempt[]>([]);
  const [recentAttempts, setRecentAttempts] = useState<AssessmentAttempt[]>([]);
  const [teacherAnalytics, setTeacherAnalytics] = useState<{
    enrolledStudentsCount: number;
    activeLearnersCount: number;
    assignmentsCount: number;
    pendingSubmissionsCount: number;
    gradedSubmissionsCount: number;
    averageAssessmentPerformance: number | null;
    difficultQuestions: Array<{
      questionId: string;
      prompt: string;
      missRatePercent: number;
      attempts: number;
    }>;
  } | null>(null);

  // Create class form
  const [clsTitle, setClsTitle] = useState('');
  const [clsBanglaTitle, setClsBanglaTitle] = useState('');
  const [clsDesc, setClsDesc] = useState('');
  const [clsType, setClsType] = useState<'class' | 'study_group'>('class');
  const [clsPathId, setClsPathId] = useState('');
  const [creatingClass, setCreatingClass] = useState(false);

  // Create assignment form
  const [asgnClassId, setAsgnClassId] = useState('');
  const [asgnTitle, setAsgnTitle] = useState('');
  const [asgnInstructions, setAsgnInstructions] = useState('');
  const [asgnPathId, setAsgnPathId] = useState('');
  const [asgnPackId, setAsgnPackId] = useState('');
  const [asgnAssessmentId, setAsgnAssessmentId] = useState('');
  const [asgnDueDate, setAsgnDueDate] = useState('');
  const [creatingAsgn, setCreatingAsgn] = useState(false);

  // Grading modal/inline state
  const [gradingAttempt, setGradingAttempt] = useState<AssessmentAttempt | null>(null);
  const [scoreEdits, setScoreEdits] = useState<
    Record<string, { marksAwarded: number; feedback: string; overrideReason: string }>
  >({});
  const [overallFeedback, setOverallFeedback] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const pub = await fetchInstitutionClassesApi(activeTenantId, idToken);
      setClasses(pub.classes);
      setMyMemberships(pub.myMemberships);
      setAssignments(pub.assignments);
      if (pub.classes.length > 0 && !asgnClassId) {
        setAsgnClassId(pub.classes[0].id);
      }

      if (isTeacherOrAdmin && idToken) {
        try {
          const tw = await fetchTeacherWorkspaceApi(activeTenantId, idToken);
          setClasses(tw.classes);
          setAllMemberships(tw.memberships);
          setAssignments(tw.assignments);
          setSubmissionsAwaitingReview(tw.submissionsAwaitingReview);
          setRecentAttempts(tw.recentAttempts);
          setTeacherAnalytics(tw.analytics);
        } catch {
          // Non-teacher role gracefully stays on open member view
        }
      }
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, idToken, isTeacherOrAdmin, asgnClassId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleJoinClass = async (classId: string) => {
    if (!idToken) {
      onNotify('Sign in with Google to enrol in institutional classes.');
      return;
    }
    try {
      const mem = await enrolInClassApi(classId, activeTenantId, idToken);
      setMyMemberships((prev) => [mem, ...prev.filter((m) => m.id !== mem.id)]);
      onNotify('Enrolled in class.');
      void loadData();
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Class enrolment failed.');
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idToken || !clsTitle.trim()) return;
    setCreatingClass(true);
    try {
      const created = await createInstitutionClassApi(
        {
          tenantId: activeTenantId,
          title: clsTitle.trim(),
          banglaTitle: clsBanglaTitle.trim() || undefined,
          description: clsDesc.trim(),
          studyGroupType: clsType,
          learningPathIds: clsPathId ? [clsPathId] : [],
        },
        idToken
      );
      setClasses((prev) => [created, ...prev]);
      setAsgnClassId(created.id);
      setClsTitle('');
      setClsBanglaTitle('');
      setClsDesc('');
      onNotify(`Created class "${created.title}".`);
      void loadData();
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Could not create class.');
    } finally {
      setCreatingClass(false);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idToken || !asgnClassId || !asgnTitle.trim()) return;
    setCreatingAsgn(true);
    try {
      const created = await createClassAssignmentApi(
        asgnClassId,
        {
          classId: asgnClassId,
          title: asgnTitle.trim(),
          instructions: asgnInstructions.trim() || undefined,
          learningPathId: asgnPathId || undefined,
          learningPackId: asgnPackId || undefined,
          assessmentId: asgnAssessmentId || undefined,
          dueDate: asgnDueDate ? new Date(asgnDueDate).toISOString() : undefined,
        },
        idToken
      );
      setAssignments((prev) => [created, ...prev]);
      setAsgnTitle('');
      setAsgnInstructions('');
      onNotify(`Published assignment "${created.title}" and notified enrolled students.`);
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Failed to publish assignment.');
    } finally {
      setCreatingAsgn(false);
    }
  };

  const openAttemptForGrading = (attempt: AssessmentAttempt) => {
    setGradingAttempt(attempt);
    setOverallFeedback(attempt.teacherFeedback || '');
    const init: Record<string, { marksAwarded: number; feedback: string; overrideReason: string }> = {};
    for (const fb of attempt.questionFeedback ?? []) {
      init[fb.questionId] = {
        marksAwarded: fb.marksAwarded,
        feedback: fb.teacherFeedback || '',
        overrideReason: '',
      };
    }
    setScoreEdits(init);
  };

  const handleSubmitGrading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingAttempt || !idToken) return;
    setSavingGrade(true);
    try {
      const scores = Object.entries(scoreEdits).map(([questionId, val]) => ({
        questionId,
        marksAwarded: Number(val.marksAwarded) || 0,
        feedback: val.feedback.trim() || undefined,
        overrideReason: val.overrideReason.trim() || undefined,
      }));
      const updated = await gradeSubjectiveAttemptApi(
        gradingAttempt.id,
        {
          scores,
          overallFeedback: overallFeedback.trim() || undefined,
          releaseResult: true,
        },
        idToken
      );
      setSubmissionsAwaitingReview((prev) => prev.filter((a) => a.id !== updated.id));
      setRecentAttempts((prev) => [updated, ...prev.filter((a) => a.id !== updated.id)]);
      setGradingAttempt(null);
      onNotify(
        `Graded & released result: ${updated.totalScore}/${updated.totalPossible} (${updated.percentage}%).`
      );
      void loadData();
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Grading failed.');
    } finally {
      setSavingGrade(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-12">
      <GlassPanel className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              {tenantName} · Open Institutional Enrolment &amp; Verified Teaching Tools
            </p>
            <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark">
              Classes, Study Circles &amp; Teacher Workspace
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton
              size="sm"
              icon="groups"
              onClick={() => setTab('classes')}
              className={tab === 'classes' ? 'ring-2 ring-primary/35' : ''}
            >
              Classes &amp; Assignments ({classes.length})
            </SecondaryButton>
            {isTeacherOrAdmin && (
              <>
                <SecondaryButton
                  size="sm"
                  icon="rate_review"
                  onClick={() => setTab('grading')}
                  className={tab === 'grading' ? 'ring-2 ring-primary/35' : ''}
                >
                  Subjective Grading ({submissionsAwaitingReview.length})
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  icon="analytics"
                  onClick={() => setTab('analytics')}
                  className={tab === 'analytics' ? 'ring-2 ring-primary/35' : ''}
                >
                  Class Analytics
                </SecondaryButton>
              </>
            )}
          </div>
        </div>
      </GlassPanel>

      {/* 1. CLASSES & OPEN INSTITUTIONAL ENROLMENT */}
      {tab === 'classes' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className={isTeacherOrAdmin ? 'xl:col-span-7 space-y-5' : 'xl:col-span-12 space-y-5'}>
            {loading ? (
              <ClayCard className="p-6 text-sm text-on-surface-variant">Loading classes…</ClayCard>
            ) : classes.length === 0 ? (
              <EmptyState
                icon="school"
                title="No Classes Created Yet"
                description="Verified teachers and institution admins can create Hadith classes and study circles here."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {classes.map((cls) => {
                  const joined = myMemberships.some(
                    (m) => m.classId === cls.id && m.status === 'active'
                  );
                  const clsAssignments = assignments.filter((a) => a.classId === cls.id);
                  const rosterCount = allMemberships.filter((m) => m.classId === cls.id).length;

                  return (
                    <ClayCard key={cls.id} raised className="p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed text-[10px] font-bold uppercase">
                            {cls.studyGroupType === 'study_group' ? 'Study Circle' : 'Class'}
                          </span>
                          <span className="text-[11px] font-semibold text-secondary">
                            Open to Institution Members
                          </span>
                        </div>
                        <h2 className="text-[17px] font-bold text-ink-dark">{cls.title}</h2>
                        {cls.banglaTitle && (
                          <p dir="ltr" lang="bn" className="font-bangla-script text-xs text-primary">
                            {cls.banglaTitle}
                          </p>
                        )}
                        <p className="text-xs text-on-surface-variant leading-relaxed">
                          {cls.description}
                        </p>
                        <p className="text-[11px] text-on-surface-variant tabular-nums">
                          Instructor: <span className="font-semibold text-ink-dark">{cls.teacherName}</span>
                          {isTeacherOrAdmin ? ` · ${rosterCount} members` : ''}
                        </p>

                        {clsAssignments.length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-outline-variant/25">
                            <p className="text-[10px] font-bold uppercase text-primary">
                              Published Assignments ({clsAssignments.length})
                            </p>
                            {clsAssignments.map((asgn) => (
                              <div
                                key={asgn.id}
                                className="rounded-lg bg-surface-container-low p-2.5 text-xs flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-ink-dark truncate">{asgn.title}</p>
                                  {asgn.dueDate && (
                                    <p className="text-[10px] text-on-surface-variant tabular-nums">
                                      Due {new Date(asgn.dueDate).toLocaleDateString()}
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {asgn.learningPathId && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenLearningPath(asgn.learningPathId!)}
                                      className="px-2 py-0.5 rounded bg-card-white text-primary font-bold text-[10px]"
                                    >
                                      Path
                                    </button>
                                  )}
                                  {asgn.assessmentId && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenAssessment(asgn.assessmentId!)}
                                      className="px-2 py-0.5 rounded bg-primary text-on-primary font-bold text-[10px]"
                                    >
                                      Exam
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        {joined ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                            <span className="material-symbols-outlined text-[16px]">check_circle</span>
                            <span>Enrolled in Class</span>
                          </span>
                        ) : (
                          <PrimaryButton
                            size="sm"
                            icon="how_to_reg"
                            onClick={() => void handleJoinClass(cls.id)}
                            className="w-full"
                          >
                            {isSignedIn ? 'Enrol in Class' : 'Sign In to Enrol'}
                          </PrimaryButton>
                        )}
                      </div>
                    </ClayCard>
                  );
                })}
              </div>
            )}

            {!isTeacherOrAdmin && (
              <ClayCard className="p-4 text-xs text-on-surface-variant">
                Teacher authoring tools (creating classes, assigning coursework, and grading subjective exams) are restricted to verified teachers and institution admins. Platform administrators can assign teacher roles in Institution Workspace.
              </ClayCard>
            )}
          </div>

          {/* Teacher / Admin Creation Forms */}
          {isTeacherOrAdmin && (
            <div className="xl:col-span-5 space-y-5">
              <ClayCard className="p-5 space-y-3">
                <h2 className="font-serif text-lg font-bold text-ink-dark">
                  Create Class or Study Circle
                </h2>
                <form onSubmit={handleCreateClass} className="space-y-3">
                  <input
                    required
                    value={clsTitle}
                    onChange={(e) => setClsTitle(e.target.value)}
                    placeholder="Class title (e.g. Sahih Bukhari Halqa)"
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                  />
                  <input
                    dir="ltr"
                    lang="bn"
                    value={clsBanglaTitle}
                    onChange={(e) => setClsBanglaTitle(e.target.value)}
                    placeholder="Bangla title (optional)"
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-bangla-script text-ink-dark"
                  />
                  <textarea
                    required
                    rows={2}
                    value={clsDesc}
                    onChange={(e) => setClsDesc(e.target.value)}
                    placeholder="Class description & syllabus focus..."
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={clsType}
                      onChange={(e) => setClsType(e.target.value as 'class' | 'study_group')}
                      className="rounded-xl bg-surface-container-low px-2.5 py-2 text-xs text-ink-dark"
                    >
                      <option value="class">Formal Class</option>
                      <option value="study_group">Study Circle (Halqa)</option>
                    </select>
                    <select
                      value={clsPathId}
                      onChange={(e) => setClsPathId(e.target.value)}
                      className="rounded-xl bg-surface-container-low px-2.5 py-2 text-xs text-ink-dark"
                    >
                      <option value="">Attach Learning Path (optional)</option>
                      {learningPaths.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <PrimaryButton type="submit" size="sm" icon="add" disabled={creatingClass} className="w-full">
                    {creatingClass ? 'Creating…' : 'Create Class'}
                  </PrimaryButton>
                </form>
              </ClayCard>

              <ClayCard className="p-5 space-y-3">
                <h2 className="font-serif text-lg font-bold text-ink-dark">
                  Assign Coursework to Class
                </h2>
                <form onSubmit={handleCreateAssignment} className="space-y-3">
                  <select
                    required
                    value={asgnClassId}
                    onChange={(e) => setAsgnClassId(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={asgnTitle}
                    onChange={(e) => setAsgnTitle(e.target.value)}
                    placeholder="Assignment title..."
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                  />
                  <select
                    value={asgnPathId}
                    onChange={(e) => setAsgnPathId(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                  >
                    <option value="">Link Learning Path (optional)</option>
                    {learningPaths.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={asgnPackId}
                    onChange={(e) => setAsgnPackId(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                  >
                    <option value="">Link Learning Pack (optional)</option>
                    {packs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={asgnAssessmentId}
                    onChange={(e) => setAsgnAssessmentId(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                  >
                    <option value="">Link Assessment / Exam (optional)</option>
                    {assessments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-on-surface-variant mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={asgnDueDate}
                      onChange={(e) => setAsgnDueDate(e.target.value)}
                      className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={asgnInstructions}
                    onChange={(e) => setAsgnInstructions(e.target.value)}
                    placeholder="Instructions for students..."
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                  />
                  <PrimaryButton type="submit" size="sm" icon="assignment" disabled={creatingAsgn} className="w-full">
                    {creatingAsgn ? 'Assigning…' : 'Publish Assignment'}
                  </PrimaryButton>
                </form>
              </ClayCard>
            </div>
          )}
        </div>
      )}

      {/* 2. SUBJECTIVE GRADING & AUDITED OVERRIDES */}
      {tab === 'grading' && isTeacherOrAdmin && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-6 space-y-4">
            <h2 className="font-serif text-xl font-bold text-ink-dark">
              Submissions Awaiting Teacher Review ({submissionsAwaitingReview.length})
            </h2>
            {submissionsAwaitingReview.length === 0 ? (
              <EmptyState
                icon="grading"
                title="No Pending Subjective Submissions"
                description="When students submit assessments containing short-answer questions, they appear here for manual teacher scoring."
              />
            ) : (
              submissionsAwaitingReview.map((att) => (
                <ClayCard key={att.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-ink-dark">{att.userName}</p>
                    <p className="text-xs text-on-surface-variant tabular-nums">
                      Objective: {att.objectiveScore}/{att.totalPossible} · {att.subjectivePendingCount}{' '}
                      subjective item(s) pending
                    </p>
                  </div>
                  <PrimaryButton size="sm" onClick={() => openAttemptForGrading(att)}>
                    Review &amp; Grade
                  </PrimaryButton>
                </ClayCard>
              ))
            )}

            {recentAttempts.length > 0 && (
              <div className="space-y-2 pt-3">
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Recent Graded Attempts (Audited Override Available)
                </p>
                {recentAttempts.slice(0, 6).map((att) => (
                  <ClayCard key={att.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                    <div className="tabular-nums">
                      <span className="font-bold text-ink-dark">{att.userName}</span> ·{' '}
                      <span className="text-primary font-bold">
                        {att.totalScore}/{att.totalPossible} ({att.percentage}%)
                      </span>
                    </div>
                    <SecondaryButton size="sm" onClick={() => openAttemptForGrading(att)}>
                      Inspect / Override
                    </SecondaryButton>
                  </ClayCard>
                ))}
              </div>
            )}
          </div>

          <div className="xl:col-span-6">
            {gradingAttempt ? (
              <ClayCard raised className="p-6 space-y-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    Teacher Grading Sheet
                  </p>
                  <h3 className="font-serif text-xl font-bold text-ink-dark">
                    {gradingAttempt.userName} — Attempt #{gradingAttempt.attemptNumber}
                  </h3>
                </div>

                <form onSubmit={handleSubmitGrading} className="space-y-4">
                  {(gradingAttempt.questionFeedback ?? []).map((fb, idx) => {
                    const studentAns = gradingAttempt.draftAnswers[fb.questionId];
                    const edit = scoreEdits[fb.questionId] ?? {
                      marksAwarded: fb.marksAwarded,
                      feedback: '',
                      overrideReason: '',
                    };

                    return (
                      <div
                        key={fb.questionId}
                        className="rounded-xl bg-surface-container-low p-4 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between font-bold">
                          <span>
                            Question {idx + 1} ({fb.questionType})
                          </span>
                          <span className="tabular-nums">Max: {fb.marksPossible} pts</span>
                        </div>

                        {studentAns?.textAnswer && (
                          <p
                            dir="ltr"
                            lang="bn"
                            className="bg-card-white rounded-lg p-2.5 font-bangla-script text-ink-dark"
                          >
                            Student Response: {studentAns.textAnswer}
                          </p>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-on-surface-variant mb-1">
                              Awarded Marks
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={fb.marksPossible}
                              value={edit.marksAwarded}
                              onChange={(e) =>
                                setScoreEdits((prev) => ({
                                  ...prev,
                                  [fb.questionId]: {
                                    ...edit,
                                    marksAwarded: Number(e.target.value) || 0,
                                  },
                                }))
                              }
                              className="w-full rounded-lg bg-card-white px-2.5 py-1.5 text-xs tabular-nums text-ink-dark"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-on-surface-variant mb-1">
                              Teacher Note
                            </label>
                            <input
                              value={edit.feedback}
                              onChange={(e) =>
                                setScoreEdits((prev) => ({
                                  ...prev,
                                  [fb.questionId]: { ...edit, feedback: e.target.value },
                                }))
                              }
                              placeholder="Optional feedback..."
                              className="w-full rounded-lg bg-card-white px-2.5 py-1.5 text-xs text-ink-dark"
                            />
                          </div>
                        </div>

                        {!fb.pendingTeacherReview && (
                          <input
                            value={edit.overrideReason}
                            onChange={(e) =>
                              setScoreEdits((prev) => ({
                                ...prev,
                                [fb.questionId]: { ...edit, overrideReason: e.target.value },
                              }))
                            }
                            placeholder="Audit reason if overriding objective marks..."
                            className="w-full rounded-lg bg-card-white px-2.5 py-1.5 text-xs text-ink-dark"
                          />
                        )}
                      </div>
                    );
                  })}

                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Overall Teacher Evaluation Comment
                    </label>
                    <textarea
                      rows={2}
                      value={overallFeedback}
                      onChange={(e) => setOverallFeedback(e.target.value)}
                      className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <PrimaryButton type="submit" size="md" icon="verified" disabled={savingGrade}>
                      {savingGrade ? 'Releasing Result…' : 'Save Grades & Release Result'}
                    </PrimaryButton>
                    <SecondaryButton size="md" onClick={() => setGradingAttempt(null)}>
                      Cancel
                    </SecondaryButton>
                  </div>
                </form>
              </ClayCard>
            ) : (
              <EmptyState
                icon="fact_check"
                title="Select a Submission to Review"
                description="Choose an attempt from the left panel to score subjective answers or perform an audited mark override."
              />
            )}
          </div>
        </div>
      )}

      {/* 3. CLASS ANALYTICS */}
      {tab === 'analytics' && isTeacherOrAdmin && teacherAnalytics && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <ClayCard className="p-4">
              <p className="text-[11px] font-semibold text-on-surface-variant">Enrolled Students</p>
              <p className="text-2xl font-bold text-primary tabular-nums mt-1">
                {teacherAnalytics.enrolledStudentsCount}
              </p>
            </ClayCard>
            <ClayCard className="p-4">
              <p className="text-[11px] font-semibold text-on-surface-variant">Active Learners</p>
              <p className="text-2xl font-bold text-ink-dark tabular-nums mt-1">
                {teacherAnalytics.activeLearnersCount}
              </p>
            </ClayCard>
            <ClayCard className="p-4">
              <p className="text-[11px] font-semibold text-on-surface-variant">Assignments</p>
              <p className="text-2xl font-bold text-primary tabular-nums mt-1">
                {teacherAnalytics.assignmentsCount}
              </p>
            </ClayCard>
            <ClayCard className="p-4">
              <p className="text-[11px] font-semibold text-on-surface-variant">Pending Grading</p>
              <p className="text-2xl font-bold text-champagne-accent tabular-nums mt-1">
                {teacherAnalytics.pendingSubmissionsCount}
              </p>
            </ClayCard>
            <ClayCard className="p-4">
              <p className="text-[11px] font-semibold text-on-surface-variant">Class Avg Score</p>
              <p className="text-2xl font-bold text-primary tabular-nums mt-1">
                {teacherAnalytics.averageAssessmentPerformance !== null
                  ? `${teacherAnalytics.averageAssessmentPerformance}%`
                  : '—'}
              </p>
            </ClayCard>
          </div>

          <ClayCard className="p-5 space-y-3">
            <h2 className="font-serif text-lg font-bold text-ink-dark">
              Difficult Questions Requiring Review (Miss Rate ≥ 40%)
            </h2>
            {teacherAnalytics.difficultQuestions.length === 0 ? (
              <p className="text-xs text-on-surface-variant">
                No questions with high miss rates recorded yet from completed attempts.
              </p>
            ) : (
              <div className="space-y-2">
                {teacherAnalytics.difficultQuestions.map((dq) => (
                  <div
                    key={dq.questionId}
                    className="rounded-xl bg-surface-container-low p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <p dir="ltr" lang="bn" className="font-bangla-script font-semibold text-ink-dark">
                      {dq.prompt}
                    </p>
                    <span className="px-2.5 py-1 rounded bg-error-container text-on-error-container font-bold tabular-nums shrink-0">
                      {dq.missRatePercent}% miss ({dq.attempts} attempts)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </ClayCard>
        </div>
      )}
    </div>
  );
};
