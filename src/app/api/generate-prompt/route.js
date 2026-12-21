import { handlePost } from "@/lib/api/handleRoute";
import { generateImagePrompt } from "@/lib/api/promptGeneration";

export async function POST(request) {
  return handlePost(
    request,
    async ({ bookTitle, chapterTitle, chapterText, imageStyle, cast }) => {
      const response = await generateImagePrompt(
        bookTitle,
        chapterTitle,
        imageStyle,
        chapterText,
        cast
      );
      if (typeof response === "string") return Response.json({ response });
      return Response.json({
        response: response.prompt,
        characterIds: response.characterIds,
      });
    },
    "POST /api/generate-prompt"
  );
}
