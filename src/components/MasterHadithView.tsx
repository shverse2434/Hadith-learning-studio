import React, { useEffect, useState } from 'react';
import {
  GeneratedResource,
  HadithOccurrence,
  HadithRelationship,
  HadithSource,
  HadithVersion,
  MasterHadith,
  ReadingStudyNote,
  RelationshipType,
  ReviewStatus,
  User,
} from '../types';
import {
  ArabicTextBlock,
  BanglaTranslationBlock,
  ClayCard,
  PrimaryButton,
  ProgressIndicator,
  SecondaryButton,
  SourceReferencePanel,
  VerificationStatus,
} from './ui/DesignSystem';

interface MasterHadithViewProps {
  hadiths: MasterHadith[];
  activeHadith: MasterHadith;
  sources: HadithSource[];
  versions: HadithVersion[];
  resources: GeneratedResource[];
  occurrences?: HadithOccurrence[];
  relationships?: HadithRelationship[];
  readingNote?: ReadingStudyNote;
  user: User;
  defaultArabicSize: number;
  defaultBanglaSize: number;
  banglaStandard: string;
  onSelectHadith: (hadithId: string) => void;
  onSaveHadithEdit: (updated: MasterHadith, newVersion: HadithVersion) => void;
  onSaveReadingNote?: (note: ReadingStudyNote) => void;
  onLogReadingSession?: (hadithId: string) => void;
  onToggleBookmark: (hadithId: string) => void;
  onAddRelationship?: (rel: HadithRelationship) => void;
  onOpenResourceGenerator: () => void;
  onOpenPdfSource: (documentId: string, page: number) => void;
  onOpenAddModal: () => void;
  onNotify: (msg: string) => void;
}

