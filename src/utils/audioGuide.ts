// Zero-dependency offline audio narrator & guide for non-technical users
// Uses browser & Android WebView SpeechSynthesis with clean Urdu & English fallbacks

export interface AudioGuideScript {
  ur: string;
  en: string;
  titleUr: string;
  titleEn: string;
}

export const AUDIO_GUIDE_SCRIPTS: Record<string, AudioGuideScript> = {
  login: {
    titleUr: 'لاگ ان گائیڈ',
    titleEn: 'Sign In Guide',
    ur: 'مارک اٹ کیمپس میں خوش آمدید۔ یہ آپ کے اسکول کا آسان ترین پورٹل ہے۔ لاگ ان کرنے کے لیے اپنا یوزر آئی ڈی اور پاس ورڈ درج کریں۔ اگر آپ کے پاس لاگ ان نہیں تو ڈیمو موڈ کا بٹن دبا کر پورا سسٹم بغیر پاس ورڈ کے چیک کر سکتے ہیں۔',
    en: 'Welcome to MarkIt Campus, your simple school management portal. Enter your User ID and password to sign in. You can also tap Demo Mode to explore without a password.',
  },
  admin_overview: {
    titleUr: 'پرنسپل اور ہیڈ گائیڈ',
    titleEn: 'Principal & Head Guide',
    ur: 'یہ پرنسپل اور ہیڈ آفس کا مرکزی ڈیش بورڈ ہے۔ یہاں سے آپ آج کی مکمل اسکول حاضری، اساتذہ کا ٹائم ٹیبل، ماہانہ فیس کے واؤچر، اور امتحانی نتائج باآسانی دیکھ سکتے ہیں۔',
    en: 'This is the Principal and Head Office dashboard. View daily student roll call, staff timetable, monthly fee vouchers, and exam date sheets in one place.',
  },
  attendance: {
    titleUr: 'حاضری لگانے کی گائیڈ',
    titleEn: 'Attendance Guide',
    ur: 'حاضری لگانا بہت آسان ہے۔ اپنی کلاس کھولیں اور حاضر، غیر حاضر، یا رخصت پر ایک بار ٹیپ کریں۔ تمام تبدیلیاں خود بخود محفوظ ہو جاتی ہیں۔',
    en: 'Taking attendance is simple. Open your class, tap Present, Absent or Leave. All changes save automatically in real time.',
  },
  diary_courses: {
    titleUr: 'آج کی ڈائری اور پڑھائی',
    titleEn: "Today's Diary & Lessons",
    ur: 'آج کی ڈائری اور پڑھائی: مائیک کا بٹن دبا کر بولیں یا لکھیں۔ جو آپ نے پڑھایا اور آج کی ہوم ورک ڈائری خود بخود الگ ہو کر متعلقہ کلاس کے بچوں تک پہنچ جائے گی۔',
    en: "Today's Diary and Lessons: Speak or type what you taught today. Saying 'Today's Diary' or 'آج کی ڈائری' automatically separates homework for enrolled students.",
  },
  fees: {
    titleUr: 'فیس اور واؤچرز گائیڈ',
    titleEn: 'Fees & Invoices Guide',
    ur: 'فیس اور واؤچرز: یہاں سے طلبہ کے تین کاپیوں والے فیملی فیس واؤچر بنائیں اور پرنٹ کریں۔ والدین کا بھیجا گیا بینک پروف ایک کلک میں تصدیق کریں۔',
    en: 'Fees and Invoices: Generate and print 3-copy family vouchers and easily verify paid bank proofs submitted by parents.',
  },
  exams: {
    titleUr: 'امتحانی ڈیٹ شیٹ گائیڈ',
    titleEn: 'Exams & DateSheet Guide',
    ur: 'امتحانات اور ڈیٹ شیٹ: یہاں سے ہر کلاس کی امتحانی ڈیٹ شیٹ، دن، وقت، اور کمرے کی تفصیلات کے ساتھ تیار کریں اور باآسانی پرنٹ کریں۔',
    en: 'Exams and Date Sheets: Prepare and print class date sheets with day of the week, time, and room venue details.',
  },
  teacher_home: {
    titleUr: 'ٹیچر پورٹل گائیڈ',
    titleEn: 'Teacher Portal Guide',
    ur: 'ٹیچر پورٹل: صبح کلاس کی حاضری لگائیں، آج کا لیسن اور ڈائری بول کر اپ لوڈ کریں، اور طلبہ کا ہوم ورک اور پیپرز باآسانی چیک کریں۔',
    en: 'Teacher Portal: Mark morning roll call, speak or write today’s lesson notes and diary, and check student homework.',
  },
  student_home: {
    titleUr: 'اسٹوڈنٹ پورٹل گائیڈ',
    titleEn: 'Student & Parent Guide',
    ur: 'اسٹوڈنٹ اور والدین کا پورٹل: یہاں روزانہ کی حاضری کا ریکارڈ، اساتذہ کی دی گئی آج کی ڈائری، فیس سلپ، اور ڈیٹ شیٹ موجود ہے۔',
    en: 'Student and Parent Portal: Check daily attendance, today’s diary and homework from your teachers, fee slips, and exam schedules.',
  },
  timetable: {
    titleUr: 'ٹائم ٹیبل گائیڈ',
    titleEn: 'Timetable Guide',
    ur: 'ٹائم ٹیبل: یہاں تمام کلاسوں اور اساتذہ کے پیریڈز کا شیڈول موجود ہے۔ کسی بھی پیریڈ کو تبدیل کرنا ہو تو صرف ایڈٹ پر کلک کریں۔',
    en: 'Timetable: View the daily period schedule for classes and teachers. Easily assign or substitute periods without confusion.',
  },
};

