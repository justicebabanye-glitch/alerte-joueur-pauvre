import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { generatedMediaSchema, mediaModelOutput } from "../../lib/generated-media";
import { generateVideo } from "../../lib/openrouter-media";

export default defineTool({
  description: "Submit one 4-second 720p landscape video on OpenRouter. Returns a statusToken for check_video. Paid request; approval required. Never resubmit to check progress.",
  inputSchema: z.object({ prompt: z.string().trim().min(1).max(8000) }),
  outputSchema: generatedMediaSchema,
  approval: always(),
  label: { start: () => "Créer une vidéo 4 s, 720p (crédits OpenRouter)" },
  async execute({ prompt }, ctx) {
    return generateVideo(prompt, ctx.session.id, ctx.abortSignal);
  },
  toModelOutput: mediaModelOutput,
});
