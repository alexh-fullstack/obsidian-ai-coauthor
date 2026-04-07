import { Editor, MarkdownView } from "obsidian";
import { AICoAuthorSettings } from "./settings";
import { generateTextStream, generateText } from "./gemini/client";
import { InsertOptions, EditOptions } from "./types";

export type TaskStatus = "generating" | "done" | "error";

export interface TaskCallbacks {
  onConnect?: () => void;
  onChunk?: (chars: number, accumulated: string) => void;
  onDone?: (chars: number, elapsedMs: number) => void;
  onError?: (err: Error) => void;
}

export class GenerationTask {
  status: TaskStatus = "generating";
  accumulated = "";
  error?: Error;
  startMs = Date.now();
  elapsedMs?: number;
  abortController = new AbortController();

  private cbs: TaskCallbacks = {};

  constructor(
    public readonly editor: Editor,
    public readonly view: MarkdownView,
    public readonly mode: "insert" | "edit",
    public readonly prompt: string,
    public readonly maxTokens: number,
    public readonly settings: AICoAuthorSettings
  ) {}

  attach(callbacks: TaskCallbacks) {
    this.cbs = callbacks;
    if (this.status === "done") {
      callbacks.onDone?.(this.accumulated.length, this.elapsedMs ?? 0);
    } else if (this.status === "error" && this.error) {
      callbacks.onError?.(this.error);
    }
  }

  detach() { this.cbs = {}; }
  abort()  { this.abortController.abort(); }

  _notifyConnect() { this.cbs.onConnect?.(); }

  _notifyChunk(text: string) {
    this.accumulated = text;
    this.cbs.onChunk?.(text.length, text);
  }

  _notifyDone() {
    this.status = "done";
    this.elapsedMs = Date.now() - this.startMs;
    this.cbs.onDone?.(this.accumulated.length, this.elapsedMs);
  }

  _notifyError(err: Error) {
    this.status = "error";
    this.error = err;
    this.cbs.onError?.(err);
  }
}

export async function runTask(task: GenerationTask): Promise<void> {
  const { settings, prompt, maxTokens } = task;
  try {
    if (settings.streamOutput) {
      await generateTextStream(
        settings.apiKey, settings.model, prompt,
        (_delta, accumulated) => task._notifyChunk(accumulated),
        task.abortController.signal, maxTokens,
        () => task._notifyConnect()
      );
    } else {
      task._notifyConnect();
      const text = await generateText(settings.apiKey, settings.model, prompt, maxTokens);
      task._notifyChunk(text);
    }
    task._notifyDone();
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
    task._notifyError(e instanceof Error ? e : new Error(String(e)));
  }
}
