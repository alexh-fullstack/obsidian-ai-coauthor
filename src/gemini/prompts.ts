import { DocumentContext, describeCursorContext } from "../context";
import { InsertOptions, EditOptions, GenerationLanguage, GenerationStyle } from "../types";

function langInstruction(lang: GenerationLanguage): string {
  const map: Partial<Record<GenerationLanguage, string>> = {
    en: "Write exclusively in English, regardless of the document language.",
    ru: "Пиши исключительно на русском языке, независимо от языка документа.",
    zh: "请仅使用中文写作，与文档语言无关。",
    es: "Escribe exclusivamente en español, independientemente del idioma del documento.",
    fr: "Écris exclusivement en français, quelle que soit la langue du document.",
    de: "Schreibe ausschließlich auf Deutsch, unabhängig von der Sprache des Dokuments.",
    pt: "Escreva exclusivamente em português, independentemente do idioma do documento.",
    ar: "اكتب باللغة العربية حصراً، بغض النظر عن لغة المستند.",
    ja: "ドキュメントの言語に関わらず、日本語のみで書いてください。",
    ko: "문서 언어에 관계없이 한국어로만 작성하세요.",
    it: "Scrivi esclusivamente in italiano, indipendentemente dalla lingua del documento.",
    uk: "Пиши виключно українською мовою, незалежно від мови документа.",
    hi: "दस्तावेज़ की भाषा की परवाह किए बिना, केवल हिंदी में लिखें।",
    tr: "Belgenin dilinden bağımsız olarak yalnızca Türkçe yazın.",
  };
  return map[lang] ?? "IMPORTANT: Detect the language of the surrounding text and write exclusively in that language. Do not mix languages.";
}

function profanityInstruction(allow: boolean): string {
  return allow
    ? "Strong language, profanity, and explicit content are permitted where they serve the text."
    : "Avoid all profanity, strong language, and explicit content — keep the output clean.";
}

function styleInstruction(style: GenerationStyle): string {
  const map: Record<GenerationStyle, string> = {
    author:       "",
    formal:       "Apply a formal, academic writing style: sophisticated vocabulary, precise terminology, complex but well-structured sentences, objective tone, logical argumentation.",
    journalistic: "Apply a journalistic style: lead with the key fact, use the inverted pyramid, active voice, short paragraphs, neutral objective tone. Every sentence must earn its place.",
    poetic:       "Apply a literary, poetic style: rich imagery, metaphors, sensory details, attention to rhythm and sound, elevated diction. Prioritise aesthetic beauty over efficiency.",
    casual:       "Apply a conversational, casual tone: speak directly to the reader, use simple everyday words, contractions, occasional colloquialisms, warm and approachable.",
    minimalist:   "Apply a minimalist style in the tradition of Hemingway: very short declarative sentences, concrete nouns, strong active verbs, zero adverbs, zero filler. Show, don't tell.",
    dramatic:     "Apply a dramatic, cinematic style: vivid scene-setting, high emotional stakes, tension building, immersive sensory details, strong narrative momentum.",
    humorous:     "Apply a humorous, witty, ironic style: unexpected observations, playful wordplay, self-aware asides, light touch. Make the reader smile without undermining meaning.",
    scientific:   "Apply a precise, analytical, scientific style: logical structure, clear causal chains, evidence-based reasoning, neutral tone, well-defined terms. No vague claims.",
    stream:       "Apply a stream-of-consciousness style: fluid, associative, interior monologue, shifting perceptions, fragmented or run-on sentences where appropriate, raw and intimate.",
  };
  return map[style];
}

function buildStyleSection(ctx: DocumentContext, style: GenerationStyle, forEdit: boolean): string {
  const override = styleInstruction(style);
  if (override) {
    return `## Style Directive\n${override}\n\n## Text Context (for coherence${forEdit ? "" : " and vocabulary reference"})\n${ctx.fullText}`;
  }
  if (ctx.wordCount < 30) {
    return forEdit
      ? "NOTE: Very little context — apply a neutral but polished style."
      : "NOTE: The document is very short; infer a neutral but engaging style and match whatever style cues are present.";
  }
  return forEdit
    ? `## Writing Style Reference\nMatch the author's style exactly based on this text:\n\n${ctx.fullText}`
    : `## Writing Style Reference\nStudy the author's style, tone, vocabulary, sentence structure, and voice from this text:\n\n${ctx.fullText}`;
}

