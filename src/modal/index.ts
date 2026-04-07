import { App, Modal, Editor, MarkdownView, Notice, setIcon } from "obsidian";
import type AICoAuthorPlugin from "../../main";
import { extractContext, hasEnoughStyleContext } from "../context";
import { InsertOptions, EditOptions } from "../types";
import { buildPrompt, resolveMaxOutputTokens } from "../gemini/prompts";
import { GenerationTask, runTask } from "../generator";
import { buildHeader, applyText, friendlyError, errorHint } from "./utils";
import { OptionsState, renderOptionsScreen } from "./options-screen";
import { renderGeneratingScreen } from "./generating-screen";

export class AICoAuthorModal extends Modal {
  private plugin: AICoAuthorPlugin;
  private editor: Editor | null;
  private view: MarkdownView | null;
  private task: GenerationTask | null;
  private _cleanup: (() => void) | null = null;
  private state: OptionsState;

  constructor(
    app: App,
    plugin: AICoAuthorPlugin,
    editor: Editor | null,
    view: MarkdownView | null,
    mode: "insert" | "edit" | null,
    task?: GenerationTask
  ) {
    super(app);
    this.plugin = plugin;
    this.editor = editor;
    this.view   = view;
    this.task   = task ?? null;
    this.state  = {
      mode: mode ?? task?.mode ?? "insert",
      insertType: "sentences", insertQty: 1,
      editType: "expand", editRatio: 2,
      language: "auto", style: "author",
      userPrompt: "", allowProfanity: true,
    };
  }

  onOpen() {
    this.modalEl.addClass("ai-coauthor-modal");
    if (this.task) {
      if (this.task.status === "done") {
        this.renderPreview(this.task.accumulated, this.task.elapsedMs ?? 0);
      } else if (this.task.status === "generating") {
        this.attachToTask(this.task);
      } else {
        this.editor = this.task.editor;
        this.view   = this.task.view;
        this.task   = null;
        this.renderOptions();
      }
    } else {
      this.renderOptions();
    }
  }

  onClose() {
    this._cleanup?.();
    this._cleanup = null;
    this.task?.detach();
    this.contentEl.empty();
  }

  private renderOptions() {
    this._cleanup?.();
    this._cleanup = null;
    this.modalEl.querySelector(".aic-minimize-btn")?.remove();
    renderOptionsScreen(this.contentEl, this.state, () =>
      this.startGeneration().catch((e) => {
        console.error("[AI Co-Author]", e);
        this.renderError(e instanceof Error ? e : new Error(String(e)));
      })
    );
  }

  private async startGeneration() {
    if (!this.plugin.settings.apiKey) {
      new Notice("AI Co-Author: Please set your Gemini API key in Settings.", 5000);
      return;
    }
    const editor = this.editor;
    const view   = this.view;
    if (!editor || !view) {
      new Notice("AI Co-Author: No editor context — please open the modal from within a note.", 5000);
      return;
    }
    const ctx = extractContext(editor, this.plugin.settings.maxContextChars);

    if (!hasEnoughStyleContext(ctx, this.plugin.settings.minTextForStyleAnalysis)) {
      if (ctx.wordCount === 0) { new Notice("AI Co-Author: The document is empty.", 5000); return; }
      new Notice(`AI Co-Author: Only ${ctx.wordCount} words — style matching may be limited.`, 4000);
    }

    const s = this.state;
    const opts: InsertOptions | EditOptions = s.mode === "insert"
      ? { type: s.insertType, quantity: s.insertQty, userPrompt: s.userPrompt, language: s.language, style: s.style, allowProfanity: s.allowProfanity }
      : { type: s.editType,   ratio:    s.editRatio, userPrompt: s.userPrompt, language: s.language, style: s.style, allowProfanity: s.allowProfanity };

    const task = new GenerationTask(editor, view, s.mode, buildPrompt(ctx, opts), resolveMaxOutputTokens(opts), this.plugin.settings);
    this.task = task;
    this.plugin.setTask(task);
    runTask(task).then(() => this.plugin.updateStatusBar());
    this.attachToTask(task);
  }

