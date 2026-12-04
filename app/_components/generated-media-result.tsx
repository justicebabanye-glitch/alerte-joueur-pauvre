"use client";

import type { GeneratedMedia } from "@/lib/generated-media";

const STATUS: Record<GeneratedMedia["status"], string> = {
  pending: "En attente", in_progress: "Création en cours", completed: "Terminé",
  failed: "Échec", cancelled: "Annulé", expired: "Expiré",
};
const KIND = { image: "Image", song: "Chanson", video: "Vidéo" };

export function GeneratedMediaResult({ result }: { readonly result: GeneratedMedia }) {
  const media = result.media;
  return (
    <section aria-label={`${KIND[result.kind]} générée`} className="my-3 max-w-xl space-y-3 rounded-xl border bg-card p-4">
      <p className="font-medium">{KIND[result.kind]} — {STATUS[result.status]}</p>
      <p className="whitespace-pre-wrap text-sm text-muted-foreground">{result.message}</p>
      {media?.mediaType.startsWith("image/") ? (
        <img alt="Image créée à partir de votre description" className="max-h-96 w-full rounded-lg object-contain" src={media.url} />
      ) : media?.mediaType.startsWith("audio/") ? (
        <audio aria-label="Écouter la chanson" className="w-full" controls preload="none" src={media.url} />
      ) : media?.mediaType.startsWith("video/") ? (
        <video aria-label="Regarder la vidéo" className="w-full rounded-lg" controls playsInline preload="metadata" src={media.url} />
      ) : null}
      {media ? (
        <div className="space-y-1 text-sm">
          <a className="underline underline-offset-4" download={media.filename} href={media.url} rel="noreferrer" target="_blank">Ouvrir / télécharger</a>
          {media.url.startsWith("https:") ? <p className="text-muted-foreground">Lien temporaire : téléchargez le fichier rapidement. Toute personne disposant du lien peut l’ouvrir.</p> : null}
        </div>
      ) : result.status === "pending" || result.status === "in_progress" ? (
        <p className="text-sm">Demandez « Vérifie ma vidéo » dans environ 30 secondes. Aucune nouvelle génération n’est nécessaire.</p>
      ) : null}
    </section>
  );
}
