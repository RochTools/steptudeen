import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle, Bell, CalendarDays, ChevronDown, Compass,
  MapPin, MapPinned, Menu, Search, SlidersHorizontal, Sunrise, User, X, BookOpen, ScrollText, ArrowRight, CircleDot, Heart, LayoutDashboard, Landmark, Download, Sparkles, GraduationCap,
} from 'lucide-react';
import { Mosque } from '../types';
import CelestialHeaderScene from './CelestialHeaderScene';
import { InboxItem, readInbox, markInboxRead } from '../utils/notifications';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { isNative } from '../utils/native';
import { APK_OPEN_OR_DOWNLOAD_URL } from '../config/app';
import type { LocationFailure } from '../utils/location';

/* ═══════════════════════════ Types ═══════════════════════════ */

interface HomeViewProps {
  onNavigate: (view: string) => void;
  prayerTimes: { [key: string]: string };
  currentPrayer: string;
  todayDate: string;
  nearbyMosques: Mosque[];
  savedMosqueIds?: string[];
  onOpenMosque: (mosque: Mosque) => void;
  userCoords: { latitude: number; longitude: number } | null;
  requestLocation: () => void;
  /** لوکیشن نہ ملی ہو تو وجہ (آخری معلوم مقام استعمال ہو رہا ہو سکتا ہے) */
  locationIssue?: LocationFailure | null;
  isAuthenticated: boolean;
  isUserAuthenticated: boolean;
  userAuthName: string;
  authName: string;
  isLoading?: boolean;
}

interface DailyText { ar: string; ur: string; ref: string }

interface SearchResult {
  title: string;
  subtitle?: string;
  type: string;
  action: () => void;
}

interface SurahTarget { surah: number; ayah?: number }

/* ═══════════════════════════ Constants ═══════════════════════════ */

// قرآن کا ڈیٹا ایپ کے اندر public/quran میں ہے؛ CDN صرف ہنگامی متبادل
const QURAN_LOCAL = '/quran/';
const QURAN_CDN = 'https://cdn.jsdelivr.net/gh/RochTools/quran-api@main/Quran/';
const QURAN_SEARCH_TARGET_KEY = 'steptudeen_app_quran_search_target';
const QURAN_LANGUAGE_KEY = 'steptudeen_app_quran_language';
const HADITH_HOME_TARGET_KEY = 'steptudeen_app_hadith_book_target';

const CARD_SHADOW = 'shadow-[0_12px_28px_rgba(0,0,0,0.06),0_3px_6px_rgba(0,0,0,0.04)]';
const DEFAULT_LOCATION_NAME = 'Current location';
const CURRENT_PRAYER_WINDOW_MINS = 30;

const SECTIONS = [
  { title: 'Quran', subtitle: '114 Surahs', nav: 'quran' },
  { title: 'Hadith', subtitle: 'Authentic Hadith collections', nav: 'hadith' },
  { title: 'Prayer Guide', subtitle: 'Learn how to pray', nav: 'namaz' },
  { title: 'Duas', subtitle: 'Daily supplications', nav: 'duas' },
  { title: 'Tasbih Counter', subtitle: 'Daily dhikr', nav: 'tasbih' },
  { title: 'Qibla Direction', subtitle: 'Find the Qibla', nav: 'qibla' },
  { title: '99 Names of Allah', subtitle: 'Asma ul Husna', nav: 'names99' },
  { title: 'Noorani Qaida', subtitle: 'Learn to read the Quran', nav: 'noorani' },
  { title: 'Nearby Mosques', subtitle: 'Jumu’ah timings', nav: 'mosques' },
];

const SURAH_MAP: Record<string, number> = {
  // Urdu
  'فاتحہ': 1, 'بقرہ': 2, 'آل عمران': 3, 'نساء': 4, 'مائدہ': 5,
  'انعام': 6, 'اعراف': 7, 'انفال': 8, 'توبہ': 9, 'یونس': 10,
  'ہود': 11, 'یوسف': 12, 'رعد': 13, 'ابراہیم': 14, 'حجر': 15,
  'نحل': 16, 'اسراء': 17, 'کہف': 18, 'مریم': 19, 'طہ': 20,
  'انبیاء': 21, 'حج': 22, 'مومنون': 23, 'نور': 24, 'فرقان': 25,
  'شعراء': 26, 'نمل': 27, 'قصص': 28, 'عنکبوت': 29, 'روم': 30,
  'لقمان': 31, 'سجدہ': 32, 'احزاب': 33, 'سبا': 34, 'فاطر': 35,
  'یاسین': 36, 'یٰسین': 36, 'صافات': 37, 'ص': 38, 'زمر': 39,
  'غافر': 40, 'فصلت': 41, 'شوریٰ': 42, 'زخرف': 43, 'دخان': 44,
  'جاثیہ': 45, 'احقاف': 46, 'محمد': 47, 'فتح': 48, 'حجرات': 49,
  'ق': 50, 'ذاریات': 51, 'طور': 52, 'نجم': 53, 'قمر': 54,
  'رحمن': 55, 'واقعہ': 56, 'حدید': 57, 'مجادلہ': 58,
  'حشر': 59, 'ممتحنہ': 60, 'صف': 61, 'جمعہ': 62, 'منافقون': 63,
  'تغابن': 64, 'طلاق': 65, 'تحریم': 66, 'ملک': 67, 'قلم': 68,
  'حاقہ': 69, 'معارج': 70, 'نوح': 71, 'جن': 72, 'مزمل': 73,
  'مدثر': 74, 'قیامہ': 75, 'انسان': 76, 'مرسلات': 77, 'نبا': 78,
  'نازعات': 79, 'عبس': 80, 'تکویر': 81, 'انفطار': 82, 'مطففین': 83,
  'انشقاق': 84, 'بروج': 85, 'طارق': 86, 'اعلیٰ': 87, 'غاشیہ': 88,
  'فجر': 89, 'بلد': 90, 'شمس': 91, 'لیل': 92, 'ضحیٰ': 93,
  'شرح': 94, 'انشراح': 94, 'تین': 95, 'علق': 96, 'قدر': 97,
  'بینہ': 98, 'زلزلہ': 99, 'عادیات': 100, 'قارعہ': 101, 'تکاثر': 102,
  'عصر': 103, 'ہمزہ': 104, 'فیل': 105, 'قریش': 106, 'ماعون': 107,
  'کوثر': 108, 'کافرون': 109, 'نصر': 110, 'مسد': 111, 'لہب': 111,
  'اخلاص': 112, 'فلق': 113, 'ناس': 114,
  // English
  'fatiha': 1, 'baqarah': 2, 'al-baqarah': 2, 'imran': 3, 'nisa': 4,
  'maidah': 5, 'anam': 6, 'araf': 7, 'anfal': 8, 'tawbah': 9,
  'yunus': 10, 'hud': 11, 'yusuf': 12, 'rad': 13, 'ibrahim': 14,
  'hijr': 15, 'nahl': 16, 'isra': 17, 'kahf': 18, 'maryam': 19,
  'taha': 20, 'anbiya': 21, 'hajj': 22, 'muminun': 23, 'nur': 24,
  'furqan': 25, 'shuara': 26, 'naml': 27, 'qasas': 28, 'ankabut': 29,
  'rum': 30, 'luqman': 31, 'sajdah': 32, 'ahzab': 33, 'saba': 34,
  'fatir': 35, 'yaseen': 36, 'yasin': 36, 'saffat': 37, 'zumar': 39,
  'ghafir': 40, 'fussilat': 41, 'shura': 42, 'zukhruf': 43, 'dukhan': 44,
  'jathiyah': 45, 'ahqaf': 46, 'muhammad': 47, 'fath': 48, 'hujurat': 49,
  'dhariyat': 51, 'tur': 52, 'najm': 53, 'qamar': 54,
  'rahman': 55, 'waqiah': 56, 'hadid': 57, 'mujadila': 58,
  'hashr': 59, 'mumtahina': 60, 'saff': 61, 'jumuah': 62, 'munafiqun': 63,
  'taghabun': 64, 'talaq': 65, 'tahrim': 66, 'mulk': 67, 'qalam': 68,
  'haqqah': 69, 'maarij': 70, 'nuh': 71, 'jinn': 72, 'muzzammil': 73,
  'muddaththir': 74, 'qiyamah': 75, 'insan': 76, 'mursalat': 77,
  'naba': 78, 'naziat': 79, 'abasa': 80, 'takwir': 81, 'infitar': 82,
  'mutaffifin': 83, 'inshiqaq': 84, 'buruj': 85, 'tariq': 86,
  'ala': 87, 'ghashiyah': 88, 'fajr': 89, 'balad': 90, 'shams': 91,
  'layl': 92, 'duha': 93, 'sharh': 94, 'tin': 95, 'alaq': 96,
  'qadr': 97, 'bayyinah': 98, 'zalzalah': 99, 'adiyat': 100,
  'qariah': 101, 'takathur': 102, 'asr': 103, 'humazah': 104,
  'fil': 105, 'quraysh': 106, 'maun': 107, 'kawthar': 108,
  'kafirun': 109, 'nasr': 110, 'masad': 111, 'ikhlas': 112,
  'falaq': 113, 'nas': 114,
  // Arabic
  'الفاتحة': 1, 'البقرة': 2, 'النساء': 4, 'المائدة': 5, 'يس': 36,
  'الواقعة': 56, 'الملك': 67, 'الإخلاص': 112,
};

