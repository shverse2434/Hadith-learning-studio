import {
  ActivityItem,
  Document,
  GeneratedResource,
  HadithSource,
  HadithVersion,
  InstitutionTask,
  LearningPack,
  MasterHadith,
  StudioSettings,
  User,
} from '../types';
import { normalizeArabicForSearch } from '../services/arabicNormalizer';
import { RESOURCE_CATALOGUE } from './resourceCatalogue';

export const ASSETS = {
  logo: '/src/assets/images/hadith_studio_logo_1796130325811.jpg',
  avatar: '/src/assets/images/ustadh_tariq_avatar_1796130327742.jpg',
  manuscriptCover: '/src/assets/images/fath_al_bari_manuscript_1796130328151.jpg',
  calligraphyThumb: '/src/assets/images/islamic_calligraphy_folio_1796130328828.jpg',
};

export const DEMO_USER: User = {
  id: 'user-ustadh-tariq',
  name: 'Ustadh Tariq',
  email: 'tariq.demo@hadithstudio.org',
  emailVerified: true,
  role: 'Teacher',
  saasRole: 'teacher',
  institution: 'Darul Hikmah Hadith Research Circle',
  avatarUrl: ASSETS.avatar,
  hijriDateLabel: "14 Sha'ban 1446 AH",
};

export const DEMO_HADITHS: MasterHadith[] = [
  {
    id: 'MH-BUK-0001',
    code: 'MH-BUK-0001',
    title: 'Hadith on Intentions',
    banglaTitle: 'নিয়তের বিশুদ্ধতা ও আমলের প্রতিফল',
    arabicMatn:
      'عَنْ أَمِيرِ الْمُؤْمِنِينَ أَبِي حَفْصٍ عُمَرَ بْنِ الْخَطَّابِ رَضِيَ اللَّهُ عَنْهُ قَالَ: سَمِعْتُ رَسُولَ اللَّهِ ﷺ يَقُولُ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ».',
    normalizedArabicSearch: normalizeArabicForSearch(
      'عَنْ أَمِيرِ الْمُؤْمِنِينَ أَبِي حَفْصٍ عُمَرَ بْنِ الْخَطَّابِ رَضِيَ اللَّهُ عَنْهُ قَالَ: سَمِعْتُ رَسُولَ اللَّهِ ﷺ يَقُولُ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ».'
    ),
    banglaTranslation:
      "আমীরুল মুমিনীন আবু হাফস উমর ইবনুল খাত্তাব (রা.) থেকে বর্ণিত, তিনি বলেন: আমি রাসূলুল্লাহ ﷺ-কে বলতে শুনেছি, 'নিশ্চয়ই সমস্ত আমল নিয়তের ওপর নির্ভরশীল। আর প্রত্যেক ব্যক্তি তাই পাবে, যা সে নিয়ত করবে। সুতরাং যার হিজরত হবে দুনিয়া লাভের উদ্দেশ্যে কিংবা কোনো নারীকে বিবাহ করার জন্য, তবে তার হিজরত সেদিকেই গণ্য হবে যেদিকে সে হিজরত করেছে।'",
    narrator: 'Umar ibn al-Khattab (RA)',
    collectionCode: 'BUKHARI',
    book: 'Sahih al-Bukhari',
    bookBangla: 'সহীহ বুখারী',
    chapter: "Kitab Bad' al-Wahy",
    chapterBangla: 'ওহীর সূচনা পর্ব',
    hadithNumber: '1',
    volumePage: 'Vol. 1, p. 14',
    editionName: 'Dar Tawq al-Najah (Beirut)',
    sourceDocumentId: 'pdf-bukhari-wahy',
    sourceDocumentTitle: 'Sahih al-Bukhari — Kitab al-Wahy.pdf',
    sourcePage: 14,
    verificationStatus: 'Verified',
    reviewStatus: 'verified',
    publicationScope: 'central_public',
    workflowState: 'central_verified',
    gradeLabel: 'Sahih',
    gradeBangla: 'সহীহ',
    bookmarked: true,
    hadithIndexText: 'Hadith 1 of 7,563',
    accessScope: 'institution',
    reviewerNotes:
      'All Arabic diacritics (tashkeel) cross-checked against the Dar Tawq al-Najah edition. Bangla translation adheres to Islamic Foundation Bangladesh terminology for Hijrah and Niyyah.',
    sourceReferences: [
      {
        icon: 'menu_book',
        title: 'Fath al-Bari (Commentary)',
        description:
          'Ibn Hajar al-Asqalani, Vol. 1, pp. 9–18. Detailed linguistic & juristic analysis of Niyyah.',
      },
      {
        icon: 'library_books',
        title: 'Sahih Muslim Cross-Reference',
        description:
          "Kitab al-Imarah, Hadith #1907. Parallel chain through Yahya ibn Sa'id al-Ansari.",
      },
    ],
    relatedEditions: [
      {
        title: 'Dar Tawq al-Najah (Beirut)',
        subtitle: 'Vol. 1, Hadith #1 • Arabic Critical Edition',
        tag: 'Primary',
      },
      {
        title: 'Islamic Foundation Bangladesh',
        subtitle: 'Vol. 1, p. 19 • Bangla Translation',
        tag: 'Reference',
      },
    ],
    isDemoData: true,
  },
  {
    id: 'MH-BUK-0002',
    code: 'MH-BUK-0002',
    title: 'Modes of Divine Revelation',
    banglaTitle: 'ওহী আগমনের বিভিন্ন অবস্থা',
    arabicMatn:
      'عَنْ عَائِشَةَ أُمِّ الْمُؤْمِنِينَ رَضِيَ اللَّهُ عَنْهَا أَنَّ الْحَارِثَ بْنَ هِشَامٍ رَضِيَ اللَّهُ عَنْهُ سَأَلَ رَسُولَ اللَّهِ ﷺ فَقَالَ: يَا رَسُولَ اللَّهِ، كَيْفَ يَأْتِيكَ الْوَحْيُ؟ فَقَالَ رَسُولُ اللَّهِ ﷺ: «أَحْيَانًا يَأْتِينِي مِثْلَ صَلْصَلَةِ الْجَرَسِ وَهُوَ أَشَدُّهُ عَلَيَّ فَيُفْصَمُ عَنِّي وَقَدْ وَعَيْتُ عَنْهُ مَا قَالَ، وَأَحْيَانًا يَتَمَثَّلُ لِيَ الْمَلَكُ رَجُلًا فَيُكَلِّمُنِي فَأَعِي مَا يَقُولُ».',
    normalizedArabicSearch: normalizeArabicForSearch(
      'عَنْ عَائِشَةَ أُمِّ الْمُؤْمِنِينَ رَضِيَ اللَّهُ عَنْهَا أَنَّ الْحَارِثَ بْنَ هِشَامٍ رَضِيَ اللَّهُ عَنْهُ سَأَلَ رَسُولَ اللَّهِ ﷺ فَقَالَ: يَا رَسُولَ اللَّهِ، كَيْفَ يَأْتِيكَ الْوَحْيُ؟ فَقَالَ رَسُولُ اللَّهِ ﷺ: «أَحْيَانًا يَأْتِينِي مِثْلَ صَلْصَلَةِ الْجَرَسِ وَهُوَ أَشَدُّهُ عَلَيَّ فَيُفْصَمُ عَنِّي وَقَدْ وَعَيْتُ عَنْهُ مَا قَالَ، وَأَحْيَانًا يَتَمَثَّلُ لِيَ الْمَلَكُ رَجُلًا فَيُكَلِّمُنِي فَأَعِي مَا يَقُولُ».'
    ),
    banglaTranslation:
      "উম্মুল মুমিনীন আয়িশা (রা.) থেকে বর্ণিত, হারিস ইবনু হিশাম (রা.) রাসূলুল্লাহ ﷺ-কে জিজ্ঞাসা করলেন, 'হে আল্লাহর রাসূল! আপনার নিকট ওহী কীভাবে আসে?' রাসূলুল্লাহ ﷺ বললেন: 'কখনো তা আমার নিকট ঘণ্টাধ্বনির মতো আসে, আর এটাই আমার জন্য সবচেয়ে কষ্টকর হয়। অতঃপর যখন তা থামে তখন আমি তা পূর্ণরূপে আয়ত্ত করে নিই। আবার কখনো ফেরেশতা মানুষের আকৃতিতে আমার সামনে আত্মপ্রকাশ করেন এবং আমার সাথে কথা বলেন, আর তিনি যা বলেন আমি তা মুখস্থ করে ফেলি।'",
    narrator: "A'ishah bint Abi Bakr (RA)",
    collectionCode: 'BUKHARI',
    book: 'Sahih al-Bukhari',
    bookBangla: 'সহীহ বুখারী',
    chapter: "Kitab Bad' al-Wahy",
    chapterBangla: 'ওহীর সূচনা পর্ব',
    hadithNumber: '2',
    volumePage: 'Vol. 1, p. 15',
    editionName: 'Dar Tawq al-Najah (Beirut)',
    sourceDocumentId: 'pdf-bukhari-wahy',
    sourceDocumentTitle: 'Sahih al-Bukhari — Kitab al-Wahy.pdf',
    sourcePage: 15,
    verificationStatus: 'Verified',
    reviewStatus: 'verified',
    publicationScope: 'central_public',
    workflowState: 'central_verified',
    gradeLabel: 'Sahih',
    gradeBangla: 'সহীহ',
    bookmarked: false,
    hadithIndexText: 'Hadith 2 of 7,563',
    accessScope: 'institution',
    reviewerNotes:
      'Key physiological descriptions of Wahy preserved in both Arabic and Bangla footnotes for seminar study.',
    sourceReferences: [
      {
        icon: 'menu_book',
        title: 'Fath al-Bari (Commentary)',
        description:
          'Ibn Hajar explains the psychological and spiritual states of receiving Wahy.',
      },
      {
        icon: 'library_books',
        title: 'Sahih Muslim Cross-Reference',
        description: 'Kitab al-Fada’il, Hadith #2333 via Hisham ibn Urwah.',
      },
    ],
    relatedEditions: [
      {
        title: 'Dar Tawq al-Najah (Beirut)',
        subtitle: 'Vol. 1, Hadith #2 • Arabic Critical Edition',
        tag: 'Primary',
      },
    ],
    isDemoData: true,
  },
  {
    id: 'MH-TIR-2616',
    code: 'MH-TIR-2616',
    title: 'Foundation of Faith & Knowledge',
    banglaTitle: 'ঈমান, ইলম ও সালাতের স্তম্ভ',
    arabicMatn:
      'عَنْ مُعَاذِ بْنِ جَبَلٍ رَضِيَ اللَّهُ عَنْهُ قَالَ: قَالَ رَسُولُ اللَّهِ ﷺ: «رَأْسُ الأَمْرِ الإِسْلَامُ، وَعَمُودُهُ الصَّلَاةُ، وَذِرْوَةُ سَنَامِهِ الْجِهَادُ».',
    normalizedArabicSearch: normalizeArabicForSearch(
      'عَنْ مُعَاذِ بْنِ جَبَلٍ رَضِيَ اللَّهُ عَنْهُ قَالَ: قَالَ رَسُولُ اللَّهِ ﷺ: «رَأْسُ الأَمْرِ الإِسْلَامُ، وَعَمُودُهُ الصَّلَاةُ، وَذِرْوَةُ سَنَامِهِ الْجِهَادُ».'
    ),
    banglaTranslation:
      "মুআয ইবনু জাবাল (রা.) থেকে বর্ণিত, রাসূলুল্লাহ ﷺ বলেছেন: 'সকল বিষয়ের মূল হলো ইসলাম, তার স্তম্ভ হলো সালাত এবং তার সর্বোচ্চ চূড়া হলো জিহাদ (আল্লাহর পথে সংগ্রাম)।'",
    narrator: "Mu'adh ibn Jabal (RA)",
    collectionCode: 'TIRMIDHI',
    book: "Jami' at-Tirmidhi",
    bookBangla: 'জামে তিরমিযী',
    chapter: 'Kitab al-Iman',
    chapterBangla: 'ঈমান অধ্যায়',
    hadithNumber: '2616',
    volumePage: 'Vol. 5, p. 11',
    editionName: 'Dar al-Gharb al-Islami',
    sourceDocumentId: 'pdf-fath-al-bari',
    sourceDocumentTitle: 'Tirmidhi — Kitab al-Ilm & Iman.pdf',
    sourcePage: 11,
    verificationStatus: 'Verified',
    reviewStatus: 'verified',
    publicationScope: 'central_public',
    workflowState: 'central_verified',
    gradeLabel: 'Hasan Sahih',
    gradeBangla: 'হাসান সহীহ',
    bookmarked: true,
    hadithIndexText: 'Hadith 2,616 of 3,956',
    accessScope: 'personal',
    reviewerNotes: 'Verified grading by Imam at-Tirmidhi as Hasan Sahih.',
    sourceReferences: [
      {
        icon: 'menu_book',
        title: 'Tuhfat al-Ahwadhi',
        description: 'Al-Mubarakpuri commentary on the structural metaphor of Islam as a pillar.',
      },
    ],
    relatedEditions: [
      {
        title: 'Dar al-Gharb al-Islami',
        subtitle: 'Vol. 4, Hadith #2616',
        tag: 'Primary',
      },
    ],
    isDemoData: true,
  },
];

