import { Plugin, Editor, MarkdownView, Menu, Notice, setIcon } from "obsidian";
import { AICoAuthorModal } from "./src/modal/index";
import { AICoAuthorSettings, DEFAULT_SETTINGS, AICoAuthorSettingTab } from "./src/settings";
import { GenerationTask } from "./src/generator";

export default class AICoAuthorPlugin extends Plugin {
  settings: AICoAuthorSettings;
  activeTask: GenerationTask | null = null;
  private statusBarEl: HTMLElement | null = null;
  private statusBarTimer: number | null = null;

  async onload() {
    await this.loadSettings();
    this.addSettingTab(new AICoAuthorSettingTab(this.app, this));
    this.initStatusBar();

    this.addCommand({
      id: "ai-coauthor-insert",
      name: "Insert text at cursor",
      editorCallback: (editor: Editor, view: MarkdownView) => this.openModal(editor, view, "insert"),
    });

    this.addCommand({
      id: "ai-coauthor-edit",
      name: "Edit selected text",
      editorCallback: (editor: Editor, view: MarkdownView) => {
        const mode = editor.somethingSelected() ? "edit" : "insert";
        if (!editor.somethingSelected())
          new Notice("AI Co-Author: No text selected — opening Insert mode instead.", 3000);
        this.openModal(editor, view, mode);
      },
    });

    this.registerEvent(
      this.app.workspace.on("editor-menu", (menu: Menu, editor: Editor, view: MarkdownView) => {
        menu.addSeparator();
        if (editor.somethingSelected()) {
          menu.addItem((item) =>
            item.setTitle("AI Co-Author: Edit selection").setIcon("wand-2")
              .onClick(() => this.openModal(editor, view, "edit"))
          );
        } else {
          menu.addItem((item) =>
            item.setTitle("AI Co-Author: Insert text").setIcon("sparkles")
              .onClick(() => this.openModal(editor, view, "insert"))
          );
        }
      })
    );
  }

  openModal(editor: Editor, view: MarkdownView, mode: "insert" | "edit") {
    if (this.activeTask && this.activeTask.status !== "error") {
      new AICoAuthorModal(this.app, this, editor, view, mode, this.activeTask).open();
      return;
    }
    new AICoAuthorModal(this.app, this, editor, view, mode).open();
  }

  // ── Status bar ────────────────────────────────────────────────────────────

  private initStatusBar() {
    const el = this.addStatusBarItem();
    el.addClass("aic-sb");
    el.style.display = "none";
    el.addEventListener("click", () => this.onStatusBarClick());
    this.statusBarEl = el;
  }

  updateStatusBar() {
    const el = this.statusBarEl;
    if (!el) return;

    const task = this.activeTask;
    if (!task) {
      el.style.display = "none";
      this.clearStatusBarTimer();
      return;
    }

    el.style.display = "";
    el.empty();
    el.createSpan({ text: "AI Co-Author", cls: "aic-sb-name" });
    el.createSpan({ text: "·", cls: "aic-sb-sep" });

    if (task.status === "generating") {
      el.addClass("aic-sb--generating");
      el.removeClass("aic-sb--done");
      el.removeClass("aic-sb--error");
      const textEl = el.createSpan("aic-sb-text");
      setIcon(el.createSpan("aic-sb-icon"), "loader-2");

      const refresh = () => {
        const elapsed = Math.floor((Date.now() - task.startMs) / 1000);
        const chars   = task.accumulated.length;
        textEl.textContent = chars > 0 ? `${Math.round(chars / 1000)}k · ${elapsed}s` : `${elapsed}s`;
      };
      refresh();
      this.clearStatusBarTimer();
      this.statusBarTimer = window.setInterval(refresh, 1000);

    } else if (task.status === "done") {
      this.clearStatusBarTimer();
      el.removeClass("aic-sb--generating");
      el.addClass("aic-sb--done");
      el.removeClass("aic-sb--error");
      setIcon(el.createSpan("aic-sb-icon"), "check-circle-2");
      const secs  = ((task.elapsedMs ?? 0) / 1000).toFixed(1);
      el.createSpan({ text: `Done · ${Math.round(task.accumulated.length / 1000)}k · ${secs}s`, cls: "aic-sb-text" });

    } else if (task.status === "error") {
      this.clearStatusBarTimer();
      el.removeClass("aic-sb--generating");
      el.removeClass("aic-sb--done");
      el.addClass("aic-sb--error");
      setIcon(el.createSpan("aic-sb-icon"), "alert-circle");
      el.createSpan({ text: "Error — click to retry", cls: "aic-sb-text" });
    }
  }

  private onStatusBarClick() {
    const task = this.activeTask;
    if (!task) return;
    if (task.status === "error") {
      new AICoAuthorModal(this.app, this, task.editor, task.view, task.mode).open();
      this.clearTask();
    } else {
      new AICoAuthorModal(this.app, this, null, null, null, task).open();
    }
  }

  // ── Task management ───────────────────────────────────────────────────────

  setTask(task: GenerationTask) {
    this.clearTask();
    this.activeTask = task;
    this.updateStatusBar();
  }

  clearTask() {
    this.clearStatusBarTimer();
    this.activeTask = null;
    this.updateStatusBar();
  }

  private clearStatusBarTimer() {
    if (this.statusBarTimer !== null) {
      window.clearInterval(this.statusBarTimer);
      this.statusBarTimer = null;
    }
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  onunload() {
    this.clearStatusBarTimer();
    this.activeTask?.abort();
  }
}
