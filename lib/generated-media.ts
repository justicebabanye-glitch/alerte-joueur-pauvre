import { z } from "zod";

export const generatedMediaSchema = z.object({
  type: z.literal("generated-media"),
  kind: z.enum(["image", "song", "video"]),
  status: z.enum(["pending", "in_progress", "completed", "failed", "cancelled", "expired"]),
  message: z.string(),
  jobId: z.string().optional(),
  statusToken: z.string().optional(),
  expiresAt: z.number().optional(),
  media: z.object({
    url: z.string().refine((value) => {
      if (/^data:(image\/(png|jpeg|webp)|audio\/(mpeg|wav)|video\/mp4);base64,[A-Za-z0-9+/=]+$/.test(value)) return true;
      try {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password;
      } catch { return false; }
    }),
    mediaType: z.enum(["image/png", "image/jpeg", "image/webp", "audio/mpeg", "audio/wav", "video/mp4"]),
    filename: z.string(),
  }).optional(),
});

export type GeneratedMedia = z.infer<typeof generatedMediaSchema>;

// Bytes and signed download links belong to the UI, not to the model's context.
export function mediaModelOutput(output: GeneratedMedia) {
  const { media, ...summary } = output;
  return { type: "json" as const, value: { ...summary, mediaAvailable: Boolean(media) } };
}
