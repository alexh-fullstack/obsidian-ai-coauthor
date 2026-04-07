import { App, PluginSettingTab, Setting, Notice } from "obsidian";
import type AICoAuthorPlugin from "../main";

export interface AICoAuthorSettings {
  apiKey: string;
  model: string;
  maxContextChars: number;
  minTextForStyleAnalysis: number;
  streamOutput: boolean;
}

export const GEMINI_MODELS = [
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash — free, 1M context (latest)" },
  { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash — free, 1M context" },
  { id: "gemini-2.0-flash-lite", label: "Gemini 2.0 Flash Lite — free, faster, smaller" },
  { id: "gemini-1.5-flash", label: "Gemini 1.5 Flash — free, 1M context, stable" },
];

// Gemini context window is 1M tokens ≈ ~3M chars; we cap at a practical limit
export const MAX_CONTEXT_CHARS = 200_000;

export const DEFAULT_SETTINGS: AICoAuthorSettings = {
  apiKey: "",
  model: "gemini-2.5-flash",
  maxContextChars: MAX_CONTEXT_CHARS,
  minTextForStyleAnalysis: 200,
  streamOutput: true,
};

export class AICoAuthorSettingTab extends PluginSettingTab {
  plugin: AICoAuthorPlugin;

  constructor(app: App, plugin: AICoAuthorPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "AI Co-Author" });

    new Setting(containerEl)
      .setName("Gemini API key")
      .setDesc("Get your key at aistudio.google.com")
      .addText((text) =>
        text
          .setPlaceholder("AIza…")
          .setValue(this.plugin.settings.apiKey)
          .onChange(async (value) => {
            this.plugin.settings.apiKey = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Model")
      .setDesc("Which Gemini model to use for generation")
      .addDropdown((drop) => {
        GEMINI_MODELS.forEach((m) => drop.addOption(m.id, m.label));
        // Allow custom model id if it's not in the list
        const known = GEMINI_MODELS.map((m) => m.id);
        if (!known.includes(this.plugin.settings.model)) {
          drop.addOption(this.plugin.settings.model, this.plugin.settings.model);
        }
        drop
          .setValue(this.plugin.settings.model)
          .onChange(async (value) => {
            this.plugin.settings.model = value;
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("Custom model ID")
      .setDesc("Override model with any Gemini model ID (leave blank to use dropdown above)")
      .addText((text) =>
        text
          .setPlaceholder("e.g. gemini-2.5-pro-exp-03-25")
          .setValue("")
          .onChange(async (value) => {
            if (value.trim()) {
              this.plugin.settings.model = value.trim();
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("Stream output")
      .setDesc("Show text as it is generated (recommended)")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.streamOutput)
          .onChange(async (value) => {
            this.plugin.settings.streamOutput = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Minimum text for style analysis")
      .setDesc("Characters needed to infer writing style. If document is shorter, you will be warned.")
      .addSlider((slider) =>
        slider
          .setLimits(50, 2000, 50)
          .setValue(this.plugin.settings.minTextForStyleAnalysis)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.minTextForStyleAnalysis = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Test API connection")
      .setDesc("Verify your API key works")
      .addButton((btn) =>
        btn.setButtonText("Test").onClick(async () => {
          btn.setButtonText("Testing…").setDisabled(true);
          try {
            const res = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models?key=${this.plugin.settings.apiKey}`
            );
            if (res.ok) {
              new Notice("✓ API key is valid", 3000);
            } else {
              const err = await res.json();
              new Notice(`✗ API error: ${err.error?.message ?? res.statusText}`, 5000);
            }
          } catch (e) {
            new Notice(`✗ Network error: ${(e as Error).message}`, 5000);
          } finally {
            btn.setButtonText("Test").setDisabled(false);
          }
        })
      );
  }
}
