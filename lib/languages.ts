export type LanguageCode = "en" | "es" | "tl" | "zh" | "ht" | "de" | "ja";
export type Level = "beginner" | "intermediate" | "advanced";

export type StatusText = {
  connecting: string;
  /** Shown while practicing a scenario — tells the user to speak the target language. */
  listening: string;
  /** Shown during the intro/coaching phase — neutral, in the user's own language. */
  listeningIntro: string;
  speaking: string;
  ended: string;
  error: string;
};

/**
 * Transcriber for a pair, keyed on the non-English language. Deepgram nova-3
 * "multi" gives the most accurate live English↔target transcription, but only
 * covers English + {Spanish, German}. Chinese, Tagalog, and Haitian Creole
 * fall back to ElevenLabs Scribe (Deepgram can't code-switch those with English).
 */
export type TranscriberConfig =
  | { provider: "deepgram"; model: string; language: string }
  | { provider: "11labs"; model: string };

const DEEPGRAM_MULTI: TranscriberConfig = {
  provider: "deepgram",
  model: "nova-3",
  language: "multi",
};
const SCRIBE: TranscriberConfig = { provider: "11labs", model: "scribe_v2_realtime" };

export type Language = {
  code: LanguageCode;
  englishName: string;
  nativeName: string;
  flag: string;
  /** The word for "English" in this language (used to name the target for non-English natives). */
  englishWord: string;
  /** Hand-picked ElevenLabs voice for calls where this is the user's native language. */
  voiceId: string;
  /** Transcriber to use when THIS is the non-English side of the pair. */
  transcriber: TranscriberConfig;
  /** The word for "Start" in this language (used on the start button). */
  startWord: string;
  /** First message spoken by Wika when this is the user's native language. {target} is replaced. */
  greeting: string;
  /** Call-screen strings in this language. {target} is replaced with the target label. */
  status: StatusText;
};

