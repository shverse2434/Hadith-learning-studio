import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  checkQuizAnswerApi,
  completeQuizAttemptApi,
  fetchRevisionQueuesApi,
  submitFlashcardReviewApi,
} from '../services/api';
import { syncFlashcardScheduleToFirestore } from '../services/firestoreSync';
import {
  BackendCapabilities,
  FlashcardItem,
  FlashcardReviewEvent,
  FlashcardSchedule,
  GeneratedResource,
  MasterHadith,
  McqItem,
  QaItem,
  QuizAttemptRecord,
  RecallRating,
  StudyActivityEvent,
} from '../types';
import { AudioRevisionPlayer } from './ResourceInspectors';
import {
  ClayCard,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
} from './ui/DesignSystem';

interface RevisionWorkspaceProps {
  hadiths: MasterHadith[];
  activeHadith: MasterHadith;
  resources: GeneratedResource[];
  quizAttempts: QuizAttemptRecord[];
  capabilities: BackendCapabilities;
  idToken?: string | null;
  userId: string;
  onSelectHadith: (hadithId: string) => void;
  onUpdateFlashcards: (hadithId: string, items: FlashcardItem[]) => void;
  onUpdateQaItems: (hadithId: string, items: QaItem[]) => void;
  onRecordQuizAttempt: (attempt: QuizAttemptRecord) => void;
  onLogStudyActivity: (ev: Omit<StudyActivityEvent, 'id' | 'userId' | 'createdAt'>) => void;
  onOpenGenerator: () => void;
  onNotify: (msg: string) => void;
}

