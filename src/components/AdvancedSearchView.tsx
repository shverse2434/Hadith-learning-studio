import React, { useEffect, useState } from 'react';
import { SEVEN_COLLECTIONS } from '../data/collectionsCatalogue';
import { ApiServiceError, searchHadithsApi } from '../services/api';
import { CollectionCode, MasterHadith } from '../types';
import {
  ClayCard,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  VerificationStatus,
} from './ui/DesignSystem';

interface AdvancedSearchViewProps {
  hadiths: MasterHadith[];
  initialCollectionCode?: CollectionCode;
  onSelectMasterHadith: (hadithId: string) => void;
  onOpenResourceGenerator: (hadithId: string) => void;
}

export const AdvancedSearchView: React.FC<AdvancedSearchViewProps> = ({
  hadiths,
  initialCollectionCode,
  onSelectMasterHadith,
  onOpenResourceGenerator,
}) => {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'all' | 'collection'>(
    initialCollectionCode ? 'collection' : 'all'
  );
  const [collectionCode, setCollectionCode] = useState<CollectionCode | ''>(
    initialCollectionCode || ''
  );
  const [language, setLanguage] = useState<'all' | 'arabic' | 'bangla' | 'reference'>('all');
  const [verificationStatus, setVerificationStatus] = useState<
    'all' | 'Verified' | 'Unverified'
  >('all');
  const [bookFilter, setBookFilter] = useState('');
  const [chapterFilter, setChapterFilter] = useState('');
  const [hadithNumberFilter, setHadithNumberFilter] = useState('');
  const [narratorFilter, setNarratorFilter] = useState('');
  const [gradingFilter, setGradingFilter] = useState('');
  const [sortBy, setSortBy] = useState<'relevance' | 'hadithNumber' | 'collection'>(
    'relevance'
  );
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Normalization options (applied to search index only, never mutates original Arabic)
  const [stripDiacritics, setStripDiacritics] = useState(true);
  const [stripTatweel, setStripTatweel] = useState(true);
  const [normalizeAlef, setNormalizeAlef] = useState(true);
  const [normalizeAlefMaqsura, setNormalizeAlefMaqsura] = useState(false);
  const [normalizeTaaMarbuta, setNormalizeTaaMarbuta] = useState(false);

  const [results, setResults] = useState<
    Array<{ hadith: MasterHadith; score: number; matchedFields: string[] }>
  >([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCollectionCode) {
      setMode('collection');
      setCollectionCode(initialCollectionCode);
    }
  }, [initialCollectionCode]);

  const runSearch = async (targetPage = page) => {
    setLoading(true);
    setError(null);
    try {
      const res = await searchHadithsApi({
        query,
        mode,
        collectionCode: collectionCode || undefined,
        book: bookFilter.trim() || undefined,
        chapter: chapterFilter.trim() || undefined,
        language,
        verificationStatus,
        hadithNumber: hadithNumberFilter.trim() || undefined,
        narrator: narratorFilter.trim() || undefined,
        grading: gradingFilter.trim() || undefined,
        sortBy,
        page: targetPage,
        pageSize,
        normalizeOptions: {
          stripDiacritics,
          stripTatweel,
          normalizeAlef,
          normalizeAlefMaqsura,
          normalizeTaaMarbuta,
        },
        additionalHadiths: hadiths.filter((h) => !h.isDemoData),
      });
      setResults(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(
        err instanceof ApiServiceError
          ? err.message
          : 'Search service encountered an error.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runSearch(1);
  }, [
    mode,
    collectionCode,
    language,
    verificationStatus,
    sortBy,
    stripDiacritics,
    stripTatweel,
    normalizeAlef,
    normalizeAlefMaqsura,
    normalizeTaaMarbuta,
    hadiths.length,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void runSearch(1);
  };

  const handleClearFilters = () => {
    setQuery('');
    setMode('all');
    setCollectionCode('');
    setLanguage('all');
    setVerificationStatus('all');
    setBookFilter('');
    setChapterFilter('');
    setHadithNumberFilter('');
    setNarratorFilter('');
    setGradingFilter('');
    setSortBy('relevance');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-10">
      <ClayCard className="p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
              Normalized Bilingual Search Engine
            </p>
            <h1 className="font-serif text-[26px] sm:text-[32px] font-bold text-ink-dark">
              Advanced Arabic + Bangla Hadith Search
            </h1>
            <p className="text-xs text-on-surface-variant mt-1">
              Search normalized Arabic indexing without modifying original Tashkeel text,
              alongside Bangla translations and citation metadata.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-surface-container-low rounded-xl w-fit shrink-0">
            <button
              type="button"
              onClick={() => {
                setMode('all');
                setCollectionCode('');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'all'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-ink-dark'
              }`}
            >
              Search All Collections
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('collection');
                if (!collectionCode) setCollectionCode('BUKHARI');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'collection'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-ink-dark'
              }`}
            >
              Selected Collection
            </button>
          </div>
        </div>

        {/* Main Search Input */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 flex items-center gap-2.5 bg-surface-container-low rounded-xl px-4 py-3 border border-outline-variant/40 focus-within:ring-2 focus-within:ring-primary/35">
              <span className="material-symbols-outlined text-[20px] text-primary">
                search
              </span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                dir="auto"
                placeholder="Type Arabic (e.g. انما الاعمال), Bangla (e.g. নিয়ত), narrator, or Hadith #..."
                className="w-full bg-transparent text-sm text-ink-dark focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-xs font-semibold text-on-surface-variant hover:text-ink-dark"
                >
                  Clear
                </button>
              )}
            </div>
            <PrimaryButton type="submit" size="md" icon="search">
              Search Hadith Library
            </PrimaryButton>
          </div>

          {/* Filter Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                Collection
              </label>
              <select
                value={collectionCode}
                onChange={(e) => {
                  const val = e.target.value as CollectionCode | '';
                  setCollectionCode(val);
                  setMode(val ? 'collection' : 'all');
                }}
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-medium text-ink-dark"
              >
                <option value="">All 7 Collections</option>
                {SEVEN_COLLECTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.englishName} ({c.category === 'independent_compilation' ? 'Independent' : 'Sittah'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                Search Field / Language
              </label>
              <select
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value as 'all' | 'arabic' | 'bangla' | 'reference')
                }
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-medium text-ink-dark"
              >
                <option value="all">All (Arabic + Bangla + Ref)</option>
                <option value="arabic">Arabic Matn Only</option>
                <option value="bangla">Bangla Translation Only</option>
                <option value="reference">Reference / ID / Narrator</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                Verification Status
              </label>
              <select
                value={verificationStatus}
                onChange={(e) =>
                  setVerificationStatus(
                    e.target.value as 'all' | 'Verified' | 'Unverified'
                  )
                }
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-medium text-ink-dark"
              >
                <option value="all">All Statuses</option>
                <option value="Verified">Verified Only</option>
                <option value="Unverified">Unverified / Pending Only</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                Sort Order
              </label>
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'relevance' | 'hadithNumber' | 'collection')
                }
                className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs font-medium text-ink-dark"
              >
                <option value="relevance">Relevance Score</option>
                <option value="hadithNumber">Hadith Number</option>
                <option value="collection">Collection Name</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              value={bookFilter}
              onChange={(e) => setBookFilter(e.target.value)}
              placeholder="Book (e.g. Iman)"
              className="rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
            />
            <input
              value={chapterFilter}
              onChange={(e) => setChapterFilter(e.target.value)}
              placeholder="Chapter (Bab)"
              className="rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
            />
            <input
              value={hadithNumberFilter}
              onChange={(e) => setHadithNumberFilter(e.target.value)}
              placeholder="Hadith # (e.g. 1)"
              className="rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
            />
            <input
              value={narratorFilter}
              onChange={(e) => setNarratorFilter(e.target.value)}
              placeholder="Narrator (e.g. Umar)"
              className="rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
            />
            <input
              value={gradingFilter}
              onChange={(e) => setGradingFilter(e.target.value)}
              placeholder="Grading (e.g. Sahih)"
              className="rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
            />
          </div>

          {/* Configurable Arabic Normalization Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-outline-variant/25">
            <div className="flex flex-wrap items-center gap-4 text-xs text-on-surface-variant">
              <span className="font-bold text-primary">Arabic Search Normalizer:</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={stripDiacritics}
                  onChange={(e) => setStripDiacritics(e.target.checked)}
                  className="accent-primary"
                />
                <span>Ignore Tashkeel</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={stripTatweel}
                  onChange={(e) => setStripTatweel(e.target.checked)}
                  className="accent-primary"
                />
                <span>Strip Tatweel</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={normalizeAlef}
                  onChange={(e) => setNormalizeAlef(e.target.checked)}
                  className="accent-primary"
                />
                <span>Normalize Alef (أ إ آ → ا)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={normalizeAlefMaqsura}
                  onChange={(e) => setNormalizeAlefMaqsura(e.target.checked)}
                  className="accent-primary"
                />
                <span>ى → ي</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={normalizeTaaMarbuta}
                  onChange={(e) => setNormalizeTaaMarbuta(e.target.checked)}
                  className="accent-primary"
                />
                <span>ة → ه</span>
              </label>
            </div>

            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Reset All Filters
            </button>
          </div>
        </form>
      </ClayCard>

      {error && (
        <ErrorState
          title="Search Request Failed"
          message={error}
          actionLabel="Retry Search"
          onAction={() => void runSearch(page)}
        />
      )}

      {loading ? (
        <LoadingState label="Searching normalized Arabic & Bangla records…" />
      ) : results.length === 0 ? (
        <EmptyState
          icon="search_off"
          title="No Matching Hadiths Found"
          description="Try broadening your Arabic normalization toggles, switching to Search All Collections, or clearing metadata filters."
          actionLabel="Clear All Filters"
          onAction={handleClearFilters}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span className="tabular-nums">
              Showing <strong className="text-ink-dark">{results.length}</strong> of{' '}
              <strong className="text-ink-dark">{total}</strong> matching record
              {total === 1 ? '' : 's'}
            </span>
            <span className="tabular-nums">
              Page {page} of {totalPages}
            </span>
          </div>

          {results.map(({ hadith, matchedFields }) => (
            <ClayCard key={hadith.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-surface-container-low font-mono text-[11px] font-bold text-primary">
                    {hadith.code}
                  </span>
                  <span className="text-xs font-semibold text-on-surface-variant">
                    {hadith.book} · #{hadith.hadithNumber}
                  </span>
                  {matchedFields.length > 0 && (
                    <span className="px-2 py-0.5 rounded bg-primary-fixed/65 text-on-primary-fixed text-[10px] font-semibold">
                      Matched: {matchedFields.join(', ')}
                    </span>
                  )}
                </div>
                <VerificationStatus
                  verificationStatus={hadith.verificationStatus}
                  gradeLabel={hadith.gradeLabel}
                />
              </div>

              <div>
                <h2 className="text-base font-bold text-ink-dark">{hadith.title}</h2>
                <p
                  dir="ltr"
                  lang="bn"
                  className="font-bangla-script text-xs font-semibold text-primary mt-0.5"
                >
                  {hadith.banglaTitle}
                </p>
              </div>

              <p
                dir="rtl"
                lang="ar"
                className="font-arabic-script text-lg text-ink-dark bg-surface-container-low/75 rounded-xl p-4 leading-[2]"
              >
                {hadith.arabicMatn}
              </p>

              <p
                dir="ltr"
                lang="bn"
                className="font-bangla-script text-sm text-on-surface-variant leading-relaxed"
              >
                {hadith.banglaTranslation}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/25">
                <span className="text-xs text-on-surface-variant">
                  Narrator: <strong className="text-ink-dark">{hadith.narrator}</strong> ·{' '}
                  {hadith.editionName || 'Standard Citation'}
                </span>
                <div className="flex items-center gap-2">
                  <SecondaryButton
                    size="sm"
                    icon="auto_awesome"
                    onClick={() => onOpenResourceGenerator(hadith.id)}
                  >
                    Generate Resources
                  </SecondaryButton>
                  <PrimaryButton
                    size="sm"
                    icon="menu_book"
                    onClick={() => onSelectMasterHadith(hadith.id)}
                  >
                    Open Master Hadith
                  </PrimaryButton>
                </div>
              </div>
            </ClayCard>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <SecondaryButton
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  const next = Math.max(1, page - 1);
                  setPage(next);
                  void runSearch(next);
                }}
              >
                Previous
              </SecondaryButton>
              <span className="text-xs font-semibold text-ink-dark tabular-nums px-2">
                {page} / {totalPages}
              </span>
              <SecondaryButton
                size="sm"
                disabled={page >= totalPages}
                onClick={() => {
                  const next = Math.min(totalPages, page + 1);
                  setPage(next);
                  void runSearch(next);
                }}
              >
                Next
              </SecondaryButton>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