function buildInsertPrompt(ctx: DocumentContext, opts: InsertOptions): string {
  let quantityInstruction: string;
  switch (opts.type) {
    case "sentences":
      quantityInstruction = `Write exactly ${opts.quantity} sentence${opts.quantity > 1 ? "s" : ""} (each sentence should be up to ~20 words; total around ${opts.quantity * 15} words).`;
      break;
    case "paragraphs":
      quantityInstruction = `Write exactly ${opts.quantity} paragraph${opts.quantity > 1 ? "s" : ""} (each paragraph up to ~250 words).`;
      break;
    case "ai":
      quantityInstruction = "Write as much as you judge appropriate for the narrative context — neither too little to feel incomplete, nor too much to feel padded.";
      break;
    case "max":
      quantityInstruction = "Write as much high-quality content as possible — aim for at least 3000–5000 words. Do NOT stop early. Keep developing ideas, scenes, arguments, or narrative until you have exhausted the topic. Fill the output budget completely.";
      break;
  }

  const before = ctx.beforeCursor || "(nothing — this is the start of the document)";
  const after  = ctx.afterCursor  || "(nothing — this is the end of the document)";

  return `You are a skilled ghostwriter. Your sole job is to generate text seamlessly.

IMPORTANT (language): ${langInstruction(opts.language)}

${buildStyleSection(ctx, opts.style, false)}

## Insertion Point Context
${describeCursorContext(ctx)}

--- TEXT BEFORE CURSOR ---
${before}
--- TEXT AFTER CURSOR ---
${after}
--- END ---

## Task
${quantityInstruction}
${opts.userPrompt ? `\nAdditional instruction from the author: ${opts.userPrompt}` : ""}

## Rules (non-negotiable)
- Output ONLY the text to be inserted — no preamble, no meta-commentary, no quotation marks wrapping the output.
- Do NOT repeat text that already exists before or after the cursor.
- If text exists after the cursor, create a natural bridge to it.
- ${profanityInstruction(opts.allowProfanity)}`;
}

function buildEditPrompt(ctx: DocumentContext, opts: EditOptions): string {
  const selWords = ctx.selectionWordCount;
  let taskInstruction: string;
  switch (opts.type) {
    case "expand":
      taskInstruction = `Expand the selected text from its current ~${selWords} words to approximately ${Math.round(selWords * opts.ratio)} words (${opts.ratio}x longer). Add detail, texture, nuance, and supporting sentences while preserving the core meaning.`;
      break;
    case "shrink":
      taskInstruction = `Condense the selected text from its current ~${selWords} words to approximately ${Math.round(selWords / opts.ratio)} words (1/${opts.ratio} of the original). Preserve the essential meaning; cut filler, redundancy, and secondary details.`;
      break;
    case "modify":
      taskInstruction = opts.userPrompt
        ? `Rewrite the selected text according to this instruction: "${opts.userPrompt}". Preserve the author's overall style.`
        : "Rewrite the selected text to improve clarity, flow, and stylistic consistency with the surrounding text, while preserving its meaning.";
      break;
  }

  const before = ctx.beforeSelection || "(start of document)";
  const after  = ctx.afterSelection  || "(end of document)";

  return `You are a skilled ghostwriter and editor. Rewrite the selected passage seamlessly.

IMPORTANT (language): ${langInstruction(opts.language)}

${buildStyleSection(ctx, opts.style, true)}

## Document Context Around Selection
${describeCursorContext(ctx)}

--- TEXT BEFORE SELECTION ---
${before}
--- SELECTED TEXT (replace this) ---
${ctx.selectedText}
--- TEXT AFTER SELECTION ---
${after}
--- END ---

## Task
${taskInstruction}
${opts.userPrompt && opts.type !== "modify" ? `\nAdditional instruction from the author: ${opts.userPrompt}` : ""}

## Rules (non-negotiable)
- Output ONLY the replacement text — no preamble, no meta-commentary, no quotation marks wrapping the output.
- The output must flow seamlessly from the text before it and into the text after it.
- ${profanityInstruction(opts.allowProfanity)}`;
}

export function isEditOptions(opts: InsertOptions | EditOptions): opts is EditOptions {
  return opts.type === "expand" || opts.type === "shrink" || opts.type === "modify";
}

export function buildPrompt(ctx: DocumentContext, opts: InsertOptions | EditOptions): string {
  return isEditOptions(opts) ? buildEditPrompt(ctx, opts) : buildInsertPrompt(ctx, opts);
}

export function resolveMaxOutputTokens(opts: InsertOptions | EditOptions): number {
  if (isEditOptions(opts)) {
    return opts.type === "expand" && opts.ratio >= 3 ? 32768 : 16384;
  }
  switch (opts.type) {
    case "max":        return 65536;
    case "paragraphs": return Math.min(65536, opts.quantity * 2048);
    case "sentences":  return Math.min(8192,  opts.quantity * 128);
    default:           return 8192;
  }
}
