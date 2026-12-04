import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { generatedMediaSchema, mediaModelOutput } from "../../lib/generated-media";
import { generateSong } from "../../lib/openrouter-media";

export default defineTool({
  description: "Create a sung song or instrumental with Lyria via OpenRouter. Describe language, genre, mood and desired lyrics. Paid request; approval required.",
  inputSchema: z.object({ prompt: z.string().trim().min(1).max(8000) }),
  outputSchema: generatedMediaSchema,
  approval: always(),
  label: { start: () => "Créer une chanson (crédits OpenRouter)" },
  async execute({ prompt }, ctx) {
    return generateSong(prompt, ctx.abortSignal);
  },
  toModelOutput: mediaModelOutput,
});
