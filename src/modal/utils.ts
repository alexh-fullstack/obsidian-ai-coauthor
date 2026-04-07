import { Editor, Notice, setIcon } from "obsidian";
import { GeminiAPIError } from "../gemini/client";

export function buildHeader(container: HTMLElement, icon: string, subtitle: string): HTMLElement {
  const header   = container.createDiv("aic-header");
  const titleRow = header.createDiv("aic-title-row");
  setIcon(titleRow.createSpan("aic-icon"), icon);
  titleRow.createSpan({ text: "AI Co-Author", cls: "aic-title" });
  header.createDiv({ text: subtitle, cls: "aic-subtitle" });
  return header;
}

export function buildSelect<T extends string>(
  container: HTMLElement,
  label: string,
  labelMap: Record<T, string>,
  current: T,
  onChange: (v: string) => void
) {
  const wrap   = container.createDiv("aic-meta-field");
  wrap.createDiv({ text: label, cls: "aic-label" });
  const select = wrap.createEl("select", { cls: "aic-select" });
  (Object.entries(labelMap) as [T, string][]).forEach(([val, text]) => {
    const opt = select.createEl("option", { text, attr: { value: val } });
    if (val === current) opt.selected = true;
  });
  select.addEventListener("change", () => onChange(select.value));
}

export function applyText(text: string, mode: "insert" | "edit", editor: Editor | null) {
  const trimmed = text.trim();
  if (!trimmed) return;

  if (!editor) {
    navigator.clipboard.writeText(trimmed);
    new Notice("AI Co-Author: no editor found — text copied to clipboard.", 4000);
    return;
  }

  if (mode === "edit" && editor.somethingSelected()) {
    editor.replaceSelection(trimmed);
    return;
  }

  const cursor = editor.getCursor();
  const before = editor.getRange({ line: 0, ch: 0 }, cursor);
  const needsNewline = before.length > 0 && /[^\n]$/.test(before);
  const needsSpace   = before.length > 0 && !/\s$/.test(before) && !/^\s/.test(trimmed);

  let insert = trimmed;
  if (needsNewline)    insert = "\n\n" + insert;
  else if (needsSpace) insert = " " + insert;

  const lastLine    = editor.lineCount() - 1;
  const afterCursor = editor.getRange(cursor, { line: lastLine, ch: editor.getLine(lastLine).length });
  if (afterCursor.length > 0 && !/^\s/.test(afterCursor)) insert += " ";

  editor.replaceRange(insert, cursor);
}

export function friendlyError(err: Error, modelName: string): string {
  if (err instanceof GeminiAPIError) {
    switch (err.status) {
      case 401: return "Invalid API key.";
      case 403: return "Access denied. Check your API key permissions.";
      case 404: return `Model "${modelName}" not found.`;
      case 429: return "Rate limit exceeded.";
      case 500: return "Gemini server error. Try again in a moment.";
      case 503: return "Gemini is temporarily unavailable.";
      default:  return err.message;
    }
  }
  if (err.name === "TypeError") return "Network error. Check your internet connection.";
  return err.message;
}

export function errorHint(err: Error): string {
  if (err instanceof GeminiAPIError) {
    if (err.status === 429) return "Wait a moment, then try again.";
    if (err.status === 401) return "Set your API key in Settings → AI Co-Author.";
    if (err.status === 404) return "Check the model name in Settings → AI Co-Author.";
  }
  return "";
}
