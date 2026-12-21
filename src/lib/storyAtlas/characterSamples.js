const MAX_SAMPLE_CHARS = 36000;
const MAX_CHAPTER_SAMPLES = 100;
const APPEARANCE = /\b(?:hair|braids?|curls?|beard|eyes?|brows?|cheekbones?|complexion|skin|scars?|freckles|markings|tattoos?|stature|build|tall|slender|stocky|broad|elongated|wore|wearing|clad|dressed|robes?|coat|hood|hat|armou?r|fur|scales|feathers|wings?|horns?|claws?|paws?|tail|fins?|finned|webbed|hands|feet|snout|beak)\b/g;
const GAP = "\n…\n";

export function sampleChapterText(text, limit = 4800) {
  if (text.length <= limit) return text;

  // Reserve room for context, then favor descriptions that uniform sampling can miss.
  const lines = text.split("\n");
  const descriptions = lines
    .map((line, index) => ({
      index,
      score: new Set(line.toLowerCase().match(APPEARANCE)).size,
    }))
    .filter(({ score }) => score >= 2)
    .sort((a, b) => b.score - a.score);
  const selected = new Set();
  let remaining = limit;
  for (const { index } of descriptions) {
    const cost = lines[index].length + GAP.length;
    if (remaining - cost < limit * 0.2) continue;
    selected.add(index);
    remaining -= cost;
  }
  if (selected.size) {
    for (let i = 0; i < lines.length && remaining > GAP.length; i++) {
      if (selected.has(i) || !lines[i].trim() || lines[i] === "…") continue;
      lines[i] = lines[i].slice(0, remaining - GAP.length);
      selected.add(i);
      remaining -= lines[i].length + GAP.length;
    }
    return lines.filter((_, i) => selected.has(i)).join(GAP);
  }

  const width = Math.floor((limit - 2 * GAP.length) / 3);
  const middle = Math.floor((text.length - width) / 2);
  return [
    text.slice(0, width),
    text.slice(middle, middle + width),
    text.slice(-width),
  ].join(GAP);
}

export function boundedCharacterSamples(samples) {
  if (!Array.isArray(samples)) return [];
  const chapters = samples.filter((s) => typeof s === "string" && s.trim());
  const count = Math.min(chapters.length, MAX_CHAPTER_SAMPLES);
  if (!count) return [];
  const limit = Math.floor(MAX_SAMPLE_CHARS / count);
  return Array.from({ length: count }, (_, i) => {
    const index = Math.round((i * (chapters.length - 1)) / Math.max(1, count - 1));
    return sampleChapterText(chapters[index], limit);
  });
}