// Longest alias first, so short keys never win over longer, more specific ones.
const SURAH_ALIASES = Object.entries(SURAH_MAP)
  .map(([alias, number]) => [alias.toLowerCase(), number] as const)
  .sort((a, b) => b[0].length - a[0].length);

const FAMOUS_AYAHS = [
  { s: 2, a: 255 }, { s: 2, a: 286 }, { s: 3, a: 185 }, { s: 2, a: 152 },
  { s: 13, a: 28 }, { s: 2, a: 153 }, { s: 65, a: 3 }, { s: 94, a: 5 },
  { s: 2, a: 201 }, { s: 3, a: 8 }, { s: 39, a: 53 }, { s: 55, a: 13 }, { s: 50, a: 16 },
];

const FALLBACK_AYAH: DailyText = {
  ar: 'وَمَا تَوْفِيقِي إِلَّا بِاللَّهِ ۚ عَلَيْهِ تَوَكَّلْتُ وَإِلَيْهِ أُنِيبُ',
  ur: 'اور میری توفیق صرف اللہ کی طرف سے ہے، اسی پر میں نے بھروسہ کیا اور اسی کی طرف رجوع کرتا ہوں۔',
  ref: 'Surah Hud · Ayah 88',
};

const DAILY_HADITHS: DailyText[] = [
  { ar: 'إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ', ur: 'اعمال کا دارومدار نیتوں پر ہے۔', ref: 'Sahih Bukhari · Hadith 1' },
  { ar: 'الْمُسْلِمُ مَنْ سَلِمَ الْمُسْلِمُونَ مِنْ لِسَانِهِ وَيَدِهِ', ur: 'مسلمان وہ ہے جس کی زبان اور ہاتھ سے دوسرے مسلمان محفوظ رہیں۔', ref: 'Sahih Bukhari · Hadith 10' },
  { ar: 'لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لِأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ', ur: 'تم میں سے کوئی اس وقت تک مومن نہیں ہو سکتا جب تک اپنے بھائی کے لیے وہ نہ چاہے جو اپنے لیے چاہتا ہے۔', ref: 'Sahih Bukhari · Hadith 13' },
  { ar: 'مَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الْآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ', ur: 'جو اللہ اور آخرت کے دن پر ایمان رکھتا ہو وہ اچھی بات کہے یا خاموش رہے۔', ref: 'Sahih Bukhari · Hadith 6018' },
  { ar: 'الدِّينُ النَّصِيحَةُ', ur: 'دین خیرخواہی کا نام ہے۔', ref: 'Sahih Muslim · Hadith 55' },
  { ar: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ', ur: 'تم میں سے بہترین وہ ہے جو قرآن سیکھے اور سکھائے۔', ref: 'Sahih Bukhari · Hadith 5027' },
  { ar: 'اتَّقِ اللَّهَ حَيْثُمَا كُنْتَ وَأَتْبِعِ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا', ur: 'جہاں بھی ہو اللہ سے ڈرو، اور برائی کے بعد نیکی کرو وہ اسے مٹا دے گی۔', ref: 'Sunan Tirmidhi · Hadith 1987' },
  { ar: 'الطَّهُورُ شَطْرُ الْإِيمَانِ', ur: 'پاکیزگی نصف ایمان ہے۔', ref: 'Sahih Muslim · Hadith 223' },
  { ar: 'أَحَبُّ الْأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ', ur: 'اللہ کو سب سے محبوب عمل وہ ہے جو ہمیشہ کیا جائے، چاہے تھوڑا ہی ہو۔', ref: 'Sahih Bukhari · Hadith 6465' },
  { ar: 'مَنْ صَامَ رَمَضَانَ إِيمَانًا وَاحْتِسَابًا غُفِرَ لَهُ مَا تَقَدَّمَ مِنْ ذَنْبِهِ', ur: 'جس نے ایمان اور ثواب کی نیت سے رمضان کے روزے رکھے اس کے پچھلے گناہ معاف کر دیے گئے۔', ref: 'Sahih Bukhari · Hadith 38' },
  { ar: 'بُنِيَ الْإِسْلَامُ عَلَى خَمْسٍ', ur: 'اسلام پانچ چیزوں پر قائم ہے: توحید، نماز، زکوٰۃ، حج اور روزہ۔', ref: 'Sahih Bukhari · Hadith 8' },
  { ar: 'خَيْرُ النَّاسِ أَنْفَعُهُمْ لِلنَّاسِ', ur: 'لوگوں میں سب سے بہتر وہ ہے جو لوگوں کے لیے سب سے زیادہ نفع بخش ہو۔', ref: "Al-Mu'jam al-Awsat · Hadith 5787" },
  { ar: 'إِنَّ اللَّهَ رَفِيقٌ يُحِبُّ الرِّفْقَ', ur: 'بے شک اللہ نرم مزاج ہے اور نرمی کو پسند کرتا ہے۔', ref: 'Sahih Bukhari · Hadith 6927' },
  { ar: 'مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ طَرِيقًا إِلَى الْجَنَّةِ', ur: 'جو علم کی تلاش میں کوئی راستہ اختیار کرے اللہ اس کے لیے جنت کا راستہ آسان کر دیتا ہے۔', ref: 'Sahih Muslim · Hadith 2699' },
  { ar: 'اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا', ur: 'اے اللہ! کوئی چیز آسان نہیں مگر جسے تو آسان بنا دے۔', ref: 'Ibn Hibban · Hadith 974' },
  { ar: 'أَفْضَلُ الصَّلَاةِ بَعْدَ الْفَرِيضَةِ صَلَاةُ اللَّيْلِ', ur: 'فرض نماز کے بعد سب سے افضل نماز رات کی نماز (تہجد) ہے۔', ref: 'Sahih Muslim · Hadith 1163' },
  { ar: 'الْمُؤْمِنُ الْقَوِيُّ خَيْرٌ وَأَحَبُّ إِلَى اللَّهِ مِنَ الْمُؤْمِنِ الضَّعِيفِ', ur: 'طاقتور مومن کمزور مومن سے بہتر اور اللہ کو زیادہ محبوب ہے۔', ref: 'Sahih Muslim · Hadith 2664' },
  { ar: 'كُلُّ مَعْرُوفٍ صَدَقَةٌ', ur: 'ہر نیکی صدقہ ہے۔', ref: 'Sahih Bukhari · Hadith 6021' },
  { ar: 'إِنَّ مِنْ أَكْمَلِ الْمُؤْمِنِينَ إِيمَانًا أَحْسَنُهُمْ خُلُقًا', ur: 'ایمان میں سب سے کامل مومن وہ ہے جس کے اخلاق سب سے اچھے ہوں۔', ref: 'Sunan Tirmidhi · Hadith 1162' },
  { ar: 'مَنْ لَا يَشْكُرُ النَّاسَ لَا يَشْكُرُ اللَّهَ', ur: 'جو لوگوں کا شکریہ ادا نہیں کرتا وہ اللہ کا بھی شکر ادا نہیں کرتا۔', ref: 'Sunan Tirmidhi · Hadith 1954' },
];

/* ═══════════════════════════ Home cards ═══════════════════════════ */

interface HomeCardConfig {
  theme: string;
  urdu: string;
  label: string;
  /** Short description shown under the title. */
  desc: string;
  /** Faint decorative silhouette in the card corner. */
  decor: 'lotus' | 'mosque' | 'beads' | 'compass' | 'dome';
  /** Either a top-level view to open, or a Hadith book to open inside the Hadith view. */
  nav?: string;
  hadithBook?: string;
  /** Hadith count shown on book cards. */
  count?: number;
}

const HOME_CARDS: HomeCardConfig[] = [
  { theme: 'green',  urdu: 'القرآن الکریم',   label: 'Quran',            desc: 'Read, listen and explore the Quran.', decor: 'lotus',   nav: 'quran' },
  { theme: 'purple', urdu: 'نماز کا طریقہ',   label: 'Prayer Guide',     desc: 'Learn how to pray, step by step.',     decor: 'mosque',  nav: 'namaz' },
  { theme: 'pink',   urdu: 'مسنون دعائیں',    label: 'Duas',             desc: 'Daily duas for a better life.',       decor: 'lotus',   nav: 'duas' },
  { theme: 'amber',  urdu: 'تسبیح کاؤنٹر',   label: 'Tasbih',           desc: 'Remember Allah with every breath.',   decor: 'beads',   nav: 'tasbih' },
  { theme: 'blue',   urdu: 'قبلہ رخ سمت',     label: 'Qibla',            desc: 'Find the right direction.',           decor: 'compass', nav: 'qibla' },
  { theme: 'amber',  urdu: 'اللہ کے 99 نام',  label: '99 Names of Allah', desc: 'Asma ul Husna with meanings.',        decor: 'dome',    nav: 'names99' },
  { theme: 'green',  urdu: 'نورانی قاعدہ',    label: 'Noorani Qaida',    desc: 'Learn to read the Quran.',            decor: 'lotus',   nav: 'noorani' },
  { theme: 'white',  urdu: 'میرا ڈش بورڈ',    label: 'My Dashboard',     desc: 'Your personal Islamic space.',        decor: 'dome',    nav: 'user-dashboard' },
  { theme: 'coral',  urdu: 'صحیح بخاری',      label: 'Sahih Bukhari',    desc: 'صحیح بخاری',      decor: 'dome', hadithBook: 'bukhari', count: 7563 },
  { theme: 'teal',   urdu: 'صحیح مسلم',       label: 'Sahih Muslim',     desc: 'صحیح مسلم',       decor: 'dome', hadithBook: 'muslim', count: 3033 },
  { theme: 'rose',   urdu: 'سنن ابو داود',    label: 'Sunan Abu Dawud',  desc: 'سنن ابو داود',    decor: 'dome', hadithBook: 'abudawud', count: 5274 },
  { theme: 'purple', urdu: 'جامع ترمذی',      label: 'Jami at-Tirmidhi', desc: 'جامع ترمذی',      decor: 'dome', hadithBook: 'tirmidhi', count: 3956 },
  { theme: 'green',  urdu: 'سنن نسائی',       label: 'Sunan an-Nasai',   desc: 'سنن نسائی',       decor: 'dome', hadithBook: 'nasai', count: 5758 },
  { theme: 'amber',  urdu: 'سنن ابن ماجہ',    label: 'Sunan Ibn Majah',  desc: 'سنن ابن ماجہ',    decor: 'dome', hadithBook: 'ibnmajah', count: 4341 },
  { theme: 'blue',   urdu: 'موطا امام مالک',  label: 'Muwatta Malik',    desc: 'موطا امام مالک',  decor: 'dome', hadithBook: 'malik', count: 1857 },
];

/* ═══════════════════════════ Helpers ═══════════════════════════ */

const readStorage = (key: string): string | null => {
  try { return localStorage.getItem(key); } catch { return null; }
};

const writeStorage = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn(`Could not save "${key}":`, error);
  }
};

