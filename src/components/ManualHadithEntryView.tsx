import React, { useState } from 'react';
import { SEVEN_COLLECTIONS } from '../data/collectionsCatalogue';
import { useAuth } from '../contexts/AuthContext';
import {
  ApiServiceError,
  checkHadithDuplicatesApi,
  createManualHadithApi,
} from '../services/api';
import {
  DuplicateMatchSuggestion,
  findDuplicateHadithSuggestions,
  normalizeArabicForSearch,
} from '../services/arabicNormalizer';
import {
  CollectionCode,
  HadithSource,
  HadithVersion,
  ManualWorkflowState,
  MasterHadith,
  PublicationScope,
  SourceRecord,
  User,
} from '../types';
import {
  ClayCard,
  ErrorState,
  PrimaryButton,
  SecondaryButton,
} from './ui/DesignSystem';

interface ManualHadithEntryViewProps {
  existingHadiths: MasterHadith[];
  sourcesCatalogue: SourceRecord[];
  user: User;
  activeTenantId?: string;
  onSaveMasterHadith: (payload: {
    hadith: MasterHadith;
    source: HadithSource;
    version: HadithVersion;
  }) => void;
  onLinkDuplicateRelationship: (
    targetHadithId: string,
    arabicSample: string
  ) => void;
  onNotify: (msg: string) => void;
}

const STEPS = [
  '1. Hadith Text',
  '2. Translation',
  '3. Collection & Reference',
  '4. Source & Edition',
  '5. Review & Sharing',
];