export const DEMO_HADITH_SOURCES: HadithSource[] = [
  {
    id: 'src-buk-0001',
    masterHadithId: 'MH-BUK-0001',
    documentId: 'pdf-bukhari-wahy',
    documentTitle: 'Sahih al-Bukhari — Kitab al-Wahy.pdf',
    sourcePage: 14,
    sourceType: 'PDF Extraction',
    rawExtractedArabic:
      'حَدَّثَنَا الْحُمَيْدِيُّ عَبْدُ اللَّهِ بْنُ الزُّبَيْرِ، قَالَ: حَدَّثَنَا سُفْيَانُ، قَالَ: حَدَّثَنَا يَحْيَى بْنُ سَعِيدٍ الأَنْصَارِيُّ، قَالَ: أَخْبَرَنِي مُحَمَّدُ بْنُ إِبْرَاهِيمَ التَّيْمِيُّ، أَنَّهُ سَمِعَ عَلْقَمَةَ بْنَ وَقَّاصٍ اللَّيْثِيَّ، يَقُولُ: سَمِعْتُ عُمَرَ بْنَ الْخَطَّابِ رَضِيَ اللَّهُ عَنْهُ عَلَى الْمِنْبَرِ قَالَ: سَمِعْتُ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ يَقُولُ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ».',
    rawExtractedBangla:
      'নিশ্চয়ই সমস্ত আমল নিয়তের ওপর নির্ভরশীল, এবং প্রত্যেক ব্যক্তি তাই পাবে যা সে নিয়ত করেছে।',
    sanadLineage:
      "Al-Humaydi → Sufyan ibn Uyaynah → Yahya ibn Sa'id al-Ansari → Muhammad ibn Ibrahim al-Taymi → Alqamah ibn Waqqas → Umar ibn al-Khattab (RA)",
    manuscriptReference: 'Bukhari MS #1184 · Folio 14-Recto',
    extractedAt: '5 days ago',
  },
  {
    id: 'src-buk-0002',
    masterHadithId: 'MH-BUK-0002',
    documentId: 'pdf-bukhari-wahy',
    documentTitle: 'Sahih al-Bukhari — Kitab al-Wahy.pdf',
    sourcePage: 15,
    sourceType: 'PDF Extraction',
    rawExtractedArabic:
      'حَدَّثَنَا عَبْدُ اللَّهِ بْنُ يُوسُفَ، قَالَ: أَخْبَرَنَا مَالِكٌ، عَنْ هِشَامِ بْنِ عُرْوَةَ، عَنْ أَبِيهِ، عَنْ عَائِشَةَ أُمِّ الْمُؤْمِنِينَ رَضِيَ اللَّهُ عَنْهَا، أَنَّ الْحَارِثَ بْنَ هِشَامٍ رَضِيَ اللَّهُ عَنْهُ سَأَلَ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ فَقَالَ: يَا رَسُولَ اللَّهِ، كَيْفَ يَأْتِيكَ الْوَحْيُ؟',
    sanadLineage: "Abdullah b. Yusuf → Malik → Hisham b. Urwah → Urwah → A'ishah (RA)",
    manuscriptReference: 'Bukhari MS #1184 · Folio 15-Recto',
    extractedAt: '4 days ago',
  },
  {
    id: 'src-tir-2616',
    masterHadithId: 'MH-TIR-2616',
    documentId: 'pdf-fath-al-bari',
    documentTitle: 'Tirmidhi — Kitab al-Ilm & Iman.pdf',
    sourcePage: 11,
    sourceType: 'Direct Scholarly Entry',
    rawExtractedArabic:
      'عَنْ مُعَاذِ بْنِ جَبَلٍ رَضِيَ اللَّهُ عَنْهُ قَالَ: قَالَ رَسُولُ اللَّهِ ﷺ: «رَأْسُ الأَمْرِ الإِسْلَامُ، وَعَمُودُهُ الصَّلَاةُ، وَذِرْوَةُ سَنَامِهِ الْجِهَادُ».',
    sanadLineage: "Mu'adh ibn Jabal (RA)",
    manuscriptReference: 'Dar al-Gharb al-Islami Vol. 4',
    extractedAt: '1 day ago',
  },
];

