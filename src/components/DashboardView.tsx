import React from 'react';
import {
  ActivityItem,
  Document,
  LearningPack,
  LearningPath,
  MasterHadith,
  NavRoute,
  User,
} from '../types';
import { ResilientImage } from './ResilientImage';
import {
  ClayCard,
  DashboardActionCard,
  PrimaryButton,
  ProgressIndicator,
  SecondaryButton,
  VerificationStatus,
} from './ui/DesignSystem';

interface StudentAnalyticsSummary {
  enrolledPathsCount: number;
  lessonsStartedCount: number;
  lessonsCompletedCount: number;
  assessmentsAttemptedCount: number;
  averageAssessmentPercentage: number | null;
  flashcardsTrackedCount: number;
  flashcardsDueCount: number;
  flashcardRetentionPercent: number | null;
  activeStudyDaysCount: number;
}

interface DashboardViewProps {
  user: User;
  streakDays: number;
  revisionPercent: number;
  quizAttemptsCount?: number;
  practicedCardsCount?: number;
  studentAnalytics?: StudentAnalyticsSummary;
  learningPaths?: LearningPath[];
  hadiths: MasterHadith[];
  documents: Document[];
  activeHadith: MasterHadith;
  activeDocument: Document;
  packs: LearningPack[];
  awaitingReviewCount: number;
  activities: ActivityItem[];
  onNavigate: (route: NavRoute) => void;
  onOpenLearningPath?: (pathId: string) => void;
  onOpenUploadModal: () => void;
  onOpenFindHadithModal: () => void;
  onOpenAddHadithModal: () => void;
  onResumeHadith: (hadithId: string) => void;
  onResumeDocument: (documentId: string) => void;
  onOpenPack: (masterHadithId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  streakDays,
  revisionPercent,
  quizAttemptsCount = 0,
  practicedCardsCount = 0,
  studentAnalytics,
  learningPaths = [],
  hadiths,
  documents,
  activeHadith,
  activeDocument,
  packs,
  awaitingReviewCount,
  activities,
  onNavigate,
  onOpenLearningPath,
  onOpenUploadModal,
  onOpenFindHadithModal,
  onOpenAddHadithModal,
  onResumeHadith,
  onResumeDocument,
  onOpenPack,
}) => {
  const userRecordCount =
    hadiths.filter((h) => !h.isDemoData).length +
    documents.filter((d) => !d.isDemoData).length;
  const activeStudyDays = Math.max(streakDays, studentAnalytics?.activeStudyDaysCount ?? 0);

  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-8">
      {/* 1. WELCOME SECTION */}
      <ClayCard className="p-5 sm:p-7 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <ResilientImage
              src={user.avatarUrl}
              alt={user.name}
              className="w-14 h-14 rounded-2xl object-cover shadow-sm shrink-0"
              fallbackIcon="person"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Assalamu Alaikum, {user.name}
                </span>
                <span className="text-outline-variant" aria-hidden="true">
                  ·
                </span>
                <span className="text-[11px] font-medium text-on-surface-variant">
                  {user.hijriDateLabel}
                </span>
              </div>
              <h1 className="font-serif text-[26px] sm:text-[32px] font-bold text-ink-dark leading-tight">
                Hadith Learning Studio
              </h1>
              <p className="text-sm text-on-surface-variant mt-1 max-w-2xl leading-relaxed">
                Arabic + Bangla AI-Assisted Hadith Learning Platform — transform{' '}
                <span className="font-semibold text-primary">One Master Hadith</span> into{' '}
                <span className="font-semibold text-primary">Ten Structured Resources</span>{' '}
                and build complete bilingual Learning Packs.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant/35 text-xs">
              <p className="font-bold text-on-surface">{user.institution}</p>
              <p className="text-[11px] text-on-surface-variant mt-0.5 tabular-nums">
                {user.role} · {userRecordCount} personal record
                {userRecordCount === 1 ? '' : 's'} + demo fixtures
              </p>
            </div>
          </div>
        </div>
      </ClayCard>

      {/* 2. THREE PRIMARY WORKFLOW CARDS */}
      <section aria-label="Primary Hadith Workflows">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-ink-dark">
            Start a Learning Workflow
          </h2>
          <span className="text-xs font-medium text-on-surface-variant">
            3 Source Methods
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <DashboardActionCard
            stepCode="METHOD 01"
            icon="upload_file"
            tone="primary"
            title="Upload Hadith PDF"
            description="Import Arabic or bilingual Hadith PDFs, preserve raw text, segment candidates, and link page citations."
            ctaLabel="Upload & Open Reader"
            onClick={onOpenUploadModal}
          />
          <DashboardActionCard
            stepCode="METHOD 02"
            icon="search"
            tone="sage"
            title="Find a Hadith"
            description="Browse Kutub al-Sittah & Mishkat al-Masabih or search with Arabic normalizer & Bangla filters."
            ctaLabel="Browse Central Library"
            onClick={onOpenFindHadithModal}
          />
          <DashboardActionCard
            stepCode="METHOD 03"
            icon="edit_note"
            tone="champagne"
            title="Add Individual Hadith"
            description="Complete the 5-step manual entry form with duplicate checks, source edition, and review workflow."
            ctaLabel="Open Manual Entry Studio"
            onClick={onOpenAddHadithModal}
          />
        </div>
      </section>

      {/* 3. CONTINUE LEARNING & LEARNING OVERVIEW */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left 8 Cols: Continue Learning + My Learning Packs */}
        <div className="xl:col-span-8 space-y-6">
          {/* Continue Learning */}
          <section aria-label="Continue Learning">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-ink-dark">
                Continue Learning
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('my-pdf-library')}
                className="text-xs font-semibold text-primary hover:underline"
              >
                View All Sources
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Recently Opened Master Hadith */}
              <ClayCard raised className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold text-primary bg-primary-fixed/65 px-2 py-0.5 rounded">
                      {activeHadith.id}
                    </span>
                    <VerificationStatus
                      verificationStatus={activeHadith.verificationStatus}
                      gradeLabel={activeHadith.gradeLabel}
                    />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-ink-dark">
                      {activeHadith.title}
                    </h3>
                    <p className="font-bangla-script text-xs text-primary font-medium mt-0.5">
                      {activeHadith.banglaTitle} · {activeHadith.book} #{activeHadith.hadithNumber}
                    </p>
                  </div>
                  <div className="bg-surface-container-low/80 rounded-xl p-3.5">
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic-script text-base text-ink-dark leading-[1.9] line-clamp-2"
                    >
                      {activeHadith.arabicMatn}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <PrimaryButton
                    size="sm"
                    icon="menu_book"
                    onClick={() => onResumeHadith(activeHadith.id)}
                    className="flex-1"
                  >
                    Resume Hadith
                  </PrimaryButton>
                  <SecondaryButton
                    size="sm"
                    icon="auto_awesome"
                    onClick={() => onOpenPack(activeHadith.id)}
                  >
                    10 Resources
                  </SecondaryButton>
                </div>
              </ClayCard>

              {/* Recently Opened PDF */}
              <ClayCard className="p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <ResilientImage
                    src={activeDocument.thumbnail}
                    alt={activeDocument.title}
                    className="w-16 h-22 rounded-xl object-cover shrink-0 shadow-xs"
                    fallbackIcon="picture_as_pdf"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                      Recent PDF Reading
                    </span>
                    <h3 className="text-base font-bold text-ink-dark mt-0.5 line-clamp-2">
                      {activeDocument.title}
                    </h3>
                    <p className="text-xs text-on-surface-variant mt-1">
                      {activeDocument.subtitle}
                    </p>
                    <p className="text-xs font-semibold text-primary mt-2 tabular-nums">
                      Page {activeDocument.currentPage} of {activeDocument.totalPages} ·{' '}
                      {activeDocument.uploadedAt}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <ProgressIndicator
                    value={activeDocument.currentPage}
                    max={activeDocument.totalPages}
                    label="Reading Position"
                  />
                  <SecondaryButton
                    size="sm"
                    icon="picture_as_pdf"
                    onClick={() => onResumeDocument(activeDocument.id)}
                    className="w-full"
                  >
                    Resume Reading Page {activeDocument.currentPage}
                  </SecondaryButton>
                </div>
              </ClayCard>
            </div>
          </section>

          {/* My Learning Packs */}
          <section aria-label="My Learning Packs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-ink-dark">
                My Learning Packs
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('my-learning-packs')}
                className="text-xs font-semibold text-primary hover:underline"
              >
                All Packs ({packs.length})
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {packs.slice(0, 4).map((pack) => (
                <ClayCard key={pack.id} className="p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-champagne-accent">
                          {pack.featured ? 'Featured Learning Pack' : 'Learning Pack'} ·{' '}
                          {pack.lastStudied}
                        </span>
                        <h3 className="text-[15px] font-bold text-ink-dark mt-0.5">
                          {pack.title}
                        </h3>
                        <p className="font-bangla-script text-xs text-on-surface-variant">
                          {pack.banglaTitle}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-primary bg-surface-container-low px-2 py-0.5 rounded shrink-0">
                        {pack.masterHadithId}
                      </span>
                    </div>

                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic-script text-base text-ink-dark bg-surface-container-low/70 rounded-lg p-3 line-clamp-1"
                    >
                      {pack.arabicExcerpt}
                    </p>

                    <ProgressIndicator
                      value={pack.generatedCount}
                      max={pack.totalCount}
                      label="Generated Resources"
                    />
                  </div>

                  <PrimaryButton
                    size="sm"
                    icon="inventory_2"
                    onClick={() => onOpenPack(pack.masterHadithId)}
                    className="w-full"
                  >
                    Open Learning Pack
                  </PrimaryButton>
                </ClayCard>
              ))}
            </div>
          {/* Structured Learning Paths & Assessments */}
          <section aria-label="Structured Learning Paths and Assessments">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-ink-dark">
                Structured Learning Paths &amp; Exams
              </h2>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => onNavigate('learning-paths')}
                  className="text-primary hover:underline"
                >
                  All Paths ({learningPaths.length})
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('assessments')}
                  className="text-secondary hover:underline"
                >
                  Assessments
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('teacher-workspace')}
                  className="text-champagne-accent hover:underline"
                >
                  Classes
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {learningPaths.slice(0, 2).map((lp) => (
                <ClayCard key={lp.id} className="p-5 flex flex-col justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                      {lp.difficulty} · {lp.language.toUpperCase()}
                    </span>
                    <h3 className="text-[15px] font-bold text-ink-dark mt-0.5">{lp.title}</h3>
                    {lp.banglaTitle && (
                      <p dir="ltr" lang="bn" className="font-bangla-script text-xs text-primary mt-0.5">
                        {lp.banglaTitle}
                      </p>
                    )}
                    <p className="text-xs text-on-surface-variant mt-1.5 line-clamp-2">
                      {lp.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <PrimaryButton
                      size="sm"
                      icon="route"
                      onClick={() =>
                        onOpenLearningPath
                          ? onOpenLearningPath(lp.id)
                          : onNavigate('learning-paths')
                      }
                      className="flex-1"
                    >
                      Open Learning Path
                    </PrimaryButton>
                    <SecondaryButton
                      size="sm"
                      icon="quiz"
                      onClick={() => onNavigate('assessments')}
                    >
                      Exams
                    </SecondaryButton>
                  </div>
                </ClayCard>
              ))}
              {learningPaths.length === 0 && (
                <ClayCard className="p-5 md:col-span-2 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-ink-dark">
                      Explore Structured Curriculum &amp; Timed Assessments
                    </p>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Follow multi-module Hadith tracks, complete SM-2 flashcards, and take teacher-verified exams.
                    </p>
                  </div>
                  <PrimaryButton size="sm" icon="route" onClick={() => onNavigate('learning-paths')}>
                    Open Learning Paths
                  </PrimaryButton>
                </ClayCard>
              )}
            </div>
          </section>
        </div>

        {/* Right 4 Cols: Learning Overview & Recent Activity */}
        <aside className="xl:col-span-4 space-y-5">
          <ClayCard className="p-5 space-y-4">
            <h2 className="font-serif text-lg font-bold text-ink-dark">
              Learning Overview
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-surface-container-low p-3.5">
                <p className="text-[11px] font-semibold text-on-surface-variant">
                  Lessons Completed
                </p>
                <p className="text-2xl font-bold text-primary tabular-nums mt-1">
                  {studentAnalytics?.lessonsCompletedCount ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-surface-container-low p-3.5">
                <p className="text-[11px] font-semibold text-on-surface-variant">
                  Flashcards Due
                </p>
                <p className="text-2xl font-bold text-primary tabular-nums mt-1">
                  {studentAnalytics?.flashcardsDueCount ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-tertiary-fixed/55 p-3.5">
                <p className="text-[11px] font-semibold text-on-tertiary-fixed-variant">
                  Avg Exam Score
                </p>
                <p className="text-2xl font-bold text-on-tertiary-fixed tabular-nums mt-1">
                  {studentAnalytics?.averageAssessmentPercentage !== null &&
                  studentAnalytics?.averageAssessmentPercentage !== undefined
                    ? `${studentAnalytics.averageAssessmentPercentage}%`
                    : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-surface-container-low p-3.5">
                <p className="text-[11px] font-semibold text-on-surface-variant">
                  Active Study Days
                </p>
                <p className="text-2xl font-bold text-ink-dark tabular-nums mt-1">
                  {activeStudyDays}d
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-on-surface-variant px-1 tabular-nums">
              <span>{hadiths.length} Master Hadiths</span>
              <span>{packs.length} Packs</span>
              <span>{awaitingReviewCount} Awaiting Review</span>
            </div>

            <div className="rounded-xl bg-surface-container-low/80 p-4 flex items-center gap-4">
              <ProgressIndicator
                value={
                  studentAnalytics?.flashcardRetentionPercent ?? revisionPercent
                }
                max={100}
                variant="circular"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-ink-dark">
                  Recent Revision Retention
                </p>
                <p className="text-[11px] text-on-surface-variant mt-0.5 leading-relaxed tabular-nums">
                  {quizAttemptsCount === 0 &&
                  practicedCardsCount === 0 &&
                  (studentAnalytics?.flashcardsTrackedCount ?? 0) === 0 &&
                  (studentAnalytics?.assessmentsAttemptedCount ?? 0) === 0
                    ? 'No quiz attempts or SM-2 card sessions logged yet.'
                    : `${studentAnalytics?.assessmentsAttemptedCount ?? quizAttemptsCount} assessment(s) · ${studentAnalytics?.flashcardsTrackedCount ?? practicedCardsCount} tracked card(s)`}
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-1.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('revision-workspace')}
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    Revision Workspace →
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('assessments')}
                    className="text-xs font-bold text-secondary hover:underline"
                  >
                    Assessments →
                  </button>
                </div>
              </div>
            </div>
          </ClayCard>

          <ClayCard className="p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-ink-dark">
                Recent Activity
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('review-queue')}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Review Queue
              </button>
            </div>

            <div className="space-y-3">
              {activities.slice(0, 5).map((act) => (
                <div
                  key={act.id}
                  className="flex items-start gap-3 pb-3 border-b border-outline-variant/20 last:border-b-0 last:pb-0"
                >
                  <div className="w-8 h-8 rounded-lg bg-surface-container-low text-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[17px]">{act.icon}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-ink-dark">{act.title}</p>
                    <p className="text-[11px] text-on-surface-variant truncate">{act.detail}</p>
                    <p className="text-[10px] text-on-surface-variant/80 mt-0.5">
                      {act.timestamp}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </ClayCard>
        </aside>
      </div>
    </div>
  );
};
