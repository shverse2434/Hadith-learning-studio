import React, { useState } from 'react';
import { ASSETS } from '../data/demoData';
import { ApiServiceError, extractHadithsFromPdfApi } from '../services/api';
import {
  BackendCapabilities,
  Document,
  ExtractionCandidate,
  HadithSource,
  HadithVersion,
  MasterHadith,
  User,
} from '../types';
import { ErrorState, PrimaryButton, SecondaryButton } from './ui/DesignSystem';

/* 1. ADD INDIVIDUAL MASTER HADITH MODAL */
interface AddHadithModalProps {
  open: boolean;
  user: User;
  onClose: () => void;
  onSave: (payload: {
    hadith: MasterHadith;
    source: HadithSource;
    version: HadithVersion;
  }) => void;
}

export const AddHadithModal: React.FC<AddHadithModalProps> = ({
  open,
  user,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [banglaTitle, setBanglaTitle] = useState('');
  const [arabicMatn, setArabicMatn] = useState('');
  const [banglaTranslation, setBanglaTranslation] = useState('');
  const [book, setBook] = useState('Sahih al-Bukhari');
  const [chapter, setChapter] = useState('');
  const [hadithNumber, setHadithNumber] = useState('');
  const [volumePage, setVolumePage] = useState('Vol. 1, p. 1');
  const [narrator, setNarrator] = useState('');
  const [gradeLabel, setGradeLabel] = useState('Sahih');
  const [accessScope, setAccessScope] = useState<'personal' | 'institution'>('personal');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!arabicMatn.trim() || !banglaTranslation.trim()) return;

    const suffix = String(Math.floor(1000 + Math.random() * 8999));
    const canonicalId = `MH-USR-${suffix}`;

    const hadith: MasterHadith = {
      id: canonicalId,
      code: canonicalId,
      title: title.trim() || 'Newly Recorded Master Hadith',
      banglaTitle: banglaTitle.trim() || 'নতুন সংযোজিত হাদিস',
      arabicMatn: arabicMatn.trim(),
      banglaTranslation: banglaTranslation.trim(),
      narrator: narrator.trim() || 'Requires Isnad Verification',
      book: book.trim() || 'Personal Hadith Collection',
      bookBangla: book,
      chapter: chapter.trim() || 'General Chapter',
      chapterBangla: chapter.trim() || 'সাধারণ অধ্যায়',
      hadithNumber: hadithNumber.trim() || suffix,
      volumePage: volumePage.trim() || 'Vol. 1',
      sourceDocumentId: '',
      sourceDocumentTitle: 'Direct Scholarly Entry',
      sourcePage: 1,
      verificationStatus: 'Unverified',
      reviewStatus: 'pending_review',
      gradeLabel: gradeLabel.trim() || 'Sahih',
      gradeBangla: gradeLabel === 'Sahih' ? 'সহীহ' : gradeLabel,
      bookmarked: true,
      hadithIndexText: 'User Record',
      accessScope,
      reviewerNotes: 'Created manually via Master Hadith editor; awaiting senior scholarly sign-off.',
      sourceReferences: [
        {
          icon: 'edit_note',
          title: 'Direct Scholarly Entry',
          description: `Recorded by ${user.name} (${accessScope} workspace).`,
        },
      ],
      relatedEditions: [],
      isDemoData: false,
    };

    const source: HadithSource = {
      id: `src-${Date.now()}`,
      masterHadithId: canonicalId,
      documentId: '',
      documentTitle: 'Direct Scholarly Entry',
      sourcePage: 1,
      sourceType: 'Direct Scholarly Entry',
      rawExtractedArabic: arabicMatn.trim(),
      rawExtractedBangla: banglaTranslation.trim(),
      sanadLineage: narrator.trim() || 'Unverified direct submission',
      manuscriptReference: `${book} #${hadithNumber || suffix}`,
      extractedAt: 'Just now',
    };

    const version: HadithVersion = {
      id: `ver-${Date.now()}`,
      masterHadithId: canonicalId,
      versionNumber: 1,
      summary: 'Initial canonical Master Hadith created manually',
      editorName: user.name,
      timestamp: 'Just now',
      arabicSnapshot: arabicMatn.trim(),
      banglaSnapshot: banglaTranslation.trim(),
      notesSnapshot: hadith.reviewerNotes,
    };

    onSave({ hadith, source, version });
    setTitle('');
    setBanglaTitle('');
    setArabicMatn('');
    setBanglaTranslation('');
    setChapter('');
    setHadithNumber('');
    setNarrator('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-ink-dark/45 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Add Individual Master Hadith"
    >
      <div className="bg-card-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-outline-variant/40 my-auto max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Canonical Record Creation
            </p>
            <h2 className="font-serif text-xl font-bold text-on-surface">
              Add Individual Master Hadith
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-surface-container-low flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                English Title
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Virtue of Seeking Knowledge"
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/35"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Bangla Title (বাংলা শিরোনাম)
              </label>
              <input
                dir="ltr"
                lang="bn"
                value={banglaTitle}
                onChange={(e) => setBanglaTitle(e.target.value)}
                placeholder="e.g. ইলম অর্জনের ফযীলত"
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-sm font-bangla-script text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/35"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Arabic Original Text (RTL with Tashkeel) *
            </label>
            <textarea
              required
              dir="rtl"
              lang="ar"
              rows={3}
              value={arabicMatn}
              onChange={(e) => setArabicMatn(e.target.value)}
              placeholder="مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ..."
              className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-lg font-arabic-script text-ink-dark leading-[1.95] focus:outline-none focus:ring-2 focus:ring-primary/35"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Bangla Translation (বাংলা অনুবাদ) *
            </label>
            <textarea
              required
              dir="ltr"
              lang="bn"
              rows={3}
              value={banglaTranslation}
              onChange={(e) => setBanglaTranslation(e.target.value)}
              placeholder="যে ব্যক্তি ইলম অন্বেষণের পথে চলে, আল্লাহ তার জন্য জান্নাতের পথ সহজ করে দেন..."
              className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm font-bangla-script text-ink-dark leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/35"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Book Name
              </label>
              <input
                value={book}
                onChange={(e) => setBook(e.target.value)}
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-on-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Chapter
              </label>
              <input
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder="Kitab al-Ilm"
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-on-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Hadith # &amp; Vol/Page
              </label>
              <div className="flex gap-1.5">
                <input
                  value={hadithNumber}
                  onChange={(e) => setHadithNumber(e.target.value)}
                  placeholder="#71"
                  className="w-20 rounded-xl bg-surface-container-low px-2.5 py-2 text-xs text-on-surface"
                />
                <input
                  value={volumePage}
                  onChange={(e) => setVolumePage(e.target.value)}
                  placeholder="Vol. 1, p. 1"
                  className="flex-1 min-w-0 rounded-xl bg-surface-container-low px-2.5 py-2 text-xs text-on-surface"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Primary Narrator
              </label>
              <input
                value={narrator}
                onChange={(e) => setNarrator(e.target.value)}
                placeholder="Abu Hurayrah (RA)"
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-on-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Initial Grading
              </label>
              <select
                value={gradeLabel}
                onChange={(e) => setGradeLabel(e.target.value)}
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-on-surface"
              >
                <option value="Sahih">Sahih (সহীহ)</option>
                <option value="Hasan">Hasan (হাসান)</option>
                <option value="Hasan Sahih">Hasan Sahih</option>
                <option value="Requires Verification">Requires Verification</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Access Scope
              </label>
              <select
                value={accessScope}
                onChange={(e) =>
                  setAccessScope(e.target.value as 'personal' | 'institution')
                }
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-on-surface"
              >
                <option value="personal">Personal Study</option>
                <option value="institution">Institution Workspace</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-outline-variant/25">
            <SecondaryButton size="sm" onClick={onClose}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" size="sm" icon="save">
              Save Master Hadith
            </PrimaryButton>
          </div>
        </form>
      </div>
    </div>
  );
};