export const DEMO_HADITH_VERSIONS: HadithVersion[] = [
  {
    id: 'ver-buk-0001-v2',
    masterHadithId: 'MH-BUK-0001',
    versionNumber: 2,
    summary: 'Marked as Verified • সহীহ and finalized Bangla terminology',
    editorName: 'Dr. Tariq Mahmud · Senior Hadith Editor',
    timestamp: '2 days ago',
    arabicSnapshot: DEMO_HADITHS[0].arabicMatn,
    banglaSnapshot: DEMO_HADITHS[0].banglaTranslation,
    notesSnapshot: DEMO_HADITHS[0].reviewerNotes,
  },
  {
    id: 'ver-buk-0001-v1',
    masterHadithId: 'MH-BUK-0001',
    versionNumber: 1,
    summary: 'Extracted from PDF (p. 14) & normalized Arabic diacritics',
    editorName: 'Hadith Studio Extraction Pipeline',
    timestamp: '5 days ago',
    arabicSnapshot: DEMO_HADITH_SOURCES[0].rawExtractedArabic,
    banglaSnapshot: DEMO_HADITH_SOURCES[0].rawExtractedBangla ?? '',
    notesSnapshot: 'Initial canonical creation from Folio 14-Recto.',
  },
  {
    id: 'ver-buk-0002-v1',
    masterHadithId: 'MH-BUK-0002',
    versionNumber: 1,
    summary: 'Verified Arabic & Bangla alignment',
    editorName: 'Ustadh Tariq Mahmud',
    timestamp: '4 days ago',
    arabicSnapshot: DEMO_HADITHS[1].arabicMatn,
    banglaSnapshot: DEMO_HADITHS[1].banglaTranslation,
    notesSnapshot: DEMO_HADITHS[1].reviewerNotes,
  },
  {
    id: 'ver-tir-2616-v1',
    masterHadithId: 'MH-TIR-2616',
    versionNumber: 1,
    summary: 'Created Master Hadith via direct entry',
    editorName: 'Ustadh Tariq Mahmud',
    timestamp: '1 day ago',
    arabicSnapshot: DEMO_HADITHS[2].arabicMatn,
    banglaSnapshot: DEMO_HADITHS[2].banglaTranslation,
    notesSnapshot: DEMO_HADITHS[2].reviewerNotes,
  },
];

