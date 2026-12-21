import { visibleCharacterIds } from "@/lib/characterReferences";
import { chooseMockScene } from "@/lib/imageComposition";
import { escapeXml } from "./xhtml";

export const WORDS_PER_ILLUSTRATION = 1000;
export const MAX_SECTION_ILLUSTRATIONS_PER_CHAPTER = 6;

const ANCHOR_SELECTOR = "p, h2, h3, h4, h5, h6, blockquote, div, pre";
const BLOCK_SELECTOR = [
  ANCHOR_SELECTOR,
  "h1, article, section, main, aside, header, footer, nav, address, hr",
  "ol, ul, li, dl, dt, dd, table, tr, td, th, caption, figure, figcaption",
].join(", ");
const SKIP_TEXT_PATTERNS = [
  /^chapter\s+\d+$/i,
  /^contents?$/i,
  /^copyright$/i,
  /^all rights reserved/i,
  /^isbn\b/i,
  /^www\./i,
  /^https?:\/\//i,
];

function normalizeWhitespace(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function countWords(value) {
  const text = normalizeWhitespace(value);
  if (!text) return 0;
  return text.split(/\s+/).length;
}

function canAnchor(block, text) {
  return (
    block.matches?.(ANCHOR_SELECTOR) &&
    !block.querySelector(BLOCK_SELECTOR) &&
    !block.closest("figure") &&
    /[\p{L}\p{N}]/u.test(text) &&
    !SKIP_TEXT_PATTERNS.some((pattern) => pattern.test(text))
  );
}

export function getTargetIllustrationCount(wordCount, candidateCount = Infinity) {
  const words = Math.max(0, Number(wordCount) || 0);
  const candidates = Math.max(0, Number(candidateCount) || 0);
  return Math.min(
    Math.ceil(words / WORDS_PER_ILLUSTRATION),
    candidates,
    MAX_SECTION_ILLUSTRATIONS_PER_CHAPTER
  );
}

export function prepareChapterForSectionIllustrations(html, chapterIndex = 0) {
  const template = document.createElement("template");
  template.innerHTML = html || "";

  const candidates = [];
  let anchorCount = 0;
  let wordCount = 0;
  let text = "";

  function flush(block) {
    const excerpt = normalizeWhitespace(text);
    text = "";
    if (!excerpt) return;

    const passage = { kind: block.localName || "text", excerpt };
    if (canAnchor(block, excerpt)) {
      passage.anchorId = `stitch-ch-${chapterIndex + 1}-sec-${++anchorCount}`;
      block.setAttribute("data-stitch-anchor", passage.anchorId);
    }
    candidates.push(passage);
    wordCount += countWords(excerpt);
  }

  function visit(parent, block) {
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        text += node.data;
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.matches("script, style, template, svg, picture")) continue;
        if (node.matches("br")) {
          text += " ";
        } else if (node.matches(BLOCK_SELECTOR)) {
          flush(block);
          visit(node, node);
          flush(node);
        } else {
          visit(node, block);
        }
      }
    }
  }

  visit(template.content, template.content);
  flush(template.content);
  template.content.querySelectorAll("img, figure, picture, svg").forEach((node) => {
    node.remove();
  });

  return {
    html: template.innerHTML,
    candidates,
    targetCount: getTargetIllustrationCount(wordCount, anchorCount),
  };
}

export function buildFallbackSectionSelections({
  chapterTitle,
  imageStyle,
  candidates,
  targetCount,
}) {
  if (!(targetCount > 0)) return [];
  const scene = chooseMockScene(
    candidates.filter((candidate) => candidate.anchorId),
    imageStyle
  );
  if (!scene) return [];
  return [{
    ...scene,
    altText: `Illustration for ${chapterTitle || "this chapter"}`,
    caption: "Section illustration",
  }];
}

