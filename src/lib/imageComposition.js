const SCENE_FRAMING = `Make the setting the subject of a wide 16:9 view. Give the sharpest detail to its surfaces. Let light and negative space draw the eye through the room or across the terrain. Keep the foreground free of people. If figures establish scale or carry the action, retain them as distant silhouettes, usually under a tenth of the frame height. Show their gesture and spacing, with faces and clothing details too small to resolve. Leave unoccupied places empty.`;

export function frameChapterScene(prompt) {
  return `${SCENE_FRAMING}\n\n${prompt}`;
}

export const IMAGE_COMPOSITION_INSTRUCTIONS = `Look for a place the reader could picture even with the people removed. Choose passages where spatial relationships, materials, weather or changing light give that place its character. In scenes driven by dialogue or action, look for the space around the speakers or the ground the action crosses. Skip passing mentions, reactions and descriptions of appearance alone.

Write a self-contained prompt for one instant. Lead with the place, the viewpoint and the light. ${SCENE_FRAMING}
Build depth from details the prose supplies. Where appropriate, frame a near edge with a dark mass, trace a line through the middle distance and let farther layers soften into the atmosphere. In a small interior, the view across a floor to a lit threshold can carry the whole image. In an open expanse, leave room around a distant landmark. Adapt the composition to the actual scale and mood of the passage.
Preserve the described proportions, colors and textures. Keep hidden structures out of sight and avoid turning metaphors into literal objects. Keep the focus clear at e-reader size. Avoid lettering, captions and watermarks.`;

export function chooseMockScene(candidates, style) {
  const spatial = /\b(across|above|below|beyond|behind|beneath|between|along|over|under|far|distant|high|wide|through)\b/g;
  const setting = /\b(room|hall|corridor|chamber|floor|wall|ceiling|doorway|window|pillar|column|tower|gate|courtyard|roof|street|bridge|road|city|garden|tree|forest|field|hill|mountain|valley|cliff|river|lake|sea|shore|desert|plain|sky|horizon)s?\b/g;
  const details = /\b(light|sunlight|shadows?|mist|fog|rain|snow|stone|marble|glass|wooden|iron|carved|polished|glowing)\b/g;
  let best = null;
  let bestScore = 0;
  for (const { anchorId, excerpt } of candidates) {
    const text = excerpt.toLowerCase();
    if (/^[“"]/.test(text)) continue;
    const places = new Set(text.match(setting));
    if (!places.size) continue;
    const score = places.size + new Set(text.match(details)).size + new Set(text.match(spatial)).size;
    if (score < 3 || score <= bestScore) continue;
    bestScore = score;
    best = {
      anchorId,
      prompt: `Illustrate the setting in ${style} style. Preserve its proportions, surfaces and light. No text. ${excerpt}`,
    };
  }
  return best;
}