export const MasterHadithView: React.FC<MasterHadithViewProps> = ({
  hadiths,
  activeHadith,
  sources,
  versions,
  resources,
  occurrences = [],
  relationships = [],
  readingNote,
  user,
  defaultArabicSize,
  defaultBanglaSize,
  banglaStandard,
  onSelectHadith,
  onSaveHadithEdit,
  onSaveReadingNote,
  onLogReadingSession,
  onToggleBookmark,
  onAddRelationship,
  onOpenResourceGenerator,
  onOpenPdfSource,
  onOpenAddModal,
  onNotify,
}) => {
  const [arabicSize, setArabicSize] = useState(defaultArabicSize);
  const [banglaSize, setBanglaSize] = useState(defaultBanglaSize);
  const [showTashkeel, setShowTashkeel] = useState(true);
  const [sideTab, setSideTab] = useState<'sources' | 'occurrences' | 'history' | 'pack'>('sources');
  const [isEditing, setIsEditing] = useState(false);
  const [linkTargetId, setLinkTargetId] = useState('');
  const [linkType, setLinkType] = useState<RelationshipType>('parallel_narration');
  const [linkNote, setLinkNote] = useState('');

  // Reading Notes & Highlights state
  const [personalNoteText, setPersonalNoteText] = useState(readingNote?.personalNotes || '');
  const [highlightText, setHighlightText] = useState('');
  const [highlightNote, setHighlightNote] = useState('');

  // Edit state preserving immutable activeHadith.id
  const [draftArabic, setDraftArabic] = useState(activeHadith.arabicMatn);
  const [draftBangla, setDraftBangla] = useState(activeHadith.banglaTranslation);
  const [draftBook, setDraftBook] = useState(activeHadith.book);
  const [draftChapter, setDraftChapter] = useState(activeHadith.chapter);
  const [draftNumber, setDraftNumber] = useState(activeHadith.hadithNumber);
  const [draftVolPage, setDraftVolPage] = useState(activeHadith.volumePage);
  const [draftNarrator, setDraftNarrator] = useState(activeHadith.narrator);
  const [draftGrade, setDraftGrade] = useState(activeHadith.gradeLabel);
  const [draftVerified, setDraftVerified] = useState<'Verified' | 'Unverified'>(
    activeHadith.verificationStatus
  );
  const [draftReviewStatus, setDraftReviewStatus] = useState<ReviewStatus>(
    activeHadith.reviewStatus
  );
  const [draftNotes, setDraftNotes] = useState(activeHadith.reviewerNotes);
  const [versionSummary, setVersionSummary] = useState('');

  useEffect(() => {
    setIsEditing(false);
    setDraftArabic(activeHadith.arabicMatn);
    setDraftBangla(activeHadith.banglaTranslation);
    setDraftBook(activeHadith.book);
    setDraftChapter(activeHadith.chapter);
    setDraftNumber(activeHadith.hadithNumber);
    setDraftVolPage(activeHadith.volumePage);
    setDraftNarrator(activeHadith.narrator);
    setDraftGrade(activeHadith.gradeLabel);
    setDraftVerified(activeHadith.verificationStatus);
    setDraftReviewStatus(activeHadith.reviewStatus);
    setDraftNotes(activeHadith.reviewerNotes);
    setVersionSummary('');
    setPersonalNoteText(readingNote?.personalNotes || '');
  }, [activeHadith, readingNote?.personalNotes]);

  const linkedSources = sources.filter((s) => s.masterHadithId === activeHadith.id);
  const linkedOccurrences = occurrences.filter((o) => o.hadithId === activeHadith.id);
  const linkedRelationships = relationships.filter(
    (r) =>
      r.sourceHadithId === activeHadith.id || r.targetHadithId === activeHadith.id
  );
  const hadithVersions = versions
    .filter((v) => v.masterHadithId === activeHadith.id)
    .sort((a, b) => b.versionNumber - a.versionNumber);

  const generatedCount = resources.filter(
    (r) =>
      r.status === 'generated' ||
      r.status === 'approved' ||
      r.status === 'needs_review' ||
      Boolean(r.summary || r.banglaContent)
  ).length;

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    onNotify(`Copied ${label} to clipboard.`);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const nextVersionNumber =
      hadithVersions.length > 0 ? hadithVersions[0].versionNumber + 1 : 1;

    const updated: MasterHadith = {
      ...activeHadith,
      id: activeHadith.id, // Explicitly immutable
      arabicMatn: draftArabic.trim() || activeHadith.arabicMatn,
      banglaTranslation: draftBangla.trim() || activeHadith.banglaTranslation,
      book: draftBook.trim() || activeHadith.book,
      chapter: draftChapter.trim() || activeHadith.chapter,
      hadithNumber: draftNumber.trim() || activeHadith.hadithNumber,
      volumePage: draftVolPage.trim() || activeHadith.volumePage,
      narrator: draftNarrator.trim() || activeHadith.narrator,
      gradeLabel: draftGrade.trim() || activeHadith.gradeLabel,
      verificationStatus: draftVerified,
      reviewStatus: draftReviewStatus,
      reviewerNotes: draftNotes.trim(),
    };

    const newVersion: HadithVersion = {
      id: `ver-${Date.now()}`,
      masterHadithId: activeHadith.id,
      versionNumber: nextVersionNumber,
      summary:
        versionSummary.trim() ||
        `Updated canonical record (${draftVerified} · ${draftGrade})`,
      editorName: user.name,
      timestamp: 'Just now',
      arabicSnapshot: updated.arabicMatn,
      banglaSnapshot: updated.banglaTranslation,
      notesSnapshot: updated.reviewerNotes,
    };

    onSaveHadithEdit(updated, newVersion);
    setIsEditing(false);
    onNotify(`Saved ${activeHadith.id} (Version v${nextVersionNumber}).`);
  };

  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-10">
      {/* Hadith Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {hadiths.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => onSelectHadith(h.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                h.id === activeHadith.id
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-card-white border border-outline-variant/35 text-on-surface-variant hover:text-primary'
              }`}
            >
              <span className="font-mono me-1.5">{h.id}</span>
              <span>{h.title}</span>
            </button>
          ))}
        </div>

        <SecondaryButton size="sm" icon="add" onClick={onOpenAddModal}>
          Add Master Hadith
        </SecondaryButton>
      </div>

      {/* Canonical Header Card */}
      <ClayCard raised className="p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-lg bg-surface-container-low font-mono text-xs font-bold text-primary border border-primary/20">
                ID: {activeHadith.id}
              </span>
              <VerificationStatus
                verificationStatus={activeHadith.verificationStatus}
                reviewStatus={activeHadith.reviewStatus}
                gradeLabel={activeHadith.gradeLabel}
              />
              {activeHadith.isDemoData && (
                <span className="px-2 py-0.5 rounded bg-surface-container-low text-[10px] font-semibold text-on-surface-variant">
                  Demo Fixture
                </span>
              )}
            </div>

            <h1 className="font-serif text-[26px] sm:text-[32px] font-bold text-ink-dark leading-tight">
              {activeHadith.title}
            </h1>
            <p
              dir="ltr"
              lang="bn"
              className="font-bangla-script text-base font-semibold text-primary"
            >
              {activeHadith.banglaTitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmark(activeHadith.id)}
              aria-label="Toggle bookmark"
              className="w-10 h-10 rounded-xl bg-surface-container-low border border-outline-variant/35 flex items-center justify-center text-primary hover:bg-surface-container"
            >
              <span className="material-symbols-outlined text-[20px]">
                {activeHadith.bookmarked ? 'bookmark' : 'bookmark_border'}
              </span>
            </button>
            <SecondaryButton
              size="sm"
              icon={isEditing ? 'close' : 'edit'}
              onClick={() => setIsEditing((v) => !v)}
            >
              {isEditing ? 'Cancel Edit' : 'Edit Canonical Record'}
            </SecondaryButton>
            <PrimaryButton
              size="sm"
              icon="auto_awesome"
              onClick={onOpenResourceGenerator}
            >
              Generate Resources
            </PrimaryButton>
          </div>
        </div>

        {/* Source Metadata Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-outline-variant/25">
          <div className="bg-surface-container-low/75 rounded-xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              Book &amp; Collection
            </p>
            <p className="text-xs font-bold text-ink-dark mt-0.5">{activeHadith.book}</p>
          </div>
          <div className="bg-surface-container-low/75 rounded-xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              Chapter (Bab)
            </p>
            <p className="text-xs font-bold text-ink-dark mt-0.5">{activeHadith.chapter}</p>
          </div>
          <div className="bg-surface-container-low/75 rounded-xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              Hadith # / Vol &amp; Page
            </p>
            <p className="text-xs font-bold text-ink-dark mt-0.5 tabular-nums">
              #{activeHadith.hadithNumber} · {activeHadith.volumePage}
            </p>
          </div>
          <div className="bg-surface-container-low/75 rounded-xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              Primary Narrator
            </p>
            <p className="text-xs font-bold text-ink-dark mt-0.5">{activeHadith.narrator}</p>
          </div>
        </div>
      </ClayCard>

      {/* Main Grid: Bilingual Text (8 Cols) + Contextual Inspector (4 Cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-5">
          {isEditing ? (
            <ClayCard className="p-6">
              <form onSubmit={handleSave} className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-outline-variant/25">
                  <h2 className="font-serif text-lg font-bold text-ink-dark">
                    Edit Master Hadith ({activeHadith.id})
                  </h2>
                  <span className="text-xs text-on-surface-variant">
                    Creates new version snapshot on save
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant mb-1">
                    Arabic Original Text (RTL)
                  </label>
                  <textarea
                    dir="rtl"
                    lang="ar"
                    rows={4}
                    value={draftArabic}
                    onChange={(e) => setDraftArabic(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-low p-3.5 font-arabic-script text-xl text-ink-dark leading-[2.05]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant mb-1">
                    Bangla Translation (LTR)
                  </label>
                  <textarea
                    dir="ltr"
                    lang="bn"
                    rows={4}
                    value={draftBangla}
                    onChange={(e) => setDraftBangla(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-low p-3.5 font-bangla-script text-sm text-ink-dark leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Book
                    </label>
                    <input
                      value={draftBook}
                      onChange={(e) => setDraftBook(e.target.value)}
                      className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Chapter
                    </label>
                    <input
                      value={draftChapter}
                      onChange={(e) => setDraftChapter(e.target.value)}
                      className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Hadith # &amp; Vol/Page
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        value={draftNumber}
                        onChange={(e) => setDraftNumber(e.target.value)}
                        className="w-20 rounded-xl bg-surface-container-low px-2.5 py-2 text-xs"
                      />
                      <input
                        value={draftVolPage}
                        onChange={(e) => setDraftVolPage(e.target.value)}
                        className="flex-1 min-w-0 rounded-xl bg-surface-container-low px-2.5 py-2 text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Narrator
                    </label>
                    <input
                      value={draftNarrator}
                      onChange={(e) => setDraftNarrator(e.target.value)}
                      className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Grade
                    </label>
                    <input
                      value={draftGrade}
                      onChange={(e) => setDraftGrade(e.target.value)}
                      className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Verification
                    </label>
                    <select
                      value={draftVerified}
                      onChange={(e) =>
                        setDraftVerified(e.target.value as 'Verified' | 'Unverified')
                      }
                      className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs"
                    >
                      <option value="Verified">Verified</option>
                      <option value="Unverified">Unverified</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Review Status
                    </label>
                    <select
                      value={draftReviewStatus}
                      onChange={(e) =>
                        setDraftReviewStatus(e.target.value as ReviewStatus)
                      }
                      className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs"
                    >
                      <option value="verified">Verified</option>
                      <option value="pending_review">Pending Review</option>
                      <option value="needs_revision">Needs Revision</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Scholarly Reviewer Notes
                  </label>
                  <textarea
                    rows={2}
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-low p-3 text-xs text-ink-dark"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Version Change Note
                  </label>
                  <input
                    value={versionSummary}
                    onChange={(e) => setVersionSummary(e.target.value)}
                    placeholder="e.g. Refined Bangla phrasing and verified Tashkeel"
                    className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <SecondaryButton size="sm" onClick={() => setIsEditing(false)}>
                    Cancel
                  </SecondaryButton>
                  <PrimaryButton type="submit" size="sm" icon="save">
                    Save Version Snapshot
                  </PrimaryButton>
                </div>
              </form>
            </ClayCard>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowTashkeel((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant/35 text-xs font-semibold text-ink-dark hover:text-primary"
                >
                  <span className="material-symbols-outlined text-[16px]">spellcheck</span>
                  <span>{showTashkeel ? 'Display: Full Tashkeel' : 'Display: Unvocalized Drill'}</span>
                </button>
                {onLogReadingSession && (
                  <SecondaryButton
                    size="sm"
                    icon="task_alt"
                    onClick={() => {
                      onLogReadingSession(activeHadith.id);
                      onNotify(`Logged reading study session for ${activeHadith.id}.`);
                    }}
                  >
                    Mark Reading Studied
                  </SecondaryButton>
                )}
              </div>

              <ArabicTextBlock
                text={
                  showTashkeel
                    ? activeHadith.arabicMatn
                    : activeHadith.arabicMatn.replace(/[\u064B-\u065F\u0670]/g, '')
                }
                fontSize={arabicSize}
                onChangeFontSize={setArabicSize}
                tashkeelPreserved={showTashkeel}
                onCopy={() => handleCopy(activeHadith.arabicMatn, 'Arabic Matn')}
              />

              <BanglaTranslationBlock
                text={activeHadith.banglaTranslation}
                fontSize={banglaSize}
                onChangeFontSize={setBanglaSize}
                standardLabel={banglaStandard}
                onCopy={() => handleCopy(activeHadith.banglaTranslation, 'Bangla translation')}
              />

              {activeHadith.reviewerNotes && (
                <ClayCard className="p-5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1.5">
                    Editorial &amp; Verification Notes
                  </p>
                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    {activeHadith.reviewerNotes}
                  </p>
                </ClayCard>
              )}

              {/* Personal Reading Study Notes & Highlights (Private to learner) */}
              {onSaveReadingNote && (
                <ClayCard className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                        Personal Reading Notes &amp; Highlights
                      </p>
                      <h2 className="font-serif text-lg font-bold text-ink-dark">
                        Study Annotations ({activeHadith.id})
                      </h2>
                    </div>
                    <span className="text-[11px] text-on-surface-variant">
                      Private to your account
                    </span>
                  </div>

                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      value={personalNoteText}
                      onChange={(e) => setPersonalNoteText(e.target.value)}
                      placeholder="Write personal reflection, linguistic notes, or classroom questions..."
                      className="w-full rounded-xl bg-surface-container-low p-3 text-xs font-bangla-script text-ink-dark"
                    />
                    <div className="flex justify-end">
                      <SecondaryButton
                        size="sm"
                        icon="save"
                        onClick={() => {
                          onSaveReadingNote({
                            masterHadithId: activeHadith.id,
                            bookmarked: activeHadith.bookmarked,
                            personalNotes: personalNoteText,
                            highlights: readingNote?.highlights ?? [],
                            updatedAt: new Date().toISOString(),
                          });
                          onNotify('Saved personal reading notes.');
                        }}
                      >
                        Save Study Notes
                      </SecondaryButton>
                    </div>
                  </div>

                  {/* Phrase Highlights */}
                  <div className="pt-3 border-t border-outline-variant/25 space-y-2.5">
                    <p className="text-xs font-bold text-ink-dark">
                      Highlighted Phrases ({readingNote?.highlights.length ?? 0})
                    </p>
                    {(readingNote?.highlights ?? []).map((hl) => (
                      <div
                        key={hl.id}
                        className="rounded-xl bg-tertiary-fixed/40 border border-champagne-accent/35 p-3 flex items-start justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-bold text-ink-dark font-arabic-script">{hl.text}</p>
                          {hl.note && (
                            <p className="font-bangla-script text-on-surface-variant mt-0.5">
                              {hl.note}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onSaveReadingNote({
                              masterHadithId: activeHadith.id,
                              bookmarked: activeHadith.bookmarked,
                              personalNotes: personalNoteText,
                              highlights: (readingNote?.highlights ?? []).filter(
                                (x) => x.id !== hl.id
                              ),
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className="text-on-surface-variant hover:text-error"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      </div>
                    ))}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        value={highlightText}
                        onChange={(e) => setHighlightText(e.target.value)}
                        placeholder="Arabic or Bangla phrase to highlight..."
                        className="rounded-xl bg-surface-container-low px-3 py-2 text-xs"
                      />
                      <input
                        value={highlightNote}
                        onChange={(e) => setHighlightNote(e.target.value)}
                        placeholder="Optional annotation..."
                        className="rounded-xl bg-surface-container-low px-3 py-2 text-xs"
                      />
                      <SecondaryButton
                        size="sm"
                        icon="format_ink_highlighter"
                        disabled={!highlightText.trim()}
                        onClick={() => {
                          if (!highlightText.trim()) return;
                          const nextHl = [
                            ...(readingNote?.highlights ?? []),
                            {
                              id: `hl-${Date.now()}`,
                              text: highlightText.trim(),
                              note: highlightNote.trim() || undefined,
                              createdAt: new Date().toISOString(),
                            },
                          ];
                          onSaveReadingNote({
                            masterHadithId: activeHadith.id,
                            bookmarked: activeHadith.bookmarked,
                            personalNotes: personalNoteText,
                            highlights: nextHl,
                            updatedAt: new Date().toISOString(),
                          });
                          setHighlightText('');
                          setHighlightNote('');
                          onNotify('Added text highlight.');
                        }}
                      >
                        Add Highlight
                      </SecondaryButton>
                    </div>
                  </div>
                </ClayCard>
              )}

              {/* Step 2: Collection Occurrences & Reviewed Narration Relationships */}
              <ClayCard className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                      Parallel &amp; Variant Narration Links
                    </p>
                    <h2 className="font-serif text-lg font-bold text-ink-dark">
                      Collection Occurrences &amp; Scholarly Relationships
                    </h2>
                  </div>
                  <span className="text-[11px] font-medium text-on-surface-variant">
                    Never auto-merged · Original edition wording preserved
                  </span>
                </div>

                {linkedOccurrences.length > 0 && (
                  <div className="space-y-2.5">
                    {linkedOccurrences.map((occ) => (
                      <div
                        key={occ.id}
                        className="rounded-xl bg-surface-container-low/75 p-4 border border-outline-variant/30 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-primary">
                            {occ.collectionName} #{occ.sourceHadithNumber} · {occ.editionName}
                          </span>
                          <span className="text-[11px] text-on-surface-variant">
                            {occ.volumeNumber}, p. {occ.pageNumber} · {occ.verificationStatus}
                          </span>
                        </div>
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic-script text-base text-ink-dark leading-[1.9]"
                        >
                          {occ.originalArabicText}
                        </p>
                        <p className="text-[11px] text-on-surface-variant">
                          Translation Provenance: {occ.translationReference}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {linkedRelationships.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-outline-variant/25">
                    <p className="text-xs font-bold text-ink-dark">
                      Reviewed Relationships ({linkedRelationships.length})
                    </p>
                    {linkedRelationships.map((rel) => {
                      const peerId =
                        rel.sourceHadithId === activeHadith.id
                          ? rel.targetHadithId
                          : rel.sourceHadithId;
                      return (
                        <div
                          key={rel.id}
                          className="rounded-xl bg-surface-container-low p-3 text-xs flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <span className="px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed font-bold text-[10px] me-2">
                              {rel.relationshipType.replace(/_/g, ' ')}
                            </span>
                            <button
                              type="button"
                              onClick={() => onSelectHadith(peerId)}
                              className="font-mono font-bold text-primary hover:underline"
                            >
                              {peerId}
                            </button>
                            <p className="text-[11px] text-on-surface-variant mt-1">
                              {rel.notes} ({rel.sourceReference})
                            </p>
                          </div>
                          <span className="text-[10px] font-semibold text-on-surface-variant">
                            {rel.confidence}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {onAddRelationship && hadiths.length > 1 && (
                  <div className="pt-3 border-t border-outline-variant/25 grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <select
                      value={linkTargetId}
                      onChange={(e) => setLinkTargetId(e.target.value)}
                      className="rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                    >
                      <option value="">Link peer Hadith…</option>
                      {hadiths
                        .filter((h) => h.id !== activeHadith.id)
                        .map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.id} — {h.title}
                          </option>
                        ))}
                    </select>
                    <select
                      value={linkType}
                      onChange={(e) => setLinkType(e.target.value as RelationshipType)}
                      className="rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                    >
                      <option value="same_narration">Same Narration</option>
                      <option value="similar_narration">Similar Narration</option>
                      <option value="parallel_narration">Parallel Narration</option>
                      <option value="variant_wording">Variant Wording</option>
                      <option value="related_report">Related Report</option>
                      <option value="uncertain_match">Uncertain Match</option>
                    </select>
                    <input
                      value={linkNote}
                      onChange={(e) => setLinkNote(e.target.value)}
                      placeholder="Citation / commentary note..."
                      className="rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
                    />
                    <SecondaryButton
                      size="sm"
                      icon="add_link"
                      disabled={!linkTargetId}
                      onClick={() => {
                        if (!linkTargetId) return;
                        onAddRelationship({
                          id: `rel-${Date.now()}`,
                          sourceHadithId: activeHadith.id,
                          targetHadithId: linkTargetId,
                          relationshipType: linkType,
                          sourceReference: 'Scholarly Inspector Link',
                          reviewerName: user.name,
                          confidence: 'Provisional',
                          notes: linkNote.trim() || 'Linked for comparative edition review.',
                          createdAt: new Date().toISOString(),
                        });
                        setLinkTargetId('');
                        setLinkNote('');
                      }}
                    >
                      Link Narration
                    </SecondaryButton>
                  </div>
                )}
              </ClayCard>
            </>
          )}
        </div>

        {/* RIGHT 4 COLS: SOURCE LINEAGE, OCCURRENCES, VERSION HISTORY & LEARNING PACK */}
        <aside className="xl:col-span-4 space-y-4">
          <ClayCard className="p-4">
            <div className="grid grid-cols-4 gap-1 p-1 bg-surface-container-low rounded-xl mb-4">
              {(
                [
                  ['sources', `Sources (${linkedSources.length})`],
                  ['occurrences', `Editions (${linkedOccurrences.length})`],
                  ['history', `History (${hadithVersions.length})`],
                  ['pack', 'Pack'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSideTab(key)}
                  className={`py-2 px-1.5 rounded-lg text-[10px] font-semibold transition-colors truncate ${
                    sideTab === key
                      ? 'bg-card-white text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-ink-dark'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {sideTab === 'sources' && (
              <div className="space-y-3">
                {linkedSources.length > 0 ? (
                  linkedSources.map((src) => (
                    <SourceReferencePanel
                      key={src.id}
                      source={src}
                      onOpenPdfPage={onOpenPdfSource}
                    />
                  ))
                ) : (
                  <p className="text-xs text-on-surface-variant py-4 text-center">
                    No separate PDF source record linked yet.
                  </p>
                )}

                {activeHadith.sourceReferences.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Classical Citations
                    </p>
                    {activeHadith.sourceReferences.map((ref, i) => (
                      <div
                        key={i}
                        className="rounded-xl bg-surface-container-low/70 p-3 flex items-start gap-2.5"
                      >
                        <span className="material-symbols-outlined text-[18px] text-primary mt-0.5">
                          {ref.icon}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-ink-dark">{ref.title}</p>
                          <p className="text-[11px] text-on-surface-variant mt-0.5 leading-relaxed">
                            {ref.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {sideTab === 'occurrences' && (
              <div className="space-y-3">
                {linkedOccurrences.length > 0 ? (
                  linkedOccurrences.map((occ) => (
                    <div
                      key={occ.id}
                      className="rounded-xl bg-surface-container-low/75 p-3.5 border border-outline-variant/30 space-y-1.5"
                    >
                      <p className="text-xs font-bold text-primary">
                        {occ.collectionName} #{occ.sourceHadithNumber}
                      </p>
                      <p className="text-[11px] font-semibold text-ink-dark">
                        {occ.editionName}
                      </p>
                      <p className="text-[11px] text-on-surface-variant">
                        {occ.bookName} · {occ.volumeNumber}, p. {occ.pageNumber}
                      </p>
                      <p className="text-[10px] text-on-surface-variant">
                        Translation: {occ.translationReference}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-on-surface-variant py-4 text-center">
                    No additional edition occurrences recorded yet.
                  </p>
                )}
              </div>
            )}

            {sideTab === 'history' && (
              <div className="space-y-3">
                {hadithVersions.map((ver) => (
                  <div
                    key={ver.id}
                    className="rounded-xl bg-surface-container-low/75 p-3.5 border border-outline-variant/30 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-primary">
                        v{ver.versionNumber}
                      </span>
                      <span className="text-[11px] text-on-surface-variant">
                        {ver.timestamp}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-ink-dark">{ver.summary}</p>
                    <p className="text-[11px] text-on-surface-variant">{ver.editorName}</p>
                  </div>
                ))}
              </div>
            )}

            {sideTab === 'pack' && (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-bold text-ink-dark mb-1">
                    One Master Hadith → Ten Learning Resources
                  </p>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    Generate any subset of the 10 Arabic + Bangla study modules linked to{' '}
                    <span className="font-mono font-semibold text-primary">
                      {activeHadith.id}
                    </span>
                    .
                  </p>
                </div>

                <ProgressIndicator
                  value={generatedCount}
                  max={10}
                  label="Learning Pack Completion"
                />

                <PrimaryButton
                  size="sm"
                  icon="auto_awesome"
                  onClick={onOpenResourceGenerator}
                  className="w-full"
                >
                  Open Selective Resource Studio
                </PrimaryButton>
              </div>
            )}
          </ClayCard>
        </aside>
      </div>
    </div>
  );
};