export function normalizeSectionSelections(selections, candidates, targetCount, cast = []) {
  const allowedAnchors = new Set(
    candidates.map((candidate) => candidate.anchorId).filter(Boolean)
  );
  const seenAnchors = new Set();
  const count = Math.min(
    Math.max(0, Number(targetCount) || 0),
    candidates.length
  );

  if (!Array.isArray(selections) || count === 0) return [];

  return selections
    .filter((selection) => {
      const anchorId = selection?.anchorId;
      if (
        !allowedAnchors.has(anchorId) ||
        seenAnchors.has(anchorId) ||
        typeof selection.prompt !== "string" ||
        !selection.prompt.trim()
      ) {
        return false;
      }
      seenAnchors.add(anchorId);
      return true;
    })
    .slice(0, count)
    .map((selection, index) => ({
      anchorId: selection.anchorId,
      ...(cast.length && {
        characterIds: visibleCharacterIds(selection.characterIds, cast),
      }),
      prompt: normalizeWhitespace(selection.prompt),
      altText:
        normalizeWhitespace(selection.altText) ||
        `Illustration for selected chapter section ${index + 1}`,
      caption: normalizeWhitespace(selection.caption) || "Section illustration",
    }));
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildIllustrationFigureHtml(illustration, src) {
  const alt = escapeXml(illustration.altText || "Section illustration");
  const caption = illustration.caption
    ? `<figcaption class="section-illustration__caption">${escapeXml(illustration.caption)}</figcaption>`
    : "";

  return `<figure class="section-illustration" epub:type="figure"><img class="section-illustration__image" src="${escapeXml(src)}" alt="${alt}"/>${caption}</figure>`;
}

/**
 * Find the index just after the full HTML element that carries the given
 * data-stitch-anchor, so illustrations can be placed below the passage.
 * Returns -1 when the anchor or a matching close tag cannot be found.
 */
function findInsertIndexAfterAnchoredElement(html, anchorId) {
  const openPattern = new RegExp(
    `<([a-z][a-z0-9]*)\\b[^>]*\\bdata-stitch-anchor="${escapeRegExp(anchorId)}"[^>]*>`,
    "i"
  );
  const openMatch = openPattern.exec(html);
  if (!openMatch) return -1;

  const tagName = openMatch[1].toLowerCase();
  const afterOpen = openMatch.index + openMatch[0].length;
  const tagPattern = new RegExp(`</?${escapeRegExp(tagName)}\\b[^>]*>`, "gi");
  tagPattern.lastIndex = afterOpen;

  let depth = 1;
  let match;
  while ((match = tagPattern.exec(html)) !== null) {
    const isClose = match[0].startsWith("</");
    depth += isClose ? -1 : 1;
    if (depth === 0) {
      return match.index + match[0].length;
    }
  }

  return -1;
}

/**
 * Inserts illustration markup as HTML strings (not live DOM nodes) so the browser
 * does not request EPUB-relative paths like /images/ch-001-ill-001.jpg during
 * client-side assembly. Figures are placed immediately after the anchored passage.
 */
export function insertIllustrationsIntoHtml(html, illustrations = []) {
  if (!illustrations.length) return html || "";

  const anchored = illustrations
    .filter(
      (illustration) =>
        illustration?.anchorId &&
        (illustration.imagePath || illustration.imageUrl)
    )
    .map((illustration) => ({
      illustration,
      insertAt: findInsertIndexAfterAnchoredElement(
        html || "",
        illustration.anchorId
      ),
    }))
    .filter((entry) => entry.insertAt >= 0)
    .sort((a, b) => b.insertAt - a.insertAt);

  if (anchored.length !== illustrations.length) {
    throw new Error("Stitch couldn't place an illustration after its passage. Export stopped and the images are still saved.");
  }

  let result = html || "";

  for (const { illustration, insertAt } of anchored) {
    const src = illustration.imagePath ?? illustration.imageUrl;
    const figureHtml = buildIllustrationFigureHtml(illustration, src);
    result = `${result.slice(0, insertAt)}${figureHtml}${result.slice(insertAt)}`;
  }

  return result;
}
