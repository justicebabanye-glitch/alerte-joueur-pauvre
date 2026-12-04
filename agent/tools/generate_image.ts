import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { generatedMediaSchema, mediaModelOutput } from "../../lib/generated-media";
import { generateImage } from "../../lib/openrouter-media";

export default defineTool({
  description: "Create one image from a description using OpenRouter. Paid request; approval required.",
  inputSchema: z.object({ prompt: z.string().trim().min(1).max(8000) }),
  outputSchema: generatedMediaSchema,
  approval: always(),
  label: { start: () => "Créer une image (crédits OpenRouter)" },
  async execute({ prompt }, ctx) {
    return generateImage(prompt, ctx.abortSignal);
  },
  toModelOutput: mediaModelOutput,
});
