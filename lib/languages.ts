export type LanguageCode = "en" | "es" | "tl" | "zh" | "ht";
export type Level = "beginner" | "intermediate" | "advanced";

export type StatusText = {
  connecting: string;
  listening: string;
  speaking: string;
  ended: string;
  error: string;
};

export type Language = {
  code: LanguageCode;
  englishName: string;
  nativeName: string;
  flag: string;
  /** The word for "English" in this language (used to name the target for non-English natives). */
  englishWord: string;
  /** Hand-picked ElevenLabs voice for calls where this is the user's native language. */
  voiceId: string;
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
    voiceId: "r1KmysJdVYZjJCm4mL3b",
    englishWord: "English",
    greeting:
      "Hi! I'm Wika, your language practice partner. Ready to practice {target}? Let's get started!",
    status: {
      connecting: "Connecting… one moment.",
      listening: "Listening… speak in {target}!",
      speaking: "Wika is speaking…",
      ended: "Call ended. Great practice today!",
      error: "Something went wrong.",
    },
  },
  es: {
    code: "es",
    englishName: "Spanish",
    nativeName: "Español",
    flag: "🇲🇽",
    voiceId: "tTQzD8U9VSnJgfwC6HbY",
    englishWord: "inglés",
    greeting:
      "¡Hola! Soy Wika, tu compañera para practicar {target}. ¿Todo listo? ¡Empecemos!",
    status: {
      connecting: "Conectando… un momento.",
      listening: "Escuchando… ¡habla en {target}!",
      speaking: "Wika está hablando…",
      ended: "Llamada terminada. ¡Buen trabajo hoy!",
      error: "Algo salió mal.",
    },
  },
  tl: {
    code: "tl",
    englishName: "Tagalog",
    nativeName: "Tagalog",
    flag: "🇵🇭",
    voiceId: "OPouXJLzlYeaXfgM6Q7O",
    englishWord: "Ingles",
    greeting:
      "Kumusta! Ako si Wika, ang kasama mo sa pag-praktis ng {target}. Handa ka na ba? Simulan na natin!",
    status: {
      connecting: "Kumokonekta… sandali lang.",
      listening: "Nakikinig… magsalita sa {target}!",
      speaking: "Nagsasalita si Wika…",
      ended: "Tapos na ang tawag. Salamat sa pag-practice!",
      error: "May problema.",
    },
  },
  zh: {
    code: "zh",
    englishName: "Chinese",
    nativeName: "中文",
    flag: "🇨🇳",
    voiceId: "tOuLUAIdXShmWH7PEUrU",
    englishWord: "英语",
    greeting: "你好！我是 Wika，你的{target}练习伙伴。准备好了吗？我们开始吧！",
    status: {
      connecting: "正在连接……请稍等。",
      listening: "正在听……请说{target}！",
      speaking: "Wika 正在说话……",
      ended: "通话结束。今天练得很好！",
      error: "出了点问题。",
    },
  },
  ht: {
    code: "ht",
    englishName: "Haitian Creole",
    nativeName: "Kreyòl Ayisyen",
    flag: "🇭🇹",
    voiceId: "zrSW32jq7VkNEcoH7dG7",
    englishWord: "anglè",
    greeting:
      "Bonjou! Mwen se Wika, patnè ou pou pratike {target}. Ou pare? Ann kòmanse!",
    status: {
      connecting: "N ap konekte… yon ti moman.",
      listening: "M ap koute… pale an {target}!",
      speaking: "Wika ap pale…",
      ended: "Apèl la fini. Bon travay jodi a!",
      error: "Gen yon pwoblèm.",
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
    speaking: resolve(raw.speaking),
    ended: resolve(raw.ended),
    error: resolve(raw.error),
  };
}