export const DEMO_DOCUMENTS: Document[] = [
  {
    id: 'pdf-bukhari-wahy',
    title: 'Sahih al-Bukhari — Kitab al-Wahy.pdf',
    shortTitle: 'Sahih al-Bukhari',
    subtitle: "Kitab al-Wahy (Revelation) — Vol. 1",
    totalPages: 248,
    currentPage: 14,
    category: 'Classical Manuscript · Folio Scan',
    uploadedAt: '2 days ago',
    thumbnail: ASSETS.calligraphyThumb,
    confidence: '98.4%',
    accessScope: 'institution',
    ownerId: DEMO_USER.id,
    hasOriginalFileBlob: true,
    originalFileName: 'Sahih_al_Bukhari_Kitab_al_Wahy.pdf',
    isDemoData: true,
    pages: {
      13: {
        pageNumber: 13,
        bookHeaderArabic: 'كِتَابُ بَدْءِ الْوَحْيِ',
        bookNameArabic: 'صحيح البخاري',
        folioCode: 'FOLIO 13-VERSO',
        manuscriptRef: 'Bukhari MS #1184',
        editionLabel: 'Darussalam Ed.',
        ocrStatus: 'completed',
        paragraphs: [
          {
            id: 'p13-1',
            candidateIndex: 0,
            label: 'Introductory Invocation · #1',
            grade: 'Muqaddimah',
            arabicText:
              'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ. الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ وَالصَّلَاةُ وَالسَّلَامُ عَلَى سَيِّدِنَا مُحَمَّدٍ خَاتَمِ النَّبِيِّينَ.',
          },
          {
            id: 'p13-2',
            arabicText:
              'قَالَ الإِمَامُ أَبُو عَبْدِ اللَّهِ مُحَمَّدُ بْنُ إِسْمَاعِيلَ الْبُخَارِيُّ رَحِمَهُ اللَّهُ: بَابُ كَيْفَ كَانَ بَدْءُ الْوَحْيِ إِلَى رَسُولِ اللَّهِ ﷺ.',
          },
        ],
        candidates: [
          {
            id: 'cand-13-1',
            index: 0,
            label: 'Candidate Hadith #1 of 1',
            title: 'Opening Invocation of Kitab al-Wahy',
            banglaTitle: 'ওহীর সূচনা অধ্যায়ের ভূমিকা',
            rawExtractedArabic:
              'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ. بَابُ كَيْفَ كَانَ بَدْءُ الْوَحْيِ إِلَى رَسُولِ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ.',
            arabicMatn:
              'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ. بَابُ كَيْفَ كَانَ بَدْءُ الْوَحْيِ إِلَى رَسُولِ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ.',
            banglaTranslation:
              'পরম করুণাময় অসীম দয়ালু আল্লাহর নামে। অধ্যায়: রাসূলুল্লাহ সাল্লাল্লাহু আলাইহি ওয়া সাল্লামের প্রতি ওহীর সূচনা কীভাবে হয়েছিল।',
            sanadPreview: 'Imam al-Bukhari — Chapter Heading',
            isnadGrade: 'Chapter Heading',
            narrator: 'Imam al-Bukhari',
            book: 'Sahih al-Bukhari',
            chapter: "Kitab Bad' al-Wahy",
            hadithNumber: 'Intro',
            grading: 'Authentic Heading',
            scholarlyNote: 'ইমাম বুখারী তাঁর সংকলনের প্রথম অধ্যায় শুরু করেছেন কুরআনের আয়াত দ্বারা।',
            linesRange: 'Lines 1–5',
            extractionStatus: 'extracted',
          },
        ],
      },
      14: {
        pageNumber: 14,
        bookHeaderArabic: 'كتاب بدء الوحى',
        bookNameArabic: 'صحيح البخاري',
        folioCode: 'FOLIO 14-RECTO',
        manuscriptRef: 'Bukhari MS #1184',
        editionLabel: 'Darussalam Ed.',
        ocrStatus: 'completed',
        paragraphs: [
          {
            id: 'p14-1',
            candidateIndex: 0,
            label: 'Chapter Heading · #1',
            grade: 'Tarjamat al-Bab',
            arabicText:
              'بَابُ كَيْفَ كَانَ بَدْءُ الْوَحْيِ إِلَى رَسُولِ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ، وَقَوْلِ اللَّهِ جَلَّ ذِكْرُهُ: ﴿إِنَّا أَوْحَيْنَا إِلَيْكَ كَمَا أَوْحَيْنَا إِلَى نُوحٍ وَالنَّبِيِّينَ مِنْ بَعْدِهِ﴾.',
          },
          {
            id: 'p14-2',
            candidateIndex: 1,
            label: 'Active Extraction · #2',
            grade: 'Hadith 1 · Sahih',
            arabicText:
              'حَدَّثَنَا الْحُمَيْدِيُّ عَبْدُ اللَّهِ بْنُ الزُّبَيْرِ، قَالَ: حَدَّثَنَا سُفْيَانُ، قَالَ: حَدَّثَنَا يَحْيَى بْنُ سَعِيدٍ الأَنْصَارِيُّ، قَالَ: أَخْبَرَنِي مُحَمَّدُ بْنُ إِبْرَاهِيمَ التَّيْمِيُّ، أَنَّهُ سَمِعَ عَلْقَمَةَ بْنَ وَقَّاصٍ اللَّيْثِيَّ، يَقُولُ: سَمِعْتُ عُمَرَ بْنَ الْخَطَّابِ رَضِيَ اللَّهُ عَنْهُ عَلَى الْمِنْبَرِ قَالَ: سَمِعْتُ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ يَقُولُ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ».',
          },
          {
            id: 'p14-3',
            candidateIndex: 2,
            label: 'Candidate · #3',
            grade: 'Hadith 2 · Sahih',
            arabicText:
              'حَدَّثَنَا عَبْدُ اللَّهِ بْنُ يُوسُفَ، قَالَ: أَخْبَرَنَا مَالِكٌ، عَنْ هِشَامِ بْنِ عُرْوَةَ، عَنْ أَبِيهِ، عَنْ عَائِشَةَ أُمِّ الْمُؤْمِنِينَ رَضِيَ اللَّهُ عَنْهَا، أَنَّ الْحَارِثَ بْنَ هِشَامٍ رَضِيَ اللَّهُ عَنْهُ سَأَلَ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ فَقَالَ: يَا رَسُولَ اللَّهِ، كَيْفَ يَأْتِيكَ الْوَحْيُ؟',
          },
        ],
        candidates: [
          {
            id: 'cand-14-1',
            index: 0,
            label: 'Candidate Hadith #1 of 3',
            title: 'Beginning of Revelation Heading',
            banglaTitle: 'ওহীর সূচনা ও কুরআনের আয়াত',
            rawExtractedArabic:
              'بَابُ كَيْفَ كَانَ بَدْءُ الْوَحْيِ إِلَى رَسُولِ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ، وَقَوْلِ اللَّهِ جَلَّ ذِكْرُهُ: ﴿إِنَّا أَوْحَيْنَا إِلَيْكَ كَمَا أَوْحَيْنَا إِلَى نُوحٍ وَالنَّبِيِّينَ مِنْ بَعْدِهِ﴾.',
            arabicMatn:
              'بَابُ كَيْفَ كَانَ بَدْءُ الْوَحْيِ إِلَى رَسُولِ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ، وَقَوْلِ اللَّهِ جَلَّ ذِكْرُهُ: ﴿إِنَّا أَوْحَيْنَا إِلَيْكَ كَمَا أَوْحَيْنَا إِلَى نُوحٍ وَالنَّبِيِّينَ مِنْ بَعْدِهِ﴾.',
            banglaTranslation:
              "অধ্যায়: রাসূলুল্লাহ (সা.)-এর প্রতি ওহীর সূচনা কীভাবে হয়েছিল এবং মহান আল্লাহর বাণী: 'নিশ্চয়ই আমি আপনার প্রতি ওহী প্রেরণ করেছি যেমন নূহ ও তাঁর পরবর্তী নবীদের প্রতি ওহী প্রেরণ করেছিলাম।'",
            sanadPreview: "Qur'an 4:163 · Chapter Opening",
            isnadGrade: 'Tarjamat al-Bab',
            narrator: 'Imam al-Bukhari',
            book: 'Sahih al-Bukhari',
            chapter: "Kitab Bad' al-Wahy",
            hadithNumber: 'Bab 1',
            grading: 'Sahih',
            scholarlyNote: 'কুরআনের সূরা আন-নিসার ১৬৩ নং আয়াত দিয়ে ওহীর ধারাবাহিকতা প্রমাণ করা হয়েছে।',
            linesRange: 'Lines 1–5',
            extractionStatus: 'extracted',
          },
          {
            id: 'cand-14-2',
            index: 1,
            label: 'Candidate Hadith #2 of 3',
            title: 'Hadith on Intentions',
            banglaTitle: 'নিয়তের বিশুদ্ধতা ও আমলের প্রতিফল',
            rawExtractedArabic:
              'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ.',
            arabicMatn:
              'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ.',
            banglaTranslation:
              'নিশ্চয়ই সমস্ত আমল নিয়তের ওপর নির্ভরশীল, এবং প্রত্যেক ব্যক্তি তাই পাবে যা সে নিয়ত করেছে। অতএব, যার হিজরত দুনিয়া লাভের উদ্দেশ্যে কিংবা কোনো নারীকে বিবাহ করার উদ্দেশ্যে হবে, তার হিজরত সে উদ্দেশ্যের দিকেই গণ্য হবে যার জন্য সে হিজরত করেছে।',
            sanadPreview: "Al-Humaydi → Sufyan → Yahya b. Sa'id",
            isnadGrade: 'Isnad Sahih',
            narrator: 'Umar ibn al-Khattab (RA)',
            book: 'Sahih al-Bukhari',
            chapter: "Kitab Bad' al-Wahy",
            hadithNumber: '1',
            grading: 'Sahih',
            scholarlyNote: 'ইমাম শাফিঈ (রহ.) বলেছেন: এই হাদিসটি ইসলামের এক-তৃতীয়াংশ ইলম ধারণ করে।',
            linesRange: 'Lines 6–11',
            extractionStatus: 'linked_to_master',
            linkedMasterHadithId: 'MH-BUK-0001',
          },
          {
            id: 'cand-14-3',
            index: 2,
            label: 'Candidate Hadith #3 of 3',
            title: 'Modes of Revelation Inquiry',
            banglaTitle: 'ওহী আগমনের ধরন সম্পর্কে প্রশ্ন',
            rawExtractedArabic:
              'أَنَّ الْحَارِثَ بْنَ هِشَامٍ رَضِيَ اللَّهُ عَنْهُ سَأَلَ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ فَقَالَ: يَا رَسُولَ اللَّهِ، كَيْفَ يَأْتِيكَ الْوَحْيُ؟',
            arabicMatn:
              'أَنَّ الْحَارِثَ بْنَ هِشَامٍ رَضِيَ اللَّهُ عَنْهُ سَأَلَ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ فَقَالَ: يَا رَسُولَ اللَّهِ، كَيْفَ يَأْتِيكَ الْوَحْيُ؟',
            banglaTranslation:
              "হারিস ইবনু হিশাম (রা.) রাসূলুল্লাহ (সা.)-কে জিজ্ঞাসা করলেন, 'হে আল্লাহর রাসূল! আপনার নিকট ওহী কীভাবে আসে?'",
            sanadPreview: "Abdullah b. Yusuf → Malik → Hisham b. Urwah",
            isnadGrade: 'Isnad Sahih',
            narrator: "A'ishah bint Abi Bakr (RA)",
            book: 'Sahih al-Bukhari',
            chapter: "Kitab Bad' al-Wahy",
            hadithNumber: '2',
            grading: 'Sahih',
            scholarlyNote: 'ইমাম মালিকের মুয়াত্তা ও সহীহ বুখারীর সনদের স্বর্ণসূত্র (সিলসিলাতুয যাহাব) এর অন্যতম বর্ণনা।',
            linesRange: 'Lines 12–16',
            extractionStatus: 'linked_to_master',
            linkedMasterHadithId: 'MH-BUK-0002',
          },
        ],
      },
      15: {
        pageNumber: 15,
        bookHeaderArabic: 'كتاب بدء الوحى',
        bookNameArabic: 'صحيح البخاري',
        folioCode: 'FOLIO 15-RECTO',
        manuscriptRef: 'Bukhari MS #1184',
        editionLabel: 'Darussalam Ed.',
        ocrStatus: 'completed',
        paragraphs: [
          {
            id: 'p15-1',
            candidateIndex: 0,
            label: 'Active Extraction · #1',
            grade: 'Hadith 2 · Cont.',
            arabicText:
              'فَقَالَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ: «أَحْيَانًا يَأْتِينِي مِثْلَ صَلْصَلَةِ الْجَرَسِ، وَهُوَ أَشَدُّهُ عَلَيَّ، فَيُفْصَمُ عَنِّي وَقَدْ وَعَيْتُ عَنْهُ مَا قَالَ».',
          },
        ],
        candidates: [
          {
            id: 'cand-15-1',
            index: 0,
            label: 'Candidate Hadith #1 of 1',
            title: 'Experience of Receiving Revelation',
            banglaTitle: 'ওহী অবতরণের অভিজ্ঞতা',
            rawExtractedArabic:
              'فَقَالَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ: «أَحْيَانًا يَأْتِينِي مِثْلَ صَلْصَلَةِ الْجَرَسِ، وَهُوَ أَشَدُّهُ عَلَيَّ، فَيُفْصَمُ عَنِّي وَقَدْ وَعَيْتُ عَنْهُ مَا قَالَ».',
            arabicMatn:
              'فَقَالَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ: «أَحْيَانًا يَأْتِينِي مِثْلَ صَلْصَلَةِ الْجَرَسِ، وَهُوَ أَشَدُّهُ عَلَيَّ، فَيُفْصَمُ عَنِّي وَقَدْ وَعَيْتُ عَنْهُ مَا قَالَ».',
            banglaTranslation:
              "রাসূলুল্লাহ (সা.) বললেন: 'কখনো আমার নিকট ঘণ্টাধ্বনির মতো ওহী আসে, আর তা আমার ওপর সবচেয়ে কঠিন হয়; অতঃপর যখন তা বিচ্ছিন্ন হয় তখন তিনি যা বলেছেন আমি তা আয়ত্ত করে ফেলি।'",
            sanadPreview: "Malik → Hisham b. Urwah → Urwah → A'ishah",
            isnadGrade: 'Isnad Sahih',
            narrator: "A'ishah bint Abi Bakr (RA)",
            book: 'Sahih al-Bukhari',
            chapter: "Kitab Bad' al-Wahy",
            hadithNumber: '2',
            grading: 'Sahih',
            scholarlyNote: 'প্রচণ্ড শীতের দিনেও ওহী নাযিলের সময় নবীজী ﷺ-এর কপাল থেকে ঘাম ঝরত।',
            linesRange: 'Lines 1–7',
            extractionStatus: 'extracted',
          },
        ],
      },
    },
  },
  {
    id: 'pdf-fath-al-bari',
    title: 'Fath al-Bari Vol. 1.pdf',
    shortTitle: 'Fath al-Bari Vol. 1',
    subtitle: "Kitab Bad' al-Wahy · Commentary",
    totalPages: 420,
    currentPage: 14,
    category: 'Classical Commentary · Ibn Hajar',
    uploadedAt: '2 hours ago',
    thumbnail: ASSETS.manuscriptCover,
    confidence: '97.8%',
    accessScope: 'personal',
    ownerId: DEMO_USER.id,
    hasOriginalFileBlob: true,
    originalFileName: 'Fath_al_Bari_Vol_1.pdf',
    isDemoData: true,
    pages: {
      14: {
        pageNumber: 14,
        bookHeaderArabic: 'فتح الباري شرح صحيح البخاري',
        bookNameArabic: 'ابن حجر العسقلاني',
        folioCode: 'VOL 1 · P. 14',
        manuscriptRef: 'Salafiyyah Ed.',
        editionLabel: 'Dar al-Ma’rifah',
        ocrStatus: 'completed',
        paragraphs: [
          {
            id: 'fb14-1',
            candidateIndex: 0,
            label: 'Commentary Excerpt · #1',
            grade: 'Sharh',
            arabicText:
              'قَوْلُهُ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ» النِّيَّةُ فِي اللُّغَةِ الْقَصْدُ، وَفِي الشَّرْعِ عَزْمُ الْقَلْبِ عَلَى فِعْلِ الطَّاعَةِ تَقَرُّبًا إِلَى اللَّهِ تَعَالَى.',
          },
        ],
        candidates: [
          {
            id: 'cand-fb-14-1',
            index: 0,
            label: 'Candidate Commentary #1 of 1',
            title: 'Linguistic & Legal Definition of Niyyah',
            banglaTitle: 'নিয়তের শাব্দিক ও পারিভাষিক সংজ্ঞা',
            rawExtractedArabic:
              'النِّيَّةُ فِي اللُّغَةِ الْقَصْدُ، وَفِي الشَّرْعِ عَزْمُ الْقَلْبِ عَلَى فِعْلِ الطَّاعَةِ تَقَرُّبًا إِلَى اللَّهِ تَعَالَى.',
            arabicMatn:
              'النِّيَّةُ فِي اللُّغَةِ الْقَصْدُ، وَفِي الشَّرْعِ عَزْمُ الْقَلْبِ عَلَى فِعْلِ الطَّاعَةِ تَقَرُّبًا إِلَى اللَّهِ تَعَالَى.',
            banglaTranslation:
              'আভিধানিক অর্থে নিয়ত হলো দৃঢ় সংকল্প বা ইচ্ছা; আর শরীআতের পরিভাষায় মহান আল্লাহর নৈকট্য লাভের উদ্দেশ্যে কোনো ইবাদত সম্পাদনে অন্তরের দৃঢ় সংকল্পকে নিয়ত বলে।',
            sanadPreview: 'Ibn Hajar al-Asqalani · Fath al-Bari',
            isnadGrade: 'Scholarly Exegesis',
            narrator: 'Ibn Hajar al-Asqalani',
            book: 'Fath al-Bari',
            chapter: "Kitab Bad' al-Wahy",
            hadithNumber: '1 (Sharh)',
            grading: 'Verified Commentary',
            scholarlyNote: 'ইবনে হাজার (রহ.) নিয়তের স্থান অন্তর হওয়া এবং মুখে উচ্চারণ না করার বিষয়ে ফুকাহাদের মত তুলে ধরেছেন।',
            linesRange: 'Lines 3–9',
            extractionStatus: 'extracted',
          },
        ],
      },
    },
  },
  {
    id: 'pdf-muslim-nawawi',
    title: 'Sahih Muslim Sharh an-Nawawi (Vol 2).pdf',
    shortTitle: 'Sharh an-Nawawi',
    subtitle: 'Kitab al-Imarah · Parallel Narrations',
    totalPages: 312,
    currentPage: 19,
    category: 'Commentary · Imam an-Nawawi',
    uploadedAt: '10 minutes ago',
    thumbnail: ASSETS.calligraphyThumb,
    confidence: '98.1%',
    accessScope: 'personal',
    ownerId: DEMO_USER.id,
    hasOriginalFileBlob: true,
    originalFileName: 'Sahih_Muslim_Sharh_an_Nawawi_Vol2.pdf',
    isDemoData: true,
    pages: {
      19: {
        pageNumber: 19,
        bookHeaderArabic: 'صحيح مسلم بشرح النووي',
        bookNameArabic: 'كتاب الإمارة',
        folioCode: 'VOL 2 · P. 19',
        manuscriptRef: 'Cairo Ed. 1349H',
        editionLabel: 'Al-Matba’ah al-Misriyyah',
        ocrStatus: 'completed',
        paragraphs: [
          {
            id: 'mn19-1',
            candidateIndex: 0,
            label: 'Active Extraction · #1',
            grade: 'Muslim #1907',
            arabicText:
              'حَدَّثَنَا عَبْدُ اللَّهِ بْنُ مَسْلَمَةَ بْنِ قَعْنَبٍ، حَدَّثَنَا مَالِكٌ، عَنْ يَحْيَى بْنِ سَعِيدٍ... قَالَ رَسُولُ اللَّهِ ﷺ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّةِ، وَإِنَّمَا لِامْرِئٍ مَا نَوَى».',
          },
        ],
        candidates: [
          {
            id: 'cand-mn-19-1',
            index: 0,
            label: 'Candidate Hadith #1 of 1',
            title: 'Sahih Muslim Parallel Narration of Niyyah',
            banglaTitle: 'সহীহ মুসলিমে নিয়ত সম্পর্কিত হাদিস',
            rawExtractedArabic:
              'إِنَّمَا الأَعْمَالُ بِالنِّيَّةِ، وَإِنَّمَا لِامْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى اللَّهِ وَرَسُولِهِ فَهِجْرَتُهُ إِلَى اللَّهِ وَرَسُولِهِ.',
            arabicMatn:
              'إِنَّمَا الأَعْمَالُ بِالنِّيَّةِ، وَإِنَّمَا لِامْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى اللَّهِ وَرَسُولِهِ فَهِجْرَتُهُ إِلَى اللَّهِ وَرَسُولِهِ.',
            banglaTranslation:
              'নিশ্চয়ই সমস্ত আমল নিয়তের ওপর নির্ভরশীল, এবং প্রত্যেক মানুষ তা-ই পাবে যা সে নিয়ত করবে। অতএব যার হিজরত আল্লাহ ও তাঁর রাসূলের দিকে হবে, তার হিজরত আল্লাহ ও তাঁর রাসূলের দিকেই গণ্য হবে।',
            sanadPreview: "Malik → Yahya b. Sa'id → Muhammad b. Ibrahim",
            isnadGrade: 'Muttafaqun Alayh',
            narrator: 'Umar ibn al-Khattab (RA)',
            book: 'Sahih Muslim',
            chapter: 'Kitab al-Imarah',
            hadithNumber: '1907',
            grading: 'Sahih',
            scholarlyNote: 'ইমাম নববী (রহ.) বলেন: এটি ইসলামের অন্যতম মৌলিক ভিত্তি-হাদিস।',
            linesRange: 'Lines 2–8',
            extractionStatus: 'extracted',
          },
        ],
      },
    },
  },
];

