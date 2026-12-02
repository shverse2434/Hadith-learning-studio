import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ApiServiceError,
  fetchAssessmentsApi,
  saveAssessmentApi,
  saveAttemptDraftApi,
  startAssessmentAttemptApi,
  submitAssessmentAttemptApi,
} from '../services/api';
import {
  Assessment,
  AssessmentAttempt,
  AssessmentQuestionPublic,
  AssessmentType,
  ContentProvenance,
  GeneratedResource,
  MasterHadith,
  QuestionType,
  ResultVisibilityMode,
  StudentAnswerInput,
} from '../types';
import {
  ClayCard,
  ConfirmationDialog,
  EmptyState,
  GlassPanel,
  PrimaryButton,
  SecondaryButton,
} from './ui/DesignSystem';

const ASSESSMENT_TYPES: Array<{ value: AssessmentType; label: string }> = [
  { value: 'practice_quiz', label: 'Practice Quiz' },
  { value: 'topic_test', label: 'Topic Test' },
  { value: 'lesson_assessment', label: 'Lesson Assessment' },
  { value: 'module_examination', label: 'Module Examination' },
  { value: 'final_examination', label: 'Final Examination' },
  { value: 'vocabulary_test', label: 'Vocabulary Test' },
  { value: 'hadith_comprehension_test', label: 'Hadith Comprehension Test' },
  { value: 'flashcard_revision_test', label: 'Flashcard Revision Test' },
];

const QUESTION_TYPES: Array<{ value: QuestionType; label: string }> = [
  { value: 'single_mcq', label: 'Single-Choice MCQ' },
  { value: 'multi_mcq', label: 'Multiple-Select MCQ' },
  { value: 'true_false', label: 'True / False' },
  { value: 'short_answer', label: 'Short Answer (Teacher Graded)' },
  { value: 'vocabulary_matching', label: 'Vocabulary Matching' },
  { value: 'fill_blank', label: 'Fill in the Blank' },
  { value: 'arabic_phrase_matching', label: 'Arabic Phrase Matching' },
  { value: 'hadith_reference_id', label: 'Hadith Source Reference ID' },
];

interface DraftQuestionBuilderItem {
  id: string;
  questionType: QuestionType;
  promptBangla: string;
  promptArabic?: string;
  options?: string[];
  matchingPairs?: Array<{ id: string; leftPrompt: string }>;
  matchingChoices?: string[];
  marks: number;
  masterHadithId?: string;
  sourceProvenance: ContentProvenance;
  reviewApproved: boolean;
  correctIndex?: number;
  correctIndices?: number[];
  correctBoolean?: boolean;
  correctText?: string;
  correctMatching?: Record<string, string>;
  modelAnswerRubric?: string;
  explanation?: string;
}

interface AssessmentWorkspaceProps {
  hadiths: MasterHadith[];
  resourcesByHadith: Record<string, GeneratedResource[]>;
  activeTenantId: string;
  isSignedIn: boolean;
  isTeacherOrAdmin: boolean;
  idToken?: string | null;
  initialAssessmentId?: string | null;
  onActivityRecorded?: () => void;
  onNotify: (msg: string) => void;
}

