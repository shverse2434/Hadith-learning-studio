import { z } from 'zod';
import {
  IMPORT_PROVIDERS,
  INITIAL_BOOKS,
  INITIAL_CHAPTERS,
  INITIAL_SOURCES,
  SEVEN_COLLECTIONS,
} from '../src/data/collectionsCatalogue.ts';
import { DEMO_HADITHS } from '../src/data/demoData.ts';
import {
  findDuplicateHadithSuggestions,
  normalizeArabicForSearch,
  normalizeBanglaForSearch,
} from '../src/services/arabicNormalizer.ts';
import type {
  CollectionCode,
  HadithCollection,
  HadithOccurrence,
  ImportBatch,
  MasterHadith,
  SourceRecord,
} from '../src/types.ts';
import type { AuthenticatedPrincipal } from '../src/middleware/auth.ts';

export const COLLECTION_CODE_ENUM = z.enum([
  'BUKHARI',
  'MUSLIM',
  'ABU_DAWUD',
  'TIRMIDHI',
  'NASAI',
  'IBN_MAJAH',
  'MISHKAT',
]);

export const SearchRequestSchema = z.object({
  query: z.string().max(400).default(''),
  mode: z.enum(['all', 'collection']).default('all'),
  collectionCode: COLLECTION_CODE_ENUM.optional(),
  book: z.string().max(160).optional(),
  chapter: z.string().max(160).optional(),
  language: z.enum(['all', 'arabic', 'bangla', 'reference']).default('all'),
  verificationStatus: z.enum(['all', 'Verified', 'Unverified']).default('all'),
  hadithNumber: z.string().max(40).optional(),
  narrator: z.string().max(120).optional(),
  grading: z.string().max(80).optional(),
  sortBy: z.enum(['relevance', 'hadithNumber', 'collection']).default('relevance'),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(50).default(10),
  normalizeOptions: z
    .object({
      stripDiacritics: z.boolean().default(true),
      stripTatweel: z.boolean().default(true),
      normalizeAlef: z.boolean().default(true),
      normalizeAlefMaqsura: z.boolean().default(false),
      normalizeTaaMarbuta: z.boolean().default(false),
    })
    .optional(),
  additionalHadiths: z.array(z.any()).max(250).optional(),
});

export const DuplicateCheckSchema = z.object({
  arabicMatn: z.string().min(4).max(12000),
  collectionCode: COLLECTION_CODE_ENUM.optional(),
  hadithNumber: z.string().max(40).optional(),
  additionalHadiths: z.array(z.any()).max(250).optional(),
});

export const ManualHadithSchema = z.object({
  title: z.string().min(2).max(240),
  banglaTitle: z.string().min(1).max(240),
  arabicMatn: z.string().min(5).max(12000),
  banglaTranslation: z.string().min(3).max(12000),
  collectionCode: COLLECTION_CODE_ENUM.optional(),
  book: z.string().max(200).optional(),
  bookBangla: z.string().max(200).optional(),
  chapter: z.string().max(200).optional(),
  chapterBangla: z.string().max(200).optional(),
  hadithNumber: z.string().max(60).optional(),
  volumePage: z.string().max(120).optional(),
  narrator: z.string().max(200).optional(),
  gradeLabel: z.string().max(80).default('Requires Verification'),
  sourceId: z.string().max(120).optional(),
  editionName: z.string().max(200).optional(),
  publicationScope: z
    .enum(['personal_private', 'tenant_shared', 'central_public'])
    .default('personal_private'),
  workflowState: z
    .enum([
      'personal_draft',
      'personal_published',
      'institutional_pending_review',
      'central_pending_review',
      'central_verified',
    ])
    .default('personal_draft'),
  reviewerNotes: z.string().max(2000).optional(),
  tenantId: z.string().max(120).optional(),
});

export const SourceCreateSchema = z.object({
  sourceTitle: z.string().min(2).max(240),
  sourceType: z.enum([
    'Classical Print Edition',
    'Verified Digital Corpus',
    'Bangla Translation Edition',
    'Personal PDF Upload',
    'Direct Scholarly Entry',
  ]),
  collectionCode: COLLECTION_CODE_ENUM.optional(),
  publisher: z.string().min(1).max(200),
  editor: z.string().max(200).default(''),
  editionName: z.string().min(1).max(200),
  editionNumber: z.string().max(60).default('1'),
  publicationYear: z.string().max(20).default(''),
  language: z.enum(['ar', 'bn', 'ar-bn', 'en']).default('ar-bn'),
  sourceUrl: z.string().max(500).default(''),
  licenceType: z.string().min(2).max(200),
  licenceStatus: z
    .enum([
      'verified_permitted',
      'attribution_required',
      'restricted_internal',
      'pending_clearance',
    ])
    .default('attribution_required'),
  attributionRequirement: z.string().max(400).default(''),
  importProvider: z.string().max(120).default('Manual Registration'),
  reviewerNotes: z.string().max(1000).default(''),
});

