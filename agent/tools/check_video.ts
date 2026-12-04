import { defineTool } from "eve/tools";
import { z } from "zod";
import { generatedMediaSchema, mediaModelOutput } from "../../lib/generated-media";
import { checkVideo } from "../../lib/openrouter-media";

export default defineTool({
  description: "Check an existing video using the statusToken from generate_video in this conversation. This never starts or charges for a new generation. Check once per user request, not in a tight polling loop.",
  inputSchema: z.object({ statusToken: z.string().min(1).max(4096) }),
  outputSchema: generatedMediaSchema,
  label: { start: () => "Vérifier la vidéo" },
  async execute({ statusToken }, ctx) {
    return checkVideo(statusToken, ctx.session.id, ctx.abortSignal);
  },
  toModelOutput: mediaModelOutput,
});
