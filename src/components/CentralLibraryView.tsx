import React, { useMemo, useState } from 'react';
import {
  INITIAL_BOOKS,
  INITIAL_CHAPTERS,
  SEVEN_COLLECTIONS,
} from '../data/collectionsCatalogue';
import {
  CollectionAvailabilityStatus,
  CollectionCode,
  HadithCollection,
  MasterHadith,
  NavRoute,
} from '../types';
import {
  ClayCard,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  VerificationStatus,
} from './ui/DesignSystem';

interface CentralLibraryViewProps {
  hadiths: MasterHadith[];
  isAdminOrReviewer: boolean;
  onSelectMasterHadith: (hadithId: string) => void;
  onOpenResourceGenerator: (hadithId: string) => void;
  onNavigateSearchWithCollection: (collectionCode: CollectionCode) => void;
  onNavigate: (route: NavRoute) => void;
}

const AVAILABILITY_META: Record<
  CollectionAvailabilityStatus,
  { label: string; cls: string; icon: string }
> = {
  collection_configured: {
    label: 'Collection Configured',
    cls: 'bg-surface-container-low text-on-surface-variant border border-outline-variant/40',
    icon: 'tune',
  },
  dataset_not_imported: {
    label: 'Dataset Not Imported',
    cls: 'bg-surface-container-low text-on-surface-variant border border-outline-variant/40',
    icon: 'cloud_off',
  },
  import_in_progress: {
    label: 'Import In Progress',
    cls: 'bg-tertiary-fixed text-on-tertiary-fixed',
    icon: 'sync',
  },
  partially_imported: {
    label: 'Partially Imported',
    cls: 'bg-tertiary-fixed/85 text-on-tertiary-fixed',
    icon: 'pie_chart',
  },
  import_completed: {
    label: 'Import Completed',
    cls: 'bg-secondary-container text-on-secondary-container',
    icon: 'inventory',
  },
  verification_pending: {
    label: 'Verification Pending',
    cls: 'bg-tertiary-fixed text-on-tertiary-fixed',
    icon: 'pending_actions',
  },
  verified_publication_ready: {
    label: 'Verified Ready',
    cls: 'bg-primary-fixed text-on-primary-fixed',
    icon: 'verified',
  },
};

