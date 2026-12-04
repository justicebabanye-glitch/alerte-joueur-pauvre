import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { generatedMediaSchema, type GeneratedMedia } from "./generated-media";

const ORIGIN = "https://openrouter.ai";
const MAX_BYTES = 20 * 1024 * 1024;
const promptSchema = z.string().trim().min(1).max(8000);
const jobSchema = z.object({
  id: z.string().min(1),
  polling_url: z.string().url().optional(),
  status: generatedMediaSchema.shape.status,
  urls: z.array(z.string().url()).optional(),
  unsigned_urls: z.array(z.string().url()).optional(),
  expires_at: z.number().optional(),
});

function apiKey() {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key) throw new Error("Ajoutez OPENROUTER_API_KEY aux variables du projet, puis redéployez. Ne transmettez pas cette clé dans le chat.");
  return key;
}

function videoUrl(value: string) {
  const url = new URL(value);
  if (url.origin !== ORIGIN || !url.pathname.startsWith("/api/v1/videos/") || url.username || url.password || url.hash) {
    throw new Error("Adresse de suivi OpenRouter non autorisée.");
  }
  return url.href;
}

async function request(path: string, signal: AbortSignal, body?: unknown) {
  const key = apiKey();
  const url = path.startsWith("/") ? `${ORIGIN}/api/v1${path}` : videoUrl(path);
  let response: Response;
  try {
    response = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(240_000)]),
      redirect: "error",
      cache: "no-store",
    });
  } catch {
    throw new Error(body === undefined
      ? "Lecture OpenRouter interrompue. Réessayez uniquement la vérification du statut."
      : "Résultat OpenRouter inconnu après interruption. Une génération peut avoir été facturée : vérifiez l’activité OpenRouter avant toute nouvelle demande. Ne relancez pas automatiquement.");
  }
  if (!response.ok) {
    await response.body?.cancel();
    const reason: Record<number, string> = {
      400: "Paramètres ou modèle non pris en charge.",
      401: "Clé OpenRouter absente ou invalide.",
      402: "Crédits OpenRouter insuffisants.",
      403: "Accès au modèle ou plafond de dépenses bloqué.",
      404: "Modèle, tâche ou fournisseur indisponible.",
      429: "Limite de requêtes OpenRouter atteinte.",
    };
    throw new Error(`OpenRouter (${response.status}) : ${reason[response.status] ?? "Service indisponible."} Ne relancez pas automatiquement une génération payante.`);
  }
  return response;
}

async function readLimited(response: Response, limit = MAX_BYTES): Promise<Buffer> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("OpenRouter n’a renvoyé aucun contenu.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error("Résultat trop volumineux pour le chat (20 Mio). La génération a pu réussir : ne la relancez pas automatiquement.");
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}

async function json(response: Response): Promise<unknown> {
  return JSON.parse((await readLimited(response, MAX_BYTES * 1.4)).toString("utf8"));
}

function sign(value: string) {
  return createHmac("sha256", apiKey()).update(`jts-video:${value}`).digest("base64url");
}

export function createStatusToken(pollingUrl: string, sessionId: string) {
  const data = Buffer.from(JSON.stringify({ url: videoUrl(pollingUrl), sessionId, expires: Date.now() + 24 * 60 * 60 * 1000 })).toString("base64url");
  return `${data}.${sign(data)}`;
}

export function readStatusToken(token: string, sessionId: string) {
  const [data, signature, extra] = token.split(".");
  if (!data || !signature || extra) throw new Error("Suivi vidéo invalide.");
  const expected = Buffer.from(sign(data));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error("Suivi vidéo invalide.");
  const payload = z.object({ url: z.string(), sessionId: z.string(), expires: z.number() }).parse(JSON.parse(Buffer.from(data, "base64url").toString()));
  if (payload.sessionId !== sessionId || payload.expires < Date.now()) throw new Error("Suivi vidéo expiré ou réservé à une autre conversation.");
  return videoUrl(payload.url);
}

export async function generateImage(prompt: string, signal: AbortSignal): Promise<GeneratedMedia> {
  const result = z.object({
    data: z.array(z.object({ url: z.string().optional(), b64_json: z.string().optional(), media_type: z.enum(["image/png", "image/jpeg", "image/webp"]).optional() })).min(1),
    expires_at: z.number().optional(),
  }).parse(await json(await request("/images", signal, {
    model: process.env.OPENROUTER_IMAGE_MODEL || "bytedance-seed/seedream-4.5",
    prompt: promptSchema.parse(prompt), n: 1, response_format: "url",
  })));
  const image = result.data[0]!;
  if (!image.url && !image.b64_json) throw new Error("Aucune image reçue. Ne relancez pas automatiquement.");
  const mediaType = image.media_type ?? "image/png";
  return generatedMediaSchema.parse({
    type: "generated-media", kind: "image", status: "completed",
    message: "Image créée. Téléchargez-la avant l’expiration du lien.", expiresAt: result.expires_at,
    media: { url: image.url ?? `data:${mediaType};base64,${image.b64_json}`, mediaType, filename: `jts-image.${mediaType === "image/jpeg" ? "jpg" : mediaType.split("/")[1]}` },
  });
}

// Lyria can send independently padded base64 chunks or fragments of one payload.
export function decodeAudio(chunks: string[]) {
  const value = chunks.join("");
  if (!/^[A-Za-z0-9+/=]+$/.test(value)) throw new Error("Audio OpenRouter invalide.");
  return Buffer.concat((value.match(/[A-Za-z0-9+/]+={0,2}/g) ?? []).map((part) => Buffer.from(part, "base64")));
}

