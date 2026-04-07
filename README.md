# AI Co-Author

An Obsidian plugin that uses Google Gemini to write and edit text directly in your notes — matching your style, language, and tone automatically.

**Edit mode — expand, shrink, or rewrite a selection**
![Edit options](screenshots/edit-options.png)

**Result after generation — edit, accept, or regenerate**
![Generation result](screenshots/generation-result.png)

## What it does

**Insert mode** — places the cursor where you want new text and generates it: a sentence, a paragraph, or as much as possible. The AI reads your document to match your voice.

**Edit mode** — select any text and choose to expand it, shrink it, or rewrite it based on your instruction. The result replaces the selection seamlessly.

Both modes support:
- **10 writing styles** — Author's style, Formal, Journalistic, Poetic, Conversational, Minimalist, Dramatic, Humorous, Scientific, Stream of consciousness
- **15 languages** — Auto-detect, English, Russian, Chinese, Spanish, French, German, Portuguese, Arabic, Japanese, Korean, Italian, Ukrainian, Hindi, Turkish
- **Optional instruction** — give the AI a specific direction before generating
- **Profanity toggle** — allow or restrict explicit language per generation
- **Background generation** — minimize the window while the AI works; pick up the result from the status bar

## Setup

1. Get a free API key at [aistudio.google.com](https://aistudio.google.com)
2. In Obsidian: **Settings → AI Co-Author → Gemini API key**
3. Choose a model (Gemini 2.5 Flash recommended)

## Usage

| Action | How |
|--------|-----|
| Insert text at cursor | Command palette → *AI Co-Author: Insert text at cursor* |
| Edit selected text | Select text → right-click → *AI Co-Author: Edit selection* |
| Reopen last result | Click the status bar indicator |

After generation finishes, you can **Accept**, **Regenerate**, or **Discard** the result. The textarea is editable before accepting.

## Settings

| Setting | Description |
|---------|-------------|
| Gemini API key | Your key from Google AI Studio |
| Model | Which Gemini model to use |
| Stream output | Show text as it streams (recommended) |
| Min text for style analysis | How much of your writing is needed to infer style |

## Requirements

- Obsidian 1.4.0 or later
- A free Google AI Studio API key