export const DEMO_RESOURCES_BUK_0001: GeneratedResource[] = [
  {
    id: 'res-buk-1-fiqh',
    masterHadithId: 'MH-BUK-0001',
    resourceTypeId: 'fiqh-note',
    status: 'selected',
    selected: true,
    provenance: 'demo_sample',
    summary: 'Core jurisprudential principles derived from Hadith on Intentions across the classical Madhabs.',
    arabicHighlights: 'الْعِبْرَةُ فِي الْعُقُودِ لِلْمَقَاصِدِ وَالْمَعَانِي لَا لِلْأَلْفَاظِ وَالْمَبَانِي',
    banglaContent:
      'ফুকাহায়ে কেরামের সর্বসম্মত সিদ্ধান্ত অনুযায়ী ওযু, গোসল, তায়াম্মুম, সালাত, সিয়াম, যাকাত ও হজ্জসহ সকল মৌলিক ইবাদত সহীহ হওয়ার জন্য নিয়ত করা ফরয বা শর্ত। মুবাহ (বৈধ) দৈনন্দিন কাজও সৎ নিয়তের মাধ্যমে ইবাদতে পরিণত হয়।',
    bulletPoints: [
      'ইবাদত ও অভ্যাসের মাঝে পার্থক্য নির্ণয়কারী মূল মানদণ্ড হলো নিয়ত (তামীযুল ইবাদাতি আনিল আদাত)।',
      'নিয়তের প্রকৃত স্থান হলো অন্তর (কলব); মুখে উচ্চারণ করা শর্ত নয়।',
      'ইখলাস তথা একমাত্র আল্লাহর সন্তুষ্টি অর্জন ব্যতীত কোনো আমল কবুল হয় না।',
    ],
    updatedAt: '2 days ago',
    isDemoData: true,
  },
  {
    id: 'res-buk-1-rawi',
    masterHadithId: 'MH-BUK-0001',
    resourceTypeId: 'rawi-profile',
    status: 'generated',
    selected: false,
    provenance: 'ai_generated',
    summary: 'Biographical evaluation (Al-Jarh wa al-Ta’dil) of the chain from Umar (RA) to al-Humaydi.',
    arabicHighlights:
      'الْحُمَيْدِيُّ ← سُفْيَانُ بْنُ عُيَيْنَةَ ← يَحْيَى بْنُ سَعِيدٍ الأَنْصَارِيُّ ← مُحَمَّدُ بْنُ إِبْرَاهِيمَ التَّيْمِيُّ ← عَلْقَمَةُ بْنُ وَقَّاصٍ ← عُمَرُ بْنُ الْخَطَّابِ (رضي الله عنه)',
    banglaContent:
      'হাদিসটি সাহাবী উমর ইবনুল খাত্তাব (রা.) থেকে একক সূত্রে বর্ণিত হয়ে পরবর্তীতে ইয়াহইয়া ইবনু সাঈদ আল-আনসারী (রহ.)-এর মাধ্যমে দুই শতাধিক রাবির নিকট বিস্তৃত ও প্রসিদ্ধি লাভ করে।',
    bulletPoints: [
      'উমর ইবনুল খাত্তাব (রা.): ইসলামের দ্বিতীয় খলীফা, ওফাত ২৩ হিজরী; মোট ৫৩৭টি হাদিস বর্ণনা করেছেন।',
      'আলকামা ইবনু ওয়াক্কাস আল-লাইসী (রহ.): মদীনার নির্ভরযোগ্য প্রবীণ তাবিঈ, ছিকাহ (বিশ্বস্ত)।',
      'ইয়াহইয়া ইবনু সাঈদ আল-আনসারী (রহ.): মদীনার কাযী ও ইমাম, ওফাত ১৪৩ হিজরী; ছিকাহ সাবত।',
    ],
    updatedAt: 'Yesterday',
    isDemoData: true,
  },
  {
    id: 'res-buk-1-vocab',
    masterHadithId: 'MH-BUK-0001',
    resourceTypeId: 'vocabulary',
    status: 'selected',
    selected: true,
    provenance: 'demo_sample',
    summary: 'Morphological breakdown (Sarf & Nahw) of pivotal Arabic lexical items in Hadith #1.',
    arabicHighlights: 'إِنَّمَا (أداة حصر) • النِّيَّاتِ (ن و ي) • امْرِئٍ (م ر أ) • هِجْرَتُهُ (هـ ج ر)',
    banglaContent:
      'আরবী ব্যাকরণের আলোকে এই হাদিসের শব্দচয়ন অত্যন্ত সংক্ষিপ্ত অথচ গভীর অর্থবহ (জাওয়ামিউল কালিম)। প্রতিটি শব্দের মূল ধাতু ও রূপমূল নিচে বিশ্লেষণ করা হলো।',
    bulletPoints: [
      'إِنَّمَا (ইন্নামা): আদাতু হাসর বা সীমাবদ্ধতাসূচক অব্যয়—অর্থাৎ আমল কেবল নিয়তের সাথেই সম্পৃক্ত।',
      'النِّيَّاتِ (আন-নিয়্যাত): একবচন نِيَّةٌ, মূল ধাতু ن-و-ي; অর্থ—সংকল্প, উদ্দেশ্য বা অভিপ্রায়।',
      'يُصِيبُهَا (ইউসীবুহা): বাব ইফআল (أَصَابَ - يُصِيبُ), মূল ধাতু ص-و-ب; অর্থ—অর্জন করা বা লাভ করা।',
    ],
    updatedAt: '2 days ago',
    isDemoData: true,
  },
  {
    id: 'res-buk-1-grading',
    masterHadithId: 'MH-BUK-0001',
    resourceTypeId: 'hadith-grading',
    status: 'approved',
    selected: false,
    provenance: 'reviewer_approved',
    reviewerName: 'Dr. Tariq Mahmud',
    summary: 'Unanimously agreed upon Sahih (Muttafaqun Alayh) across Bukhari, Muslim, and all Sunan collections.',
    arabicHighlights: 'حَدِيثٌ صَحِيحٌ مُتَّفَقٌ عَلَيْهِ • غَرِيبٌ فِي أَوَّلِهِ مَشْهُورٌ فِي آخِرِهِ',
    banglaContent:
      'মুহাদ্দিসীনের সর্বসম্মতিক্রমে এটি সহীহ পর্যায়ের সর্বোচ্চ স্তরের (মুত্তাফাকুন আলাইহ) হাদিস। এর সনদ সম্পূর্ণ মুত্তাসিল (অবিচ্ছিন্ন) এবং প্রত্যেক রাবি আদল ও যবতের সর্বোচ্চ মানদণ্ডে উত্তীর্ণ।',
    bulletPoints: [
      'সহীহ আল-বুখারী: হাদিস নং ১, ৫৪, ২৫২৯, ৩৮৯৮, ৫০৭০, ৬৬৮৯, ৬৯৫৩।',
      'সহীহ মুসলিম: হাদিস নং ১৯০৭ (কিতাবুল ইমারাহ)।',
      'সুনান আবু দাউদ (#২২০১), তিরমিযী (#১৬৪৭), নাসাঈ (#৭৫), ইবনু মাজাহ (#৪২২৭)।',
    ],
    updatedAt: '2 days ago',
    isDemoData: true,
  },
  {
    id: 'res-buk-1-views',
    masterHadithId: 'MH-BUK-0001',
    resourceTypeId: 'scholarly-views',
    status: 'selected',
    selected: true,
    provenance: 'demo_sample',
    summary: 'Comparative perspectives on whether Niyyah is required in Wudu (Hanafi vs. Shafi’i/Maliki/Hanbali).',
    arabicHighlights: 'الْوُضُوءُ وَسِيلَةٌ أَمْ مَقْصُودٌ؟ — مَذْهَبُ الْحَنَفِيَّةِ وَالْجُمْهُورِ',
    banglaContent:
      'নামায ও রোযার ক্ষেত্রে নিয়ত ফরয হওয়ার ব্যাপারে সকল ইমাম একমত। তবে ওযুর শুরুতে নিয়ত করা ফরয না সুন্নাত—এই বিষয়ে ফিকহী মাযহাবসমূহের মধ্যে দালিলিক মতপার্থক্য রয়েছে।',
    bulletPoints: [
      'জুমহুর (মালেকী, শাফেয়ী ও হাম্বলী): ওযু একটি স্বতন্ত্র ইবাদত; তাই ওযুতে নিয়ত ফরয।',
      'হানাফী মাযহাব: ওযু হলো সালাতের পূর্বশর্ত বা মাধ্যম (পবিত্রতা); তাই ওযুতে নিয়ত করা সুন্নাতে মুয়াক্কাদাহ।',
      'উমর (রা.) ও ইমাম আহমদ (রহ.) থেকে বর্ণিত: এটি ইসলামের এক-তৃতীয়াংশ ইলমের অন্তর্ভুক্ত।',
    ],
    updatedAt: '2 days ago',
    isDemoData: true,
  },
  {
    id: 'res-buk-1-qa',
    masterHadithId: 'MH-BUK-0001',
    resourceTypeId: 'qa-bank',
    status: 'needs_review',
    selected: false,
    provenance: 'ai_generated',
    summary: 'Classroom seminar Q&A pairs for intermediate and advanced Hadith students.',
    arabicHighlights: 'سُؤَالٌ وَجَوَابٌ فِي فَهْمِ حَدِيثِ النِّيَّةِ',
    banglaContent:
      'শ্রেণিকক্ষ ও দারসে হাদিসের শিক্ষার্থীদের অনুশীলনের জন্য প্রস্তুতকৃত নির্বাচিত প্রশ্নোত্তর ব্যাংক (রিভিউ অপেক্ষমাণ)।',
    bulletPoints: [
      'প্রশ্ন ১: ইমাম বুখারী (রহ.) কেন তাঁর গ্রন্থটি নিয়তের হাদিস দিয়ে শুরু করেছেন? — উত্তর: ইলম অর্জন ও হাদিস সংকলনে ইখলাসের গুরুত্ব স্মরণ করিয়ে দেওয়ার জন্য।',
      'প্রশ্ন ২: হাদিসের শেষাংশে "আল্লাহ ও তাঁর রাসূলের দিকে হিজরত" কেন পুনরাবৃত্তি হয়েছে? — উত্তর: পার্থিব লক্ষ্যকে তুচ্ছ ও নগণ্য বোঝানোর অলংকারিক প্রয়োগ।',
    ],
    qaItems: [
      {
        id: 'qa-demo-1',
        level: 'intermediate',
        questionArabic: 'لِمَاذَا افْتَتَحَ الْإِمَامُ الْبُخَارِيُّ كِتَابَهُ بِحَدِيثِ النِّيَّةِ؟',
        questionBangla: 'ইমাম বুখারী (রহ.) কেন তাঁর গ্রন্থটি নিয়তের হাদিস দিয়ে শুরু করেছেন?',
        answerBangla:
          'ইলম অর্জন, হাদিস সংকলন ও প্রতিটি ইবাদতে ইখলাস তথা আল্লাহর সন্তুষ্টি অর্জনের মৌলিক গুরুত্ব স্মরণ করিয়ে দেওয়ার জন্য (ফাতহুল বারী, ১/১০)।',
        sourceRef: 'Fath al-Bari, Vol. 1, p. 10',
      },
      {
        id: 'qa-demo-2',
        level: 'advanced',
        questionBangla: 'হাদিসের শেষাংশে "আল্লাহ ও তাঁর রাসূলের দিকে হিজরত" বাক্যাংশটি দুবার বলার কারণ কী?',
        answerBangla:
          'সৎ ও মহৎ উদ্দেশ্যের মর্যাদা সমুন্নত করা এবং বিপরীতে দুনিয়াবী সংকীর্ণ লক্ষ্যকে অনাগ্রহজনক বোঝানোর অলংকারিক প্রয়োগ (ফাতহুল বারী, ১/১৫)।',
        sourceRef: 'Sahih al-Bukhari #1 · Sharh Ibn Hajar',
      },
    ],
    updatedAt: '1 day ago',
    isDemoData: true,
  },
  {
    id: 'res-buk-1-mcq',
    masterHadithId: 'MH-BUK-0001',
    resourceTypeId: 'mcq-bank',
    status: 'selected',
    selected: true,
    provenance: 'demo_sample',
    summary: 'Interactive multiple-choice assessment items covering Isnad, Arabic morphology, and Fiqh.',
    arabicHighlights: 'تَقْيِيمٌ تَفَاعُلِيٌّ لِفَهْمِ الْمَتْنِ وَالسَّنَدِ',
    banglaContent: 'আত্মপরীক্ষা ও মূল্যায়নের জন্য ব্যাখ্যাসহ বহুনির্বাচনী প্রশ্নাবলী।',
    bulletPoints: ['মূল রাবি, হাদিসের অবস্থান ও ফিকহী প্রয়োগ যাচাইয়ের জন্য ৩টি প্রশ্ন অন্তর্ভুক্ত।'],
    quizItems: [
      {
        id: 'mcq-1',
        question: 'সহীহ বুখারীর প্রথম হাদিসটি কোন সাহাবী থেকে বর্ণিত হয়েছে?',
        options: [
          'আবু হুরায়রা (রা.)',
          'উমর ইবনুল খাত্তাব (রা.)',
          'আবদুল্লাহ ইবনু মাসউদ (রা.)',
          'আনাস ইবনু মালিক (রা.)',
        ],
        correctIndex: 1,
        explanation: 'আমীরুল মুমিনীন আবু হাফস উমর ইবনুল খাত্তাব (রা.) মিম্বরে দাঁড়িয়ে এই হাদিসটি বর্ণনা করেছিলেন।',
      },
      {
        id: 'mcq-2',
        question: 'হাদিসে ব্যবহৃত «إِنَّمَا» শব্দটি আরবী ব্যাকরণে কী নির্দেশ করে?',
        options: ['প্রশ্নবোধক অব্যয়', 'সীমাবদ্ধতাসূচক অব্যয় (হাসর)', 'শপথের অব্যয়', 'সম্ভাষণ সূচক অব্যয়'],
        correctIndex: 1,
        explanation: 'ইন্নামা (إِنَّمَا) হলো আদাতু হাসর, যা কোনো বিধানকে নির্দিষ্ট বিষয়ের মধ্যে সীমাবদ্ধ করে।',
      },
    ],
    updatedAt: '2 days ago',
    isDemoData: true,
  },
  {
    id: 'res-buk-1-flashcards',
    masterHadithId: 'MH-BUK-0001',
    resourceTypeId: 'flashcards',
    status: 'selected',
    selected: true,
    provenance: 'demo_sample',
    summary: 'Spaced-repetition memorization cards pairing Arabic phrases with Bangla scholarly meanings.',
    arabicHighlights: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    banglaContent: 'মুখস্থ অনুশীলন ও দীর্ঘমেয়াদী স্মরণশক্তি বৃদ্ধির জন্য দ্বিভাষিক ফ্ল্যাশকার্ড সেট।',
    bulletPoints: ['Revision Workspace-এ সরাসরি অনুশীলনের জন্য প্রস্তুত।'],
    flashcardItems: [
      {
        id: 'fc-1',
        front: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
        back: 'নিশ্চয়ই সমস্ত আমল নিয়তের ওপর নির্ভরশীল, এবং প্রত্যেক ব্যক্তি তা-ই পাবে যা সে নিয়ত করবে।',
        reference: 'Sahih al-Bukhari #1 · Matn Clause 1',
        mastered: true,
      },
      {
        id: 'fc-2',
        front: 'فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ',
        back: 'যার হিজরত হবে দুনিয়া লাভের উদ্দেশ্যে কিংবা কোনো নারীকে বিবাহ করার জন্য, তবে তার হিজরত সেদিকেই গণ্য হবে যেদিকে সে হিজরত করেছে।',
        reference: 'Sahih al-Bukhari #1 · Matn Clause 2',
        mastered: false,
      },
    ],
    updatedAt: '3 days ago',
    isDemoData: true,
  },
  {
    id: 'res-buk-1-visual',
    masterHadithId: 'MH-BUK-0001',
    resourceTypeId: 'visual-note',
    status: 'not_generated',
    selected: false,
    provenance: 'demo_sample',
    summary: '',
    arabicHighlights: '',
    banglaContent: '',
    bulletPoints: [],
    updatedAt: 'Not generated yet',
    isDemoData: true,
  },
  {
    id: 'res-buk-1-audio',
    masterHadithId: 'MH-BUK-0001',
    resourceTypeId: 'audio-revision',
    status: 'selected',
    selected: true,
    provenance: 'demo_sample',
    summary: 'Bilingual audio revision script ready for Arabic & Bangla voice playback.',
    arabicHighlights:
      'عَنْ عُمَرَ بْنِ الْخَطَّابِ رَضِيَ اللَّهُ عَنْهُ قَالَ: سَمِعْتُ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ يَقُولُ: إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى.',
    banglaContent:
      'প্রিয় শিক্ষার্থী, আজকের শ্রবণভিত্তিক পুনরাবৃত্তিতে আমরা সহীহ বুখারীর প্রথম হাদিস নিয়ে আলোচনা করছি। আসুন আমরা আমাদের প্রতিটি ইবাদত ও জ্ঞানচর্চার পূর্বে নিয়তকে একমাত্র আল্লাহর জন্য খাঁটি করে নিই।',
    bulletPoints: [
      'আরবী মূল পাঠ স্পষ্ট তাজবীদসহ শ্রবণ ও পুনরাবৃত্তির জন্য প্রস্তুত।',
      'বাংলা সংক্ষিপ্ত ব্যাখ্যা ও দৈনন্দিন আমলের শিক্ষণীয় সারসংক্ষেপ।',
    ],
    updatedAt: '2 days ago',
    isDemoData: true,
  },
];