export async function generateSong(prompt: string, signal: AbortSignal): Promise<GeneratedMedia> {
  const response = await request("/chat/completions", signal, {
    model: process.env.OPENROUTER_SONG_MODEL || "google/lyria-3-pro-preview",
    messages: [{ role: "user", content: promptSchema.parse(prompt) }],
    modalities: ["text", "audio"], stream: true,
  });
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Aucun flux musical reçu.");
  const decoder = new TextDecoder();
  const audio: string[] = [];
  let buffer = "", text = "", size = 0, finished = false;
  const chunkSchema = z.object({
    error: z.unknown().optional(),
    choices: z.array(z.object({
      delta: z.object({ content: z.string().nullish(), audio: z.object({ data: z.string().optional(), transcript: z.string().optional() }).nullish() }).optional(),
    })).optional(),
  });
  function line(value: string) {
    if (!value.startsWith("data:")) return;
    const data = value.slice(5).trim();
    if (data === "[DONE]") { finished = true; return; }
    if (!data) return;
    const chunk = chunkSchema.parse(JSON.parse(data));
    if (chunk.error) throw new Error("La génération musicale a échoué. Ne relancez pas automatiquement.");
    const delta = chunk.choices?.[0]?.delta;
    if (delta?.audio?.data) audio.push(delta.audio.data);
    text += delta?.content ?? delta?.audio?.transcript ?? "";
  }
  try {
    while (!finished) {
      const { done, value } = await reader.read();
      if (done) { buffer += decoder.decode(); if (buffer.trim()) line(buffer); break; }
      size += value.byteLength;
      if (size > MAX_BYTES) throw new Error("Chanson trop volumineuse pour le chat. Ne relancez pas automatiquement.");
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop()!;
      for (const item of lines) { line(item.replace(/\r$/, "")); if (finished) break; }
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
  if (!finished) throw new Error("Flux musical incomplet. La génération a pu être facturée ; ne relancez pas automatiquement.");
  if (!audio.length) throw new Error("Le modèle n’a renvoyé aucun audio. Ne présentez pas les paroles seules comme une chanson générée.");
  const bytes = decodeAudio(audio);
  const isWav = bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WAVE";
  const isMp3 = bytes.toString("ascii", 0, 3) === "ID3" || (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0);
  if (!isWav && !isMp3) throw new Error("Format musical non reconnu (MP3 ou WAV attendu). Ne relancez pas automatiquement.");
  const mediaType = isWav ? "audio/wav" : "audio/mpeg";
  return { type: "generated-media", kind: "song", status: "completed", message: text.slice(0, 8000) || "Chanson créée.", media: { url: `data:${mediaType};base64,${bytes.toString("base64")}`, mediaType, filename: `jts-chanson.${isWav ? "wav" : "mp3"}` } };
}

export async function generateVideo(prompt: string, sessionId: string, signal: AbortSignal): Promise<GeneratedMedia> {
  const job = jobSchema.parse(await json(await request("/videos", signal, {
    model: process.env.OPENROUTER_VIDEO_MODEL || "google/veo-3.1",
    prompt: promptSchema.parse(prompt), duration: 4, resolution: "720p", aspect_ratio: "16:9",
  })));
  if (!job.polling_url) throw new Error("Vidéo soumise mais suivi absent. Vérifiez l’activité OpenRouter ; ne soumettez pas une seconde génération.");
  return { type: "generated-media", kind: "video", status: job.status, jobId: job.id,
    statusToken: createStatusToken(job.polling_url, sessionId),
    message: "Création de la vidéo lancée (4 s, 720p). Le suivi permet de vérifier cette tâche sans créer une nouvelle vidéo." };
}

export async function checkVideo(token: string, sessionId: string, signal: AbortSignal): Promise<GeneratedMedia> {
  const pollingUrl = readStatusToken(token, sessionId);
  const job = jobSchema.parse(await json(await request(pollingUrl, signal)));
  const output: GeneratedMedia = { type: "generated-media", kind: "video", status: job.status, jobId: job.id, statusToken: token, expiresAt: job.expires_at,
    message: job.status === "completed" ? "Vidéo prête. Téléchargez-la avant expiration du lien." : ["failed", "cancelled", "expired"].includes(job.status) ? "La vidéo n’a pas abouti. Aucune nouvelle génération n’a été lancée." : "Vidéo en cours. Demandez une nouvelle vérification dans environ 30 secondes." };
  if (job.status === "completed") {
    let url = job.urls?.[0];
    if (!url) {
      const contentUrl = job.unsigned_urls?.[0];
      if (!contentUrl) throw new Error("Vidéo terminée mais aucun contenu disponible. Conservez le suivi et réessayez sa lecture, pas sa génération.");
      const content = new URL(videoUrl(contentUrl));
      const polling = new URL(pollingUrl);
      if (content.pathname !== `${polling.pathname}/content`) throw new Error("Le contenu vidéo ne correspond pas à cette tâche.");
      const response = await request(content.href, signal);
      const bytes = await readLimited(response);
      url = `data:video/mp4;base64,${bytes.toString("base64")}`;
    }
    output.media = { url, mediaType: "video/mp4", filename: "jts-video.mp4" };
  }
  return generatedMediaSchema.parse(output);
}
