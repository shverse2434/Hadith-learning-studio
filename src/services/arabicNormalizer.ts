import { MasterHadith } from '../types';

export interface ArabicNormalizerOptions {
  stripDiacritics?: boolean;
  stripTatweel?: boolean;
  normalizeAlef?: boolean;
  normalizeAlefMaqsura?: boolean;
  normalizeTaaMarbuta?: boolean;
  normalizeWhitespace?: boolean;
}

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const ARABIC_TATWEEL_REGEX = /\u0640/g;

/**
 * Normalizes Arabic text exclusively for search indexing and matching.
 * Never mutates or overwrites the canonical Arabic original text.
 */
export function normalizeArabicForSearch(
  input: string,
  options: ArabicNormalizerOptions = {}
): string {
  const {
    stripDiacritics = true,
    stripTatweel = true,
    normalizeAlef = true,
    normalizeAlefMaqsura = false,
    normalizeTaaMarbuta = false,
    normalizeWhitespace = true,
  } = options;

  let text = input;

  if (stripDiacritics) {
    text = text.replace(ARABIC_DIACRITICS_REGEX, '');
  }
  if (stripTatweel) {
    text = text.replace(ARABIC_TATWEEL_REGEX, '');
  }
  if (normalizeAlef) {
    text = text.replace(/[أإآٱ]/g, 'ا');
  }
  if (normalizeAlefMaqsura) {
    text = text.replace(/ى/g, 'ي');
  }
  if (normalizeTaaMarbuta) {
    text = text.replace(/ة/g, 'ه');
  }
  if (normalizeWhitespace) {
    text = text.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  }

  return text;
}

export function normalizeBanglaForSearch(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()'’"“”।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface DuplicateMatchSuggestion {
  hadith: MasterHadith;
  score: number;
  reason: string;
}

/**
 * Computes potential duplicate/parallel Master Hadith matches using normalized
 * Arabic token overlap and reference matching—never auto-merging records.
 */
export function findDuplicateHadithSuggestions(
  candidateArabic: string,
  candidateCollectionCode: string | undefined,
  candidateHadithNumber: string | undefined,
  existingHadiths: MasterHadith[]
): DuplicateMatchSuggestion[] {
  const normCandidate = normalizeArabicForSearch(candidateArabic, {
    normalizeAlefMaqsura: true,
    normalizeTaaMarbuta: true,
  });
  const candidateTokens = new Set(
    normCandidate.split(' ').filter((t) => t.length >= 2)
  );

  const suggestions: DuplicateMatchSuggestion[] = [];

  for (const h of existingHadiths) {
    const normExisting = normalizeArabicForSearch(h.arabicMatn, {
      normalizeAlefMaqsura: true,
      normalizeTaaMarbuta: true,
    });
    const existingTokens = new Set(
      normExisting.split(' ').filter((t) => t.length >= 2)
    );

    let overlap = 0;
    if (candidateTokens.size > 0 && existingTokens.size > 0) {
      for (const tok of candidateTokens) {
        if (existingTokens.has(tok)) overlap += 1;
      }
    }

    const unionSize = Math.max(
      1,
      candidateTokens.size + existingTokens.size - overlap
    );
    const jaccard = overlap / unionSize;

    const sameRef =
      Boolean(candidateCollectionCode) &&
      Boolean(candidateHadithNumber?.trim()) &&
      h.collectionCode === candidateCollectionCode &&
      h.hadithNumber.trim() === candidateHadithNumber?.trim();

    if (sameRef || jaccard >= 0.35) {
      const score = Math.min(99, Math.round((sameRef ? 0.5 : 0) * 100 + jaccard * 100));
      const reasons: string[] = [];
      if (sameRef) reasons.push('Matching collection & Hadith #');
      if (jaccard >= 0.35) {
        reasons.push(`${Math.round(jaccard * 100)}% Arabic Matn lexical overlap`);
      }
      suggestions.push({
        hadith: h,
        score,
        reason: reasons.join(' · '),
      });
    }
  }

  return suggestions.sort((a, b) => b.score - a.score).slice(0, 5);
}