const formatTo12Hour = (time24: string) => {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const hours24 = parseInt(hStr, 10);
  const minutes = parseInt(mStr, 10);
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
};

const timeAgo = (timestamp: number): string => {
  const diffMin = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} hr ago`;
  const days = Math.floor(diffHours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
};

const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return parseFloat((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
};

const truncate = (text: unknown, max: number) => {
  const value = String(text || '');
  return value.length > max ? `${value.slice(0, max)}...` : value;
};

const getDayOfYear = (date = new Date()) =>
  Math.floor((date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86400000);

const parseSurahAyah = (query: string): SurahTarget | null => {
  const text = query
    .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .toLowerCase()
    .trim();
  if (!text) return null;

  // "2:255" or "2 255"
  const direct = text.match(/^(\d+)[:\s]+(\d+)$/);
  if (direct) {
    const surah = Number(direct[1]);
    const ayah = Number(direct[2]);
    return surah >= 1 && surah <= 114 && ayah >= 1 ? { surah, ayah } : null;
  }

  // A lone number 1-114 is a Surah number.
  if (/^\d+$/.test(text)) {
    const surah = Number(text);
    return surah >= 1 && surah <= 114 ? { surah } : null;
  }

  const ayahMatch = text.match(/(?:آیت|ايت|ayat|ayah|verse|:)\s*(?:نمبر|number|no\.?)?\s*(\d+)/i);
  const ayah = ayahMatch ? Number(ayahMatch[1]) : undefined;

  const match = SURAH_ALIASES.find(([alias]) => text.includes(alias));
  if (!match) return null;

  return ayah && ayah > 0 ? { surah: match[1], ayah } : { surah: match[1] };
};

const fetchQuranSurah = async (surah: number) => {
  const language = readStorage(QURAN_LANGUAGE_KEY) || 'ur';
  const request = async (base: string) => {
    const response = await fetch(`${base}${language}/${surah}.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  };
  try {
    return await request(QURAN_LOCAL);
  } catch {
    return request(QURAN_CDN);
  }
};