export const CentralLibraryView: React.FC<CentralLibraryViewProps> = ({
  hadiths,
  isAdminOrReviewer,
  onSelectMasterHadith,
  onOpenResourceGenerator,
  onNavigateSearchWithCollection,
  onNavigate,
}) => {
  const [selectedCollectionCode, setSelectedCollectionCode] =
    useState<CollectionCode | null>(null);
  const [selectedBookName, setSelectedBookName] = useState<string>('ALL');
  const [selectedChapterName, setSelectedChapterName] = useState<string>('ALL');
  const [selectedEdition, setSelectedEdition] = useState<string>('DEFAULT');
  const [inlineQuery, setInlineQuery] = useState('');

  // Compute completely honest, real collection counts from active MasterHadith records
  const computedCollections: HadithCollection[] = useMemo(() => {
    return SEVEN_COLLECTIONS.map((col) => {
      const colHadiths = hadiths.filter((h) => h.collectionCode === col.code);
      const verifiedCount = colHadiths.filter(
        (h) => h.verificationStatus === 'Verified'
      ).length;
      const booksSet = new Set(colHadiths.map((h) => h.book).filter(Boolean));
      const chaptersSet = new Set(colHadiths.map((h) => h.chapter).filter(Boolean));

      let availabilityStatus: CollectionAvailabilityStatus = col.availabilityStatus;
      if (colHadiths.length === 0) {
        availabilityStatus =
          col.code === 'MISHKAT' ? 'collection_configured' : 'dataset_not_imported';
      } else if (verifiedCount === colHadiths.length && colHadiths.length >= 20) {
        availabilityStatus = 'verified_publication_ready';
      } else if (colHadiths.length > 0) {
        availabilityStatus = 'partially_imported';
      }

      return {
        ...col,
        availabilityStatus,
        importedRecordCount: colHadiths.length,
        verifiedHadithCount: verifiedCount,
        verifiedBookCount: booksSet.size > 0 ? booksSet.size : null,
        verifiedChapterCount: chaptersSet.size > 0 ? chaptersSet.size : null,
      };
    });
  }, [hadiths]);

  const kutubAlSittah = computedCollections.filter(
    (c) => c.category === 'kutub_al_sittah'
  );
  const independentCompilations = computedCollections.filter(
    (c) => c.category === 'independent_compilation'
  );

  const activeCollection = computedCollections.find(
    (c) => c.code === selectedCollectionCode
  );

  const collectionHadiths = useMemo(() => {
    if (!selectedCollectionCode) return [];
    return hadiths.filter((h) => h.collectionCode === selectedCollectionCode);
  }, [hadiths, selectedCollectionCode]);

  const booksInCollection = useMemo(() => {
    const map = new Map<
      string,
      { englishName: string; arabicName: string; banglaName: string; count: number }
    >();

    for (const b of INITIAL_BOOKS.filter(
      (x) => x.collectionCode === selectedCollectionCode
    )) {
      map.set(b.englishName, {
        englishName: b.englishName,
        arabicName: b.arabicName,
        banglaName: b.banglaName,
        count: 0,
      });
    }

    for (const h of collectionHadiths) {
      const name = h.book || 'Unspecified Book';
      const prev = map.get(name);
      map.set(name, {
        englishName: name,
        arabicName: prev?.arabicName || '',
        banglaName: h.bookBangla || prev?.banglaName || '',
        count: (prev?.count || 0) + 1,
      });
    }
    return Array.from(map.values());
  }, [collectionHadiths, selectedCollectionCode]);

  const chaptersInCollection = useMemo(() => {
    const map = new Map<
      string,
      { englishName: string; arabicName: string; banglaName: string; count: number }
    >();

    for (const c of INITIAL_CHAPTERS.filter(
      (x) => x.collectionCode === selectedCollectionCode
    )) {
      map.set(c.englishName, {
        englishName: c.englishName,
        arabicName: c.arabicName,
        banglaName: c.banglaName,
        count: 0,
      });
    }

    for (const h of collectionHadiths) {
      if (selectedBookName !== 'ALL' && h.book !== selectedBookName) continue;
      const name = h.chapter || 'General Chapter';
      const prev = map.get(name);
      map.set(name, {
        englishName: name,
        arabicName: prev?.arabicName || '',
        banglaName: h.chapterBangla || prev?.banglaName || '',
        count: (prev?.count || 0) + 1,
      });
    }
    return Array.from(map.values());
  }, [collectionHadiths, selectedCollectionCode, selectedBookName]);

  const filteredCollectionHadiths = useMemo(() => {
    const q = inlineQuery.trim().toLowerCase();
    return collectionHadiths.filter((h) => {
      if (selectedBookName !== 'ALL' && h.book !== selectedBookName) return false;
      if (selectedChapterName !== 'ALL' && h.chapter !== selectedChapterName)
        return false;
      if (!q) return true;
      return (
        h.title.toLowerCase().includes(q) ||
        h.banglaTitle.toLowerCase().includes(q) ||
        h.arabicMatn.includes(inlineQuery.trim()) ||
        h.banglaTranslation.toLowerCase().includes(q) ||
        h.hadithNumber.toLowerCase().includes(q) ||
        h.narrator.toLowerCase().includes(q)
      );
    });
  }, [collectionHadiths, selectedBookName, selectedChapterName, inlineQuery]);

  const totalVerifiedRecords = hadiths.filter(
    (h) => h.verificationStatus === 'Verified'
  ).length;
  const unlinkedOrPersonalCount = hadiths.filter((h) => !h.collectionCode).length;

  const renderCollectionCard = (col: HadithCollection) => {
    const badge = AVAILABILITY_META[col.availabilityStatus];
    const isIndependent = col.category === 'independent_compilation';

    return (
      <ClayCard
        key={col.id}
        raised={col.importedRecordCount > 0}
        className="p-5 flex flex-col justify-between gap-4"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${badge.cls}`}
            >
              <span className="material-symbols-outlined text-[14px]">{badge.icon}</span>
              <span>{badge.label}</span>
            </span>

            {isIndependent ? (
              <span className="px-2 py-0.5 rounded-md bg-tertiary-fixed text-on-tertiary-fixed text-[10px] font-bold">
                Independent Compilation
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-primary-fixed/65 text-on-primary-fixed text-[10px] font-bold">
                Kutub al-Sittah
              </span>
            )}
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-serif text-lg font-bold text-ink-dark">
                {col.englishName}
              </h3>
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic-script text-lg font-bold text-primary shrink-0"
              >
                {col.arabicName}
              </p>
            </div>
            <p className="font-bangla-script text-xs font-semibold text-primary mt-0.5">
              {col.banglaName}
            </p>
            <p className="text-[11px] text-on-surface-variant mt-1">{col.compiler}</p>
          </div>

          <p className="text-xs text-on-surface-variant leading-relaxed">
            {col.description}
          </p>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-variant/25 text-center">
            <div className="rounded-lg bg-surface-container-low/75 p-2">
              <p className="text-[10px] font-semibold text-on-surface-variant">Records</p>
              <p className="text-sm font-bold text-ink-dark tabular-nums">
                {col.importedRecordCount}
              </p>
            </div>
            <div className="rounded-lg bg-surface-container-low/75 p-2">
              <p className="text-[10px] font-semibold text-on-surface-variant">Verified</p>
              <p className="text-sm font-bold text-primary tabular-nums">
                {col.verifiedHadithCount}
              </p>
            </div>
            <div className="rounded-lg bg-surface-container-low/75 p-2">
              <p className="text-[10px] font-semibold text-on-surface-variant">Books</p>
              <p className="text-sm font-bold text-ink-dark tabular-nums">
                {col.verifiedBookCount ?? '—'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <PrimaryButton
            size="sm"
            icon="folder_open"
            onClick={() => {
              setSelectedCollectionCode(col.code);
              setSelectedBookName('ALL');
              setSelectedChapterName('ALL');
              setInlineQuery('');
            }}
            className="flex-1"
          >
            Browse Collection
          </PrimaryButton>
          <SecondaryButton
            size="sm"
            icon="search"
            onClick={() => onNavigateSearchWithCollection(col.code)}
          >
            Search
          </SecondaryButton>
        </div>
      </ClayCard>
    );
  };

  // SCREEN 2: COLLECTION DETAIL BROWSER (Collection -> Book -> Chapter -> Hadith)
  if (activeCollection) {
    return (
      <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-10">
        {/* Breadcrumb & Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-on-surface-variant">
            <button
              type="button"
              onClick={() => setSelectedCollectionCode(null)}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Central Hadith Library</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-bold text-ink-dark">{activeCollection.englishName}</span>
            {selectedBookName !== 'ALL' && (
              <>
                <span aria-hidden="true">/</span>
                <span>{selectedBookName}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton
              size="sm"
              icon="search"
              onClick={() => onNavigateSearchWithCollection(activeCollection.code)}
            >
              Advanced Collection Search
            </SecondaryButton>
            <PrimaryButton
              size="sm"
              icon="edit_note"
              onClick={() => onNavigate('manual-entry')}
            >
              Add Hadith Here
            </PrimaryButton>
          </div>
        </div>

        <ClayCard raised className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${AVAILABILITY_META[activeCollection.availabilityStatus].cls}`}
                >
                  <span className="material-symbols-outlined text-[14px]">
                    {AVAILABILITY_META[activeCollection.availabilityStatus].icon}
                  </span>
                  <span>{AVAILABILITY_META[activeCollection.availabilityStatus].label}</span>
                </span>
                <span className="px-2 py-0.5 rounded bg-surface-container-low text-[11px] font-semibold text-on-surface-variant">
                  {activeCollection.category === 'independent_compilation'
                    ? 'Independent Compilation (Separate from Kutub al-Sittah)'
                    : 'Kutub al-Sittah'}
                </span>
              </div>
              <div className="flex flex-wrap items-baseline gap-3">
                <h1 className="font-serif text-[26px] sm:text-[32px] font-bold text-ink-dark">
                  {activeCollection.englishName}
                </h1>
                <span
                  dir="rtl"
                  lang="ar"
                  className="font-arabic-script text-2xl font-bold text-primary"
                >
                  {activeCollection.arabicName}
                </span>
              </div>
              <p className="font-bangla-script text-sm font-semibold text-primary mt-0.5">
                {activeCollection.banglaName} · {activeCollection.compiler}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Reference Edition
                </label>
                <select
                  value={selectedEdition}
                  onChange={(e) => setSelectedEdition(e.target.value)}
                  className="rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark border border-outline-variant/35"
                >
                  <option value="DEFAULT">{activeCollection.defaultEditionName}</option>
                  <option value="IFB_BANGLA">Islamic Foundation Bangladesh (Reference)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-outline-variant/25 flex flex-wrap items-center gap-4 text-xs text-on-surface-variant tabular-nums">
            <span>
              <strong className="text-ink-dark">{activeCollection.importedRecordCount}</strong>{' '}
              imported record{activeCollection.importedRecordCount === 1 ? '' : 's'}
            </span>
            <span>·</span>
            <span>
              <strong className="text-primary">{activeCollection.verifiedHadithCount}</strong>{' '}
              verified
            </span>
            <span>·</span>
            <span>
              Books indexed:{' '}
              <strong className="text-ink-dark">
                {activeCollection.verifiedBookCount ?? 'Not yet imported'}
              </strong>
            </span>
          </div>
        </ClayCard>

        {collectionHadiths.length === 0 ? (
          <EmptyState
            icon="library_books"
            title={`${activeCollection.englishName} Dataset Not Imported Yet`}
            description={`Status: ${AVAILABILITY_META[activeCollection.availabilityStatus].label}. No fabricated records or counts are shown. You can add individual Hadiths manually or import a rights-cleared dataset from Import Administration.`}
            actionLabel={
              isAdminOrReviewer
                ? 'Open Seven-Collection Import Admin'
                : 'Add Individual Hadith Manually'
            }
            onAction={() =>
              onNavigate(isAdminOrReviewer ? 'import-admin' : 'manual-entry')
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Hierarchy Sidebar: Books -> Chapters */}
            <aside className="lg:col-span-4 space-y-4">
              <ClayCard className="p-4 space-y-3">
                <h2 className="font-serif text-base font-bold text-ink-dark">
                  Books (Kitab)
                </h2>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBookName('ALL');
                      setSelectedChapterName('ALL');
                    }}
                    className={`w-full text-start px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      selectedBookName === 'ALL'
                        ? 'bg-primary text-on-primary'
                        : 'hover:bg-surface-container-low text-ink-dark'
                    }`}
                  >
                    <span>All Books</span>
                    <span className="tabular-nums">{collectionHadiths.length}</span>
                  </button>
                  {booksInCollection.map((b) => (
                    <button
                      key={b.englishName}
                      type="button"
                      onClick={() => {
                        setSelectedBookName(b.englishName);
                        setSelectedChapterName('ALL');
                      }}
                      className={`w-full text-start px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between gap-2 ${
                        selectedBookName === b.englishName
                          ? 'bg-primary text-on-primary font-bold'
                          : 'bg-surface-container-low/65 hover:bg-surface-container-low text-ink-dark'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{b.englishName}</p>
                        {b.banglaName && (
                          <p className="font-bangla-script text-[11px] opacity-85 truncate">
                            {b.banglaName}
                          </p>
                        )}
                      </div>
                      <span className="text-[11px] tabular-nums shrink-0">{b.count}</span>
                    </button>
                  ))}
                </div>
              </ClayCard>

              <ClayCard className="p-4 space-y-3">
                <h2 className="font-serif text-base font-bold text-ink-dark">
                  Chapters (Bab)
                </h2>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setSelectedChapterName('ALL')}
                    className={`w-full text-start px-3 py-2 rounded-xl text-xs font-semibold ${
                      selectedChapterName === 'ALL'
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'hover:bg-surface-container-low text-ink-dark'
                    }`}
                  >
                    All Chapters ({chaptersInCollection.length})
                  </button>
                  {chaptersInCollection.map((c) => (
                    <button
                      key={c.englishName}
                      type="button"
                      onClick={() => setSelectedChapterName(c.englishName)}
                      className={`w-full text-start px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between gap-2 ${
                        selectedChapterName === c.englishName
                          ? 'bg-secondary-container text-on-secondary-container font-bold'
                          : 'bg-surface-container-low/65 hover:bg-surface-container-low text-ink-dark'
                      }`}
                    >
                      <span className="truncate">{c.englishName}</span>
                      <span className="text-[11px] tabular-nums shrink-0">{c.count}</span>
                    </button>
                  ))}
                </div>
              </ClayCard>
            </aside>

            {/* Hadith List within Selected Collection / Book / Chapter */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center gap-2 bg-card-white rounded-xl px-4 py-2.5 border border-outline-variant/35">
                <span className="material-symbols-outlined text-[19px] text-on-surface-variant">
                  search
                </span>
                <input
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                  placeholder={`Filter inside ${activeCollection.englishName} by Arabic, Bangla, Hadith #, or narrator...`}
                  className="w-full bg-transparent text-xs text-ink-dark focus:outline-none"
                />
                {inlineQuery && (
                  <button
                    type="button"
                    onClick={() => setInlineQuery('')}
                    className="text-xs text-primary font-semibold"
                  >
                    Clear
                  </button>
                )}
              </div>

              {filteredCollectionHadiths.length === 0 ? (
                <EmptyState
                  icon="filter_alt_off"
                  title="No Hadiths Match This Filter"
                  description="Clear the chapter filter or text search to view imported Hadiths in this collection."
                  actionLabel="Reset Filters"
                  onAction={() => {
                    setSelectedBookName('ALL');
                    setSelectedChapterName('ALL');
                    setInlineQuery('');
                  }}
                />
              ) : (
                filteredCollectionHadiths.map((h) => (
                  <ClayCard key={h.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-surface-container-low font-mono text-[11px] font-bold text-primary">
                          {h.code}
                        </span>
                        <span className="text-xs font-semibold text-on-surface-variant">
                          {h.book} · #{h.hadithNumber}
                        </span>
                      </div>
                      <VerificationStatus
                        verificationStatus={h.verificationStatus}
                        gradeLabel={h.gradeLabel}
                      />
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-ink-dark">{h.title}</h3>
                      <p
                        dir="ltr"
                        lang="bn"
                        className="font-bangla-script text-xs font-semibold text-primary mt-0.5"
                      >
                        {h.banglaTitle}
                      </p>
                    </div>

                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic-script text-lg text-ink-dark bg-surface-container-low/70 rounded-xl p-3.5 leading-[2]"
                    >
                      {h.arabicMatn}
                    </p>

                    <p
                      dir="ltr"
                      lang="bn"
                      className="font-bangla-script text-xs text-on-surface-variant leading-relaxed line-clamp-2"
                    >
                      {h.banglaTranslation}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/25">
                      <span className="text-[11px] text-on-surface-variant">
                        Narrator: <strong className="text-ink-dark">{h.narrator}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        <SecondaryButton
                          size="sm"
                          icon="auto_awesome"
                          onClick={() => onOpenResourceGenerator(h.id)}
                        >
                          Generate Resources
                        </SecondaryButton>
                        <PrimaryButton
                          size="sm"
                          icon="menu_book"
                          onClick={() => onSelectMasterHadith(h.id)}
                        >
                          Open Master Hadith
                        </PrimaryButton>
                      </div>
                    </div>
                  </ClayCard>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // SCREEN 1: CENTRAL HADITH LIBRARY OVERVIEW
  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-10">
      <ClayCard className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
              Central Hadith Library · Seven Canonical &amp; Classical Sources
            </p>
            <h1 className="font-serif text-[26px] sm:text-[32px] font-bold text-ink-dark leading-tight">
              Kutub al-Sittah &amp; Mishkat al-Masabih
            </h1>
            <p className="text-sm text-on-surface-variant mt-1 max-w-2xl leading-relaxed">
              Explore structured Hadith collections with transparent dataset availability.
              Every count below reflects real records currently imported or curated — zero
              inflated metrics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <SecondaryButton
              size="sm"
              icon="manage_search"
              onClick={() => onNavigate('advanced-search')}
            >
              Advanced Arabic + Bangla Search
            </SecondaryButton>
            <PrimaryButton
              size="sm"
              icon="edit_note"
              onClick={() => onNavigate('manual-entry')}
            >
              Manual Hadith Entry
            </PrimaryButton>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-outline-variant/25">
          <div className="rounded-xl bg-surface-container-low/80 p-3">
            <p className="text-[11px] font-semibold text-on-surface-variant">
              Configured Collections
            </p>
            <p className="text-xl font-bold text-primary tabular-nums mt-0.5">7</p>
          </div>
          <div className="rounded-xl bg-surface-container-low/80 p-3">
            <p className="text-[11px] font-semibold text-on-surface-variant">
              Active Master Hadiths
            </p>
            <p className="text-xl font-bold text-ink-dark tabular-nums mt-0.5">
              {hadiths.length}
            </p>
          </div>
          <div className="rounded-xl bg-surface-container-low/80 p-3">
            <p className="text-[11px] font-semibold text-on-surface-variant">
              Verified Records
            </p>
            <p className="text-xl font-bold text-primary tabular-nums mt-0.5">
              {totalVerifiedRecords}
            </p>
          </div>
          <div className="rounded-xl bg-surface-container-low/80 p-3">
            <p className="text-[11px] font-semibold text-on-surface-variant">
              Personal / Custom Entries
            </p>
            <p className="text-xl font-bold text-ink-dark tabular-nums mt-0.5">
              {unlinkedOrPersonalCount}
            </p>
          </div>
        </div>
      </ClayCard>

      {/* Group 1: Kutub al-Sittah (The Six Authentic Books) */}
      <section aria-label="Kutub al-Sittah">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-serif text-xl font-bold text-ink-dark">
              Kutub al-Sittah (الكتب الستة)
            </h2>
            <p className="text-xs text-on-surface-variant">
              The Six Canonical Sunnah Collections — Sahihayn and Four Sunan
            </p>
          </div>
          <span className="text-xs font-semibold text-primary">6 Collections</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {kutubAlSittah.map(renderCollectionCard)}
        </div>
      </section>

      {/* Group 2: Independent Compilations (Mishkat al-Masabih explicitly separated) */}
      <section aria-label="Independent Classical Compilations">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-serif text-xl font-bold text-ink-dark">
              Independent Classical Compilations
            </h2>
            <p className="text-xs text-on-surface-variant">
              Modeled separately from Kutub al-Sittah for scholarly accuracy
            </p>
          </div>
          <span className="text-xs font-semibold text-champagne-accent">
            Separate Category
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {independentCompilations.map(renderCollectionCard)}
        </div>
      </section>
    </div>
  );
};