/* 2. UPLOAD HADITH PDF MODAL */
interface UploadPdfModalProps {
  open: boolean;
  user: User;
  capabilities: BackendCapabilities;
  onClose: () => void;
  onImportDocument: (doc: Document) => void;
}

export const UploadPdfModal: React.FC<UploadPdfModalProps> = ({
  open,
  user,
  capabilities,
  onClose,
  onImportDocument,
}) => {
  const [title, setTitle] = useState('');
  const [fileName, setFileName] = useState('');
  const [hasFileBlob, setHasFileBlob] = useState(false);
  const [rawText, setRawText] = useState('');
  const [accessScope, setAccessScope] = useState<'personal' | 'institution'>('personal');
  const [isExtracting, setIsExtracting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setHasFileBlob(true);
    if (!title.trim()) {
      setTitle(file.name);
    }
    if (file.type.startsWith('text/') || file.name.endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setRawText(reader.result);
        }
      };
      reader.readAsText(file);
    }
  };

  const buildDocumentRecord = (
    ocrStatus: 'completed' | 'pending' | 'not_configured',
    candidates: ExtractionCandidate[],
    preservedRawText: string
  ): Document => {
    const docId = `pdf-user-${Date.now()}`;
    const finalTitle = title.trim() || fileName || 'Uploaded Hadith Manuscript.pdf';
    return {
      id: docId,
      title: finalTitle,
      shortTitle: finalTitle.replace(/\.pdf$/i, '').slice(0, 24),
      subtitle: `${accessScope === 'institution' ? 'Institution' : 'Personal'} Upload · Preserved Source`,
      totalPages: 1,
      currentPage: 1,
      category: 'Uploaded PDF Manuscript',
      uploadedAt: 'Just now',
      thumbnail: ASSETS.manuscriptCover,
      confidence: ocrStatus === 'completed' ? 'AI Segmented' : 'Raw Unextracted',
      accessScope,
      ownerId: user.id,
      hasOriginalFileBlob: hasFileBlob,
      originalFileName: fileName || finalTitle,
      isDemoData: false,
      pages: {
        1: {
          pageNumber: 1,
          bookHeaderArabic: 'مخطوط مرفوع للدراسة',
          bookNameArabic: finalTitle,
          folioCode: 'PAGE 1 · UPLOADED',
          manuscriptRef: 'User Upload',
          editionLabel: ocrStatus === 'completed' ? 'OCR Extracted' : 'OCR Not Configured',
          ocrStatus,
          paragraphs: [
            {
              id: `p-${Date.now()}`,
              candidateIndex: candidates.length > 0 ? 0 : undefined,
              label:
                ocrStatus === 'completed'
                  ? 'Extracted Source Segment'
                  : 'Raw Preserved Text (Unextracted)',
              grade: ocrStatus === 'completed' ? 'Segmented' : 'Pending OCR',
              arabicText:
                preservedRawText ||
                'Original PDF file attached. Configure backend OCR / Gemini service to extract Arabic text automatically.',
            },
          ],
          candidates:
            candidates.length > 0
              ? candidates
              : [
                  {
                    id: `cand-raw-${Date.now()}`,
                    index: 0,
                    label: 'Raw Unprocessed Source #1',
                    title: finalTitle.replace(/\.pdf$/i, ''),
                    banglaTitle: 'মূল উৎস নথি (OCR ব্যতীত)',
                    rawExtractedArabic:
                      preservedRawText || 'PDF binary uploaded — OCR service not configured.',
                    arabicMatn:
                      preservedRawText || '',
                    banglaTranslation: '',
                    sanadPreview: 'Manual segmentation / translation required',
                    isnadGrade: 'Pending Verification',
                    narrator: 'Unspecified',
                    book: finalTitle.replace(/\.pdf$/i, ''),
                    chapter: 'Page 1',
                    hadithNumber: '1',
                    grading: 'Unverified',
                    scholarlyNote:
                      'Raw unedited manuscript text preserved; backend OCR is not configured.',
                    linesRange: 'Page 1',
                    extractionStatus: 'extracted',
                  },
                ],
        },
      },
    };
  };

  const handleExtractAndOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);

    if (!rawText.trim() && !hasFileBlob) {
      setErrorBanner('Select a PDF/text file or paste Arabic manuscript text first.');
      return;
    }

    // Never pretend extraction succeeded if OCR/AI backend is not configured
    if (!capabilities.ocrConfigured || !rawText.trim()) {
      const doc = buildDocumentRecord('not_configured', [], rawText.trim());
      onImportDocument(doc);
      onClose();
      return;
    }

    setIsExtracting(true);
    try {
      const extracted = await extractHadithsFromPdfApi(
        title.trim() || fileName || 'Uploaded Hadith Manuscript',
        rawText.trim(),
        1
      );

      const candidates: ExtractionCandidate[] = extracted.map((item, idx) => ({
        id: `cand-${Date.now()}-${idx}`,
        index: idx,
        label: `Candidate Hadith #${idx + 1} of ${extracted.length}`,
        title: item.title,
        banglaTitle: item.banglaTitle,
        rawExtractedArabic: item.rawExtractedArabic || rawText.trim(),
        arabicMatn: item.arabicMatn,
        banglaTranslation: item.banglaTranslation,
        sanadPreview: item.sanadPreview || 'Extracted from uploaded text',
        isnadGrade: item.isnadGrade || 'Requires Verification',
        narrator: item.narrator,
        book: item.book || title.trim() || 'Uploaded Manuscript',
        chapter: item.chapter || 'Page 1',
        hadithNumber: item.hadithNumber || String(idx + 1),
        grading: item.grading,
        scholarlyNote: item.scholarlyNote || '',
        linesRange: `Segment ${idx + 1}`,
        extractionStatus: 'extracted',
      }));

      const doc = buildDocumentRecord('completed', candidates, rawText.trim());
      onImportDocument(doc);
      setTitle('');
      setRawText('');
      setFileName('');
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiServiceError
          ? err.message
          : 'Extraction request failed. Original text is preserved.';
      setErrorBanner(msg);
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-ink-dark/45 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Upload Hadith PDF"
    >
      <div className="bg-card-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-outline-variant/40 my-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              PDF &amp; OCR Boundary
            </p>
            <h2 className="font-serif text-xl font-bold text-on-surface">
              Upload Hadith PDF / Manuscript
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-surface-container-low flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {!capabilities.ocrConfigured && (
          <div className="mb-4">
            <ErrorState
              title="Backend OCR Extraction Not Configured"
              message="Server GEMINI_API_KEY is missing. Your uploaded file and raw text will be preserved honestly in the PDF Reading Workspace without fabricating extraction."
            />
          </div>
        )}

        {errorBanner && (
          <div className="mb-4">
            <ErrorState title="Extraction Error" message={errorBanner} />
          </div>
        )}

        <form onSubmit={handleExtractAndOpen} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Document Title
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Riyad as-Salihin Vol. 1.pdf"
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-sm text-on-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Workspace Access Scope
              </label>
              <select
                value={accessScope}
                onChange={(e) =>
                  setAccessScope(e.target.value as 'personal' | 'institution')
                }
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-sm text-on-surface"
              >
                <option value="personal">Personal Library</option>
                <option value="institution">Institution Shared</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
              Attach PDF or Text File
            </label>
            <input
              type="file"
              accept=".pdf,.txt"
              onChange={handleFileChange}
              className="block w-full text-xs text-on-surface-variant file:me-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-primary-fixed file:text-on-primary-fixed hover:file:bg-primary-fixed-dim cursor-pointer"
            />
            {fileName && (
              <p className="text-[11px] text-primary mt-1 font-medium">
                Attached: {fileName}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Arabic Manuscript / Page Text (Preserved Unedited)
            </label>
            <textarea
              dir="rtl"
              lang="ar"
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="الصق النص العربي هنا لحفظه واستخراج الأحاديث المرشحة..."
              className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-base font-arabic-script text-ink-dark leading-[1.9]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-outline-variant/25">
            <SecondaryButton size="sm" onClick={onClose}>
              Cancel
            </SecondaryButton>
            <PrimaryButton
              type="submit"
              size="sm"
              disabled={isExtracting}
              icon={isExtracting ? 'progress_activity' : 'upload_file'}
            >
              {isExtracting
                ? 'Extracting Candidates…'
                : capabilities.ocrConfigured && rawText.trim()
                  ? 'Extract & Open Reader'
                  : 'Save & Open Reader'}
            </PrimaryButton>
          </div>
        </form>
      </div>
    </div>
  );
};

/* 3. FIND HADITH LIBRARY MODAL */
interface FindHadithModalProps {
  open: boolean;
  hadiths: MasterHadith[];
  onClose: () => void;
  onSelectHadith: (hadithId: string) => void;
  onGenerateForHadith: (hadithId: string) => void;
}

export const FindHadithModal: React.FC<FindHadithModalProps> = ({
  open,
  hadiths,
  onClose,
  onSelectHadith,
  onGenerateForHadith,
}) => {
  const [query, setQuery] = useState('');

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = hadiths.filter(
    (h) =>
      !q ||
      h.title.toLowerCase().includes(q) ||
      h.banglaTitle.toLowerCase().includes(q) ||
      h.code.toLowerCase().includes(q) ||
      h.book.toLowerCase().includes(q) ||
      h.arabicMatn.includes(query.trim()) ||
      h.banglaTranslation.toLowerCase().includes(q)
  );

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-ink-dark/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Find a Hadith"
    >
      <div className="bg-card-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-outline-variant/40 max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Central Hadith Library
            </p>
            <h2 className="font-serif text-xl font-bold text-on-surface">
              Find a Master Hadith
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-surface-container-low flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="flex items-center gap-2 bg-surface-container-low rounded-xl px-3.5 py-2.5 mb-4">
          <span className="material-symbols-outlined text-[19px] text-on-surface-variant">
            search
          </span>
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Arabic keyword, Bangla phrase, book, or Master Hadith ID..."
            className="w-full bg-transparent text-sm text-on-surface focus:outline-none"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pe-1">
          {filtered.length === 0 ? (
            <p className="text-sm text-on-surface-variant text-center py-8">
              No Master Hadith matched your query.
            </p>
          ) : (
            filtered.map((h) => (
              <div
                key={h.id}
                className="rounded-xl p-4 bg-surface-container-low/65 border border-outline-variant/30 flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-primary bg-card-white px-2 py-0.5 rounded">
                      {h.id}
                    </span>
                    <span className="text-xs font-semibold text-on-surface-variant">
                      {h.book} #{h.hadithNumber}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-primary">
                    {h.verificationStatus} · {h.gradeLabel}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-on-surface">
                  {h.title} — <span className="font-bangla-script">{h.banglaTitle}</span>
                </h3>
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-arabic-script text-base text-ink-dark line-clamp-2"
                >
                  {h.arabicMatn}
                </p>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <SecondaryButton
                    size="sm"
                    onClick={() => {
                      onSelectHadith(h.id);
                      onClose();
                    }}
                  >
                    Open Master Hadith
                  </SecondaryButton>
                  <PrimaryButton
                    size="sm"
                    icon="auto_awesome"
                    onClick={() => {
                      onGenerateForHadith(h.id);
                      onClose();
                    }}
                  >
                    Generate Resources
                  </PrimaryButton>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* 4. MOBILE SEARCH MODAL */
interface MobileSearchModalProps {
  open: boolean;
  onClose: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  hadiths: MasterHadith[];
  documents: Document[];
  onSelectHadith: (id: string) => void;
  onSelectDocument: (id: string) => void;
}

export const MobileSearchModal: React.FC<MobileSearchModalProps> = ({
  open,
  onClose,
  searchQuery,
  onSearchChange,
  hadiths,
  documents,
  onSelectHadith,
  onSelectDocument,
}) => {
  if (!open) return null;
  const q = searchQuery.trim().toLowerCase();
  const matchedHadiths = hadiths.filter(
    (h) =>
      !q ||
      h.title.toLowerCase().includes(q) ||
      h.banglaTitle.toLowerCase().includes(q) ||
      h.code.toLowerCase().includes(q)
  );
  const matchedDocs = documents.filter(
    (d) => !q || d.title.toLowerCase().includes(q) || d.subtitle.toLowerCase().includes(q)
  );

  return (
    <div
      className="fixed inset-0 z-[85] bg-canvas-main flex flex-col p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex items-center gap-2 mb-4">
        <div className="flex-1 flex items-center gap-2 bg-card-white rounded-xl px-3.5 py-2.5 border border-outline-variant/40">
          <span className="material-symbols-outlined text-[19px] text-on-surface-variant">
            search
          </span>
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search Hadith, Bangla, or PDF..."
            className="w-full bg-transparent text-sm focus:outline-none"
          />
        </div>
        <SecondaryButton size="sm" onClick={onClose}>
          Close
        </SecondaryButton>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-2">
            Master Hadiths
          </p>
          <div className="space-y-2">
            {matchedHadiths.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => {
                  onSelectHadith(h.id);
                  onClose();
                }}
                className="w-full text-start clay-card rounded-xl p-3.5"
              >
                <p className="text-xs font-mono font-bold text-primary">{h.code}</p>
                <p className="text-sm font-bold text-on-surface mt-0.5">{h.title}</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-secondary mb-2">
            PDF Documents
          </p>
          <div className="space-y-2">
            {matchedDocs.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  onSelectDocument(d.id);
                  onClose();
                }}
                className="w-full text-start clay-card rounded-xl p-3.5"
              >
                <p className="text-sm font-bold text-on-surface">{d.title}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Page {d.currentPage} of {d.totalPages}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