export const LANGUAGES: Record<LanguageCode, Language> = {
  en: {
    code: "en",
    englishName: "English",
    nativeName: "English",
    flag: "🇺🇸",
    startWord: "Start",
    voiceId: "r1KmysJdVYZjJCm4mL3b",
    transcriber: DEEPGRAM_MULTI,
    englishWord: "English",
    greeting:
      "Hi! I'm Wika. Let's practice {target}. When you're ready, say: I'm ready!",
    status: {
      connecting: "Connecting… one moment.",
      listening: "Listening… speak in {target}!",
      listeningIntro: "Listening…",
      speaking: "Wika is speaking…",
      ended: "Practice complete. Great work today!",
      error: "Something went wrong.",
    },
  },
  es: {
    code: "es",
    englishName: "Spanish",
    nativeName: "Español",
    flag: "🇲🇽",
    startWord: "Empezar",
    voiceId: "tTQzD8U9VSnJgfwC6HbY",
    transcriber: DEEPGRAM_MULTI,
    englishWord: "inglés",
    greeting:
      "¡Hola! Soy Wika. Vamos a practicar {target}. Cuando estés listo, di: ¡estoy listo!",
    status: {
      connecting: "Conectando… un momento.",
      listening: "Escuchando… ¡habla en {target}!",
      listeningIntro: "Escuchando…",
      speaking: "Wika está hablando…",
      ended: "Sesión terminada. ¡Buen trabajo hoy!",
      error: "Algo salió mal.",
    },
  },
  de: {
    code: "de",
    englishName: "German",
    nativeName: "Deutsch",
    flag: "🇩🇪",
    startWord: "Starten",
    // Hand-picked German ElevenLabs voice.
    voiceId: "uvysWDLbKpA4XvpD3GI6",
    transcriber: DEEPGRAM_MULTI,
    englishWord: "Englisch",
    greeting:
      "Hallo! Ich bin Wika. Lass uns {target} üben. Wenn du bereit bist, sag: Ich bin bereit!",
    status: {
      connecting: "Verbindung wird hergestellt… einen Moment.",
      listening: "Ich höre zu… sprich {target}!",
      listeningIntro: "Ich höre zu…",
      speaking: "Wika spricht…",
      ended: "Übung beendet. Gute Arbeit heute!",
      error: "Etwas ist schiefgelaufen.",
    },
  },
  tl: {
    code: "tl",
    englishName: "Tagalog",
    nativeName: "Tagalog",
    flag: "🇵🇭",
    startWord: "Magsimula",
    voiceId: "OPouXJLzlYeaXfgM6Q7O",
    transcriber: SCRIBE,
    englishWord: "Ingles",
    greeting:
      "Kumusta! Ako si Wika. Mag-practice tayo ng {target}. Kapag handa ka na, sabihin mo: handa na ako!",
    status: {
      connecting: "Kumokonekta… sandali lang.",
      listening: "Nakikinig… magsalita sa {target}!",
      listeningIntro: "Nakikinig…",
      speaking: "Nagsasalita si Wika…",
      ended: "Tapos na! Salamat sa pag-practice!",
      error: "May problema.",
    },
  },
  zh: {
    code: "zh",
    englishName: "Chinese",
    nativeName: "中文",
    flag: "🇨🇳",
    startWord: "开始",
    voiceId: "tOuLUAIdXShmWH7PEUrU",
    transcriber: SCRIBE,
    englishWord: "英语",
    greeting: "你好！我是 Wika。我们来练习{target}吧。准备好了就说：我准备好了！",
    status: {
      connecting: "正在连接……请稍等。",
      listening: "正在听……请说{target}！",
      listeningIntro: "正在听……",
      speaking: "Wika 正在说话……",
      ended: "练习结束。今天练得很好！",
      error: "出了点问题。",
    },
  },
  ht: {
    code: "ht",
    englishName: "Haitian Creole",
    nativeName: "Kreyòl Ayisyen",
    flag: "🇭🇹",
    startWord: "Kòmanse",
    voiceId: "zrSW32jq7VkNEcoH7dG7",
    transcriber: SCRIBE,
    englishWord: "anglè",
    greeting:
      "Bonjou! Mwen se Wika. Ann pratike {target}. Lè ou pare, di: mwen pare!",
    status: {
      connecting: "N ap konekte… yon ti moman.",
      listening: "M ap koute… pale an {target}!",
      listeningIntro: "M ap koute…",
      speaking: "Wika ap pale…",
      ended: "Pratik la fini. Bon travay jodi a!",
      error: "Gen yon pwoblèm.",
    },
  },
  ja: {
    code: "ja",
    englishName: "Japanese",
    nativeName: "日本語",
    flag: "🇯🇵",
    startWord: "スタート",
    // PLACEHOLDER: reuses the English multilingual voice (speaks Japanese via
    // eleven_multilingual_v2) until a hand-picked Japanese voice ID is provided.
    voiceId: "r1KmysJdVYZjJCm4mL3b",
    transcriber: SCRIBE,
    englishWord: "英語",
    greeting:
      "こんにちは！私はWikaです。{target}を練習しましょう。準備ができたら、「始めます」と言ってください！",
    status: {
      connecting: "接続中…少々お待ちください。",
      listening: "聞いています…{target}で話してください！",
      listeningIntro: "聞いています…",
      speaking: "Wikaが話しています…",
      ended: "練習終了。今日もよく頑張りました！",
      error: "問題が発生しました。",
    },
  },
};

export function getLanguage(code: LanguageCode): Language {
  return LANGUAGES[code];
}

export function practiceOptionsFor(native: LanguageCode): Language[] {
  if (native === "en") {
    return Object.values(LANGUAGES).filter((l) => l.code !== "en");
  }
  return [LANGUAGES.en];
}

/** Name of the target language expressed in the native language. */
export function targetLabelFor(native: LanguageCode, target: LanguageCode): string {
  if (target === "en") return LANGUAGES[native].englishWord;
  return LANGUAGES[target].englishName; // only English natives reach here
}

export function statusTextFor(native: LanguageCode, target: LanguageCode): StatusText {
  const label = targetLabelFor(native, target);
  const raw = LANGUAGES[native].status;
  const resolve = (s: string) => s.replaceAll("{target}", label);
  return {
    connecting: resolve(raw.connecting),
    listening: resolve(raw.listening),
    listeningIntro: resolve(raw.listeningIntro),
    speaking: resolve(raw.speaking),
    ended: resolve(raw.ended),
    error: resolve(raw.error),
  };
}

/** Transcriber for a pair, chosen by the non-English language (the pair always includes English). */
export function transcriberForPair(
  native: LanguageCode,
  target: LanguageCode
): TranscriberConfig {
  const nonEnglish = native === "en" ? target : native;
  return LANGUAGES[nonEnglish].transcriber;
}

/** Start-button label: the word "Start" in the native language, then in the target. */
export function startLabelFor(native: LanguageCode, target: LanguageCode): string {
  const a = LANGUAGES[native].startWord;
  const b = LANGUAGES[target].startWord;
  return a === b ? a : `${a} · ${b}`;
}