export const ImportBatchItemSchema = z.object({
  externalId: z.string().min(1).max(120),
  title: z.string().min(2).max(240),
  banglaTitle: z.string().max(240).optional(),
  arabicMatn: z.string().min(6).max(12000),
  banglaTranslation: z.string().max(12000).optional(),
  book: z.string().min(1).max(200),
  bookBangla: z.string().max(200).optional(),
  chapter: z.string().max(200).optional(),
  chapterBangla: z.string().max(200).optional(),
  hadithNumber: z.string().min(1).max(60),
  volumePage: z.string().max(120).optional(),
  narrator: z.string().max(200).optional(),
  gradeLabel: z.string().max(80).optional(),
  editionName: z.string().max(200).optional(),
});

export const ImportRunSchema = z.object({
  collectionCode: COLLECTION_CODE_ENUM,
  providerId: z.string().min(1).max(120),
  format: z.enum(['json', 'csv']),
  payloadText: z.string().min(2).max(400000),
  existingExternalIds: z.array(z.string()).max(2000).default([]),
});

function parseCsvRows(csvText: string): Record<string, string>[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = splitLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });
    return row;
  });
}

export interface ImportAdapterResult {
  rows: Array<z.infer<typeof ImportBatchItemSchema>>;
  parseErrors: Array<{ rowIndex: number; externalId: string; reason: string }>;
}