  private attachToTask(task: GenerationTask) {
    const { onConnect, onChunk, stop } = renderGeneratingScreen(
      this.contentEl, this.modalEl, this.state.mode, task, {
        onMinimize: () => {
          task.detach();
          this.plugin.updateStatusBar();
          this._cleanup?.();
          this._cleanup = null;
          this.close();
          new Notice("AI Co-Author: generating in background — watch the status bar.", 3000);
        },
        onAbort: () => { task.abort(); this.plugin.clearTask(); this.close(); },
        registerCleanup: (fn) => { this._cleanup = fn; },
      }
    );
    task.attach({
      onConnect,
      onChunk: (chars) => onChunk(chars),
      onDone:  () => { stop(); this.renderPreview(task.accumulated, task.elapsedMs ?? 0); },
      onError: (err) => { stop(); if (this.task === task) this.renderError(err); },
    });
  }

  private renderPreview(text: string, elapsedMs: number) {
    this._cleanup?.();
    this._cleanup = null;
    const { contentEl } = this;
    contentEl.empty();

    this.modalEl.querySelector(".aic-minimize-btn")?.remove();
    const minimizeEl = this.modalEl.createDiv("aic-minimize-btn");
    minimizeEl.setAttribute("aria-label", "Close — result available in status bar");
    setIcon(minimizeEl, "minus");
    minimizeEl.addEventListener("click", () => this.close());

    buildHeader(contentEl, "check-circle", this.state.mode === "insert" ? "Insert text" : "Edit selection");

    const body = contentEl.createDiv("aic-body aic-body--generating");
    const ta   = body.createEl("textarea", { cls: "aic-preview" });
    ta.value   = text;
    requestAnimationFrame(() => ta.focus());

    const footer   = contentEl.createDiv("aic-footer");
    const statusEl = footer.createDiv("aic-status");
    statusEl.createDiv("aic-status-dot aic-status-dot--done");
    statusEl.createDiv("aic-status-text").innerHTML =
      `Done · <b>${text.length.toLocaleString()}</b> chars · ${(elapsedMs / 1000).toFixed(1)}s`;

    const actionsEl = footer.createDiv("aic-footer-actions");
    const acceptBtn = actionsEl.createEl("button", { text: "Accept", cls: "aic-btn aic-btn--primary" });
    acceptBtn.addEventListener("click", () => {
      applyText(ta.value, this.state.mode, this.task?.editor ?? this.editor);
      this.plugin.clearTask();
      this.close();
    });
    actionsEl.createEl("button", { text: "Regenerate", cls: "aic-btn aic-btn--secondary" })
      .addEventListener("click", () => {
        if (!this.editor && this.task) { this.editor = this.task.editor; this.view = this.task.view; }
        this.plugin.clearTask();
        this.task = null;
        this.renderOptions();
      });
    actionsEl.createEl("button", { text: "Discard", cls: "aic-btn aic-btn--ghost" })
      .addEventListener("click", () => { this.plugin.clearTask(); this.close(); });

    contentEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); acceptBtn.click(); }
    });
  }

  private renderError(err: Error) {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.querySelector(".aic-minimize-btn")?.remove();

    const header   = contentEl.createDiv("aic-header");
    const titleRow = header.createDiv("aic-title-row");
    setIcon(titleRow.createSpan("aic-icon aic-icon--error"), "alert-circle");
    titleRow.createSpan({ text: "Error", cls: "aic-title" });

    const body = contentEl.createDiv("aic-body");
    body.createDiv({ text: friendlyError(err, this.plugin.settings.model), cls: "aic-error-msg" });
    const hint = errorHint(err);
    if (hint) body.createDiv({ text: hint, cls: "aic-error-hint" });

    const footer = contentEl.createDiv("aic-footer");
    footer.createDiv("aic-footer-spacer");
    footer.createEl("button", { text: "Try again", cls: "aic-btn aic-btn--primary" })
      .addEventListener("click", () => { this.plugin.clearTask(); this.task = null; this.renderOptions(); });
    footer.createEl("button", { text: "Close", cls: "aic-btn aic-btn--ghost" })
      .addEventListener("click", () => this.close());
  }
}
