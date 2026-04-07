export type GenerationLanguage =
  | "auto" | "en" | "ru" | "zh" | "es" | "fr"
  | "de"   | "pt" | "ar" | "ja" | "ko" | "it"
  | "uk"   | "hi" | "tr";

export const LANGUAGE_LABELS: Record<GenerationLanguage, string> = {
  auto: "Auto",       en: "English",    ru: "Русский",    zh: "中文",
  es: "Español",      fr: "Français",   de: "Deutsch",    pt: "Português",
  ar: "العربية",      ja: "日本語",      ko: "한국어",      it: "Italiano",
  uk: "Українська",   hi: "हिन्दी",     tr: "Türkçe",
};

export type GenerationStyle =
  | "author" | "formal" | "journalistic" | "poetic" | "casual"
  | "minimalist" | "dramatic" | "humorous" | "scientific" | "stream";

export const STYLE_LABELS: Record<GenerationStyle, string> = {
  author:       "Author's style",
  formal:       "Formal / Academic",
  journalistic: "Journalistic",
  poetic:       "Poetic / Literary",
  casual:       "Conversational",
  minimalist:   "Minimalist",
  dramatic:     "Dramatic / Cinematic",
  humorous:     "Humorous / Ironic",
  scientific:   "Scientific",
  stream:       "Stream of consciousness",
};

export interface InsertOptions {
  type: "sentences" | "paragraphs" | "ai" | "max";
  quantity: number;
  userPrompt: string;
  language: GenerationLanguage;
  style: GenerationStyle;
  allowProfanity: boolean;
}

export interface EditOptions {
  type: "expand" | "shrink" | "modify";
  ratio: number;
  userPrompt: string;
  language: GenerationLanguage;
  style: GenerationStyle;
  allowProfanity: boolean;
}

export type GeminiOptions = InsertOptions | EditOptions;