export const ManualHadithEntryView: React.FC<ManualHadithEntryViewProps> = ({
  existingHadiths,
  sourcesCatalogue,
  user,
  activeTenantId,
  onSaveMasterHadith,
  onLinkDuplicateRelationship,
  onNotify,
}) => {
  const { isSignedIn, isAdmin, isReviewer, getIdToken, signInWithGoogle } = useAuth();
  const canPublishCentral = isAdmin || isReviewer;

  const [step, setStep] = useState(0);

  // Section 1: Hadith Text
  const [title, setTitle] = useState('');
  const [arabicMatn, setArabicMatn] = useState('');
  const [narrator, setNarrator] = useState('');
  const [gradeLabel, setGradeLabel] = useState('Requires Verification');

  // Section 2: Translation
  const [banglaTitle, setBanglaTitle] = useState('');
  const [banglaTranslation, setBanglaTranslation] = useState('');

  // Section 3: Collection & Reference
  const [collectionCode, setCollectionCode] = useState<CollectionCode | ''>('');
  const [book, setBook] = useState('');
  const [chapter, setChapter] = useState('');
  const [hadithNumber, setHadithNumber] = useState('');
  const [volumePage, setVolumePage] = useState('');

  // Section 4: Source & Edition
  const [sourceId, setSourceId] = useState('');
  const [editionName, setEditionName] = useState('');
  const [reviewerNotes, setReviewerNotes] = useState('');

  // Section 5: Workflow & Sharing
  const [publicationScope, setPublicationScope] =
    useState<PublicationScope>('personal_private');
  const [workflowState, setWorkflowState] =
    useState<ManualWorkflowState>('personal_draft');

  // Duplicate check state (never auto-merges!)
  const [duplicates, setDuplicates] = useState<DuplicateMatchSuggestion[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const incompleteWarnings: string[] = [];
  if (!collectionCode) incompleteWarnings.push('No canonical collection linked yet');
  if (!book.trim()) incompleteWarnings.push('Book (Kitab) name not specified');
  if (!hadithNumber.trim()) incompleteWarnings.push('Hadith number missing');
  if (!narrator.trim()) incompleteWarnings.push('Primary narrator / Sanad omitted');

  const handleRunDuplicateCheck = async () => {
    if (arabicMatn.trim().length < 6) {
      onNotify('Enter at least a short Arabic Matn phrase to check for duplicates.');
      return;
    }
    setCheckingDuplicates(true);
    try {
      const suggestions = await checkHadithDuplicatesApi(
        arabicMatn,
        collectionCode || undefined,
        hadithNumber || undefined,
        existingHadiths.filter((h) => !h.isDemoData)
      );
      setDuplicates(suggestions);
      if (suggestions.length === 0) {
        onNotify('No duplicate or close parallel narration detected.');
      }
    } catch {
      const fallback = findDuplicateHadithSuggestions(
        arabicMatn,
        collectionCode || undefined,
        hadithNumber || undefined,
        existingHadiths
      );
      setDuplicates(fallback);
    } finally {
      setCheckingDuplicates(false);
    }
  };

  const handleSubmit = async (targetWorkflow?: ManualWorkflowState) => {
    setErrorMsg(null);
    const chosenWorkflow = targetWorkflow || workflowState;

    if (!arabicMatn.trim() || !banglaTranslation.trim()) {
      setErrorMsg('Arabic original text (Matn) and Bangla translation are both required.');
      return;
    }

    if (chosenWorkflow === 'central_verified' && !canPublishCentral) {
      setErrorMsg(
        'Only administrators or scholarly reviewers can publish directly as Central Verified.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const colMeta = SEVEN_COLLECTIONS.find((c) => c.code === collectionCode);
      const selectedSrc = sourcesCatalogue.find((s) => s.id === sourceId);
      const resolvedEdition =
        editionName.trim() ||
        selectedSrc?.editionName ||
        colMeta?.defaultEditionName ||
        'Direct Scholarly Entry';

      let createdHadith: MasterHadith | null = null;

      if (isSignedIn) {
        const token = await getIdToken();
        createdHadith = await createManualHadithApi(
          {
            title: title.trim() || 'Manual Master Hadith Entry',
            banglaTitle: banglaTitle.trim() || 'ম্যানুয়াল হাদিস এন্ট্রি',
            arabicMatn: arabicMatn.trim(),
            banglaTranslation: banglaTranslation.trim(),
            collectionCode: collectionCode || undefined,
            book: book.trim() || undefined,
            chapter: chapter.trim() || undefined,
            hadithNumber: hadithNumber.trim() || undefined,
            volumePage: volumePage.trim() || undefined,
            narrator: narrator.trim() || undefined,
            gradeLabel: gradeLabel.trim() || 'Requires Verification',
            editionName: resolvedEdition,
            publicationScope,
            workflowState: chosenWorkflow,
            reviewerNotes: reviewerNotes.trim() || undefined,
            tenantId: activeTenantId,
          },
          token
        );
      } else {
        const canonicalId = `MH-${collectionCode ? collectionCode.slice(0, 3) : 'USR'}-${Date.now().toString().slice(-5)}`;
        createdHadith = {
          id: canonicalId,
          code: canonicalId,
          title: title.trim() || 'Manual Master Hadith Entry',
          banglaTitle: banglaTitle.trim() || 'ম্যানুয়াল হাদিস এন্ট্রি',
          arabicMatn: arabicMatn.trim(),
          normalizedArabicSearch: normalizeArabicForSearch(arabicMatn.trim()),
          banglaTranslation: banglaTranslation.trim(),
          narrator: narrator.trim() || 'Incomplete — Needs Isnad Review',
          collectionCode: collectionCode || undefined,
          book: book.trim() || colMeta?.englishName || 'Personal / Independent Entry',
          bookBangla: colMeta?.banglaName || 'ব্যক্তিগত সংগ্রহ',
          chapter: chapter.trim() || 'General Chapter',
          chapterBangla: chapter.trim() || 'সাধারণ অধ্যায়',
          hadithNumber: hadithNumber.trim() || 'Unnumbered',
          volumePage: volumePage.trim() || 'Unpaged',
          editionName: resolvedEdition,
          sourceDocumentId: '',
          sourceDocumentTitle: resolvedEdition,
          sourcePage: 1,
          verificationStatus: chosenWorkflow === 'central_verified' ? 'Verified' : 'Unverified',
          reviewStatus: chosenWorkflow === 'personal_draft' ? 'draft' : 'pending_review',
          publicationScope,
          workflowState: chosenWorkflow,
          ownerId: user.id,
          tenantId: activeTenantId,
          gradeLabel: gradeLabel.trim() || 'Requires Verification',
          gradeBangla: 'যাচাই অপেক্ষমাণ',
          bookmarked: true,
          hadithIndexText: collectionCode
            ? `${colMeta?.englishName ?? collectionCode} #${hadithNumber || 'N/A'}`
            : 'Manual Entry',
          accessScope: publicationScope === 'personal_private' ? 'personal' : 'institution',
          reviewerNotes:
            reviewerNotes.trim() ||
            `Saved locally (${chosenWorkflow}). Sign in with Google to sync to your cloud workspace.`,
          sourceReferences: [
            {
              icon: 'edit_note',
              title: resolvedEdition,
              description: `Entered by ${user.name} (${publicationScope}).`,
            },
          ],
          relatedEditions: [],
          isDemoData: false,
        };
      }

      const source: HadithSource = {
        id: `src-${Date.now()}`,
        masterHadithId: createdHadith.id,
        documentId: '',
        documentTitle: resolvedEdition,
        sourcePage: 1,
        sourceType: 'Direct Scholarly Entry',
        rawExtractedArabic: createdHadith.arabicMatn,
        rawExtractedBangla: createdHadith.banglaTranslation,
        sanadLineage: createdHadith.narrator,
        manuscriptReference: `${createdHadith.book} #${createdHadith.hadithNumber}`,
        extractedAt: 'Just now',
      };

      const version: HadithVersion = {
        id: `ver-${Date.now()}`,
        masterHadithId: createdHadith.id,
        versionNumber: 1,
        summary: `Manual entry saved (${chosenWorkflow})`,
        editorName: user.name,
        timestamp: 'Just now',
        arabicSnapshot: createdHadith.arabicMatn,
        banglaSnapshot: createdHadith.banglaTranslation,
        notesSnapshot: createdHadith.reviewerNotes,
      };

      onSaveMasterHadith({ hadith: createdHadith, source, version });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiServiceError
          ? err.message
          : 'Failed to submit manual Hadith record.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-10">
      <ClayCard className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
              Progressive 5-Section Workflow
            </p>
            <h1 className="font-serif text-[26px] sm:text-[32px] font-bold text-ink-dark">
              Manual Hadith Entry Workspace
            </h1>
            <p className="text-xs text-on-surface-variant mt-1">
              Record a Master Hadith with Tashkeel-preserved Arabic Matn, Bangla translation,
              duplicate similarity review, and explicit publication workflow control.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isSignedIn && (
              <SecondaryButton
                size="sm"
                icon="login"
                onClick={() => void signInWithGoogle()}
              >
                Sign in with Google to Sync
              </SecondaryButton>
            )}
            <SecondaryButton
              size="sm"
              icon="save"
              disabled={submitting}
              onClick={() => void handleSubmit('personal_draft')}
            >
              Save Draft
            </SecondaryButton>
          </div>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-5 pt-4 border-t border-outline-variant/25">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold text-start transition-colors ${
                step === idx
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'bg-surface-container-low text-on-surface-variant hover:text-ink-dark'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </ClayCard>

      {errorMsg && <ErrorState title="Validation or Permission Error" message={errorMsg} />}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Main Form 8 Cols */}
        <div className="xl:col-span-8">
          <ClayCard raised className="p-6 space-y-5">
            {step === 0 && (
              <div className="space-y-4">
                <h2 className="font-serif text-xl font-bold text-ink-dark">
                  Section 1 — Arabic Original Matn &amp; Narrator
                </h2>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    English Concise Title *
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Virtue of Mercy and Gentleness"
                    className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm text-ink-dark"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Arabic Matn (RTL · Preserve Full Tashkeel) *
                  </label>
                  <textarea
                    dir="rtl"
                    lang="ar"
                    rows={5}
                    value={arabicMatn}
                    onChange={(e) => setArabicMatn(e.target.value)}
                    placeholder="الرَّاحِمُونَ يَرْحَمُهُمُ الرَّحْمَنُ..."
                    className="w-full rounded-xl bg-surface-container-low p-4 font-arabic-script text-xl text-ink-dark leading-[2.05]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Primary Narrator (Sahabi / Sanad)
                    </label>
                    <input
                      value={narrator}
                      onChange={(e) => setNarrator(e.target.value)}
                      placeholder="e.g. Abdullah ibn Amr (RA)"
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Scholarly Grading
                    </label>
                    <select
                      value={gradeLabel}
                      onChange={(e) => setGradeLabel(e.target.value)}
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    >
                      <option value="Requires Verification">Requires Verification</option>
                      <option value="Sahih">Sahih</option>
                      <option value="Hasan">Hasan</option>
                      <option value="Hasan Sahih">Hasan Sahih</option>
                      <option value="Da'if (With Note)">Da'if (With Note)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <h2 className="font-serif text-xl font-bold text-ink-dark">
                  Section 2 — Bangla Translation (বাংলা অনুবাদ)
                </h2>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Bangla Title (বাংলা শিরোনাম)
                  </label>
                  <input
                    dir="ltr"
                    lang="bn"
                    value={banglaTitle}
                    onChange={(e) => setBanglaTitle(e.target.value)}
                    placeholder="e.g. দয়াশীলদের প্রতি আল্লাহর অনুগ্রহ"
                    className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm font-bangla-script text-ink-dark"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Bangla Translation (LTR) *
                  </label>
                  <textarea
                    dir="ltr"
                    lang="bn"
                    rows={5}
                    value={banglaTranslation}
                    onChange={(e) => setBanglaTranslation(e.target.value)}
                    placeholder="দয়াশীলদের প্রতি পরম দয়াময় আল্লাহ অনুগ্রহ করেন..."
                    className="w-full rounded-xl bg-surface-container-low p-4 font-bangla-script text-sm text-ink-dark leading-relaxed"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h2 className="font-serif text-xl font-bold text-ink-dark">
                  Section 3 — Collection &amp; Citation Reference
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Hadith Collection
                    </label>
                    <select
                      value={collectionCode}
                      onChange={(e) =>
                        setCollectionCode(e.target.value as CollectionCode | '')
                      }
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    >
                      <option value="">Independent / Unassigned</option>
                      {SEVEN_COLLECTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.englishName} ({c.category === 'independent_compilation' ? 'Independent' : 'Kutub al-Sittah'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Book (Kitab)
                    </label>
                    <input
                      value={book}
                      onChange={(e) => setBook(e.target.value)}
                      placeholder="e.g. Kitab al-Birr"
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Chapter (Bab)
                    </label>
                    <input
                      value={chapter}
                      onChange={(e) => setChapter(e.target.value)}
                      placeholder="Chapter heading"
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Hadith Number
                    </label>
                    <input
                      value={hadithNumber}
                      onChange={(e) => setHadithNumber(e.target.value)}
                      placeholder="e.g. 1924"
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Volume &amp; Page
                    </label>
                    <input
                      value={volumePage}
                      onChange={(e) => setVolumePage(e.target.value)}
                      placeholder="e.g. Vol. 4, p. 323"
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h2 className="font-serif text-xl font-bold text-ink-dark">
                  Section 4 — Source, Edition &amp; Editorial Notes
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Link Registered Source Record
                    </label>
                    <select
                      value={sourceId}
                      onChange={(e) => setSourceId(e.target.value)}
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    >
                      <option value="">Specify Edition Manually</option>
                      {sourcesCatalogue.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.sourceTitle} ({s.publisher})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Edition Name / Citation
                    </label>
                    <input
                      value={editionName}
                      onChange={(e) => setEditionName(e.target.value)}
                      placeholder="e.g. Dar al-Gharb al-Islami"
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Scholarly &amp; Verification Notes
                  </label>
                  <textarea
                    rows={3}
                    value={reviewerNotes}
                    onChange={(e) => setReviewerNotes(e.target.value)}
                    placeholder="Document edition pagination, narrator clarifications, or Bangla terminology choices..."
                    className="w-full rounded-xl bg-surface-container-low p-3.5 text-xs text-ink-dark"
                  />
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <h2 className="font-serif text-xl font-bold text-ink-dark">
                  Section 5 — Publication Scope &amp; Workflow Review
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Visibility / Publication Scope
                    </label>
                    <select
                      value={publicationScope}
                      onChange={(e) =>
                        setPublicationScope(e.target.value as PublicationScope)
                      }
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    >
                      <option value="personal_private">Personal Workspace (Private)</option>
                      <option value="tenant_shared">Institution / Circle Shared</option>
                      <option value="central_public" disabled={!canPublishCentral}>
                        Central Public Library {canPublishCentral ? '' : '(Reviewer/Admin Only)'}
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Workflow State
                    </label>
                    <select
                      value={workflowState}
                      onChange={(e) =>
                        setWorkflowState(e.target.value as ManualWorkflowState)
                      }
                      className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
                    >
                      <option value="personal_draft">Personal Draft</option>
                      <option value="personal_published">Personal Published</option>
                      <option value="institutional_pending_review">
                        Submit for Institutional Review
                      </option>
                      <option value="central_pending_review">
                        Submit for Central Library Review
                      </option>
                      <option value="central_verified" disabled={!canPublishCentral}>
                        Central Verified {canPublishCentral ? '' : '(Restricted)'}
                      </option>
                    </select>
                  </div>
                </div>

                {incompleteWarnings.length > 0 && (
                  <div className="rounded-xl bg-tertiary-fixed/65 p-4 text-xs text-on-tertiary-fixed space-y-1">
                    <p className="font-bold">Incomplete Reference Notice (Draft Permitted):</p>
                    <ul className="list-disc ps-5 space-y-0.5">
                      {incompleteWarnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-outline-variant/25">
              <div className="flex items-center gap-2">
                <SecondaryButton
                  size="sm"
                  disabled={step === 0}
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  Previous Step
                </SecondaryButton>
                {step < STEPS.length - 1 && (
                  <SecondaryButton
                    size="sm"
                    onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                  >
                    Next Step
                  </SecondaryButton>
                )}
              </div>

              <div className="flex items-center gap-2">
                <SecondaryButton
                  size="sm"
                  icon="find_in_page"
                  disabled={checkingDuplicates}
                  onClick={() => void handleRunDuplicateCheck()}
                >
                  {checkingDuplicates ? 'Checking…' : 'Check Duplicates'}
                </SecondaryButton>
                <PrimaryButton
                  size="sm"
                  icon="check_circle"
                  disabled={submitting}
                  onClick={() => void handleSubmit()}
                >
                  {submitting ? 'Saving…' : 'Save Master Hadith'}
                </PrimaryButton>
              </div>
            </div>
          </ClayCard>
        </div>

        {/* Right Column: Duplicate Check & Incomplete Warnings */}
        <aside className="xl:col-span-4 space-y-4">
          <ClayCard className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold text-ink-dark">
                Duplicate &amp; Parallel Narration Check
              </h2>
              <button
                type="button"
                onClick={() => void handleRunDuplicateCheck()}
                className="text-xs font-bold text-primary hover:underline"
              >
                Scan Now
              </button>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Potential overlaps are surfaced for scholarly comparison only — records are
              never automatically merged.
            </p>

            {duplicates.length === 0 ? (
              <div className="rounded-xl bg-surface-container-low/75 p-4 text-xs text-on-surface-variant text-center">
                No overlapping Matn or reference candidates flagged yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {duplicates.map(({ hadith, score, reason }) => (
                  <div
                    key={hadith.id}
                    className="rounded-xl bg-surface-container-low p-3.5 border border-outline-variant/35 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-primary">{hadith.id}</span>
                      <span className="px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed font-bold">
                        {score}% match
                      </span>
                    </div>
                    <p className="text-xs font-bold text-ink-dark">{hadith.title}</p>
                    <p className="text-[11px] text-on-surface-variant">{reason}</p>
                    <button
                      type="button"
                      onClick={() =>
                        onLinkDuplicateRelationship(hadith.id, arabicMatn.trim())
                      }
                      className="text-xs font-bold text-primary hover:underline"
                    >
                      Mark Parallel / Variant Relationship →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </ClayCard>
        </aside>
      </div>
    </div>
  );
};