const getNextPrayerDetails = (prayerTimes: Record<string, string>) => {
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const toMins = (time?: string) => {
    if (!time) return 0;
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
  };

  const prayers = [
    { key: 'fajr',    label: 'Fajr',    urdu: 'فجر' },
    { key: 'zuhr',    label: 'Dhuhr',   urdu: 'ظہر' },
    { key: 'asr',     label: 'Asr',     urdu: 'عصر' },
    { key: 'maghrib', label: 'Maghrib', urdu: 'مغرب' },
    { key: 'isha',    label: 'Isha',    urdu: 'عشاء' },
  ]
    .map(p => ({ ...p, mins: toMins(prayerTimes[p.key]), time: formatTo12Hour(prayerTimes[p.key] || '--:--') }))
    .sort((a, b) => a.mins - b.mins);

  // A prayer is "current" for 30 minutes after its start time.
  const current = prayers.find(p => nowMins >= p.mins && nowMins < p.mins + CURRENT_PRAYER_WINDOW_MINS);
  if (current) {
    const minsLeft = current.mins + CURRENT_PRAYER_WINDOW_MINS - nowMins;
    return {
      label: current.label,
      urdu: current.urdu,
      time: current.time,
      countdown: `${minsLeft} min remaining`,
      isCurrent: true,
    };
  }

  const upcoming = prayers.find(p => p.mins > nowMins);
  const next = upcoming ?? prayers[0];
  const diff = upcoming ? next.mins - nowMins : 1440 - nowMins + next.mins;
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  return {
    label: next.label,
    urdu: next.urdu,
    time: next.time,
    countdown: hrs > 0 ? `${hrs}h ${mins}m remaining` : `${mins} minutes remaining`,
    isCurrent: false,
  };
};

/** Section + mosque matches for the live search dropdown. */
const buildLocalResults = (
  query: string,
  mosques: Mosque[],
  onNavigate: (view: string) => void,
  onOpenMosque: (mosque: Mosque) => void,
): SearchResult[] => {
  const sections = SECTIONS
    .filter(s => s.title.includes(query) || s.subtitle.includes(query))
    .map(s => ({ title: s.title, subtitle: s.subtitle, type: 'Section', action: () => onNavigate(s.nav) }));
  const mosqueMatches = mosques
    .filter(m => m.name.includes(query))
    .slice(0, 2)
    .map(m => ({ title: m.name, subtitle: `Jumu’ah: ${m.jumah}`, type: 'Mosque', action: () => onOpenMosque(m) }));
  return [...sections, ...mosqueMatches];
};

/* ═══════════════════════════ Small components ═══════════════════════════ */

const Spinner: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <div className={`animate-spin rounded-full border-b-2 border-blue-600 ${className}`} />
);

/** Faint corner silhouettes (decorative only). */
const CardDecor: React.FC<{ kind: HomeCardConfig['decor'] }> = ({ kind }) => {
  const common = { fill: 'currentColor', stroke: 'none' } as const;
  return (
    <svg className="sth-card-decor" viewBox="0 0 120 80" aria-hidden="true">
      {kind === 'mosque' && (
        <g {...common}>
          <rect x="88" y="14" width="9" height="66" rx="3" />
          <path d="M92.5 2c4 4 5 8 5 12h-10c0-4 1-8 5-12z" />
          <path d="M20 80c0-22 14-34 34-34s34 12 34 34z" />
          <circle cx="54" cy="40" r="3" />
        </g>
      )}
      {kind === 'lotus' && (
        <g {...common}>
          <path d="M60 80c-6-18-6-34 0-50 6 16 6 32 0 50z" />
          <path d="M60 80c-22-4-34-18-36-36 18 2 32 14 36 36z" />
          <path d="M60 80c22-4 34-18 36-36-18 2-32 14-36 36z" />
        </g>
      )}
      {kind === 'beads' && (
        <g {...common}>
          {Array.from({ length: 14 }).map((_, i) => {
            const a = (i / 14) * Math.PI * 2;
            return <circle key={i} cx={78 + Math.cos(a) * 34} cy={64 + Math.sin(a) * 34} r="6" />;
          })}
        </g>
      )}
      {kind === 'compass' && (
        <g fill="none" stroke="currentColor" strokeWidth="6">
          <circle cx="40" cy="78" r="36" />
          <path d="M40 46l8 32-8 10-8-10z" fill="currentColor" stroke="none" />
        </g>
      )}
      {kind === 'dome' && (
        <g {...common}>
          <path d="M30 80c0-20 14-30 30-48 16 18 30 28 30 48z" />
          <rect x="56" y="14" width="8" height="20" rx="3" />
        </g>
      )}
    </svg>
  );
};

