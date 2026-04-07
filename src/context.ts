import { Editor } from "obsidian";

export type CursorPosition = "start" | "middle" | "end";

export interface DocumentContext {
  fullText: string;
  beforeCursor: string;
  afterCursor: string;
  selectedText: string;
  beforeSelection: string;
  afterSelection: string;
  hasSelection: boolean;
  cursorPosition: CursorPosition;
  wordCount: number;
  selectionWordCount: number;
}

export function extractContext(editor: Editor, maxChars = 200_000): DocumentContext {
  const fullText = editor.getValue();
  const hasSelection = editor.somethingSelected();

  let beforeCursor = "", afterCursor = "", selectedText = "";
  let beforeSelection = "", afterSelection = "";

  if (hasSelection) {
    const from = editor.getCursor("from");
    const to   = editor.getCursor("to");
    selectedText    = editor.getSelection();
    beforeSelection = fullText.slice(0, editor.posToOffset(from));
    afterSelection  = fullText.slice(editor.posToOffset(to));
    beforeCursor    = beforeSelection;
    afterCursor     = afterSelection;
  } else {
    const offset = editor.posToOffset(editor.getCursor());
    beforeCursor = fullText.slice(0, offset);
    afterCursor  = fullText.slice(offset);
  }

  const insertOffset = fullText.length - afterCursor.length;
  const totalLen = fullText.length;
  let cursorPosition: CursorPosition = "middle";
  if (insertOffset <= 0) {
    cursorPosition = "start";
  } else if (insertOffset >= totalLen) {
    cursorPosition = "end";
  } else {
    const ratio = insertOffset / Math.max(totalLen, 1);
    cursorPosition = ratio < 0.1 ? "start" : ratio > 0.9 ? "end" : "middle";
  }

  const halfMax = Math.floor(maxChars / 2);
  const truncBefore = (t: string, l: number) => t.length > l ? "…" + t.slice(t.length - l) : t;
  const truncAfter  = (t: string, l: number) => t.length > l ? t.slice(0, l) + "…" : t;
  const truncatedFullText = fullText.length > maxChars
    ? fullText.slice(0, Math.floor(maxChars * 0.7)) + "\n…[document truncated]…"
    : fullText;

  return {
    fullText: truncatedFullText,
    beforeCursor:    truncBefore(beforeCursor, halfMax),
    afterCursor:     truncAfter(afterCursor, halfMax),
    selectedText,
    beforeSelection: truncBefore(beforeSelection, halfMax),
    afterSelection:  truncAfter(afterSelection, halfMax),
    hasSelection,
    cursorPosition,
    wordCount:          countWords(fullText),
    selectionWordCount: countWords(selectedText),
  };
}

function countWords(text: string): number {
  return text.trim() === "" ? 0 : text.trim().split(/\s+/).length;
}

export function describeCursorContext(ctx: DocumentContext): string {
  if (ctx.cursorPosition === "start")
    return "The cursor is at the very beginning of the document. The generated text will become the opening of the piece.";
  if (ctx.cursorPosition === "end")
    return "The cursor is at the end of the document. The generated text will be appended as a continuation.";
  return "The cursor is in the middle of the document. The generated text must bridge naturally between what precedes and what follows.";
}

export function hasEnoughStyleContext(ctx: DocumentContext, minChars: number): boolean {
  return ctx.fullText.replace(/\s+/g, " ").trim().length >= minChars;
}
