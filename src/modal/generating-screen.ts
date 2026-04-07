import { setIcon } from "obsidian";
import { GenerationTask } from "../generator";

export interface GeneratingCallbacks {
  onMinimize: () => void;
  onAbort: () => void;
  registerCleanup: (fn: (() => void) | null) => void;
}

export function renderGeneratingScreen(
  contentEl: HTMLElement,
  modalEl: HTMLElement,
  mode: "insert" | "edit",
  task: GenerationTask,
  cb: GeneratingCallbacks
): { onConnect: () => void; onChunk: (chars: number) => void; stop: () => void } {
  contentEl.empty();

  modalEl.querySelector(".aic-minimize-btn")?.remove();
  const minimizeEl = modalEl.createDiv("aic-minimize-btn");
  minimizeEl.setAttribute("aria-label", "Minimize — keep generating in background");
  setIcon(minimizeEl, "minus");
  minimizeEl.addEventListener("click", cb.onMinimize);

  const closeBtn = modalEl.querySelector(".modal-close-button") as HTMLElement | null;
  const xHandler = (e: MouseEvent) => {
    if (task.status !== "generating") return;
    e.stopImmediatePropagation();
    e.preventDefault();
    showStopConfirm();
  };
  closeBtn?.addEventListener("click", xHandler, true);

  const header   = contentEl.createDiv("aic-header");
  const titleRow = header.createDiv("aic-title-row");
  setIcon(titleRow.createSpan("aic-icon aic-icon--spin"), "loader");
  titleRow.createSpan({ text: "AI Co-Author", cls: "aic-title" });
  header.createDiv({ text: mode === "insert" ? "Insert text" : "Edit selection", cls: "aic-subtitle" });

  const body     = contentEl.createDiv("aic-body aic-body--generating");
  const streamEl = body.createDiv("aic-stream-box").createDiv("aic-stream-placeholder");
  streamEl.textContent = "Waiting for response…";

  const footer    = contentEl.createDiv("aic-footer");
  const statusEl  = footer.createDiv("aic-status");
  statusEl.createDiv("aic-status-dot");
  const textEl    = statusEl.createDiv("aic-status-text");
  textEl.textContent = "Waiting for response…";
  footer.createDiv("aic-footer-spacer");
  const actionsEl = footer.createDiv("aic-footer-actions");

  const renderActionButtons = () => {
    actionsEl.empty();
    actionsEl.createEl("button", { text: "Stop", cls: "aic-btn aic-btn--ghost" })
      .addEventListener("click", showStopConfirm);
  };

  const showStopConfirm = () => {
    actionsEl.empty();
    actionsEl.createSpan({ text: "Stop generation?", cls: "aic-confirm-text" });
    const yesBtn = actionsEl.createEl("button", { text: "Yes, stop", cls: "aic-btn aic-btn--ghost" });
    actionsEl.createEl("button", { text: "Keep going", cls: "aic-btn aic-btn--primary" })
      .addEventListener("click", renderActionButtons);
    yesBtn.addEventListener("click", () => {
      closeBtn?.removeEventListener("click", xHandler, true);
      cb.onAbort();
    });
  };

  renderActionButtons();

  let phase: "waiting" | "generating" | "receiving" = "waiting";
  let lastChars = 0;

  const tick = () => {
    const elapsed = Math.floor((Date.now() - task.startMs) / 1000);
    if (phase === "waiting")         textEl.textContent = `Waiting for response… ${elapsed}s`;
    else if (phase === "generating") textEl.textContent = `Generating… ${elapsed}s`;
    else textEl.innerHTML = `Receiving · <b>${lastChars.toLocaleString()}</b> chars · ${elapsed}s`;
  };

  const timerId = window.setInterval(tick, 500);
  tick();

  cb.registerCleanup(() => {
    window.clearInterval(timerId);
    closeBtn?.removeEventListener("click", xHandler, true);
    modalEl.querySelector(".aic-minimize-btn")?.remove();
  });

  return {
    onConnect: () => {
      phase = "generating";
      streamEl.textContent = "Generating…";
      tick();
    },
    onChunk: (chars: number) => {
      lastChars = chars;
      if (phase !== "receiving") {
        phase = "receiving";
        streamEl.removeClass("aic-stream-placeholder");
        streamEl.addClass("aic-stream-text");
      }
      streamEl.textContent = task.accumulated;
      const b = streamEl.parentElement;
      if (b) b.scrollTop = b.scrollHeight;
      tick();
    },
    stop: () => window.clearInterval(timerId),
  };
}