export const AssessmentWorkspace: React.FC<AssessmentWorkspaceProps> = ({
  hadiths,
  resourcesByHadith,
  activeTenantId,
  isSignedIn,
  isTeacherOrAdmin,
  idToken,
  initialAssessmentId,
  onActivityRecorded,
  onNotify,
}) => {
  const [subView, setSubView] = useState<
    'catalogue' | 'builder' | 'prestart' | 'taking' | 'result'
  >('catalogue');
  const [loading, setLoading] = useState(true);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [myAttempts, setMyAttempts] = useState<AssessmentAttempt[]>([]);
  const [typeFilter, setTypeFilter] = useState<'all' | AssessmentType>('all');

  // Exam runner state
  const [selectedAssessment, setSelectedAssessment] = useState<Assessment | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<AssessmentAttempt | null>(null);
  const [questions, setQuestions] = useState<AssessmentQuestionPublic[]>([]);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, StudentAnswerInput>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [resultAttempt, setResultAttempt] = useState<AssessmentAttempt | null>(null);

  const submittingLockRef = useRef(false);

  // Builder state
  const [bTitle, setBTitle] = useState('');
  const [bBanglaTitle, setBBanglaTitle] = useState('');
  const [bType, setBType] = useState<AssessmentType>('practice_quiz');
  const [bOfficial, setBOfficial] = useState(false);
  const [bTimeLimit, setBTimeLimit] = useState(15);
  const [bPassingScore, setBPassingScore] = useState(4);
  const [bAllowedAttempts, setBAllowedAttempts] = useState(2);
  const [bShuffle, setBShuffle] = useState(false);
  const [bVisibility, setBVisibility] = useState<ResultVisibilityMode>('immediate_objective');
  const [bInstructions, setBInstructions] = useState(
    'Answer every question carefully. Objective items score immediately; short answers await verified teacher review.'
  );
  const [bQuestions, setBQuestions] = useState<DraftQuestionBuilderItem[]>([]);
  const [savingAssessment, setSavingAssessment] = useState(false);

  // Add-question composer
  const [qType, setQType] = useState<QuestionType>('single_mcq');
  const [qPromptBn, setQPromptBn] = useState('');
  const [qPromptAr, setQPromptAr] = useState('');
  const [qMarks, setQMarks] = useState(2);
  const [qOptsText, setQOptsText] = useState('সঠিক উত্তর\nবিকল্প খ\nবিকল্প গ\nবিকল্প ঘ');
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qCorrectBool, setQCorrectBool] = useState(true);
  const [qCorrectText, setQCorrectText] = useState('');
  const [qMatchPairsText, setQMatchPairsText] = useState('النِّيَّاتُ = সংকল্পসমূহ\nهِجْرَتُهُ = তাঁর হিজরত');
  const [qRubric, setQRubric] = useState('');
  const [qExplanation, setQExplanation] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAssessmentsApi(idToken, activeTenantId);
      setAssessments(res.assessments);
      setMyAttempts(res.myAttempts);
      if (initialAssessmentId) {
        const match = res.assessments.find((a) => a.id === initialAssessmentId);
        if (match) {
          setSelectedAssessment(match);
          setSubView('prestart');
        }
      }
    } finally {
      setLoading(false);
    }
  }, [idToken, activeTenantId, initialAssessmentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Live exam countdown timer
  const handleFinalSubmit = useCallback(
    async (auto = false) => {
      if (!activeAttempt || !idToken || submittingLockRef.current) return;
      submittingLockRef.current = true;
      setSubmitting(true);
      setConfirmSubmitOpen(false);
      try {
        const graded = await submitAssessmentAttemptApi(activeAttempt.id, answers, idToken);
        setResultAttempt(graded);
        setMyAttempts((prev) => [graded, ...prev.filter((a) => a.id !== graded.id)]);
        setActiveAttempt(null);
        setSubView('result');
        onActivityRecorded?.();
        onNotify(
          auto
            ? 'Time expired — assessment submitted automatically.'
            : graded.status === 'awaiting_teacher_review'
              ? 'Objective items scored; short-answer items held for verified teacher review.'
              : `Assessment graded: ${graded.totalScore}/${graded.totalPossible} (${graded.percentage}%).`
        );
      } catch (err) {
        onNotify(err instanceof ApiServiceError ? err.message : 'Submission failed.');
      } finally {
        submittingLockRef.current = false;
        setSubmitting(false);
      }
    },
    [activeAttempt, answers, idToken, onActivityRecorded, onNotify]
  );

  useEffect(() => {
    if (subView !== 'taking' || !activeAttempt?.expiresAt) return;
    const calcRemaining = () =>
      Math.max(0, Math.floor((Date.parse(activeAttempt.expiresAt!) - Date.now()) / 1000));
    setRemainingSeconds(calcRemaining());

    const timer = window.setInterval(() => {
      const rem = calcRemaining();
      setRemainingSeconds(rem);
      if (rem <= 0) {
        window.clearInterval(timer);
        void handleFinalSubmit(true);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [subView, activeAttempt?.expiresAt, handleFinalSubmit]);

  const filteredAssessments = useMemo(() => {
    if (typeFilter === 'all') return assessments;
    return assessments.filter((a) => a.assessmentType === typeFilter);
  }, [assessments, typeFilter]);

  const handleStartExam = async (assessment: Assessment) => {
    if (!idToken) {
      onNotify('Sign in with Google to start timed assessments and record attempts.');
      return;
    }
    try {
      const res = await startAssessmentAttemptApi(assessment.id, idToken, activeTenantId);
      setSelectedAssessment(res.assessment);
      setActiveAttempt(res.attempt);
      setQuestions(res.questions);
      setAnswers(res.attempt.draftAnswers || {});
      setCurrentQIdx(0);
      setSubView('taking');
      onNotify(
        Object.keys(res.attempt.draftAnswers || {}).length > 0
          ? 'Resumed in-progress attempt with saved draft answers.'
          : `Started attempt #${res.attempt.attemptNumber}.`
      );
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Could not start assessment.');
    }
  };

  const handleSaveDraft = async () => {
    if (!activeAttempt || !idToken) return;
    setSavingDraft(true);
    try {
      await saveAttemptDraftApi(activeAttempt.id, answers, idToken);
      onNotify('Saved attempt draft progress to server.');
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Failed to save draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const updateAnswer = (qId: string, patch: Partial<StudentAnswerInput>) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: {
        ...(prev[qId] ?? { questionId: qId }),
        questionId: qId,
        ...patch,
      },
    }));
  };

  // Step 3 question bank import pool
  const importableStep3Questions = useMemo(() => {
    const items: Array<{
      key: string;
      hadithId: string;
      provenance: ContentProvenance;
      reviewApproved: boolean;
      question: DraftQuestionBuilderItem;
    }> = [];
    for (const h of hadiths) {
      const list = resourcesByHadith[h.id] ?? [];
      const mcqRes = list.find((r) => r.resourceTypeId === 'mcq-bank');
      if (mcqRes?.quizItems) {
        const approved =
          mcqRes.status === 'approved' ||
          mcqRes.provenance === 'reviewer_approved' ||
          mcqRes.provenance === 'demo_sample';
        for (const q of mcqRes.quizItems) {
          items.push({
            key: `${h.id}-${q.id}`,
            hadithId: h.id,
            provenance: mcqRes.provenance,
            reviewApproved: approved,
            question: {
              id: `imp-${q.id}-${Date.now()}`,
              questionType: 'single_mcq',
              promptBangla: q.question,
              promptArabic: q.questionArabic,
              options: q.options,
              correctIndex: q.correctIndex,
              explanation: q.explanation,
              marks: 2,
              masterHadithId: h.id,
              sourceProvenance: mcqRes.provenance,
              reviewApproved: approved,
            },
          });
        }
      }
      const qaRes = list.find((r) => r.resourceTypeId === 'qa-bank');
      if (qaRes?.qaItems) {
        const approved =
          qaRes.status === 'approved' ||
          qaRes.provenance === 'reviewer_approved' ||
          qaRes.provenance === 'demo_sample';
        for (const qa of qaRes.qaItems) {
          items.push({
            key: `${h.id}-${qa.id}`,
            hadithId: h.id,
            provenance: qaRes.provenance,
            reviewApproved: approved,
            question: {
              id: `imp-${qa.id}-${Date.now()}`,
              questionType: 'short_answer',
              promptBangla: qa.questionBangla,
              promptArabic: qa.questionArabic,
              modelAnswerRubric: qa.answerBangla,
              marks: 4,
              masterHadithId: h.id,
              sourceProvenance: qaRes.provenance,
              reviewApproved: approved,
            },
          });
        }
      }
    }
    return items;
  }, [hadiths, resourcesByHadith]);

  const effectiveIsOfficial =
    bOfficial || bType === 'module_examination' || bType === 'final_examination';

  const handleAddCustomQuestion = () => {
    if (!qPromptBn.trim()) {
      onNotify('Enter the question prompt before adding.');
      return;
    }
    const opts = qOptsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const item: DraftQuestionBuilderItem = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      questionType: qType,
      promptBangla: qPromptBn.trim(),
      promptArabic: qPromptAr.trim() || undefined,
      marks: qMarks,
      sourceProvenance: 'reviewer_approved',
      reviewApproved: true,
      explanation: qExplanation.trim() || undefined,
    };

    if (qType === 'single_mcq' || qType === 'hadith_reference_id') {
      item.options = opts.length >= 2 ? opts : ['Option A', 'Option B'];
      item.correctIndex = Math.min(qCorrectIdx, item.options.length - 1);
    } else if (qType === 'multi_mcq') {
      item.options = opts.length >= 2 ? opts : ['Option A', 'Option B'];
      item.correctIndices = [0, 1].filter((i) => i < item.options!.length);
    } else if (qType === 'true_false') {
      item.correctBoolean = qCorrectBool;
    } else if (qType === 'fill_blank') {
      item.correctText = qCorrectText.trim() || 'النيات';
    } else if (qType === 'vocabulary_matching' || qType === 'arabic_phrase_matching') {
      const pairs = qMatchPairsText
        .split('\n')
        .map((line) => line.split('=').map((p) => p.trim()))
        .filter((parts) => parts.length === 2 && parts[0] && parts[1]);
      const matchingPairs = pairs.map(([left], idx) => ({
        id: `mp-${idx + 1}`,
        leftPrompt: left,
      }));
      const matchingChoices = pairs.map(([, right]) => right);
      const correctMatching: Record<string, string> = {};
      pairs.forEach(([, right], idx) => {
        correctMatching[`mp-${idx + 1}`] = right;
      });
      item.matchingPairs = matchingPairs;
      item.matchingChoices = matchingChoices;
      item.correctMatching = correctMatching;
    } else if (qType === 'short_answer') {
      item.modelAnswerRubric = qRubric.trim() || 'Evaluate scholarly clarity and Hadith evidence.';
    }

    setBQuestions((prev) => [...prev, item]);
    setQPromptBn('');
    setQPromptAr('');
    setQExplanation('');
    onNotify('Added question to assessment.');
  };

  const handlePublishAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idToken) {
      onNotify('Sign in with Google to save and publish assessments.');
      return;
    }
    if (bQuestions.length === 0) {
      onNotify('Add or import at least one question before publishing.');
      return;
    }
    setSavingAssessment(true);
    try {
      const res = await saveAssessmentApi(
        {
          tenantId: activeTenantId,
          title: bTitle.trim(),
          banglaTitle: bBanglaTitle.trim() || undefined,
          instructions: bInstructions.trim(),
          assessmentType: bType,
          isOfficialExam: effectiveIsOfficial,
          passingScore: bPassingScore,
          timeLimitMinutes: bTimeLimit,
          shuffleQuestions: bShuffle,
          allowedAttempts: bAllowedAttempts,
          resultVisibility: bVisibility,
          status: 'published',
          questions: bQuestions,
        },
        idToken
      );
      setAssessments((prev) => [res.assessment, ...prev]);
      setBTitle('');
      setBBanglaTitle('');
      setBQuestions([]);
      setSubView('catalogue');
      onNotify(`Published "${res.assessment.title}" (${res.questionCount} questions).`);
    } catch (err) {
      onNotify(err instanceof ApiServiceError ? err.message : 'Failed to save assessment.');
    } finally {
      setSavingAssessment(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const currentQuestion = questions[currentQIdx] ?? null;

  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-12">
      {/* Header */}
      <GlassPanel className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Server-Authoritative Exam Vault · Timed Delivery &amp; Teacher Review
            </p>
            <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark">
              Assessment &amp; Examination Engine
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton
              size="sm"
              icon="quiz"
              onClick={() => setSubView('catalogue')}
              className={subView === 'catalogue' ? 'ring-2 ring-primary/35' : ''}
            >
              Assessments ({assessments.length})
            </SecondaryButton>
            <PrimaryButton
              size="sm"
              icon="edit_note"
              onClick={() => setSubView('builder')}
            >
              Assessment Builder
            </PrimaryButton>
          </div>
        </div>
      </GlassPanel>

      {/* 1. ASSESSMENT CATALOGUE */}
      {subView === 'catalogue' && (
        <div className="space-y-5">
          <ClayCard className="p-4 flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by Assessment Type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | AssessmentType)}
              className="rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
            >
              <option value="all">All 8 Assessment Types</option>
              {ASSESSMENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <span className="ms-auto text-xs text-on-surface-variant tabular-nums">
              {filteredAssessments.length} assessment{filteredAssessments.length === 1 ? '' : 's'}
            </span>
          </ClayCard>

          {loading ? (
            <ClayCard className="p-6 text-sm text-on-surface-variant">
              Loading Assessments…
            </ClayCard>
          ) : filteredAssessments.length === 0 ? (
            <EmptyState
              icon="quiz"
              title="No Assessments Available"
              description="Build a practice quiz or official exam from approved Step 3 MCQs and Q&As."
              actionLabel="Open Assessment Builder"
              onAction={() => setSubView('builder')}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredAssessments.map((assess) => {
                const prior = myAttempts.filter((a) => a.assessmentId === assess.id);
                const inProgress = prior.find((a) => a.status === 'in_progress');
                const latestDone = prior.find((a) => a.status !== 'in_progress');
                const typeLabel =
                  ASSESSMENT_TYPES.find((t) => t.value === assess.assessmentType)?.label ||
                  assess.assessmentType;

                return (
                  <ClayCard key={assess.id} raised className="p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed text-[10px] font-bold uppercase">
                          {typeLabel}
                        </span>
                        {assess.isOfficialExam && (
                          <span className="px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed text-[10px] font-bold">
                            Official Exam
                          </span>
                        )}
                      </div>
                      <h2 className="text-[17px] font-bold text-ink-dark">{assess.title}</h2>
                      {assess.banglaTitle && (
                        <p dir="ltr" lang="bn" className="font-bangla-script text-xs text-primary">
                          {assess.banglaTitle}
                        </p>
                      )}
                      <div className="grid grid-cols-3 gap-2 text-center bg-surface-container-low rounded-xl p-2.5 text-[11px] tabular-nums">
                        <div>
                          <p className="text-on-surface-variant">Questions</p>
                          <p className="font-bold text-ink-dark">{assess.questionCount}</p>
                        </div>
                        <div>
                          <p className="text-on-surface-variant">Total Marks</p>
                          <p className="font-bold text-primary">{assess.totalMarks}</p>
                        </div>
                        <div>
                          <p className="text-on-surface-variant">Time Limit</p>
                          <p className="font-bold text-ink-dark">{assess.timeLimitMinutes}m</p>
                        </div>
                      </div>
                      {latestDone && (
                        <div className="rounded-lg bg-surface-container-low px-3 py-2 text-xs flex items-center justify-between tabular-nums">
                          <span className="font-semibold text-ink-dark">
                            {latestDone.status === 'awaiting_teacher_review'
                              ? `Pending Review (Obj: ${latestDone.objectiveScore}/${latestDone.totalPossible})`
                              : `Score: ${latestDone.totalScore}/${latestDone.totalPossible} (${latestDone.percentage}%)`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAssessment(assess);
                              setResultAttempt(latestDone);
                              setSubView('result');
                            }}
                            className="text-primary font-bold hover:underline"
                          >
                            Feedback
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-outline-variant/25">
                      <PrimaryButton
                        size="sm"
                        icon={inProgress ? 'play_arrow' : 'assignment'}
                        onClick={() => {
                          setSelectedAssessment(assess);
                          setSubView('prestart');
                        }}
                        className="w-full"
                      >
                        {inProgress ? 'Resume Attempt' : 'Open Exam'}
                      </PrimaryButton>
                    </div>
                  </ClayCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. EXAM INSTRUCTIONS PRE-SCREEN */}
      {subView === 'prestart' && selectedAssessment && (
        <ClayCard raised className="p-6 max-w-2xl mx-auto space-y-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Exam Instructions &amp; Rules
            </p>
            <h2 className="font-serif text-2xl font-bold text-ink-dark mt-1">
              {selectedAssessment.title}
            </h2>
            {selectedAssessment.banglaTitle && (
              <p dir="ltr" lang="bn" className="font-bangla-script text-sm text-primary mt-0.5">
                {selectedAssessment.banglaTitle}
              </p>
            )}
          </div>

          <p className="text-sm text-on-surface-variant leading-relaxed">
            {selectedAssessment.instructions}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
            <div className="bg-surface-container-low rounded-xl p-3">
              <p className="text-on-surface-variant">Duration</p>
              <p className="font-bold text-ink-dark mt-0.5">
                {selectedAssessment.timeLimitMinutes} minutes
              </p>
            </div>
            <div className="bg-surface-container-low rounded-xl p-3">
              <p className="text-on-surface-variant">Passing Mark</p>
              <p className="font-bold text-primary mt-0.5">
                {selectedAssessment.passingScore} / {selectedAssessment.totalMarks}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-xl p-3">
              <p className="text-on-surface-variant">Attempts Allowed</p>
              <p className="font-bold text-ink-dark mt-0.5">{selectedAssessment.allowedAttempts}</p>
            </div>
            <div className="bg-surface-container-low rounded-xl p-3">
              <p className="text-on-surface-variant">Grading Policy</p>
              <p className="font-bold text-ink-dark mt-0.5">Server-Verified</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <PrimaryButton
              size="md"
              icon="play_circle"
              onClick={() => void handleStartExam(selectedAssessment)}
            >
              Begin Timed Assessment
            </PrimaryButton>
            <SecondaryButton size="md" onClick={() => setSubView('catalogue')}>
              Back to Catalogue
            </SecondaryButton>
          </div>
        </ClayCard>
      )}

      {/* 3. TIMED EXAM WORKSPACE */}
      {subView === 'taking' && activeAttempt && selectedAssessment && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Question Navigator Sidebar */}
          <ClayCard className="lg:col-span-3 p-4 space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-on-surface-variant">
                Time Remaining
              </span>
              <span
                className={`font-mono text-lg font-bold tabular-nums ${
                  remainingSeconds < 120 ? 'text-error' : 'text-primary'
                }`}
              >
                {formatTimer(remainingSeconds)}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 tabular-nums">
              {questions.map((q, idx) => {
                const ans = answers[q.id];
                const hasAns = Boolean(
                  ans &&
                    (ans.chosenIndex !== undefined ||
                      (ans.chosenIndices && ans.chosenIndices.length > 0) ||
                      ans.chosenBoolean !== undefined ||
                      Boolean(ans.textAnswer?.trim()) ||
                      (ans.matchingAnswers && Object.keys(ans.matchingAnswers).length > 0))
                );
                const flagged = Boolean(ans?.flaggedForReview);
                const active = idx === currentQIdx;

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentQIdx(idx)}
                    className={`h-9 rounded-lg text-xs font-bold border transition-all ${
                      active
                        ? 'bg-primary text-on-primary border-primary'
                        : flagged
                          ? 'bg-tertiary-fixed text-on-tertiary-fixed border-champagne-accent'
                          : hasAns
                            ? 'bg-primary-fixed text-on-primary-fixed border-primary/25'
                            : 'bg-surface-container-low text-on-surface-variant border-transparent'
                    }`}
                  >
                    {idx + 1}
                    {flagged ? '★' : ''}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-2 border-t border-outline-variant/25">
              <SecondaryButton
                size="sm"
                icon="save"
                disabled={savingDraft}
                onClick={() => void handleSaveDraft()}
                className="w-full"
              >
                {savingDraft ? 'Saving Draft…' : 'Save Draft'}
              </SecondaryButton>
              <PrimaryButton
                size="sm"
                icon="send"
                disabled={submitting}
                onClick={() => setConfirmSubmitOpen(true)}
                className="w-full"
              >
                Submit Assessment
              </PrimaryButton>
            </div>
          </ClayCard>

          {/* Active Question Card */}
          <div className="lg:col-span-9 space-y-4">
            {currentQuestion && (
              <ClayCard raised className="p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-primary-fixed text-on-primary-fixed text-xs font-bold tabular-nums">
                      Question {currentQIdx + 1} of {questions.length}
                    </span>
                    <span className="text-xs font-semibold text-on-surface-variant tabular-nums">
                      {currentQuestion.marks} Marks ·{' '}
                      {QUESTION_TYPES.find((qt) => qt.value === currentQuestion.questionType)?.label}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateAnswer(currentQuestion.id, {
                        flaggedForReview: !answers[currentQuestion.id]?.flaggedForReview,
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      answers[currentQuestion.id]?.flaggedForReview
                        ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                        : 'bg-surface-container-low text-on-surface-variant'
                    }`}
                  >
                    {answers[currentQuestion.id]?.flaggedForReview ? 'Flagged ★' : 'Flag Question'}
                  </button>
                </div>

                {currentQuestion.promptArabic && (
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic-script text-2xl text-ink-dark bg-surface-container-low/70 rounded-xl p-4 leading-[2]"
                  >
                    {currentQuestion.promptArabic}
                  </p>
                )}

                <p dir="ltr" lang="bn" className="font-bangla-script text-lg font-bold text-ink-dark">
                  {currentQuestion.promptBangla}
                </p>

                {/* Question Type Controls */}
                {(currentQuestion.questionType === 'single_mcq' ||
                  currentQuestion.questionType === 'hadith_reference_id') &&
                  currentQuestion.options && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {currentQuestion.options.map((opt, oIdx) => {
                        const chosen = answers[currentQuestion.id]?.chosenIndex === oIdx;
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() =>
                              updateAnswer(currentQuestion.id, { chosenIndex: oIdx })
                            }
                            className={`text-start px-4 py-3 rounded-xl text-sm font-bangla-script transition-all ${
                              chosen
                                ? 'bg-primary text-on-primary font-bold shadow-xs'
                                : 'bg-surface-container-low text-ink-dark hover:bg-surface-container'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}

                {currentQuestion.questionType === 'multi_mcq' && currentQuestion.options && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentQuestion.options.map((opt, oIdx) => {
                      const list = answers[currentQuestion.id]?.chosenIndices ?? [];
                      const checked = list.includes(oIdx);
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => {
                            const next = checked
                              ? list.filter((i) => i !== oIdx)
                              : [...list, oIdx];
                            updateAnswer(currentQuestion.id, { chosenIndices: next });
                          }}
                          className={`text-start px-4 py-3 rounded-xl text-sm font-bangla-script flex items-center gap-2 ${
                            checked
                              ? 'bg-primary text-on-primary font-bold'
                              : 'bg-surface-container-low text-ink-dark'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {checked ? 'check_box' : 'check_box_outline_blank'}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentQuestion.questionType === 'true_false' && (
                  <div className="flex flex-wrap gap-3">
                    {[
                      { val: true, label: 'True (সত্য)' },
                      { val: false, label: 'False (মিথ্যা)' },
                    ].map((opt) => {
                      const chosen = answers[currentQuestion.id]?.chosenBoolean === opt.val;
                      return (
                        <button
                          key={String(opt.val)}
                          type="button"
                          onClick={() =>
                            updateAnswer(currentQuestion.id, { chosenBoolean: opt.val })
                          }
                          className={`px-6 py-3 rounded-xl text-sm font-bold ${
                            chosen
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-low text-ink-dark'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {(currentQuestion.questionType === 'fill_blank' ||
                  currentQuestion.questionType === 'short_answer') && (
                  <div className="space-y-1.5">
                    <textarea
                      rows={currentQuestion.questionType === 'short_answer' ? 4 : 2}
                      value={answers[currentQuestion.id]?.textAnswer ?? ''}
                      onChange={(e) =>
                        updateAnswer(currentQuestion.id, { textAnswer: e.target.value })
                      }
                      placeholder={
                        currentQuestion.questionType === 'short_answer'
                          ? 'Write your scholarly response (held for verified teacher review)...'
                          : 'Enter exact word or phrase...'
                      }
                      className="w-full rounded-xl bg-surface-container-low p-3.5 text-sm font-bangla-script text-ink-dark"
                    />
                  </div>
                )}

                {(currentQuestion.questionType === 'vocabulary_matching' ||
                  currentQuestion.questionType === 'arabic_phrase_matching') &&
                  currentQuestion.matchingPairs &&
                  currentQuestion.matchingChoices && (
                    <div className="space-y-3">
                      {currentQuestion.matchingPairs.map((pair) => (
                        <div
                          key={pair.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container-low rounded-xl p-3.5"
                        >
                          <span dir="rtl" lang="ar" className="font-arabic-script text-xl text-primary">
                            {pair.leftPrompt}
                          </span>
                          <select
                            value={answers[currentQuestion.id]?.matchingAnswers?.[pair.id] ?? ''}
                            onChange={(e) =>
                              updateAnswer(currentQuestion.id, {
                                matchingAnswers: {
                                  ...(answers[currentQuestion.id]?.matchingAnswers ?? {}),
                                  [pair.id]: e.target.value,
                                },
                              })
                            }
                            className="rounded-xl bg-card-white border border-outline-variant/40 px-3 py-2 text-xs font-bangla-script text-ink-dark"
                          >
                            <option value="">Select matching meaning...</option>
                            {currentQuestion.matchingChoices!.map((ch) => (
                              <option key={ch} value={ch}>
                                {ch}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}

                <div className="flex items-center justify-between pt-3 border-t border-outline-variant/25">
                  <SecondaryButton
                    size="sm"
                    icon="chevron_left"
                    disabled={currentQIdx === 0}
                    onClick={() => setCurrentQIdx((i) => Math.max(0, i - 1))}
                  >
                    Previous
                  </SecondaryButton>
                  {currentQIdx < questions.length - 1 ? (
                    <PrimaryButton
                      size="sm"
                      icon="chevron_right"
                      onClick={() =>
                        setCurrentQIdx((i) => Math.min(questions.length - 1, i + 1))
                      }
                    >
                      Next Question
                    </PrimaryButton>
                  ) : (
                    <PrimaryButton
                      size="sm"
                      icon="send"
                      disabled={submitting}
                      onClick={() => setConfirmSubmitOpen(true)}
                    >
                      Review &amp; Submit
                    </PrimaryButton>
                  )}
                </div>
              </ClayCard>
            )}
          </div>
        </div>
      )}

      {/* 4. RESULTS & FEEDBACK */}
      {subView === 'result' && resultAttempt && (
        <div className="max-w-3xl mx-auto w-full space-y-5">
          <ClayCard raised className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Attempt #{resultAttempt.attemptNumber} Result
                </p>
                <h2 className="font-serif text-2xl font-bold text-ink-dark">
                  {resultAttempt.status === 'awaiting_teacher_review'
                    ? 'Objective Scored · Subjective Held for Teacher Review'
                    : resultAttempt.passed
                      ? 'Assessment Passed'
                      : 'Assessment Completed'}
                </h2>
              </div>
              <div className="text-end tabular-nums">
                <p className="text-3xl font-bold text-primary">
                  {resultAttempt.totalScore} / {resultAttempt.totalPossible}
                </p>
                <p className="text-xs text-on-surface-variant">
                  {resultAttempt.percentage}% · Obj: {resultAttempt.objectiveScore} · Subj:{' '}
                  {resultAttempt.subjectiveScore}
                </p>
              </div>
            </div>

            {resultAttempt.teacherFeedback && (
              <div className="rounded-xl bg-primary-fixed/40 p-3.5 text-xs text-on-primary-fixed">
                <span className="font-bold">Teacher Feedback: </span>
                {resultAttempt.teacherFeedback}
              </div>
            )}

            <div className="space-y-2.5">
              {(resultAttempt.questionFeedback ?? []).map((fb, idx) => (
                <div
                  key={fb.questionId}
                  className="rounded-xl bg-surface-container-low p-3.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold tabular-nums">
                    <span>
                      Q{idx + 1} ({fb.questionType})
                    </span>
                    <span
                      className={
                        fb.pendingTeacherReview
                          ? 'text-champagne-accent'
                          : fb.isCorrect
                            ? 'text-primary'
                            : 'text-error'
                      }
                    >
                      {fb.pendingTeacherReview
                        ? `Pending Teacher Review (${fb.marksPossible} pts)`
                        : `${fb.marksAwarded} / ${fb.marksPossible} pts`}
                    </span>
                  </div>
                  {fb.explanation && (
                    <p dir="ltr" lang="bn" className="font-bangla-script text-on-surface-variant">
                      {fb.explanation}
                    </p>
                  )}
                  {fb.teacherFeedback && (
                    <p className="text-primary font-semibold">
                      Teacher Note: {fb.teacherFeedback}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <SecondaryButton size="sm" onClick={() => setSubView('catalogue')}>
              Back to Assessments
            </SecondaryButton>
          </ClayCard>
        </div>
      )}

      {/* 5. ASSESSMENT BUILDER */}
      {subView === 'builder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <ClayCard className="xl:col-span-7 p-6 space-y-5">
            <h2 className="font-serif text-xl font-bold text-ink-dark">
              Assessment Settings &amp; Composer
            </h2>
            {!isSignedIn && (
              <div className="rounded-xl bg-tertiary-fixed/60 p-3 text-xs text-on-tertiary-fixed">
                Sign in with Google to save custom practice quizzes or institutional exams.
              </div>
            )}

            <form onSubmit={handlePublishAssessment} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Assessment Title
                  </label>
                  <input
                    required
                    value={bTitle}
                    onChange={(e) => setBTitle(e.target.value)}
                    placeholder="e.g. Niyyah & Revelation Comprehension Quiz"
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-sm text-ink-dark"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Bangla Subtitle
                  </label>
                  <input
                    dir="ltr"
                    lang="bn"
                    value={bBanglaTitle}
                    onChange={(e) => setBBanglaTitle(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-sm font-bangla-script text-ink-dark"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Type
                  </label>
                  <select
                    value={bType}
                    onChange={(e) => setBType(e.target.value as AssessmentType)}
                    className="w-full rounded-xl bg-surface-container-low px-2.5 py-2 text-xs font-semibold text-ink-dark"
                  >
                    {ASSESSMENT_TYPES.map((t) => (
                      <option
                        key={t.value}
                        value={t.value}
                        disabled={
                          !isTeacherOrAdmin &&
                          (t.value === 'module_examination' || t.value === 'final_examination')
                        }
                      >
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Time Limit (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={bTimeLimit}
                    onChange={(e) => setBTimeLimit(Number(e.target.value) || 15)}
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs tabular-nums text-ink-dark"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Passing Score
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={bPassingScore}
                    onChange={(e) => setBPassingScore(Number(e.target.value) || 1)}
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs tabular-nums text-ink-dark"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Attempts Allowed
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={bAllowedAttempts}
                    onChange={(e) => setBAllowedAttempts(Number(e.target.value) || 2)}
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs tabular-nums text-ink-dark"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                {isTeacherOrAdmin && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bOfficial}
                      onChange={(e) => setBOfficial(e.target.checked)}
                      className="accent-primary"
                    />
                    <span className="font-semibold text-ink-dark">Mark as Official Exam</span>
                  </label>
                )}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bShuffle}
                    onChange={(e) => setBShuffle(e.target.checked)}
                    className="accent-primary"
                  />
                  <span className="font-semibold text-ink-dark">Shuffle Question Order</span>
                </label>
                <select
                  value={bVisibility}
                  onChange={(e) => setBVisibility(e.target.value as ResultVisibilityMode)}
                  className="rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs font-semibold text-ink-dark"
                >
                  <option value="immediate_objective">Immediate Objective Feedback</option>
                  <option value="after_teacher_review">After Teacher Review</option>
                  <option value="after_close">After Exam Closes</option>
                </select>
              </div>

              <textarea
                rows={2}
                value={bInstructions}
                onChange={(e) => setBInstructions(e.target.value)}
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
              />

              {/* Question List */}
              <div className="space-y-2 border-t border-outline-variant/25 pt-3">
                <p className="text-xs font-bold uppercase text-primary tabular-nums">
                  Exam Questions ({bQuestions.length}) · Total Marks:{' '}
                  {bQuestions.reduce((acc, q) => acc + q.marks, 0)}
                </p>
                {bQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 bg-surface-container-low rounded-xl px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-ink-dark truncate">
                        {idx + 1}. {q.promptBangla}
                      </p>
                      <p className="text-[10px] text-on-surface-variant">
                        {q.questionType} · {q.marks} marks · {q.sourceProvenance}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBQuestions((prev) => prev.filter((x) => x.id !== q.id))}
                      className="text-error font-semibold shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <PrimaryButton
                type="submit"
                size="md"
                icon="publish"
                disabled={savingAssessment}
              >
                {savingAssessment ? 'Publishing…' : 'Publish Assessment'}
              </PrimaryButton>
            </form>
          </ClayCard>

          {/* Right 5 cols: Custom Question Composer + Approved Step 3 Import */}
          <div className="xl:col-span-5 space-y-5">
            <ClayCard className="p-5 space-y-3">
              <h3 className="font-serif text-lg font-bold text-ink-dark">
                Add Custom Question (8 Types)
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={qType}
                  onChange={(e) => setQType(e.target.value as QuestionType)}
                  className="rounded-lg bg-surface-container-low px-2.5 py-2 text-xs font-semibold text-ink-dark"
                >
                  {QUESTION_TYPES.map((qt) => (
                    <option key={qt.value} value={qt.value}>
                      {qt.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={qMarks}
                  onChange={(e) => setQMarks(Number(e.target.value) || 2)}
                  placeholder="Marks"
                  className="rounded-lg bg-surface-container-low px-2.5 py-2 text-xs tabular-nums text-ink-dark"
                />
              </div>

              <input
                dir="rtl"
                lang="ar"
                value={qPromptAr}
                onChange={(e) => setQPromptAr(e.target.value)}
                placeholder="Optional Arabic prompt..."
                className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-sm font-arabic-script text-ink-dark"
              />
              <textarea
                rows={2}
                dir="ltr"
                lang="bn"
                value={qPromptBn}
                onChange={(e) => setQPromptBn(e.target.value)}
                placeholder="Bangla or English question prompt..."
                className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-xs font-bangla-script text-ink-dark"
              />

              {(qType === 'single_mcq' ||
                qType === 'multi_mcq' ||
                qType === 'hadith_reference_id') && (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={qOptsText}
                    onChange={(e) => setQOptsText(e.target.value)}
                    placeholder="One option per line..."
                    className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-xs font-bangla-script text-ink-dark"
                  />
                  {qType !== 'multi_mcq' && (
                    <input
                      type="number"
                      min={0}
                      max={7}
                      value={qCorrectIdx}
                      onChange={(e) => setQCorrectIdx(Number(e.target.value) || 0)}
                      placeholder="Correct option index (0-based)"
                      className="w-full rounded-lg bg-surface-container-low px-3 py-1.5 text-xs text-ink-dark"
                    />
                  )}
                </div>
              )}

              {qType === 'true_false' && (
                <select
                  value={String(qCorrectBool)}
                  onChange={(e) => setQCorrectBool(e.target.value === 'true')}
                  className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                >
                  <option value="true">Correct Answer: True (সত্য)</option>
                  <option value="false">Correct Answer: False (মিথ্যা)</option>
                </select>
              )}

              {qType === 'fill_blank' && (
                <input
                  value={qCorrectText}
                  onChange={(e) => setQCorrectText(e.target.value)}
                  placeholder="Exact expected blank answer..."
                  className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                />
              )}

              {(qType === 'vocabulary_matching' || qType === 'arabic_phrase_matching') && (
                <textarea
                  rows={2}
                  value={qMatchPairsText}
                  onChange={(e) => setQMatchPairsText(e.target.value)}
                  placeholder="Arabic = Bangla meaning (one pair per line)"
                  className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                />
              )}

              {qType === 'short_answer' && (
                <textarea
                  rows={2}
                  value={qRubric}
                  onChange={(e) => setQRubric(e.target.value)}
                  placeholder="Model answer rubric for verified teacher review..."
                  className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                />
              )}

              <input
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
                placeholder="Explanation shown after grading..."
                className="w-full rounded-lg bg-surface-container-low px-3 py-1.5 text-xs text-ink-dark"
              />

              <SecondaryButton size="sm" icon="add" onClick={handleAddCustomQuestion} className="w-full">
                Add Question to Assessment
              </SecondaryButton>
            </ClayCard>

            <ClayCard className="p-5 space-y-3">
              <h3 className="font-serif text-lg font-bold text-ink-dark">
                Import Step 3 Question Bank
              </h3>
              <p className="text-[11px] text-on-surface-variant">
                Unreviewed AI-generated questions are automatically blocked from Official Module &amp; Final Exams.
              </p>
              <div className="max-h-64 overflow-y-auto space-y-2">
                {importableStep3Questions.slice(0, 12).map((item) => {
                  const blocked =
                    effectiveIsOfficial &&
                    item.provenance === 'ai_generated' &&
                    !item.reviewApproved;
                  return (
                    <div
                      key={item.key}
                      className="rounded-lg bg-surface-container-low p-2.5 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-ink-dark truncate font-bangla-script">
                          {item.question.promptBangla}
                        </p>
                        <p className="text-[10px] text-on-surface-variant">
                          {item.hadithId} · {item.provenance} ·{' '}
                          {item.reviewApproved ? 'Approved' : 'Unreviewed'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() =>
                          setBQuestions((prev) => [
                            ...prev,
                            { ...item.question, id: `imp-${Date.now()}-${prev.length}` },
                          ])
                        }
                        className="px-2 py-1 rounded bg-primary text-on-primary text-[10px] font-bold disabled:opacity-40 shrink-0"
                      >
                        {blocked ? 'Needs Review' : 'Import'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </ClayCard>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={confirmSubmitOpen}
        title="Submit Assessment Attempt?"
        message="Submitting locks your answers and sends them to the server grading engine. Any short-answer questions will be held for verified teacher review."
        confirmLabel="Submit Final Answers"
        onConfirm={() => void handleFinalSubmit(false)}
        onCancel={() => setConfirmSubmitOpen(false)}
      />
    </div>
  );
};