const HomeCard: React.FC<{ config: HomeCardConfig; onClick: () => void; wide?: boolean }> = ({ config, onClick, wide }) => {
  const Icon = config.hadithBook ? BookOpen : config.nav === 'quran' ? BookOpen
    : config.nav === 'qibla' ? Compass : config.nav === 'tasbih' ? CircleDot
    : config.nav === 'duas' ? Heart : config.nav === 'user-dashboard' ? LayoutDashboard
    : config.nav === 'names99' ? Sparkles : config.nav === 'noorani' ? GraduationCap : Landmark;
  // حدیث والے کارڈ جیسا انداز: سفید کارڈ، درمیان میں گول نیلا آئیکن، نام، نیچے نیلی گولی
  const pill = config.hadithBook && config.count ? `${config.count.toLocaleString('en-US')} Hadith` : config.urdu;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Open ${config.label}`}
      className={`flex min-h-[142px] flex-col items-center justify-center rounded-2xl border border-black/10 bg-white p-3 text-center shadow-[0_3px_10px_rgba(0,0,0,.12)] transition active:scale-[.97] ${wide ? 'col-span-2' : ''}`}
    >
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full text-white" style={{ background: 'linear-gradient(135deg,#3b8bff 0%,#1a63d8 100%)', boxShadow: '0 4px 12px #1a63d847' }}><Icon size={19} /></span>
      <strong className="text-sm text-black">{config.label}</strong>
      <small className="mt-2 rounded-full px-2.5 py-1 text-[10px] font-semibold text-white" style={{ background: 'linear-gradient(135deg,#3b8bff 0%,#1a63d8 100%)' }}>{pill}</small>
    </button>
  );
};

/* ═══════════════════════════ HomeView ═══════════════════════════ */

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
  prayerTimes,
  todayDate,
  nearbyMosques,
  savedMosqueIds = [],
  onOpenMosque,
  userCoords,
  locationIssue = null,
  isAuthenticated,
  isUserAuthenticated,
  userAuthName,
  authName,
  isLoading = false,
}) => {
  const [dailyAyah, setDailyAyah] = useState<DailyText | null>(null);
  const [loadingAyah, setLoadingAyah] = useState(true);
  const [isDeviceOffline, setIsDeviceOffline] = useState<boolean>(!navigator.onLine);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const { canInstall, isInstalled, promptInstall } = useInstallPrompt();
  const [installHelp, setInstallHelp] = useState(false);
  const [showInstallTip, setShowInstallTip] = useState(true);

  // Small "Install app" hint right after opening the app; disappears after 6 seconds.
  useEffect(() => {
    const timer = setTimeout(() => setShowInstallTip(false), 6000);
    return () => clearTimeout(timer);
  }, []);
  const [locationName, setLocationName] = useState(DEFAULT_LOCATION_NAME);

  // Bell / inbox
  const [bellOpen, setBellOpen] = useState(false);
  const [prayerInbox, setPrayerInbox] = useState<InboxItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const savedMosquesWithAnnouncement = useMemo(
    () => nearbyMosques.filter(m => savedMosqueIds.includes(m.id) && m.announcement?.trim()),
    [nearbyMosques, savedMosqueIds],
  );
  const announcementCount = savedMosquesWithAnnouncement.length;

  const dailyHadith = useMemo(() => DAILY_HADITHS[getDayOfYear() % DAILY_HADITHS.length], []);

  const closestMosques = useMemo(() => {
    if (!userCoords) return [];
    return nearbyMosques
      .map(mosque => ({
        mosque,
        distance: calculateDistance(userCoords.latitude, userCoords.longitude, mosque.latitude, mosque.longitude),
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3);
  }, [nearbyMosques, userCoords]);

  const nextPrayer = getNextPrayerDetails(prayerTimes);
  const gregorianDate = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date());

  // Guest mode: if neither an Imam nor a user is logged in, the user dashboard still opens.
  const accountLabel = isAuthenticated
    ? (authName || 'Imam account')
    : isUserAuthenticated ? (userAuthName || 'My account') : 'My Dashboard';
  const accountTarget = 'user-dashboard';

  /* ───── Inbox: refresh on mount and every minute ───── */
  useEffect(() => {
    const refresh = () => {
      const inbox = readInbox();
      setPrayerInbox(inbox);
      setUnreadCount(inbox.filter(item => !item.read).length + announcementCount);
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, [announcementCount]);

  const toggleBell = () => {
    if (!bellOpen) {
      markInboxRead();
      setUnreadCount(0);
      setPrayerInbox(readInbox());
    }
    setBellOpen(open => !open);
  };

  /* ───── Live search (sections + mosques) ───── */
  useEffect(() => {
    const query = searchQuery.trim();
    setSearchResults(query ? buildLocalResults(searchQuery, nearbyMosques, onNavigate, onOpenMosque) : []);
  }, [searchQuery, nearbyMosques, onNavigate, onOpenMosque]);

  const saveQuranTarget = (target: SurahTarget) => {
    writeStorage(QURAN_SEARCH_TARGET_KEY, JSON.stringify(target));
    onNavigate('quran'); // navigate even if storage is unavailable
  };

  const handleSearch = async () => {
    const query = searchQuery.trim();
    if (!query) return;

    const parsed = parseSurahAyah(query);
    if (!parsed) return;

    // Surah-only: no network needed.
    if (!parsed.ayah) {
      const surahResult: SearchResult = {
        title: `Surah ${parsed.surah}`,
        subtitle: `Surah ${parsed.surah} — open complete Surah`,
        type: 'Surah',
        action: () => saveQuranTarget(parsed),
      };
      setSearchResults(previous => [surahResult, ...previous]);
      return;
    }

    setIsSearching(true);
    try {
      const data = await fetchQuranSurah(parsed.surah);
      const verses: any[] = Array.isArray(data?.verses) ? data.verses : [];
      const verse = verses.find(item => Number(item.id) === parsed.ayah) || verses[parsed.ayah - 1];
      if (!verse) throw new Error('Ayah not found');

      const ayahResult: SearchResult = {
        title: truncate(verse.text, 70),
        subtitle: truncate(verse.translation, 90),
        type: 'Ayah',
        action: () => saveQuranTarget(parsed),
      };
      setSearchResults(previous => [ayahResult, ...previous]);
    } catch {
      const errorResult: SearchResult = {
        title: 'The Ayah could not be loaded',
        subtitle: 'Check your internet connection and try again',
        type: 'Error',
        action: () => undefined,
      };
      setSearchResults(previous => [errorResult, ...previous]);
    } finally {
      setIsSearching(false);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setSearchResults([]);
  };

  /* ───── Online / offline banner ───── */
  useEffect(() => {
    const goOnline = () => setIsDeviceOffline(false);
    const goOffline = () => setIsDeviceOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  /* ───── City name from coordinates (cached) ───── */
  useEffect(() => {
    if (!userCoords) {
      setLocationName(DEFAULT_LOCATION_NAME);
      return;
    }
    const { latitude, longitude } = userCoords;
    const cacheKey = `location_name_${latitude.toFixed(2)}_${longitude.toFixed(2)}`;
    const cached = readStorage(cacheKey);
    if (cached) {
      setLocationName(cached);
      return;
    }

    const controller = new AbortController();
    fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
      { signal: controller.signal },
    )
      .then(response => response.json())
      .then(data => {
        const name = data.city || data.locality || data.principalSubdivision || DEFAULT_LOCATION_NAME;
        setLocationName(name);
        writeStorage(cacheKey, name);
      })
      .catch(() => setLocationName(DEFAULT_LOCATION_NAME));
    return () => controller.abort();
  }, [userCoords]);

  /* ───── Ayah of the day ───── */
  useEffect(() => {
    let cancelled = false;
    const chosen = FAMOUS_AYAHS[getDayOfYear() % FAMOUS_AYAHS.length];

    const ref = `Surah ${chosen.s} · Ayah ${chosen.a}`;
    (async () => {
      let next: DailyText = FALLBACK_AYAH;
      try {
        // 1) ایپ کے اندر موجود قرآن کا ڈیٹا — آف لائن بھی چلتا ہے
        const response = await fetch(`${QURAN_LOCAL}ur/${chosen.s}.json`);
        if (!response.ok) throw new Error('local data not found');
        const data = await response.json();
        const verse = data.verses?.find((v: { id: number }) => v.id === chosen.a);
        if (!verse?.text || !verse?.translation) throw new Error('verse missing');
        next = { ar: verse.text, ur: verse.translation, ref };
      } catch {
        try {
          // 2) متبادل: آن لائن
          const response = await fetch(`https://api.alquran.cloud/v1/ayah/${chosen.s}:${chosen.a}/editions/quran-uthmani,ur.jalandhry`);
          const json = await response.json();
          if (json.code === 200 && json.data?.length >= 2) {
            next = { ar: json.data[0].text, ur: json.data[1].text, ref };
          }
        } catch { /* FALLBACK_AYAH */ }
      }
      if (!cancelled) {
        setDailyAyah(next);
        setLoadingAyah(false);
      }
    })();

    return () => { cancelled = true; };
  }, []);

  const openHadithBook = (bookKey: string) => {
    writeStorage(HADITH_HOME_TARGET_KEY, bookKey);
    onNavigate('hadith');
  };

  const handleCardClick = (card: HomeCardConfig) => {
    if (card.hadithBook) openHadithBook(card.hadithBook);
    else if (card.nav) onNavigate(card.nav);
  };

  /* ═══════════════════════════ Render ═══════════════════════════ */

  return (
    <div className="sth-home pb-16 animate-fadeIn bg-white">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@700&display=swap');
        .home-card-urdu-title {
          font-family: 'Noto Nastaliq Urdu', 'Noto Naskh Arabic', serif;
          font-weight: 700;
          line-height: 1.9;
          text-rendering: optimizeLegibility;
          -webkit-font-smoothing: antialiased;
        }
        .sth-home{--sth-blue:#1559cc;--sth-dark:#103d91;background:#fff;color:#080808;min-height:100vh}
        .sth-home *, .sth-home *::before, .sth-home *::after{box-sizing:border-box}
        .sth-home button{cursor:pointer;transition:box-shadow .18s,transform .18s,background .18s}
        .sth-home button:focus-visible,.sth-home input:focus-visible{outline:3px solid #3685ff;outline-offset:3px}
        @keyframes sthInstallGlow{0%,100%{box-shadow:0 0 0 0 rgba(255,214,102,.0),0 0 6px 1px rgba(255,214,102,.35)}50%{box-shadow:0 0 0 5px rgba(255,214,102,.18),0 0 16px 4px rgba(255,214,102,.75)}}
        @keyframes sthInstallTip{0%{opacity:0;transform:translateY(-4px)}6%{opacity:1;transform:translateY(0)}94%{opacity:1}100%{opacity:0}}
        .sth-home .sth-install-glow{animation:sthInstallGlow 1.1s ease-in-out infinite;background:rgba(255,255,255,.22)!important}
        .sth-home .sth-install-tip{animation:sthInstallTip 6s ease forwards}
        .sth-home .sth-search{border-radius:12px!important;padding:15px!important;border-color:#00000012!important;box-shadow:0 9px 24px #00000008,0 2px 5px #00000004!important}
        .sth-home .sth-content{background:#fff;display:grid;gap:25px;padding:8px 0 16px}
        .sth-home .sth-section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 18px 13px;color:#080808}
        .sth-home .sth-section-heading h2{font-size:20px;font-weight:800;letter-spacing:-.025em;color:#0b1f4d;margin:0}
        .sth-home .sth-section-heading p{font-size:10px;line-height:1.7;color:#080808;margin:5px 0 0}
        .sth-home .sth-explore-head{position:relative;margin:0 18px 16px;padding-top:4px}
        .sth-home .sth-explore-head h2{font-size:24px;font-weight:800;letter-spacing:-.03em;color:#0b1f4d;margin:0;position:relative}
        .sth-home .sth-explore-head p{font-size:12.5px;line-height:1.5;color:#5b6b86;margin:6px 0 0;position:relative}
        .sth-home .sth-explore-skyline{position:absolute;right:-6px;top:-14px;width:46%;height:auto;color:#1976f2;opacity:.14;pointer-events:none}
        .sth-home .sth-link-btn{display:inline-flex;align-items:center;gap:4px;background:none;border:0;padding:4px 0;font-size:13px;font-weight:600;color:#1976f2}
        .sth-home .sth-small-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;background:#1559cc;color:#fff;border:0;border-radius:10px;min-height:35px;padding:8px 10px;font-size:10px;font-weight:700;flex-shrink:0}
        .sth-home .sth-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:0 16px}
        .sth-home .sth-feature{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:10px;align-items:start;text-align:left;min-width:0;min-height:0;overflow:hidden;border:1px solid var(--bd);border-radius:18px;padding:12px 12px 14px;background:linear-gradient(135deg,var(--bg1) 0%,#fff 100%);box-shadow:0 8px 22px #0f172a0d,0 2px 5px #0f172a08;color:var(--ink)}
        .sth-home .sth-t-green{--ac:#16a36b;--g1:#46c485;--g2:#12905f;--bg1:#ecfbf3;--bg2:#cdf1de;--ink:#0b2a4a;--bd:#d3f0e1}
        .sth-home .sth-t-purple{--ac:#6d4af0;--g1:#8b6dff;--g2:#5a36d6;--bg1:#f1ecff;--bg2:#e0d6ff;--ink:#0b2a4a;--bd:#e0d8fb}
        .sth-home .sth-t-pink{--ac:#e0245f;--g1:#f0568a;--g2:#c81f5a;--bg1:#fff0f5;--bg2:#ffd9e6;--ink:#0b2a4a;--bd:#fadbe6}
        .sth-home .sth-t-amber{--ac:#d99100;--g1:#f5c13a;--g2:#dc9610;--bg1:#fff8e2;--bg2:#fde9b0;--ink:#0b2a4a;--bd:#f7e7b8}
        .sth-home .sth-t-blue{--ac:#1976f2;--g1:#4aa3ff;--g2:#1566e0;--bg1:#eaf3ff;--bg2:#d3e6ff;--ink:#0b2a4a;--bd:#d4e5fb}
        .sth-home .sth-t-white{--ac:#475569;--g1:#5b6a82;--g2:#3a475c;--bg1:#f3f5f9;--bg2:#e3e8ef;--ink:#0b2a4a;--bd:#dfe4ec}
        .sth-home .sth-t-coral{--ac:#ef5a3c;--g1:#ff8466;--g2:#e04a2c;--bg1:#fff1ec;--bg2:#ffd9cd;--ink:#0b2a4a;--bd:#fad6cb}
        .sth-home .sth-t-teal{--ac:#0d9aa8;--g1:#35c0ce;--g2:#0a8794;--bg1:#e9fafb;--bg2:#c8eef2;--ink:#0b2a4a;--bd:#cdeaee}
        .sth-home .sth-t-rose{--ac:#b83280;--g1:#d8569f;--g2:#a02a70;--bg1:#fdf0f8;--bg2:#f8d4e8;--ink:#0b2a4a;--bd:#f2d3e5}
        .sth-home .sth-card-decor{position:absolute;left:0;bottom:0;width:48%;height:auto;color:var(--ac);opacity:.12;pointer-events:none}
        .sth-home .sth-t-purple .sth-card-decor,.sth-home .sth-t-white .sth-card-decor{left:auto;right:0}
        .sth-home .sth-feature:hover{transform:translateY(-2px);box-shadow:0 14px 28px #0f172a14}
        .sth-home .sth-feature:active{transform:translateY(0)}
        .sth-home .sth-feature-icon{position:relative;display:grid;place-items:center;width:40px;height:40px;border-radius:13px;background:linear-gradient(145deg,var(--g1),var(--g2));color:#fff;box-shadow:0 6px 12px color-mix(in srgb,var(--g2) 35%,transparent),inset 0 1px 0 #ffffff55}
        .sth-home .sth-feature-body{display:contents}
        .sth-home .sth-feature-label{grid-column:2;grid-row:1;align-self:center;position:relative;padding-right:26px;font-size:14px;font-weight:800;line-height:1.25;letter-spacing:-.01em;color:#0b1f4d}
        .sth-home .sth-feature-desc{grid-column:1/-1;grid-row:2;position:relative;margin-top:9px;font-size:11px;font-weight:500;line-height:1.45;color:#5b6b86}
        .sth-home .sth-feature-desc.home-card-urdu-title{font-size:13px;line-height:1.9!important;font-weight:700;color:var(--ink)}
        .sth-home .sth-feature-arrow{position:absolute;top:12px;right:10px;display:grid;place-items:center;width:24px;height:24px;border-radius:999px;background:var(--bg2);color:var(--ac)}
        .sth-home .sth-panel{background:#fff;color:#080808;border:1px solid #0000000d;border-radius:12px!important;padding:19px!important}
        .sth-home .sth-mosque{border-radius:10px;background:#fff;border:1px solid #0000000e;padding:13px!important;box-shadow:0 4px 10px #00000005}
        .sth-home .sth-daily-title{display:flex;align-items:center;gap:8px;color:#080808;text-transform:uppercase;font-size:10px;font-weight:800;letter-spacing:.1em;margin:0 0 12px}
        .sth-home .sth-daily-title:before{content:'';height:3px;width:20px;border-radius:4px;background:#1559cc}
        .sth-home .sth-daily-arabic{font-size:24px!important;line-height:2!important}
        @media(prefers-reduced-motion:reduce){.sth-home *, .sth-home *::before{animation:none!important;transition:none!important}.sth-home .sth-feature:hover{transform:none}}
      `}</style>

      {/* ═══════════ Header ═══════════ */}
      <div className="native-top-pad relative min-h-[260px] overflow-hidden rounded-b-[26px] pb-5 bg-[#063b9d] text-white shadow-[0_10px_30px_rgba(5,69,166,.28)]">
        <CelestialHeaderScene prayerTimes={prayerTimes} />

        <img
          src="/mosque-header.webp"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute z-[12] select-none opacity-90"
          style={{
            right: '21px',
            top: '-10px',
            width: '94%',
            maxHeight: 'calc(100% - 90px)',
            objectFit: 'contain',
            objectPosition: 'top right',
          }}
          decoding="async"
          fetchPriority="high"
        />

        {/* Top actions */}
        <div className="relative z-20 flex items-center justify-between px-4 pt-3">
          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('mosque-map')}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white backdrop-blur-sm transition-transform active:scale-95"
              aria-label="Mosque map"
              title="Find mosques on the map"
            >
              <MapPinned size={20} />
            </button>

            <button
              type="button"
              onClick={toggleBell}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white backdrop-blur-sm"
              aria-label="Notifications"
              title="Inbox"
            >
              <Bell size={21} />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-bold leading-none text-slate-900">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {bellOpen && createPortal(
              <>
                {/* transparent backdrop: tapping outside closes the inbox */}
                <div className="fixed inset-0 z-[9998]" onClick={() => setBellOpen(false)} />
                <div className="fixed left-4 right-4 top-16 z-[9999] mx-auto max-w-sm overflow-hidden rounded-2xl border border-white/20 bg-white text-slate-800 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <h3 className="text-[15px] font-bold text-slate-900">Inbox</h3>
                    <button type="button" onClick={() => setBellOpen(false)} className="rounded-full p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
                      <X size={16} />
                    </button>
                  </div>

                  <div className="max-h-[60vh] overflow-y-auto">
                    {announcementCount === 0 && prayerInbox.length === 0 && (
                      <div className="px-4 py-8 text-center text-sm text-slate-400">No new notifications yet</div>
                    )}

                    {announcementCount > 0 && (
                      <div className="border-b border-slate-100 px-4 py-2">
                        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700">Mosque Announcements</div>
                        {savedMosquesWithAnnouncement.map(m => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => { onOpenMosque(m); setBellOpen(false); }}
                            className="mb-2 flex w-full items-start gap-2.5 rounded-xl bg-emerald-50 p-3 text-left last:mb-0"
                          >
                            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700"><MapPinned size={14} /></span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-bold text-slate-800">{m.name}</span>
                              <span className="mt-0.5 block text-[12.5px] leading-relaxed text-slate-600">{m.announcement}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {prayerInbox.length > 0 && (
                      <div className="px-4 py-2">
                        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">Prayer Reminders</div>
                        {prayerInbox.map(item => (
                          <div key={item.id} className="mb-2 flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 last:mb-0">
                            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-600"><Bell size={13} /></span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-bold text-slate-800">{item.title}</span>
                              <span className="mt-0.5 block text-[12.5px] leading-relaxed text-slate-600">{item.body}</span>
                              <span className="mt-1 block text-[10.5px] text-slate-400">{timeAgo(item.timestamp)}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>,
              document.body,
            )}
          </div>

          <div className="relative flex items-center gap-2">
            {!isInstalled && (
              <div className="relative">
                <button
                  type="button"
                  onClick={async () => {
                    setShowInstallTip(false);
                    // Android کے ویب براؤزر میں: ایپ انسٹال ہو تو کھلے، ورنہ اصل APK ڈاؤن لوڈ (PWA انسٹال کی جگہ)
                    if (!isNative() && /android/i.test(navigator.userAgent)) { window.location.href = APK_OPEN_OR_DOWNLOAD_URL; return; }
                    if (canInstall) await promptInstall();
                    else setInstallHelp(open => !open);
                  }}
                  className={`relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white backdrop-blur-sm transition-transform active:scale-95 ${showInstallTip ? 'sth-install-glow' : ''}`}
                  aria-label="Install app"
                  title="Install app"
                >
                  <Download size={20} />
                </button>

                {showInstallTip && (
                  <div className="sth-install-tip pointer-events-none absolute right-[-6px] top-[52px] z-50 whitespace-nowrap rounded-lg border border-[#f4a3a3] bg-[#fffafa] px-3 py-1.5 text-[11px] font-bold text-black shadow-[0_8px_22px_rgba(0,10,40,0.45)]" role="status">
                    <span className="absolute -top-1 right-[18px] h-2.5 w-2.5 rotate-45 border-l border-t border-[#f4a3a3] bg-[#fffafa]" aria-hidden="true" />
                    Install app
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setHeaderMenuOpen(open => !open)}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white backdrop-blur-sm"
              aria-label="Account options"
            >
              <Menu size={22} />
            </button>

            {!isInstalled && installHelp && !canInstall && (
              <div className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-white/20 bg-white p-3 text-[11px] leading-relaxed text-slate-700 shadow-2xl">
                Open your browser menu (⋮ or Share) and choose “Install app” or “Add to Home Screen”.
              </div>
            )}

            {headerMenuOpen && (
              <div className="absolute right-0 top-12 z-50 w-52 overflow-hidden rounded-xl border border-white/20 bg-white text-slate-800 shadow-2xl">
                <button
                  type="button"
                  onClick={() => { setHeaderMenuOpen(false); onNavigate(accountTarget); }}
                  className="flex w-full items-center gap-2 border-b border-slate-100 px-4 py-3 text-left text-xs font-semibold hover:bg-blue-50"
                >
                  <User size={15} className="text-blue-700" /> {accountLabel}
                </button>
                <button
                  type="button"
                  onClick={() => { setHeaderMenuOpen(false); onNavigate('menu'); }}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-xs font-semibold hover:bg-blue-50"
                >
                  <SlidersHorizontal size={15} className="text-blue-700" /> App menu
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Dates */}
        <div className="relative z-10 mt-5 w-[58%] px-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-amber-200 backdrop-blur-sm"><CalendarDays size={22} /></span>
            <div className="min-w-0">
              <div className="truncate text-[12px] font-urdu font-bold text-amber-100" dir="auto">{todayDate || 'Hijri date'}</div>
              <div className="mt-1 text-[12px] font-semibold text-white/90">{gregorianDate}</div>
            </div>
          </div>
        </div>

        {/* Prayer glass card */}
        <div className={`relative z-20 mx-4 mt-7 rounded-[20px] border p-3 shadow-[0_12px_35px_rgba(0,34,110,.28)] backdrop-blur-md ${nextPrayer.isCurrent ? 'border-amber-300/50 bg-amber-500/20' : 'border-white/35 bg-white/12'}`}>
          <div className="flex items-center gap-3">
            <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full shadow-lg ${nextPrayer.isCurrent ? 'bg-amber-300 text-amber-900' : 'bg-white text-[#0755bd]'}`}>
              <Sunrise size={27} strokeWidth={1.8} />
            </span>
            <div className="min-w-0 flex-1">
              <div className={`text-[11px] font-semibold uppercase tracking-wide ${nextPrayer.isCurrent ? 'text-amber-200' : 'text-white/75'}`}>
                {nextPrayer.isCurrent ? ' Current Prayer' : 'Next Prayer'}
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-urdu text-[22px] font-bold text-white" dir="rtl">{nextPrayer.urdu}</span>
                <span className="text-[10px] font-semibold text-amber-100">{nextPrayer.label}</span>
              </div>
              <div className={`mt-1 text-[10px] ${nextPrayer.isCurrent ? 'text-amber-200' : 'text-white/75'}`}>
                {nextPrayer.countdown}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-[27px] font-mono font-bold leading-none tracking-tight text-white">{nextPrayer.time.replace(/\s?(AM|PM)$/i, '')}</div>
              <div className="mt-1 text-[11px] font-bold text-amber-100">{nextPrayer.time.match(/AM|PM/i)?.[0] || ''}</div>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="mt-2 flex max-w-[120px] items-center gap-1 rounded-full bg-[#063a93]/70 px-2.5 py-1.5 text-[9px] font-semibold text-white"
              >
                <MapPin size={11} className="shrink-0" />
                <span className="truncate">{locationName}</span>
                <ChevronDown size={10} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════ Search ═══════════ */}
      <div className="relative z-30 mx-4 my-4">
        <div className="sth-search flex items-center gap-2 border border-slate-200 bg-white px-3 py-3">
          <Search size={19} className="shrink-0 text-black" />
          <input
            type="text"
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            onKeyDown={event => event.key === 'Enter' && handleSearch()}
            placeholder="Search Surah or Ayah, e.g. Yaseen Ayah 7..."
            className="min-w-0 flex-1 bg-transparent text-left text-[12px] text-black outline-none placeholder:text-slate-400"
            dir="ltr"
          />
          {searchQuery && (
            <button type="button" onClick={clearSearch} className="flex h-7 w-7 items-center justify-center rounded-full text-black hover:bg-white" aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>

        {searchResults.length > 0 && (
          <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            {searchResults.map((result, index) => (
              <button
                key={index}
                type="button"
                onClick={() => { result.action(); clearSearch(); }}
                className="flex w-full items-center gap-3 border-b border-slate-100 bg-white px-4 py-3 text-left transition-colors last:border-0 hover:bg-blue-50 active:bg-blue-100"
              >
                <span className="flex-1 text-left">
                  <span className="block text-[12px] font-bold text-black" dir="auto">{result.title}</span>
                  {result.subtitle && <span className="block text-[10px] text-black" dir="auto">{result.subtitle}</span>}
                </span>
                <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">{result.type}</span>
              </button>
            ))}
          </div>
        )}

        {isSearching && (
          <div className="absolute left-0 right-0 top-full z-50 mt-1 flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-2xl">
            <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-blue-600" />
            <span className="text-[12px] text-black">Searching...</span>
          </div>
        )}
      </div>

      {/* ═══════════ Main content ═══════════ */}
      <div className="sth-content relative">
        {isDeviceOffline && (
          <div className={`mx-4 flex animate-fadeIn items-center gap-2.5 rounded-lg bg-amber-50/70 p-2.5 text-amber-900 ${CARD_SHADOW}`}>
            <AlertTriangle size={15} className="shrink-0 text-amber-600" />
            <div className="flex-1 text-left text-[11px] leading-relaxed">
              Offline mode: Your internet connection is unavailable. Some content may not load.
            </div>
          </div>
        )}

        {/* Nearby mosques */}
        <div className={`sth-panel mx-4 space-y-3 bg-white p-4 ${CARD_SHADOW}`}>
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-tight text-black">
              <Compass size={13} className="shrink-0 text-black" />
              Nearby Mosques &amp; Jumu’ah
            </h3>
            <div className="flex items-center gap-2">
              <button type="button" className="text-[10px] font-bold text-black hover:underline" onClick={() => onNavigate('mosques')}>
                View all →
              </button>
              <button type="button" className="flex items-center gap-0.5 text-[10px] font-bold text-black hover:underline" onClick={() => onNavigate('mosque-map')}>
                <MapPinned size={11} /> On Map
              </button>
            </div>
          </div>

          {!userCoords ? (
            <div className="space-y-2.5 rounded-lg bg-white p-4 text-center shadow-[0_1px_6px_rgba(0,0,0,0.05)]">
              <p className="text-[11px] leading-relaxed text-black">Enable location to see nearby mosques and their congregation times.</p>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="mx-auto flex items-center gap-1 rounded-lg bg-[#1559cc] px-3 py-1 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#1559cc]"
              >
                <MapPin size={11} />
                Enable Location
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {locationIssue && (
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-left text-[11px] font-semibold text-amber-900"
                >
                  <span>Showing your last known location. Tap to fix location.</span>
                  <MapPin size={12} />
                </button>
              )}
              {closestMosques.length === 0 ? (
                isLoading ? (
                  <div className="flex items-center justify-center py-4"><Spinner /></div>
                ) : (
                  <p className="py-2 text-center text-xs text-black">No registered mosque was found nearby.</p>
                )
              ) : (
                closestMosques.map(({ mosque, distance }) => (
                  <div
                    key={mosque.id}
                    onClick={() => onOpenMosque(mosque)}
                    className="sth-mosque group flex cursor-pointer items-center justify-between bg-white p-3 transition-all"
                  >
                    <div className="rounded-lg border border-blue-600 bg-[#1559cc] px-2.5 py-1 text-center text-[9px] font-bold text-white transition-colors group-hover:bg-[#1559cc]">
                      <div className="text-[8px] opacity-95">Jumu’ah</div>
                      <div className="mt-0.5 font-mono">{mosque.jumah}</div>
                    </div>
                    <div className="flex-1 pr-3 text-right">
                      <div className="font-urdu text-xs font-bold text-black">{mosque.name}</div>
                      <div className="mt-0.5 flex items-center justify-end gap-1 font-mono font-urdu text-[9px] text-black">
                        <span>{distance} km away</span>
                        <MapPin size={10} className="text-black" />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <section aria-label="Explore the app">
          <div className="sth-grid">{HOME_CARDS.filter(card => !card.hadithBook).map((card, i, arr) => <HomeCard key={card.label} config={card} wide={arr.length % 2 === 1 && i === arr.length - 1} onClick={() => handleCardClick(card)}/>)}</div>
        </section>
        <section aria-label="Hadith collections">
          <div className="sth-section-heading">
            <h2>Hadith Collections</h2>
            <button type="button" className="sth-link-btn" onClick={() => onNavigate('hadith')}>View all <ArrowRight size={15} /></button>
          </div>
          <div className="sth-grid">{HOME_CARDS.filter(card => card.hadithBook).map((card, i, arr) => <HomeCard key={card.label} config={card} wide={arr.length % 2 === 1 && i === arr.length - 1} onClick={() => handleCardClick(card)}/>)}</div>
        </section>

        {/* Verse of the day */}
        <div className="mx-4">
          <div className="sth-daily-title">Verse of the Day</div>
          <div className={`sth-panel space-y-2.5 p-4 text-center ${CARD_SHADOW}`}>
            {loadingAyah ? (
              <div className="flex items-center justify-center py-4"><Spinner /></div>
            ) : (
              <>
                <p className="sth-daily-arabic font-amiri text-base leading-loose text-black" dir="rtl">{dailyAyah?.ar}</p>
                <p className="border-t border-slate-100 pt-2 font-urdu text-xs leading-relaxed text-black" dir="rtl">{dailyAyah?.ur}</p>
                <div className="text-left font-mono text-[9px] tracking-tight text-black">{dailyAyah?.ref}</div>
              </>
            )}
          </div>
        </div>

        {/* Hadith of the day */}
        <div className="mx-4">
          <div className="sth-daily-title">Hadith of the Day</div>
          <div className={`sth-panel space-y-2.5 border-r-4 border-r-blue-600 bg-white p-4 text-center ${CARD_SHADOW}`}>
            <p className="sth-daily-arabic text-right font-amiri text-sm font-medium leading-relaxed text-black" dir="rtl">{dailyHadith.ar}</p>
            <p className="border-t border-slate-100 pt-2 text-right font-urdu text-xs leading-relaxed text-black" dir="rtl">{dailyHadith.ur}</p>
            <div className="text-left font-mono text-[9px] tracking-tight text-black">{dailyHadith.ref}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
