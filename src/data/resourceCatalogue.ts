import { ResourceType } from '../types';

/**
 * Central definition of the 10 Hadith Learning Studio resource types.
 * Referenced across Selective Resource Generation, Learning Packs, Review Queue,
 * and Revision Workspace without duplicating definitions.
 */
export const RESOURCE_CATALOGUE: ResourceType[] = [
  {
    id: 'fiqh-note',
    number: '01',
    icon: 'gavel',
    englishName: 'Fiqh Note',
    banglaSubtitle: 'মাসআলা ও বিধান',
    shortDescription: 'Extract legal rulings and practical jurisprudence.',
    requiresEditorialDisclaimer: true,
  },
  {
    id: 'rawi-profile',
    number: '02',
    icon: 'account_tree',
    englishName: 'Rawi Profile',
    banglaSubtitle: 'রাবির পরিচয়',
    shortDescription: 'Detailed narrator chain and biographical reliability.',
  },
  {
    id: 'vocabulary',
    number: '03',
    icon: 'translate',
    englishName: 'Vocabulary',
    banglaSubtitle: 'কঠিন শব্দ',
    shortDescription: 'Arabic root words, morphology, and Bangla meanings.',
  },
  {
    id: 'hadith-grading',
    number: '04',
    icon: 'verified',
    englishName: 'Hadith Grading',
    banglaSubtitle: 'সহীহ/যঈফ',
    shortDescription: 'Authenticity grading with classical isnad analysis.',
  },
  {
    id: 'scholarly-views',
    number: '05',
    icon: 'balance',
    englishName: 'Scholarly Views',
    banglaSubtitle: 'মতভেদ ও দলিল',
    shortDescription: 'Comparative juristic opinions and textual evidence.',
    requiresEditorialDisclaimer: true,
  },
  {
    id: 'qa-bank',
    number: '06',
    icon: 'quiz',
    englishName: 'Q&A Bank',
    banglaSubtitle: 'প্রশ্নোত্তর',
    shortDescription: 'Structured study questions with detailed answers.',
  },
  {
    id: 'mcq-bank',
    number: '07',
    icon: 'checklist',
    englishName: 'MCQ Bank',
    banglaSubtitle: 'বহুনির্বাচনী',
    shortDescription: 'Auto-generated multiple-choice quiz questions.',
  },
  {
    id: 'flashcards',
    number: '08',
    icon: 'style',
    englishName: 'Flashcards',
    banglaSubtitle: 'মুখস্থ অনুশীলন',
    shortDescription: 'Spaced-repetition cards for Arabic & Bangla memorization.',
  },
  {
    id: 'visual-note',
    number: '09',
    icon: 'hub',
    englishName: 'Visual Note',
    banglaSubtitle: 'চিত্রভিত্তিক নোট',
    shortDescription: 'Mind-map and visual summary of key concepts.',
  },
  {
    id: 'audio-revision',
    number: '10',
    icon: 'graphic_eq',
    englishName: 'Audio Revision',
    banglaSubtitle: 'শ্রবণভিত্তিক পুনরাবৃত্তি',
    shortDescription: 'Bilingual audio narration for hands-free revision.',
  },
];

export function getResourceMeta(id: ResourceType['id']): ResourceType {
  return RESOURCE_CATALOGUE.find((item) => item.id === id) ?? RESOURCE_CATALOGUE[0];
}
