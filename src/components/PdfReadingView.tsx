import React, { useEffect, useState } from 'react';
import { ApiServiceError, correctBanglaTranslationApi } from '../services/api';
import {
  BackendCapabilities,
  Document,
  ExtractionCandidate,
  HadithSource,
  HadithVersion,
  MasterHadith,
  User,
} from '../types';
import {
  ClayCard,
  EmptyState,
  ErrorState,
  PrimaryButton,
  SecondaryButton,
} from './ui/DesignSystem';

interface PdfReadingViewProps {
  documents: Document[];
  activeDocument: Document;
  user: User;
  capabilities: BackendCapabilities;
  onSelectDocument: (docId: string) => void;
  onUpdateDocumentPage: (docId: string, pageNumber: number) => void;
  onUpdateCandidate: (
    docId: string,
    pageNumber: number,
    candidate: ExtractionCandidate
  ) => void;
  onPromoteToMasterHadith: (payload: {
    hadith: MasterHadith;
    source: HadithSource;
    version: HadithVersion;
    docId: string;
    pageNumber: number;
    candidateId: string;
  }) => void;
  onOpenExistingMasterHadith: (masterHadithId: string) => void;
  onOpenUploadModal: () => void;
  onNotify: (msg: string) => void;
}

export const PdfReadingView: React.FC<PdfReadingViewProps> = ({
  documents,
  activeDocument,
  user,
  capabilities,
  onSelectDocument,
  onUpdateDocumentPage,
  onUpdateCandidate,
  onPromoteToMasterHadith,
  onOpenExistingMasterHadith,
  onOpenUploadModal,
  onNotify,
}) => {
  const availablePageNums = Object.keys(activeDocument.pages)
    .map(Number)
    .sort((a, b) => a - b);

  const currentPageNum = activeDocument.pages[activeDocument.currentPage]
    ? activeDocument.currentPage
    : availablePageNums[0] ?? 1;

  const pageData = activeDocument.pages[currentPageNum];

  const [zoomPct, setZoomPct] = useState(100);
  const [pageSearch, setPageSearch] = useState('');
  const [selectedCandIdx, setSelectedCandIdx] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [showRawPreserved, setShowRawPreserved] = useState(false);
  const [editArabic, setEditArabic] = useState('');
  const [editBangla, setEditBangla] = useState('');
  const [editBook, setEditBook] = useState('');
  const [editChapter, setEditChapter] = useState('');
  const [editHadithNum, setEditHadithNum] = useState('');
  const [refiningBangla, setRefiningBangla] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);

  const candidates = pageData?.candidates ?? [];
  const activeCandidate = candidates[selectedCandIdx] ?? candidates[0];

  useEffect(() => {
    setSelectedCandIdx(0);
    setIsEditing(false);
    setRefineError(null);
  }, [activeDocument.id, currentPageNum]);

  useEffect(() => {
    if (activeCandidate) {
      setEditArabic(activeCandidate.arabicMatn);
      setEditBangla(activeCandidate.banglaTranslation);
      setEditBook(activeCandidate.book);
      setEditChapter(activeCandidate.chapter);
      setEditHadithNum(activeCandidate.hadithNumber);
    }
  }, [activeCandidate]);

  const handleSaveCandidateCorrection = () => {
    if (!activeCandidate || !pageData) return;
    onUpdateCandidate(activeDocument.id, pageData.pageNumber, {
      ...activeCandidate,
      arabicMatn: editArabic.trim() || activeCandidate.arabicMatn,
      banglaTranslation: editBangla.trim(),
      book: editBook.trim() || activeCandidate.book,
      chapter: editChapter.trim() || activeCandidate.chapter,
      hadithNumber: editHadithNum.trim() || activeCandidate.hadithNumber,
      extractionStatus:
        activeCandidate.extractionStatus === 'linked_to_master'
          ? 'linked_to_master'
          : 'edited',
      // Notice: rawExtractedArabic is intentionally NEVER overwritten
    });
    setIsEditing(false);
    onNotify('Saved text correction while preserving original extracted source.');
  };

  const handleRefineBanglaWithAi = async () => {
    if (!activeCandidate) return;
    setRefineError(null);
    setRefiningBangla(true);
    try {
      const refined = await correctBanglaTranslationApi(editArabic, editBangla);
      setEditBangla(refined);
      setIsEditing(true);
      onNotify('Bangla translation refined via server AI service.');
    } catch (err) {
      const msg =
        err instanceof ApiServiceError
          ? err.message
          : 'Bangla refinement failed.';
      setRefineError(msg);
    } finally {
      setRefiningBangla(false);
    }
  };

  const handleSelectHadithAction = () => {
    if (!activeCandidate || !pageData) return;
    if (activeCandidate.linkedMasterHadithId) {
      onOpenExistingMasterHadith(activeCandidate.linkedMasterHadithId);
      return;
    }

    const suffix = String(Math.floor(1000 + Math.random() * 8999));
    const canonicalId = `MH-EXT-${suffix}`;
    const finalArabic = (isEditing ? editArabic : activeCandidate.arabicMatn).trim() ||
      activeCandidate.rawExtractedArabic;
    const finalBangla =
      (isEditing ? editBangla : activeCandidate.banglaTranslation).trim() ||
      'বাংলা অনুবাদ যাচাই ও সম্পাদনা অপেক্ষমাণ।';

    const newHadith: MasterHadith = {
      id: canonicalId,
      code: canonicalId,
      title: activeCandidate.title,
      banglaTitle: activeCandidate.banglaTitle,
      arabicMatn: finalArabic,
      banglaTranslation: finalBangla,
      narrator: activeCandidate.narrator || 'Requires Verification',
      book: (isEditing ? editBook : activeCandidate.book) || activeDocument.shortTitle,
      bookBangla: activeCandidate.book,
      chapter: (isEditing ? editChapter : activeCandidate.chapter) || `Page ${pageData.pageNumber}`,
      chapterBangla: activeCandidate.chapter,
      hadithNumber: (isEditing ? editHadithNum : activeCandidate.hadithNumber) || '1',
      volumePage: `Page ${pageData.pageNumber}`,
      sourceDocumentId: activeDocument.id,
      sourceDocumentTitle: activeDocument.title,
      sourcePage: pageData.pageNumber,
      verificationStatus: 'Unverified',
      reviewStatus: 'pending_review',
      gradeLabel: activeCandidate.grading || 'Requires Verification',
      gradeBangla: activeCandidate.grading,
      bookmarked: true,
      hadithIndexText: `Extracted from Page ${pageData.pageNumber}`,
      accessScope: activeDocument.accessScope,
      reviewerNotes:
        activeCandidate.scholarlyNote ||
        `Extracted from ${activeDocument.title} (Page ${pageData.pageNumber}).`,
      sourceReferences: [
        {
          icon: 'picture_as_pdf',
          title: activeDocument.title,
          description: `Page ${pageData.pageNumber} · ${pageData.manuscriptRef}`,
        },
      ],
      relatedEditions: [],
      isDemoData: false,
    };

    const newSource: HadithSource = {
      id: `src-${Date.now()}`,
      masterHadithId: canonicalId,
      documentId: activeDocument.id,
      documentTitle: activeDocument.title,
      sourcePage: pageData.pageNumber,
      sourceType: 'PDF Extraction',
      rawExtractedArabic: activeCandidate.rawExtractedArabic,
      rawExtractedBangla: activeCandidate.banglaTranslation,
      sanadLineage: activeCandidate.sanadPreview,
      manuscriptReference: `${pageData.manuscriptRef} · ${pageData.folioCode}`,
      extractedAt: 'Just now',
    };

    const newVersion: HadithVersion = {
      id: `ver-${Date.now()}`,
      masterHadithId: canonicalId,
      versionNumber: 1,
      summary: `Selected & promoted from ${activeDocument.shortTitle} (Page ${pageData.pageNumber})`,
      editorName: user.name,
      timestamp: 'Just now',
      arabicSnapshot: finalArabic,
      banglaSnapshot: finalBangla,
      notesSnapshot: newHadith.reviewerNotes,
    };

    onPromoteToMasterHadith({
      hadith: newHadith,
      source: newSource,
      version: newVersion,
      docId: activeDocument.id,
      pageNumber: pageData.pageNumber,
      candidateId: activeCandidate.id,
    });
  };

  const currentPageIndex = availablePageNums.indexOf(currentPageNum);

  return (
    <div className="flex flex-col gap-5 pt-5 lg:pt-7 pb-8">
      {/* Top Toolbar: Document Switcher + Upload + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
            Split-Screen Manuscript Workspace
          </p>
          <h1 className="font-serif text-[26px] lg:text-[32px] font-bold text-ink-dark leading-tight">
            {activeDocument.title}
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {activeDocument.subtitle} · {activeDocument.originalFileName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Switch PDF Document"
            value={activeDocument.id}
            onChange={(e) => onSelectDocument(e.target.value)}
            className="rounded-xl bg-card-white border border-outline-variant/40 px-3.5 py-2 text-xs font-semibold text-on-surface"
          >
            {documents.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.title}
              </option>
            ))}
          </select>

          <SecondaryButton size="sm" icon="upload_file" onClick={onOpenUploadModal}>
            Upload PDF
          </SecondaryButton>
        </div>
      </div>

      {/* Honest OCR Configuration Boundary Notice */}
      {(!capabilities.ocrConfigured || pageData?.ocrStatus === 'not_configured') && (
        <ErrorState
          title="Server OCR / Automated Segmentation Not Configured"
          message="No fake OCR output is generated when GEMINI_API_KEY is absent. Original document metadata and any pasted manuscript text remain preserved for manual review and Master Hadith linking."
        />
      )}

      {!pageData ? (
        <EmptyState
          icon="picture_as_pdf"
          title="No Page Content Available"
          description="Upload a PDF or select another page to inspect extracted Hadith segments."
          actionLabel="Upload Hadith PDF"
          onAction={onOpenUploadModal}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT 7 COLS: PDF PAGE VIEWER */}
          <ClayCard className="xl:col-span-7 overflow-hidden">
            {/* Viewer Control Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-surface-container-low/80 border-b border-outline-variant/30">
              {/* Page Nav */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPageIndex <= 0}
                  onClick={() => {
                    if (currentPageIndex > 0) {
                      onUpdateDocumentPage(
                        activeDocument.id,
                        availablePageNums[currentPageIndex - 1]
                      );
                    }
                  }}
                  aria-label="Previous page"
                  className="w-8 h-8 rounded-lg bg-card-white border border-outline-variant/35 flex items-center justify-center disabled:opacity-40"
                >
                  <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                </button>
                <span className="px-2.5 text-xs font-semibold tabular-nums text-ink-dark">
                  Page {currentPageNum} / {activeDocument.totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPageIndex >= availablePageNums.length - 1}
                  onClick={() => {
                    if (currentPageIndex < availablePageNums.length - 1) {
                      onUpdateDocumentPage(
                        activeDocument.id,
                        availablePageNums[currentPageIndex + 1]
                      );
                    }
                  }}
                  aria-label="Next page"
                  className="w-8 h-8 rounded-lg bg-card-white border border-outline-variant/35 flex items-center justify-center disabled:opacity-40"
                >
                  <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                </button>

                {availablePageNums.length > 1 && (
                  <select
                    aria-label="Jump to annotated page"
                    value={currentPageNum}
                    onChange={(e) =>
                      onUpdateDocumentPage(activeDocument.id, Number(e.target.value))
                    }
                    className="ms-1 rounded-lg bg-card-white border border-outline-variant/35 px-2 py-1 text-xs font-medium"
                  >
                    {availablePageNums.map((p) => (
                      <option key={p} value={p}>
                        p. {p}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Search Inside Page */}
              <div className="flex items-center gap-1.5 bg-card-white border border-outline-variant/35 rounded-lg px-2.5 py-1 flex-1 max-w-[210px]">
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant">
                  search
                </span>
                <input
                  value={pageSearch}
                  onChange={(e) => setPageSearch(e.target.value)}
                  placeholder="Find in page..."
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
              </div>

              {/* Zoom Controls */}
              <div className="flex items-center gap-1 bg-card-white border border-outline-variant/35 rounded-lg px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => setZoomPct((z) => Math.max(80, z - 10))}
                  aria-label="Zoom out"
                  className="px-1.5 text-xs font-bold text-on-surface-variant hover:text-primary"
                >
                  -
                </button>
                <span className="text-[11px] font-mono tabular-nums px-1">{zoomPct}%</span>
                <button
                  type="button"
                  onClick={() => setZoomPct((z) => Math.min(140, z + 10))}
                  aria-label="Zoom in"
                  className="px-1.5 text-xs font-bold text-on-surface-variant hover:text-primary"
                >
                  +
                </button>
              </div>
            </div>

            {/* Manuscript Folio Surface */}
            <div className="p-4 sm:p-7 bg-[#F3F1E8] overflow-auto max-h-[720px]">
              <div
                className="mx-auto bg-card-white rounded-xl border border-outline-variant/45 shadow-md p-6 sm:p-10 transition-all"
                style={{ maxWidth: `${Math.round((680 * zoomPct) / 100)}px` }}
              >
                <div className="flex items-center justify-between text-[11px] text-on-surface-variant border-b border-outline-variant/30 pb-3 mb-5">
                  <span className="font-mono font-semibold">{pageData.folioCode}</span>
                  <span dir="rtl" lang="ar" className="font-arabic-script text-base font-bold text-primary">
                    {pageData.bookHeaderArabic}
                  </span>
                  <span>{pageData.editionLabel}</span>
                </div>

                <div className="space-y-4">
                  {pageData.paragraphs.map((para) => {
                    const isSelected = para.candidateIndex === selectedCandIdx;
                    const matchesSearch =
                      pageSearch.trim().length > 0 &&
                      para.arabicText.includes(pageSearch.trim());

                    return (
                      <div
                        key={para.id}
                        onClick={() => {
                          if (typeof para.candidateIndex === 'number') {
                            setSelectedCandIdx(para.candidateIndex);
                          }
                        }}
                        className={`rounded-xl p-4 transition-all ${
                          typeof para.candidateIndex === 'number' ? 'cursor-pointer' : ''
                        } ${
                          isSelected
                            ? 'bg-primary-fixed/40 ring-2 ring-primary/35'
                            : matchesSearch
                              ? 'bg-tertiary-fixed/55 ring-1 ring-champagne-accent'
                              : 'hover:bg-surface-container-low/65'
                        }`}
                      >
                        {(para.label || para.grade) && (
                          <div className="flex items-center justify-between text-[11px] mb-2">
                            <span className="font-bold text-primary">{para.label}</span>
                            <span className="font-medium text-on-surface-variant">
                              {para.grade}
                            </span>
                          </div>
                        )}
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic-script text-ink-dark leading-[2.1] text-start"
                          style={{ fontSize: `${Math.round((21 * zoomPct) / 100)}px` }}
                        >
                          {para.arabicText}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 pt-3 border-t border-outline-variant/25 flex items-center justify-between text-[11px] text-on-surface-variant">
                  <span>{pageData.manuscriptRef}</span>
                  <span className="tabular-nums">Page {pageData.pageNumber}</span>
                </div>
              </div>
            </div>
          </ClayCard>

          {/* RIGHT 5 COLS: EXTRACTION & SEGMENTATION PANEL */}
          <ClayCard className="xl:col-span-5 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Extraction Panel · Page {pageData.pageNumber}
                </p>
                <h2 className="font-serif text-lg font-bold text-ink-dark">
                  Candidate Hadith Segmentation
                </h2>
              </div>
              {activeCandidate && (
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    activeCandidate.extractionStatus === 'linked_to_master'
                      ? 'bg-primary-fixed text-on-primary-fixed'
                      : activeCandidate.extractionStatus === 'edited'
                        ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                        : 'bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  {activeCandidate.extractionStatus === 'linked_to_master'
                    ? 'Linked to Master'
                    : activeCandidate.extractionStatus === 'edited'
                      ? 'Edited'
                      : 'Extracted'}
                </span>
              )}
            </div>

            {/* Candidate Selector */}
            {candidates.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {candidates.map((cand, idx) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => setSelectedCandIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      idx === selectedCandIdx
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    #{idx + 1} · {cand.hadithNumber}
                  </button>
                ))}
              </div>
            )}

            {activeCandidate ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-surface-container-low/80 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-ink-dark">{activeCandidate.title}</span>
                    <span className="font-mono text-[11px] text-primary">
                      p. {pageData.pageNumber} · {activeCandidate.linesRange}
                    </span>
                  </div>
                  <p className="text-on-surface-variant">
                    {activeCandidate.book} · {activeCandidate.chapter} · {activeCandidate.isnadGrade}
                  </p>
                </div>

                {/* Preserved Raw Unedited Text Toggle */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowRawPreserved((s) => !s)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    <span className="material-symbols-outlined text-[15px]">history</span>
                    <span>
                      {showRawPreserved
                        ? 'Hide Raw Unedited Extracted Text'
                        : 'Inspect Raw Unedited Extracted Text'}
                    </span>
                  </button>
                  {showRawPreserved && (
                    <div className="mt-2 rounded-xl bg-surface-container-low p-3 border border-outline-variant/30">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                        Original Unedited OCR / Source Snapshot (Immutable)
                      </p>
                      <p dir="rtl" lang="ar" className="font-arabic-script text-base text-ink-dark leading-[1.9]">
                        {activeCandidate.rawExtractedArabic}
                      </p>
                    </div>
                  )}
                </div>

                {/* Arabic Text Field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-on-surface-variant">
                      Arabic Matn (RTL)
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsEditing((v) => !v)}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      {isEditing ? 'Cancel Edit' : 'Edit Text'}
                    </button>
                  </div>

                  {isEditing ? (
                    <textarea
                      dir="rtl"
                      lang="ar"
                      rows={4}
                      value={editArabic}
                      onChange={(e) => setEditArabic(e.target.value)}
                      className="w-full rounded-xl bg-surface-container-low p-3 font-arabic-script text-lg text-ink-dark leading-[1.95] border border-primary/30 focus:outline-none"
                    />
                  ) : (
                    <div className="rounded-xl bg-card-white border border-outline-variant/35 p-3.5">
                      <p dir="rtl" lang="ar" className="font-arabic-script text-lg text-ink-dark leading-[1.95]">
                        {activeCandidate.arabicMatn || 'No extracted Arabic segment yet.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Bangla Translation Field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-on-surface-variant">
                      Bangla Translation (LTR)
                    </label>
                    <button
                      type="button"
                      disabled={refiningBangla}
                      onClick={handleRefineBanglaWithAi}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[14px]">auto_fix_high</span>
                      <span>{refiningBangla ? 'Refining…' : 'AI Refine Bangla'}</span>
                    </button>
                  </div>

                  {refineError && (
                    <div className="mb-2">
                      <ErrorState title="AI Refinement Unavailable" message={refineError} />
                    </div>
                  )}

                  {isEditing ? (
                    <textarea
                      dir="ltr"
                      lang="bn"
                      rows={3}
                      value={editBangla}
                      onChange={(e) => setEditBangla(e.target.value)}
                      placeholder="বাংলা অনুবাদ লিখুন..."
                      className="w-full rounded-xl bg-surface-container-low p-3 font-bangla-script text-sm text-ink-dark leading-relaxed border border-primary/30 focus:outline-none"
                    />
                  ) : (
                    <div className="rounded-xl bg-card-white border border-outline-variant/35 p-3.5">
                      <p dir="ltr" lang="bn" className="font-bangla-script text-sm text-ink-dark leading-relaxed">
                        {activeCandidate.banglaTranslation ||
                          'Bangla translation not extracted yet. Click Edit Text to enter translation.'}
                      </p>
                    </div>
                  )}
                </div>

                {isEditing && (
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      value={editBook}
                      onChange={(e) => setEditBook(e.target.value)}
                      placeholder="Book"
                      className="rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={editChapter}
                      onChange={(e) => setEditChapter(e.target.value)}
                      placeholder="Chapter"
                      className="rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={editHadithNum}
                      onChange={(e) => setEditHadithNum(e.target.value)}
                      placeholder="Hadith #"
                      className="rounded-lg bg-surface-container-low px-2.5 py-1.5 text-xs"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-outline-variant/25">
                  {isEditing && (
                    <SecondaryButton
                      size="sm"
                      icon="save"
                      onClick={handleSaveCandidateCorrection}
                    >
                      Save Correction
                    </SecondaryButton>
                  )}
                  <PrimaryButton
                    size="sm"
                    icon="check_circle"
                    onClick={handleSelectHadithAction}
                    className="flex-1"
                  >
                    {activeCandidate.linkedMasterHadithId
                      ? `Open Linked ${activeCandidate.linkedMasterHadithId}`
                      : 'Select Hadith → Create Master Hadith'}
                  </PrimaryButton>
                </div>
              </div>
            ) : (
              <EmptyState
                icon="text_snippet"
                title="No Candidate Hadiths Segmented"
                description="Use the Upload modal with AI OCR enabled or manually add a Master Hadith."
              />
            )}
          </ClayCard>
        </div>
      )}
    </div>
  );
};
