import { InsertOptions, EditOptions, GenerationLanguage, GenerationStyle, LANGUAGE_LABELS, STYLE_LABELS } from "../types";
import { buildHeader, buildSelect } from "./utils";
import { renderInsertSection, renderEditSection } from "./option-sections";

export interface OptionsState {
  mode: "insert" | "edit";
  insertType: InsertOptions["type"];
  insertQty: number;
  editType: EditOptions["type"];
  editRatio: number;
  language: GenerationLanguage;
  style: GenerationStyle;
  userPrompt: string;
  allowProfanity: boolean;
}

export function renderOptionsScreen(
  contentEl: HTMLElement,
  state: OptionsState,
  onGenerate: () => void
) {
  contentEl.empty();

  buildHeader(contentEl, "sparkles", state.mode === "insert" ? "Insert text" : "Edit selection");

  const body = contentEl.createDiv("aic-body");

  if (state.mode === "insert") {
    renderInsertSection(body, { type: state.insertType, qty: state.insertQty },
      (type, qty) => { state.insertType = type; state.insertQty = qty; });
  } else {
    renderEditSection(body, { type: state.editType, ratio: state.editRatio },
      (type, ratio) => { state.editType = type; state.editRatio = ratio; });
  }

  body.createDiv("aic-divider");

  const metaRow = body.createDiv("aic-meta-row");
  buildSelect(metaRow, "Style",    STYLE_LABELS,    state.style,    (v) => { state.style    = v as GenerationStyle; });
  buildSelect(metaRow, "Language", LANGUAGE_LABELS, state.language, (v) => { state.language = v as GenerationLanguage; });

  const profanityRow = body.createDiv("aic-toggle-row");
  const chk = profanityRow.createEl("input", { attr: { type: "checkbox", id: "aic-profanity" } });
  chk.checked = state.allowProfanity;
  chk.addEventListener("change", () => { state.allowProfanity = chk.checked; });
  profanityRow.createEl("label", { attr: { for: "aic-profanity" } })
    .createSpan({ text: "Allow profanity & explicit language", cls: "aic-toggle-label" });

  body.createDiv("aic-divider");

  const promptSection = body.createDiv("aic-section aic-section--grow");
  promptSection.createDiv({ text: "Optional instruction", cls: "aic-label" });
  const promptArea = promptSection.createEl("textarea", {
    cls: "aic-prompt aic-prompt--grow",
    attr: { placeholder: "Tell the AI what to write, what to avoid, a specific direction…" },
  });
  promptArea.value = state.userPrompt;
  promptArea.addEventListener("input", () => { state.userPrompt = promptArea.value; });

  const footer = contentEl.createDiv("aic-footer");
  footer.createDiv("aic-footer-spacer");
  const generateBtn = footer.createEl("button", { text: "Generate", cls: "aic-btn aic-btn--primary" });
  generateBtn.addEventListener("click", () => {
    generateBtn.setAttr("disabled", "true");
    generateBtn.textContent = "Starting…";
    onGenerate();
  });

  contentEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && document.activeElement !== promptArea) {
      e.preventDefault();
      generateBtn.click();
    }
  });
}