export function buildEmptyResourcesForHadith(masterHadithId: string): GeneratedResource[] {
  return RESOURCE_CATALOGUE.map((meta) => ({
    id: `res-${masterHadithId}-${meta.id}`,
    masterHadithId,
    resourceTypeId: meta.id,
    status: 'not_generated',
    selected: false,
    provenance: 'ai_generated',
    summary: '',
    arabicHighlights: '',
    banglaContent: '',
    bulletPoints: [],
    updatedAt: 'Not generated yet',
    isDemoData: false,
  }));
}

export const DEMO_LEARNING_PACKS: LearningPack[] = [
  {
    id: 'pack-intentions',
    masterHadithId: 'MH-BUK-0001',
    title: 'Hadith on Intentions',
    banglaTitle: 'নিয়তের বিশুদ্ধতা',
    arabicExcerpt:
      'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ',
    generatedCount: 8,
    totalCount: 10,
    featured: true,
    lastStudied: '2 hours ago',
    isDemoData: true,
  },
  {
    id: 'pack-revelation',
    masterHadithId: 'MH-BUK-0002',
    title: 'Modes of Divine Revelation',
    banglaTitle: 'ওহী আগমনের অবস্থা',
    arabicExcerpt:
      'أَحْيَانًا يَأْتِينِي مِثْلَ صَلْصَلَةِ الْجَرَسِ وَهُوَ أَشَدُّهُ عَلَيَّ فَيُفْصَمُ عَنِّي وَقَدْ وَعَيْتُ عَنْهُ مَا قَالَ',
    generatedCount: 2,
    totalCount: 10,
    featured: false,
    lastStudied: 'Yesterday',
    isDemoData: true,
  },
  {
    id: 'pack-pillars',
    masterHadithId: 'MH-TIR-2616',
    title: 'Foundation of Faith & Knowledge',
    banglaTitle: 'ঈমান ও ইলমের স্তম্ভ',
    arabicExcerpt:
      'رَأْسُ الأَمْرِ الإِسْلَامُ، وَعَمُودُهُ الصَّلَاةُ، وَذِرْوَةُ سَنَامِهِ الْجِهَادُ',
    generatedCount: 1,
    totalCount: 10,
    featured: false,
    lastStudied: '3 days ago',
    isDemoData: true,
  },
];

