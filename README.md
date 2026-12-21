# Stitch

Upload an EPUB, pick a style and image model, and get back an illustrated EPUB. Stitch finds the passages worth drawing inside each story chapter, generates section art, and builds the new file in your browser. The server never stores your book or the finished download.

## Why I built this

I was deep in recent fiction — Dune, The Way of Kings, Eragon — and kept noticing how hard the authors work to show you what things look like. The problem was me. I couldn't keep up with the density of environments, characters, and scenes. I'd leave the page and search for fan art instead of leaning on what was already on it.

Bradbury does the thing I'm talking about in *Fahrenheit 451*: a girl on moonlit pavement, trees overhead "letting down their dry rain." That writing asks you to see the scene. I wanted help seeing it without breaking the read.

Stitch generates lore-aware images of characters and places as you go. Eventually this should live inside Kindle or iBooks — automatic art, or art from a highlight. Amazon and Apple don't offer that kind of extension yet, so for now it's a self-serve web app.

## What works today

- EPUB upload, in-browser preview, and local EPUB assembly
- Illustration modes: chapter opener or section art inside chapters
- Style and OpenRouter image model selection, with progress while it runs
- **Consistent Characters** in Pro reuses character images across chapter openers and section art.
- OpenRouter-backed prompt and image generation through Next.js API routes
- Mock mode for UI and EPUB plumbing without calling the provider (`API_USE_MOCKS=true`)

Stitch reads the first three story chapters by default. You can unlock the full book in Options. The EPUB file stays in your browser. When you click Visualize, Stitch sends the full text of each selected chapter through its API to OpenRouter and the selected model provider.

### Choosing what to illustrate

Stitch looks for passages where the author builds a distinct visual scene. A room that narrows toward a distant seat, for example, calls for a view down the length of the room so you can see how the architecture magnifies the person sitting there. A carefully described object or movement can also carry an illustration.

**Chapter openers** draw on the opening scene and avoid later reveals. **Section art** considers the whole chapter and places an illustration after the description it draws from. Several paragraphs may form one picture. Chapter length sets an upper limit on section art. Either mode can leave a chapter without art when the prose offers little visual detail.

## Interrupted generation

Stitch runs up to three image requests at a time per book. It retries rate limits, temporary text request failures and interrupted image downloads after 3, 10 and 30 seconds, or waits longer when the provider asks. If failures cluster, Stitch pauses new work and tries one request before restarting the queue. Key, permission and credit errors stop new requests immediately.

Stitch does not save unfinished work. Starting over generates the entire book again. Check your OpenRouter activity first, since requests that already finished may be billed again. If individual requests fail, the downloaded EPUB includes the work that finished.

## Consistent Characters

In **Options**, unlock Pro and turn on **Consistent Characters** before you select **Visualize**. The switch starts off. Stitch sends samples from the selected chapters to OpenRouter to identify up to ten recurring characters. It generates one reference sheet per character in your chosen style before illustrating the chapters.

For recognizable characters, Stitch sends the image model the relevant references that fit its input limit. Distant figures used for scale can stay anonymous. A disguise or a change of form can take precedence over the reference. If a reference fails, the scene can still use the character description. Results vary by model.

The art estimate counts the reference sheets once. Text generation and image input charges can add to the total. **Story Atlas** reuses the same images for up to six characters suitable to introduce at the beginning. Leave Story Atlas off to keep the reference sheets out of the EPUB.

## How it works

1. The browser parses the EPUB with EPUB.js (metadata, cover, table of contents, chapter HTML).
2. The browser skips front and back matter by label and extracts chapter text in reading order.
3. For chapter openers, `POST /api/generate-prompt` asks Claude Sonnet 5.5 to write one image prompt based on the chapter. For section art, `POST /api/select-illustration-sections` asks GPT-6.2 Sol to choose passages and write the image prompts.
4. `POST /api/generate-image` sends each prompt to the image model you chose.
5. The browser places art at chapter openings or after selected passages, then builds and downloads the new EPUB.

## Getting started

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Copy `.env.example` to `.env.local` and add at least `OPENROUTER_API_KEY` for real generations. Use `NEXT_PUBLIC_` only for values that must reach the browser; keep API keys unprefixed so they stay server-only.

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000

OPENROUTER_API_KEY=sk-or-v1-your-openrouter-key
OPENROUTER_MODEL=anthropic/claude-sonnet-5.5
OPENROUTER_ATLAS_MODEL=openai/gpt-6.2-sol

API_USE_MOCKS=false
```

`OPENROUTER_MODEL` overrides the chapter opener model. `OPENROUTER_ATLAS_MODEL` overrides the model for section art, cast planning, and Story Atlas. Story Atlas uses book metadata and public research. Consistent Characters on its own skips public research. You choose the image model in Options.

## Scripts

```bash
npm run dev      # local development
npm run lint     # ESLint
npm run build    # production build
npm run start    # production server
```

## Roadmap (from the app)

- Character glossary per book — names, descriptions, reference images
- ControlNets for tighter control over generated art

## Out of scope for now

PDF import, auth, payments, and server-side EPUB storage.

## Links

- About (`/about` when the app is running) — same story, plus a note about OpenRouter credits on a self-hosted instance
- [GitHub](https://github.com/greg-maceachern12/stitch)