export function runImportAdapter(
  format: 'json' | 'csv',
  payloadText: string
): ImportAdapterResult {
  const rows: Array<z.infer<typeof ImportBatchItemSchema>> = [];
  const parseErrors: Array<{ rowIndex: number; externalId: string; reason: string }> = [];

  let rawObjects: unknown[] = [];
  if (format === 'json') {
    const parsed = JSON.parse(payloadText);
    if (!Array.isArray(parsed)) {
      throw new Error('JSON dataset must be an array of Hadith objects.');
    }
    rawObjects = parsed;
  } else {
    rawObjects = parseCsvRows(payloadText);
    if (rawObjects.length === 0) {
      throw new Error('CSV dataset must include a header row and at least one data row.');
    }
  }

  rawObjects.forEach((item, idx) => {
    const res = ImportBatchItemSchema.safeParse(item);
    if (res.success) {
      rows.push(res.data);
    } else {
      const ext =
        typeof item === 'object' && item !== null && 'externalId' in item
          ? String((item as Record<string, unknown>).externalId ?? `row-${idx + 1}`)
          : `row-${idx + 1}`;
      parseErrors.push({
        rowIndex: idx + 1,
        externalId: ext,
        reason: res.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`).join('; '),
      });
    }
  });

  return { rows, parseErrors };
}

export function computeHonestCollections(hadiths: MasterHadith[]): HadithCollection[] {
  return SEVEN_COLLECTIONS.map((col) => {
    const matching = hadiths.filter((h) => h.collectionCode === col.code);
    const verifiedCount = matching.filter(
      (h) => h.verificationStatus === 'Verified'
    ).length;
    const distinctBooks = new Set(matching.map((h) => h.book).filter(Boolean)).size;
    const distinctChapters = new Set(matching.map((h) => h.chapter).filter(Boolean)).size;

    let availabilityStatus = col.availabilityStatus;
    if (matching.length > 0 && verifiedCount === matching.length) {
      availabilityStatus =
        matching.length >= 20 ? 'verified_publication_ready' : 'partially_imported';
    } else if (matching.length > 0) {
      availabilityStatus = 'partially_imported';
    }

    return {
      ...col,
      availabilityStatus,
      importedRecordCount: matching.length,
      verifiedHadithCount: verifiedCount,
      verifiedBookCount: distinctBooks > 0 ? distinctBooks : null,
      verifiedChapterCount: distinctChapters > 0 ? distinctChapters : null,
    };
  });
}

export function executeSearchHadiths(
  input: z.infer<typeof SearchRequestSchema>,
  additionalHadiths: MasterHadith[] = []
) {
  const combinedMap = new Map<string, MasterHadith>();
  for (const h of DEMO_HADITHS) combinedMap.set(h.id, h);
  for (const h of additionalHadiths) {
    if (h && typeof h.id === 'string' && typeof h.arabicMatn === 'string') {
      combinedMap.set(h.id, h);
    }
  }
  const allHadiths = Array.from(combinedMap.values());

  const normOpts = input.normalizeOptions ?? {
    stripDiacritics: true,
    stripTatweel: true,
    normalizeAlef: true,
    normalizeAlefMaqsura: false,
    normalizeTaaMarbuta: false,
  };

  const qRaw = input.query.trim();
  const qArabic = normalizeArabicForSearch(qRaw, normOpts);
  const qBangla = normalizeBanglaForSearch(qRaw);
  const qLower = qRaw.toLowerCase();

  const scored = allHadiths
    .filter((h) => {
      if (input.mode === 'collection' && input.collectionCode && h.collectionCode !== input.collectionCode) {
        return false;
      }
      if (input.mode === 'all' && input.collectionCode && h.collectionCode !== input.collectionCode) {
        return false;
      }
      if (input.book && !h.book.toLowerCase().includes(input.book.toLowerCase())) {
        return false;
      }
      if (input.chapter && !h.chapter.toLowerCase().includes(input.chapter.toLowerCase())) {
        return false;
      }
      if (
        input.verificationStatus !== 'all' &&
        h.verificationStatus !== input.verificationStatus
      ) {
        return false;
      }
      if (
        input.hadithNumber &&
        !h.hadithNumber.toLowerCase().includes(input.hadithNumber.toLowerCase())
      ) {
        return false;
      }
      if (
        input.narrator &&
        !h.narrator.toLowerCase().includes(input.narrator.toLowerCase())
      ) {
        return false;
      }
      if (
        input.grading &&
        !h.gradeLabel.toLowerCase().includes(input.grading.toLowerCase())
      ) {
        return false;
      }
      return true;
    })
    .map((h) => {
      if (!qRaw) {
        return { hadith: h, score: 1, matchedFields: [] as string[] };
      }
      let score = 0;
      const matchedFields: string[] = [];

      const hArabic = normalizeArabicForSearch(h.arabicMatn, normOpts);
      const hBangla = normalizeBanglaForSearch(`${h.banglaTitle} ${h.banglaTranslation}`);
      const hRef = `${h.id} ${h.code} ${h.book} ${h.chapter} #${h.hadithNumber} ${h.narrator}`.toLowerCase();

      if ((input.language === 'all' || input.language === 'arabic') && qArabic && hArabic.includes(qArabic)) {
        score += 10;
        matchedFields.push('arabicMatn');
      }
      if ((input.language === 'all' || input.language === 'bangla') && qBangla && hBangla.includes(qBangla)) {
        score += 8;
        matchedFields.push('banglaTranslation');
      }
      if ((input.language === 'all' || input.language === 'reference') && hRef.includes(qLower)) {
        score += 6;
        matchedFields.push('reference');
      }
      if (input.language === 'all' && h.title.toLowerCase().includes(qLower)) {
        score += 5;
        matchedFields.push('title');
      }

      return { hadith: h, score, matchedFields };
    })
    .filter((item) => !qRaw || item.score > 0);

  scored.sort((a, b) => {
    if (input.sortBy === 'hadithNumber') {
      return (Number(a.hadith.hadithNumber) || 999999) - (Number(b.hadith.hadithNumber) || 999999);
    }
    if (input.sortBy === 'collection') {
      return (a.hadith.collectionCode || 'ZZZ').localeCompare(b.hadith.collectionCode || 'ZZZ');
    }
    return b.score - a.score;
  });

  const total = scored.length;
  const start = (input.page - 1) * input.pageSize;
  const items = scored.slice(start, start + input.pageSize);

  return {
    total,
    page: input.page,
    pageSize: input.pageSize,
    items,
  };
}

export function buildManualHadithFromRequest(
  data: z.infer<typeof ManualHadithSchema>,
  principal: AuthenticatedPrincipal
): { hadith: MasterHadith; error?: string } {
  // Enforce RBAC: regular users cannot mark a manual entry as central_verified
  if (data.workflowState === 'central_verified' && !principal.isAdmin && !principal.isReviewer) {
    return {
      hadith: {} as MasterHadith,
      error: 'Only reviewers or administrators can publish directly as Central Verified.',
    };
  }

  const colMeta = SEVEN_COLLECTIONS.find((c) => c.code === data.collectionCode);
  const canonicalId = `MH-${data.collectionCode ? data.collectionCode.slice(0, 3) : 'USR'}-${Date.now().toString().slice(-5)}`;
  const isVerified = data.workflowState === 'central_verified';

  const hadith: MasterHadith = {
    id: canonicalId,
    code: canonicalId,
    title: data.title.trim(),
    banglaTitle: data.banglaTitle.trim(),
    arabicMatn: data.arabicMatn.trim(),
    normalizedArabicSearch: normalizeArabicForSearch(data.arabicMatn.trim()),
    banglaTranslation: data.banglaTranslation.trim(),
    narrator: data.narrator?.trim() || 'Incomplete — Needs Isnad Review',
    collectionCode: data.collectionCode,
    book: data.book?.trim() || colMeta?.englishName || 'Personal / Independent Entry',
    bookBangla: data.bookBangla?.trim() || colMeta?.banglaName || 'ব্যক্তিগত সংগ্রহ',
    chapter: data.chapter?.trim() || 'General Chapter',
    chapterBangla: data.chapterBangla?.trim() || 'সাধারণ অধ্যায়',
    hadithNumber: data.hadithNumber?.trim() || 'Unnumbered',
    volumePage: data.volumePage?.trim() || 'Unpaged',
    editionName: data.editionName?.trim() || colMeta?.defaultEditionName || 'Direct Entry',
    sourceDocumentId: '',
    sourceDocumentTitle: data.editionName?.trim() || 'Direct Scholarly Entry',
    sourcePage: 1,
    verificationStatus: isVerified ? 'Verified' : 'Unverified',
    reviewStatus: isVerified
      ? 'verified'
      : data.workflowState === 'personal_draft'
        ? 'draft'
        : 'pending_review',
    publicationScope: data.publicationScope,
    workflowState: data.workflowState,
    ownerId: principal.uid,
    tenantId: data.tenantId,
    gradeLabel: data.gradeLabel.trim() || 'Requires Verification',
    gradeBangla:
      data.gradeLabel === 'Sahih'
        ? 'সহীহ'
        : data.gradeLabel === 'Hasan'
          ? 'হাসান'
          : 'যাচাই অপেক্ষমাণ',
    bookmarked: true,
    hadithIndexText: data.collectionCode
      ? `${colMeta?.englishName ?? data.collectionCode} #${data.hadithNumber || 'N/A'}`
      : 'Manual Entry',
    accessScope: data.publicationScope === 'personal_private' ? 'personal' : 'institution',
    reviewerNotes:
      data.reviewerNotes?.trim() ||
      `Submitted by ${principal.name} under ${data.workflowState} workflow.`,
    sourceReferences: [
      {
        icon: 'edit_note',
        title: data.editionName?.trim() || 'Direct Scholarly Entry',
        description: `Entered by ${principal.name} (${data.publicationScope}).`,
      },
    ],
    relatedEditions: data.editionName?.trim()
      ? [
          {
            title: data.editionName.trim(),
            subtitle: `Hadith #${data.hadithNumber || 'N/A'}`,
            tag: 'Source',
          },
        ]
      : [],
    isDemoData: false,
  };

  return { hadith };
}

export function executeCollectionBatchImport(
  input: z.infer<typeof ImportRunSchema>,
  principal: AuthenticatedPrincipal
): {
  batch: ImportBatch;
  importedHadiths: MasterHadith[];
  createdOccurrences: HadithOccurrence[];
} {
  const provider = IMPORT_PROVIDERS.find((p) => p.id === input.providerId);
  if (!provider) {
    throw new Error('Selected import provider was not found.');
  }
  if (provider.licenceStatus !== 'permitted') {
    throw new Error(
      `Provider "${provider.name}" is blocked (${provider.licenceStatus}). Only rights-cleared permitted datasets can be imported.`
    );
  }
  if (!provider.supportedCollections.includes(input.collectionCode)) {
    throw new Error(`Provider does not support collection ${input.collectionCode}.`);
  }

  const colMeta = SEVEN_COLLECTIONS.find((c) => c.code === input.collectionCode);
  const { rows, parseErrors } = runImportAdapter(input.format, input.payloadText);

  const seenExternalIds = new Set(input.existingExternalIds);
  const importedHadiths: MasterHadith[] = [];
  const createdOccurrences: HadithOccurrence[] = [];
  let skippedDuplicates = 0;

  for (const row of rows) {
    const extKey = `${input.collectionCode}:${row.externalId.trim()}`;
    if (seenExternalIds.has(extKey)) {
      skippedDuplicates += 1;
      continue;
    }
    seenExternalIds.add(extKey);

    const id = `MH-${input.collectionCode.slice(0, 3)}-IMP-${row.externalId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const editionName = row.editionName?.trim() || colMeta?.defaultEditionName || 'Imported Edition';

    const hadith: MasterHadith = {
      id,
      code: id,
      title: row.title,
      banglaTitle: row.banglaTitle?.trim() || `${colMeta?.banglaName ?? input.collectionCode} #${row.hadithNumber}`,
      arabicMatn: row.arabicMatn,
      normalizedArabicSearch: normalizeArabicForSearch(row.arabicMatn),
      banglaTranslation:
        row.banglaTranslation?.trim() ||
        'বাংলা অনুবাদ আমদানিকৃত রেকর্ড হিসেবে সংরক্ষিত — পর্যালোচনা অপেক্ষমাণ।',
      narrator: row.narrator?.trim() || 'Needs Narrator Tagging',
      collectionCode: input.collectionCode,
      book: row.book,
      bookBangla: row.bookBangla?.trim() || row.book,
      chapter: row.chapter?.trim() || 'Imported Chapter',
      chapterBangla: row.chapterBangla?.trim() || row.chapter?.trim() || 'অধ্যায়',
      hadithNumber: row.hadithNumber,
      volumePage: row.volumePage?.trim() || 'Imported Edition',
      editionName,
      sourceDocumentId: '',
      sourceDocumentTitle: provider.name,
      sourcePage: 1,
      verificationStatus: 'Unverified',
      reviewStatus: 'pending_review',
      publicationScope: 'central_public',
      workflowState: 'central_pending_review',
      ownerId: principal.uid,
      gradeLabel: row.gradeLabel?.trim() || 'Requires Verification',
      gradeBangla: 'পর্যালোচনা অপেক্ষমাণ',
      bookmarked: false,
      hadithIndexText: `${colMeta?.englishName ?? input.collectionCode} #${row.hadithNumber}`,
      accessScope: 'institution',
      reviewerNotes: `Imported via ${provider.name} (externalId: ${row.externalId}). Awaiting scholarly review before central verification.`,
      sourceReferences: [
        {
          icon: 'cloud_download',
          title: provider.name,
          description: `External ID ${row.externalId} · ${editionName}`,
        },
      ],
      relatedEditions: [
        {
          title: editionName,
          subtitle: `Hadith #${row.hadithNumber} · ${row.book}`,
          tag: 'Imported',
        },
      ],
      isDemoData: false,
    };

    importedHadiths.push(hadith);
    createdOccurrences.push({
      id: `occ-${id}`,
      hadithId: id,
      collectionCode: input.collectionCode,
      collectionName: colMeta?.englishName || input.collectionCode,
      bookName: row.book,
      chapterName: row.chapter?.trim() || 'Imported Chapter',
      editionId: provider.id,
      editionName,
      sourceHadithNumber: row.hadithNumber,
      volumeNumber: row.volumePage?.trim() || 'Vol. 1',
      pageNumber: '1',
      originalArabicText: row.arabicMatn,
      translationReference: `${provider.name} (${row.externalId})`,
      verificationStatus: 'Unverified',
    });
  }

  const batch: ImportBatch = {
    id: `batch-${Date.now()}`,
    collectionCode: input.collectionCode,
    providerId: provider.id,
    providerName: provider.name,
    initiatedBy: principal.name,
    status:
      parseErrors.length > 0
        ? importedHadiths.length > 0
          ? 'partial_error'
          : 'failed'
        : 'completed',
    totalRecords: rows.length + parseErrors.length,
    importedCount: importedHadiths.length,
    skippedDuplicates,
    errorCount: parseErrors.length,
    errors: parseErrors,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return { batch, importedHadiths, createdOccurrences };
}

export function getInitialCatalogueSnapshot() {
  return {
    collections: SEVEN_COLLECTIONS,
    books: INITIAL_BOOKS,
    chapters: INITIAL_CHAPTERS,
    sources: INITIAL_SOURCES,
    providers: IMPORT_PROVIDERS,
  };
}

export function buildSourceFromRequest(
  data: z.infer<typeof SourceCreateSchema>
): SourceRecord {
  const now = new Date().toISOString();
  return {
    id: `src-rec-${Date.now()}`,
    sourceTitle: data.sourceTitle,
    sourceType: data.sourceType,
    collectionCode: data.collectionCode as CollectionCode | undefined,
    publisher: data.publisher,
    editor: data.editor,
    editionName: data.editionName,
    editionNumber: data.editionNumber,
    publicationYear: data.publicationYear,
    language: data.language,
    sourceUrl: data.sourceUrl,
    licenceType: data.licenceType,
    licenceStatus: data.licenceStatus,
    attributionRequirement: data.attributionRequirement,
    importProvider: data.importProvider,
    verificationStatus: 'Unverified',
    reviewerNotes: data.reviewerNotes,
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
}

export { findDuplicateHadithSuggestions };