export interface AudioGuideState {
  isPlaying: boolean;
  activeKey: string | null;
  activeLang: 'ur' | 'en';
  activeText: string;
  activeTitle: string;
}

let activeUtterance: SpeechSynthesisUtterance | null = null;
let currentGuideState: AudioGuideState = {
  isPlaying: false,
  activeKey: null,
  activeLang: 'ur',
  activeText: '',
  activeTitle: '',
};

const listeners = new Set<(state: AudioGuideState) => void>();

export function subscribeAudioGuide(fn: (state: AudioGuideState) => void): () => void {
  listeners.add(fn);
  fn(currentGuideState);
  return () => listeners.delete(fn);
}

function notifyListeners() {
  for (const fn of listeners) {
    try {
      fn(currentGuideState);
    } catch {}
  }
}

export function getAudioGuideState(): AudioGuideState {
  return currentGuideState;
}

export function stopAudioGuide() {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {}
  activeUtterance = null;
  currentGuideState = {
    isPlaying: false,
    activeKey: null,
    activeLang: 'ur',
    activeText: '',
    activeTitle: '',
  };
  notifyListeners();
}

export function playAudioGuide(key: string, preferLang?: 'ur' | 'en'): void {
  const script = AUDIO_GUIDE_SCRIPTS[key] || AUDIO_GUIDE_SCRIPTS.login;
  const lang: 'ur' | 'en' = preferLang || (currentGuideState.activeLang === 'en' ? 'en' : 'ur');

  // If already playing this key, toggle to other language or stop
  if (currentGuideState.isPlaying && currentGuideState.activeKey === key) {
    if (!preferLang) {
      // Toggle language
      const nextLang = currentGuideState.activeLang === 'ur' ? 'en' : 'ur';
      stopAudioGuide();
      playAudioGuide(key, nextLang);
      return;
    }
    stopAudioGuide();
    return;
  }

  stopAudioGuide();

  const textToSpeak = lang === 'ur' ? script.ur : script.en;
  const title = lang === 'ur' ? script.titleUr : script.titleEn;

  currentGuideState = {
    isPlaying: true,
    activeKey: key,
    activeLang: lang,
    activeText: textToSpeak,
    activeTitle: title,
  };
  notifyListeners();

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    // If browser doesn't have TTS, state remains active so subtitle banner displays
    return;
  }

  try {
    const utt = new SpeechSynthesisUtterance(textToSpeak);
    utt.lang = lang === 'ur' ? 'ur-PK' : 'en-US';
    utt.rate = 0.94; // slightly slower for maximum clarity for non-technical users
    utt.pitch = 1.0;

    // Pick best matching voice if available
    const voices = window.speechSynthesis.getVoices?.() || [];
    const targetTag = lang === 'ur' ? 'ur' : 'en';
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(targetTag));
    if (match) {
      utt.voice = match;
    }

    utt.onend = () => {
      if (activeUtterance === utt) {
        currentGuideState = {
          ...currentGuideState,
          isPlaying: false,
        };
        activeUtterance = null;
        notifyListeners();
      }
    };

    utt.onerror = () => {
      if (activeUtterance === utt) {
        currentGuideState = {
          ...currentGuideState,
          isPlaying: false,
        };
        activeUtterance = null;
        notifyListeners();
      }
    };

    activeUtterance = utt;
    window.speechSynthesis.speak(utt);
  } catch (err) {
    console.warn('Speech synthesis unavailable, showing text banner fallback.', err);
  }
}