export const DEMO_ACTIVITIES: ActivityItem[] = [
  {
    id: 'act-1',
    icon: 'upload_file',
    tone: 'primary',
    title: 'Uploaded document',
    detail: 'Fath al-Bari Vol. 1.pdf',
    timestamp: '2 hours ago',
  },
  {
    id: 'act-2',
    icon: 'edit_document',
    tone: 'secondary',
    title: 'Created Master Hadith',
    detail: 'Sahih al-Bukhari #1 — Intentions',
    timestamp: 'Yesterday',
  },
  {
    id: 'act-3',
    icon: 'auto_awesome',
    tone: 'tertiary',
    title: 'Generated Fiqh Note',
    detail: 'Bangla commentary & legal rulings',
    timestamp: '2 days ago',
  },
  {
    id: 'act-4',
    icon: 'verified',
    tone: 'neutral',
    title: 'Verified grading citation',
    detail: 'Sahih al-Bukhari #1 • Dar Tawq al-Najah',
    timestamp: '3 days ago',
  },
];

export const DEMO_INSTITUTION_TASKS: InstitutionTask[] = [
  {
    id: 'inst-1',
    hadithCode: 'MH-BUK-0001',
    title: "Kitab Bad' al-Wahy — Hadith #1 Bilingual Verification",
    assignee: 'Ustadh Tariq Mahmud',
    role: 'Senior Hadith Editor',
    status: 'Verified',
    dueLabel: 'Completed',
  },
  {
    id: 'inst-2',
    hadithCode: 'MH-BUK-0002',
    title: 'Q&A Bank Classroom Packet (10 Questions)',
    assignee: 'Ustadha Fatema Begum',
    role: 'Curriculum Fellow',
    status: 'In Review',
    dueLabel: 'Due Tomorrow',
  },
  {
    id: 'inst-3',
    hadithCode: 'MH-TIR-2616',
    title: "Jami' at-Tirmidhi #2616 Sanad Cross-Reference",
    assignee: 'Dr. Abdullah al-Mamun',
    role: 'Isnad Specialist',
    status: 'Assigned',
    dueLabel: 'Due in 3 days',
  },
];

export const INITIAL_SETTINGS: StudioSettings = {
  scholarName: 'Ustadh Tariq',
  institutionName: 'Darul Hikmah Hadith Research Circle',
  defaultArabicSize: 24,
  defaultBanglaSize: 18,
  banglaStandard: 'Islamic Foundation Bangladesh',
  preserveTashkeel: true,
  dailyGoalCards: 20,
  defaultGenerationLanguage: 'ar-bn',
};