export const RevisionWorkspace: React.FC<RevisionWorkspaceProps> = ({
  hadiths,
  activeHadith,
  resources,
  quizAttempts,
  capabilities,
  idToken,
  userId,
  onSelectHadith,
  onUpdateFlashcards,
  onUpdateQaItems,
  onRecordQuizAttempt,
  onLogStudyActivity,
  onOpenGenerator,
  onNotify,
}) => {
  const [mode, setMode] = useState<'flashcards' | 'queue' | 'quiz' | 'qa' | 'audio'>('flashcards');

  const flashcardResource = resources.find((r) => r.resourceTypeId === 'flashcards');
  const mcqResource = resources.find((r) => r.resourceTypeId === 'mcq-bank');
  const qaResource = resources.find((r) => r.resourceTypeId === 'qa-bank');
  const audioResource = resources.find((r) => r.resourceTypeId === 'audio-revision');

  // Flashcards state
  const cards: FlashcardItem[] = flashcardResource?.flashcardItems ?? [];
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const cardTurnKeyRef = useRef<string>(`rev-${Date.now()}`);

  // SM-2 Revision Centre state
  const [queues, setQueues] = useState<{
    schedules: FlashcardSchedule[];
    overdue: FlashcardSchedule[];
    dueToday: FlashcardSchedule[];
    upcoming: FlashcardSchedule[];
    difficult: FlashcardSchedule[];
    recentlyMastered: FlashcardSchedule[];
    history: FlashcardReviewEvent[];
  }>({
    schedules: [],
    overdue: [],
    dueToday: [],
    upcoming: [],
    difficult: [],
    recentlyMastered: [],
    history: [],
  });
  const [activeQueueTab, setActiveQueueTab] = useState<
    'dueToday' | 'overdue' | 'upcoming' | 'difficult' | 'recentlyMastered' | 'history'
  >('dueToday');
  const [reviewingSchedule, setReviewingSchedule] = useState<FlashcardSchedule | null>(null);
  const [reviewScheduleFlipped, setReviewScheduleFlipped] = useState(false);

  const refreshQueues = useCallback(async () => {
    const res = await fetchRevisionQueuesApi(idToken);
    setQueues(res);
  }, [idToken]);

  useEffect(() => {
    void refreshQueues();
  }, [refreshQueues]);

  // Q&A practice state
  const qaList: QaItem[] = qaResource?.qaItems ?? [];
  const [qaLevelFilter, setQaLevelFilter] = useState<string>('all');
  const [qaOnlyDifficult, setQaOnlyDifficult] = useState(false);
  const [revealedQaIds, setRevealedQaIds] = useState<Record<string, boolean>>({});

  // MCQ Instant Feedback state
  const allMcqs: McqItem[] = mcqResource?.quizItems ?? [];
  const [mcqDifficultyFilter, setMcqDifficultyFilter] = useState<string>('all');
  const filteredMcqs =
    mcqDifficultyFilter === 'all'
      ? allMcqs
      : allMcqs.filter((q) => (q.difficulty || 'intermediate') === mcqDifficultyFilter);

  const [instantFeedback, setInstantFeedback] = useState<
    Record<
      string,
      {
        chosenIndex: number;
        correctIndex: number;
        isCorrect: boolean;
        explanation: string;
      }
    >
  >({});
  const [attemptSaved, setAttemptSaved] = useState(false);
  const [savingAttempt, setSavingAttempt] = useState(false);

  useEffect(() => {
    setCardIndex(0);
    setFlipped(false);
    setInstantFeedback({});
    setAttemptSaved(false);
    cardTurnKeyRef.current = `rev-${activeHadith.id}-0-${Date.now()}`;
  }, [activeHadith.id]);

  const currentCard = cards[cardIndex];
  const masteredCount = cards.filter((c) => c.mastered).length;
  const hadithAttempts = quizAttempts.filter((a) => a.masterHadithId === activeHadith.id);

  const handleSm2Review = async (
    target: {
      flashcardId: string;
      masterHadithId: string;
      front: string;
      back: string;
      reference: string;
      category?: FlashcardItem['category'];
    },
    rating: RecallRating,
    options?: { suspend?: boolean; advanceDeck?: boolean }
  ) => {
    if (submittingReview) return;
    setSubmittingReview(true);
    try {
      const res = await submitFlashcardReviewApi(
        {
          flashcardId: target.flashcardId,
          masterHadithId: target.masterHadithId,
          front: target.front,
          back: target.back,
          reference: target.reference,
          category: target.category,
          rating,
          suspend: options?.suspend,
          idempotencyKey: cardTurnKeyRef.current,
        },
        idToken
      );

      if (userId && userId !== 'user-guest') {
        void syncFlashcardScheduleToFirestore(res.schedule, userId);
      }

      const nowIso = new Date().toISOString();
      if (options?.advanceDeck && currentCard && currentCard.id === target.flashcardId) {
        const updatedCards = cards.map((c, idx) =>
          idx === cardIndex
            ? {
                ...c,
                mastered: rating === 'good' || rating === 'easy',
                needsRevision: rating === 'again' || rating === 'hard',
                reviewCount: (c.reviewCount ?? 0) + 1,
                lastReviewedAt: nowIso,
                nextReviewAt: res.schedule.nextReviewDate,
              }
            : c
        );
        onUpdateFlashcards(activeHadith.id, updatedCards);
        setFlipped(false);
        setCardIndex((cardIndex + 1) % cards.length);
      }

      onLogStudyActivity({
        eventType: 'flashcard_review',
        masterHadithId: target.masterHadithId,
        detail: `SM-2 rating "${rating}" · Next review in ${res.schedule.intervalDays}d`,
        metricValue: res.schedule.intervalDays,
      });

      cardTurnKeyRef.current = `rev-${activeHadith.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      void refreshQueues();
      if (options?.suspend) {
        onNotify('Suspended card from SM-2 revision queue.');
      } else {
        onNotify(
          `Scheduled next review in ${res.schedule.intervalDays} day${res.schedule.intervalDays === 1 ? '' : 's'} (EF ${res.schedule.easeFactor.toFixed(2)}).`
        );
      }
    } catch {
      onNotify('Could not persist flashcard schedule.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleToggleFlagCard = () => {
    if (!currentCard) return;
    const updatedCards = cards.map((c, idx) =>
      idx === cardIndex ? { ...c, markedForReview: !c.markedForReview } : c
    );
    onUpdateFlashcards(activeHadith.id, updatedCards);
    onNotify('Updated review bookmark on flashcard.');
  };

  const handlePickMcqOption = async (q: McqItem, oIdx: number) => {
    if (instantFeedback[q.id]) return; // Locked after instant reveal
    const checked = await checkQuizAnswerApi({
      masterHadithId: activeHadith.id,
      questionId: q.id,
      chosenIndex: oIdx,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    });
    setInstantFeedback((prev) => ({
      ...prev,
      [q.id]: {
        chosenIndex: checked.chosenIndex,
        correctIndex: checked.correctIndex,
        isCorrect: checked.isCorrect,
        explanation: checked.explanation,
      },
    }));
  };

  const answeredCount = Object.keys(instantFeedback).length;
  const correctCount = Object.values(instantFeedback).filter((r) => r.isCorrect).length;

  const handleCompleteQuiz = async () => {
    if (answeredCount === 0) return;
    setSavingAttempt(true);
    try {
      const answers = filteredMcqs
        .filter((q) => instantFeedback[q.id])
        .map((q) => ({
          questionId: q.id,
          chosenIndex: instantFeedback[q.id].chosenIndex,
          correctIndex: q.correctIndex,
        }));

      const attempt = await completeQuizAttemptApi(
        {
          masterHadithId: activeHadith.id,
          difficulty: mcqDifficultyFilter,
          answers,
        },
        idToken
      );
      onRecordQuizAttempt({ ...attempt, userId });
      setAttemptSaved(true);
      onNotify(`Saved quiz attempt: ${attempt.score}/${attempt.totalQuestions} (${attempt.percentage}%).`);
    } catch {
      const pct = Math.round((correctCount / Math.max(1, filteredMcqs.length)) * 100);
      const fallbackAttempt: QuizAttemptRecord = {
        id: `quiz-${Date.now()}`,
        userId,
        masterHadithId: activeHadith.id,
        difficulty: mcqDifficultyFilter,
        score: correctCount,
        totalQuestions: filteredMcqs.length,
        percentage: pct,
        answers: filteredMcqs
          .filter((q) => instantFeedback[q.id])
          .map((q) => ({
            questionId: q.id,
            chosenIndex: instantFeedback[q.id].chosenIndex,
            correctIndex: q.correctIndex,
            isCorrect: instantFeedback[q.id].isCorrect,
          })),
        completedAt: new Date().toISOString(),
      };
      onRecordQuizAttempt(fallbackAttempt);
      setAttemptSaved(true);
      onNotify(`Saved quiz attempt: ${correctCount}/${filteredMcqs.length} (${pct}%).`);
    } finally {
      setSavingAttempt(false);
    }
  };

  const filteredQa = qaList.filter((q) => {
    if (qaOnlyDifficult && !q.difficult) return false;
    if (qaLevelFilter !== 'all' && q.level !== qaLevelFilter) return false;
    return true;
  });

  const handleToggleQaFlag = (id: string, field: 'difficult' | 'practiced') => {
    const updated = qaList.map((q) => (q.id === id ? { ...q, [field]: !q[field] } : q));
    onUpdateQaItems(activeHadith.id, updated);
    if (field === 'practiced') {
      onLogStudyActivity({
        eventType: 'qa_practice',
        masterHadithId: activeHadith.id,
        detail: `Practiced Q&A item on ${activeHadith.id}`,
        metricValue: updated.filter((q) => q.practiced).length,
      });
    }
  };

  return (
    <div className="flex flex-col w-full pb-12 pt-5 lg:pt-7 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
            Interactive Revision &amp; Assessment · {activeHadith.id}
          </p>
          <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark">
            Revision Workspace
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select Hadith to Revise"
            value={activeHadith.id}
            onChange={(e) => onSelectHadith(e.target.value)}
            className="rounded-xl bg-card-white border border-outline-variant/40 px-3 py-2 text-xs font-semibold text-ink-dark"
          >
            {hadiths.map((h) => (
              <option key={h.id} value={h.id}>
                {h.id} — {h.title}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-container-low rounded-xl">
            {(
              [
                ['flashcards', `Flashcards (${cards.length})`],
                ['queue', `SM-2 Queue (${queues.dueToday.length + queues.overdue.length} due)`],
                ['quiz', `MCQ Quiz (${allMcqs.length})`],
                ['qa', `Q&A (${qaList.length})`],
                ['audio', 'Audio Revision'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  mode === key
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-ink-dark'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 1. FLASHCARDS MODE (SM-2 RATINGS) */}
      {mode === 'flashcards' && (
        currentCard ? (
          <div className="max-w-3xl w-full mx-auto space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant tabular-nums">
              <span>
                Card {cardIndex + 1} of {cards.length} · Reviews: {currentCard.reviewCount ?? 0}
              </span>
              <span className="font-bold text-primary">
                {masteredCount} of {cards.length} Memorized
              </span>
            </div>

            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="w-full min-h-[260px] clay-card-raised rounded-2xl p-6 sm:p-10 flex flex-col items-center justify-center text-center gap-4 transition-transform active:scale-[0.99] cursor-pointer"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                {flipped ? 'Bangla Meaning & Explanation' : 'Arabic Prompt · Tap to Reveal'}
              </span>
              <p
                dir={flipped ? 'ltr' : 'rtl'}
                lang={flipped ? 'bn' : 'ar'}
                className={
                  flipped
                    ? 'font-bangla-script text-[18px] sm:text-[20px] text-ink-dark leading-relaxed max-w-xl'
                    : 'font-arabic-script text-[26px] sm:text-[30px] text-primary leading-[2] max-w-xl'
                }
              >
                {flipped ? currentCard.back : currentCard.front}
              </p>
              <span className="text-xs text-on-surface-variant">{currentCard.reference}</span>
            </button>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <SecondaryButton
                size="sm"
                icon="chevron_left"
                onClick={() => {
                  setFlipped(false);
                  const nextIdx = (cardIndex - 1 + cards.length) % cards.length;
                  setCardIndex(nextIdx);
                  cardTurnKeyRef.current = `rev-${activeHadith.id}-${nextIdx}-${Date.now()}`;
                }}
              >
                Prev
              </SecondaryButton>
              <button
                type="button"
                disabled={submittingReview}
                onClick={() =>
                  void handleSm2Review(
                    {
                      flashcardId: currentCard.id,
                      masterHadithId: activeHadith.id,
                      front: currentCard.front,
                      back: currentCard.back,
                      reference: currentCard.reference,
                      category: currentCard.category,
                    },
                    'again',
                    { advanceDeck: true }
                  )
                }
                className="px-3.5 py-2 rounded-xl bg-error-container text-on-error-container text-xs font-bold"
              >
                Again (Reset)
              </button>
              <SecondaryButton
                size="sm"
                disabled={submittingReview}
                onClick={() =>
                  void handleSm2Review(
                    {
                      flashcardId: currentCard.id,
                      masterHadithId: activeHadith.id,
                      front: currentCard.front,
                      back: currentCard.back,
                      reference: currentCard.reference,
                      category: currentCard.category,
                    },
                    'hard',
                    { advanceDeck: true }
                  )
                }
              >
                Hard
              </SecondaryButton>
              <PrimaryButton
                size="sm"
                disabled={submittingReview}
                onClick={() =>
                  void handleSm2Review(
                    {
                      flashcardId: currentCard.id,
                      masterHadithId: activeHadith.id,
                      front: currentCard.front,
                      back: currentCard.back,
                      reference: currentCard.reference,
                      category: currentCard.category,
                    },
                    'good',
                    { advanceDeck: true }
                  )
                }
              >
                Good
              </PrimaryButton>
              <PrimaryButton
                size="sm"
                icon="bolt"
                disabled={submittingReview}
                onClick={() =>
                  void handleSm2Review(
                    {
                      flashcardId: currentCard.id,
                      masterHadithId: activeHadith.id,
                      front: currentCard.front,
                      back: currentCard.back,
                      reference: currentCard.reference,
                      category: currentCard.category,
                    },
                    'easy',
                    { advanceDeck: true }
                  )
                }
              >
                Easy
              </PrimaryButton>
              <SecondaryButton
                size="sm"
                icon={currentCard.markedForReview ? 'bookmark' : 'bookmark_border'}
                onClick={handleToggleFlagCard}
              >
                {currentCard.markedForReview ? 'Flagged' : 'Flag'}
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                icon="pause_circle"
                disabled={submittingReview}
                onClick={() =>
                  void handleSm2Review(
                    {
                      flashcardId: currentCard.id,
                      masterHadithId: activeHadith.id,
                      front: currentCard.front,
                      back: currentCard.back,
                      reference: currentCard.reference,
                      category: currentCard.category,
                    },
                    'good',
                    { suspend: true, advanceDeck: true }
                  )
                }
              >
                Suspend
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                icon="chevron_right"
                onClick={() => {
                  setFlipped(false);
                  const nextIdx = (cardIndex + 1) % cards.length;
                  setCardIndex(nextIdx);
                  cardTurnKeyRef.current = `rev-${activeHadith.id}-${nextIdx}-${Date.now()}`;
                }}
              >
                Next
              </SecondaryButton>
            </div>
          </div>
        ) : (
          <EmptyState
            icon="style"
            title="No Flashcards Generated Yet"
            description="Generate the Flashcards resource in the Selective Resource Studio to begin spaced-repetition practice."
            actionLabel="Open Resource Studio"
            onAction={onOpenGenerator}
          />
        )
      )}

      {/* 1B. SM-2 REVISION CENTRE QUEUES */}
      {mode === 'queue' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {(
              [
                ['overdue', 'Overdue', queues.overdue.length],
                ['dueToday', 'Due Today', queues.dueToday.length],
                ['upcoming', 'Upcoming', queues.upcoming.length],
                ['difficult', 'Difficult Cards', queues.difficult.length],
                ['recentlyMastered', 'Mastered', queues.recentlyMastered.length],
              ] as const
            ).map(([k, label, count]) => (
              <button
                key={k}
                type="button"
                onClick={() => setActiveQueueTab(k)}
                className={`clay-card rounded-xl p-4 text-start transition-all ${
                  activeQueueTab === k ? 'ring-2 ring-primary' : ''
                }`}
              >
                <p className="text-[11px] font-semibold text-on-surface-variant">{label}</p>
                <p className="text-2xl font-bold text-primary tabular-nums mt-1">{count}</p>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-ink-dark">
              {activeQueueTab === 'history'
                ? 'SM-2 Revision History'
                : 'Scheduled Flashcards'}
            </h2>
            <SecondaryButton
              size="sm"
              icon="history"
              onClick={() =>
                setActiveQueueTab((prev) => (prev === 'history' ? 'dueToday' : 'history'))
              }
            >
              {activeQueueTab === 'history'
                ? 'View Active Queue'
                : `Revision History (${queues.history.length})`}
            </SecondaryButton>
          </div>

          {reviewingSchedule && (
            <ClayCard raised className="p-6 max-w-2xl mx-auto space-y-4">
              <div className="flex items-center justify-between text-xs text-on-surface-variant tabular-nums">
                <span>
                  {reviewingSchedule.masterHadithId} · EF {reviewingSchedule.easeFactor.toFixed(2)} ·
                  Interval {reviewingSchedule.intervalDays}d
                </span>
                <button
                  type="button"
                  onClick={() => setReviewingSchedule(null)}
                  className="text-error font-bold"
                >
                  Close
                </button>
              </div>
              <button
                type="button"
                onClick={() => setReviewScheduleFlipped((f) => !f)}
                className="w-full min-h-[160px] rounded-xl bg-surface-container-low p-5 flex flex-col items-center justify-center text-center gap-2"
              >
                <p
                  dir={reviewScheduleFlipped ? 'ltr' : 'rtl'}
                  lang={reviewScheduleFlipped ? 'bn' : 'ar'}
                  className={
                    reviewScheduleFlipped
                      ? 'font-bangla-script text-lg text-ink-dark'
                      : 'font-arabic-script text-2xl text-primary'
                  }
                >
                  {reviewScheduleFlipped ? reviewingSchedule.back : reviewingSchedule.front}
                </p>
              </button>
              <div className="flex flex-wrap justify-center gap-2">
                {(['again', 'hard', 'good', 'easy'] as const).map((r) => (
                  <PrimaryButton
                    key={r}
                    size="sm"
                    onClick={async () => {
                      await handleSm2Review(reviewingSchedule, r);
                      setReviewingSchedule(null);
                    }}
                  >
                    Rate: {r.toUpperCase()}
                  </PrimaryButton>
                ))}
              </div>
            </ClayCard>
          )}

          {activeQueueTab === 'history' ? (
            queues.history.length === 0 ? (
              <EmptyState
                icon="history"
                title="No SM-2 Review History Yet"
                description="Review any flashcard with Again, Hard, Good, or Easy to compute your spaced repetition schedule."
              />
            ) : (
              <div className="space-y-2">
                {queues.history.slice(0, 20).map((ev) => (
                  <ClayCard
                    key={ev.id}
                    className="p-3.5 flex items-center justify-between gap-3 text-xs tabular-nums"
                  >
                    <div>
                      <span className="font-mono font-bold text-primary">{ev.masterHadithId}</span> ·{' '}
                      <span className="font-bold uppercase">{ev.rating}</span> · Interval{' '}
                      {ev.previousIntervalDays}d → {ev.newIntervalDays}d
                    </div>
                    <span className="text-on-surface-variant">
                      {new Date(ev.reviewedAt).toLocaleString()}
                    </span>
                  </ClayCard>
                ))}
              </div>
            )
          ) : (
            (() => {
              const list = queues[activeQueueTab];
              if (!list || list.length === 0) {
                return (
                  <EmptyState
                    icon="style"
                    title="No Cards in This Queue"
                    description="Rate flashcards in the Flashcards tab using Again, Hard, Good, or Easy to schedule SM-2 reviews."
                  />
                );
              }
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {list.map((sch) => (
                    <ClayCard key={sch.id} className="p-4 space-y-3">
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span className="font-mono font-bold text-primary">
                          {sch.masterHadithId}
                        </span>
                        <span className="text-on-surface-variant">
                          Next: {new Date(sch.nextReviewDate).toLocaleDateString()} · EF{' '}
                          {sch.easeFactor.toFixed(2)}
                        </span>
                      </div>
                      <p dir="rtl" lang="ar" className="font-arabic-script text-xl text-ink-dark">
                        {sch.front}
                      </p>
                      <p dir="ltr" lang="bn" className="font-bangla-script text-xs text-on-surface-variant">
                        {sch.back}
                      </p>
                      <PrimaryButton
                        size="sm"
                        onClick={() => {
                          setReviewingSchedule(sch);
                          setReviewScheduleFlipped(false);
                          cardTurnKeyRef.current = `qrev-${sch.flashcardId}-${Date.now()}`;
                        }}
                      >
                        Review Now
                      </PrimaryButton>
                    </ClayCard>
                  ))}
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* 2. MCQ INSTANT FEEDBACK MODE */}
      {mode === 'quiz' && (
        allMcqs.length === 0 ? (
          <EmptyState
            icon="checklist"
            title="No MCQ Bank Available"
            description="Generate the MCQ Bank resource for this Master Hadith to practice instant-feedback assessments."
            actionLabel="Open Resource Studio"
            onAction={onOpenGenerator}
          />
        ) : (
          <div className="max-w-3xl w-full mx-auto space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setMcqDifficultyFilter(lvl)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize ${
                      mcqDifficultyFilter === lvl
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface-variant'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              <span className="text-xs font-semibold text-primary">
                Instant Feedback Mode · Answers reveal immediately
              </span>
            </div>

            {filteredMcqs.map((q, qIdx) => {
              const fb = instantFeedback[q.id];
              return (
                <ClayCard key={q.id} className="p-6 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bangla-script text-[17px] font-bold text-ink-dark">
                      {qIdx + 1}. {q.question}
                    </h3>
                    {q.difficulty && (
                      <span className="px-2 py-0.5 rounded bg-surface-container-low text-[10px] font-semibold uppercase">
                        {q.difficulty}
                      </span>
                    )}
                  </div>
                  {q.questionArabic && (
                    <p dir="rtl" lang="ar" className="font-arabic-script text-lg text-primary">
                      {q.questionArabic}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, oIdx) => {
                      let cls =
                        'bg-surface-container-low text-ink-dark hover:bg-surface-container';
                      if (fb) {
                        if (oIdx === fb.correctIndex) {
                          cls = 'bg-primary-fixed text-on-primary-fixed font-bold ring-1 ring-primary';
                        } else if (oIdx === fb.chosenIndex && !fb.isCorrect) {
                          cls = 'bg-error-container text-on-error-container font-semibold';
                        } else {
                          cls = 'bg-surface-container-low/60 text-on-surface-variant opacity-80';
                        }
                      }

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={Boolean(fb)}
                          onClick={() => handlePickMcqOption(q, oIdx)}
                          className={`text-start px-4 py-3 rounded-xl text-sm font-bangla-script transition-colors ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {fb && (
                    <div
                      className={`rounded-xl p-3.5 text-xs font-bangla-script space-y-1 ${
                        fb.isCorrect
                          ? 'bg-primary-fixed/40 text-on-primary-fixed'
                          : 'bg-error-container/50 text-on-error-container'
                      }`}
                    >
                      <p className="font-bold">
                        {fb.isCorrect ? 'Correct Answer' : 'Incorrect Answer'}
                      </p>
                      <p>{fb.explanation}</p>
                      {q.sourceRef && (
                        <p className="text-[10px] opacity-80">Source: {q.sourceRef}</p>
                      )}
                    </div>
                  )}
                </ClayCard>
              );
            })}

            <ClayCard className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="text-sm font-bold text-ink-dark tabular-nums">
                Score: {correctCount} / {filteredMcqs.length} ({answeredCount} answered)
              </div>
              <div className="flex items-center gap-2">
                <SecondaryButton
                  size="sm"
                  onClick={() => {
                    setInstantFeedback({});
                    setAttemptSaved(false);
                  }}
                >
                  Retry Quiz
                </SecondaryButton>
                <PrimaryButton
                  size="sm"
                  disabled={answeredCount === 0 || attemptSaved || savingAttempt}
                  onClick={handleCompleteQuiz}
                >
                  {attemptSaved ? 'Attempt Recorded' : 'Save & Record Attempt'}
                </PrimaryButton>
              </div>
            </ClayCard>

            {hadithAttempts.length > 0 && (
              <ClayCard className="p-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Recorded Quiz History ({hadithAttempts.length})
                </p>
                {hadithAttempts.slice(0, 5).map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between text-xs bg-surface-container-low rounded-lg px-3 py-2 tabular-nums"
                  >
                    <span className="font-bold text-primary">
                      {att.score} / {att.totalQuestions} ({att.percentage}%)
                    </span>
                    <span className="text-on-surface-variant">
                      {new Date(att.completedAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </ClayCard>
            )}
          </div>
        )
      )}

      {/* 3. Q&A PRACTICE MODE */}
      {mode === 'qa' && (
        qaList.length === 0 ? (
          <EmptyState
            icon="forum"
            title="No Structured Q&A Bank Yet"
            description="Generate the Q&A Bank resource in the Selective Resource Studio to practice interactive questions and answers."
            actionLabel="Open Resource Studio"
            onAction={onOpenGenerator}
          />
        ) : (
          <div className="max-w-3xl w-full mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'basic', 'intermediate', 'advanced', 'research'] as const).map(
                  (lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setQaLevelFilter(lvl)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize ${
                        qaLevelFilter === lvl
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low text-on-surface-variant'
                      }`}
                    >
                      {lvl}
                    </button>
                  )
                )}
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-ink-dark cursor-pointer">
                <input
                  type="checkbox"
                  checked={qaOnlyDifficult}
                  onChange={(e) => setQaOnlyDifficult(e.target.checked)}
                  className="accent-primary"
                />
                <span>Difficult Only</span>
              </label>
            </div>

            {filteredQa.map((qa, idx) => {
              const shown = Boolean(revealedQaIds[qa.id]);
              return (
                <ClayCard key={qa.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                      Question {idx + 1} · {qa.level}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleQaFlag(qa.id, 'difficult')}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          qa.difficult
                            ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                            : 'bg-surface-container-low text-on-surface-variant'
                        }`}
                      >
                        {qa.difficult ? 'Difficult ★' : 'Mark Difficult'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleQaFlag(qa.id, 'practiced')}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          qa.practiced
                            ? 'bg-primary-fixed text-on-primary-fixed'
                            : 'bg-surface-container-low text-on-surface-variant'
                        }`}
                      >
                        {qa.practiced ? 'Practiced ✓' : 'Mark Practiced'}
                      </button>
                    </div>
                  </div>

                  {qa.questionArabic && (
                    <p dir="rtl" lang="ar" className="font-arabic-script text-lg text-ink-dark">
                      {qa.questionArabic}
                    </p>
                  )}
                  <p className="font-bangla-script text-base font-bold text-ink-dark">
                    {qa.questionBangla}
                  </p>

                  {shown && (
                    <div className="rounded-xl bg-surface-container-low p-4 space-y-1.5">
                      {qa.answerArabic && (
                        <p dir="rtl" lang="ar" className="font-arabic-script text-base text-primary">
                          {qa.answerArabic}
                        </p>
                      )}
                      <p className="font-bangla-script text-sm text-ink-dark leading-relaxed">
                        {qa.answerBangla}
                      </p>
                      <p className="text-[11px] text-on-surface-variant">
                        Source Reference: {qa.sourceRef}
                      </p>
                    </div>
                  )}

                  <SecondaryButton
                    size="sm"
                    onClick={() =>
                      setRevealedQaIds((prev) => ({ ...prev, [qa.id]: !prev[qa.id] }))
                    }
                  >
                    {shown ? 'Hide Scholarly Answer' : 'Show Scholarly Answer'}
                  </SecondaryButton>
                </ClayCard>
              );
            })}
          </div>
        )
      )}

      {/* 4. AUDIO REVISION MODE */}
      {mode === 'audio' && (
        audioResource && (audioResource.banglaContent || audioResource.summary) ? (
          <div className="max-w-3xl w-full mx-auto">
            <ClayCard className="p-6">
              <AudioRevisionPlayer
                resource={audioResource}
                capabilities={capabilities}
                idToken={idToken}
                onLogAudioListen={() =>
                  onLogStudyActivity({
                    eventType: 'audio_listen',
                    masterHadithId: activeHadith.id,
                    detail: `Listened to Audio Revision for ${activeHadith.id}`,
                  })
                }
                onNotify={onNotify}
              />
            </ClayCard>
          </div>
        ) : (
          <EmptyState
            icon="volume_up"
            title="No Audio Revision Script Generated"
            description="Generate the Audio Revision resource in the Selective Resource Studio to listen via Gemini TTS or browser speech synthesis."
            actionLabel="Open Resource Studio"
            onAction={onOpenGenerator}
          />
        )
      )}
    </div>
  );
};
