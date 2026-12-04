# jts-agents

This is an [eve](https://eve.dev) agent bootstrapped with [`eve init`](https://eve.dev/docs/reference/cli#eve-init).

## Getting started

First, run the development server:

```bash
eve dev
```

The development TUI opens an interactive session where you can send messages to your agent.

Start by editing `agent/instructions.md` to define the agent's identity, purpose, tone, and response guidelines. Configure its model and runtime behavior in `agent/agent.ts`.

Add capabilities under `agent/`, including tools, connections, channels, skills, subagents, and schedules. eve reloads your changes as you work.

## Création de médias avec OpenRouter

Les outils `generate_image`, `generate_song` et `generate_video` demandent une
approbation avant chaque appel payant. Ils utilisent la clé du propriétaire du
projet ; les utilisateurs autorisés peuvent donc consommer ses crédits après
approbation. Conservez l’authentification existante et limitez l’accès au projet.

Dans les variables d’environnement du projet, ajoutez `OPENROUTER_API_KEY` côté
serveur pour **Preview** et **Production**, puis créez un nouveau déploiement.
Ne mettez jamais la clé dans le chat, Git ou une variable `NEXT_PUBLIC_`.

Modèles par défaut (disponibilité et tarifs à vérifier sur OpenRouter) :

| Usage | Modèle | Variable de remplacement facultative |
| --- | --- | --- |
| Images | `bytedance-seed/seedream-4.5` | `OPENROUTER_IMAGE_MODEL` |
| Chansons | `google/lyria-3-pro-preview` | `OPENROUTER_SONG_MODEL` |
| Vidéos | `google/veo-3.1` | `OPENROUTER_VIDEO_MODEL` |

Un remplacement doit accepter le même endpoint et le même contrat : Images API
avec sortie PNG/JPEG/WebP ; audio musical MP3/WAV par Chat Completions en streaming ;
vidéo 4 secondes, 720p, 16:9. Ce ne sont pas des sélecteurs de modèles arbitraires.
Le modèle principal de conversation reste inchangé.

Exemples : « Crée une image d’un paysage futuriste », « Crée une chanson afrobeat
en français sur l’espoir », « Crée une vidéo d’une fleur qui s’ouvre ».
Le chat affiche l’image, un lecteur audio ou vidéo et un lien de téléchargement.
Pour une vidéo en cours, demandez « Vérifie ma vidéo » après environ 30 secondes :
`check_video` lit uniquement le statut, sans relancer une génération payante.
Il n’y a pas de notification automatique en arrière-plan.

Les liens signés sont temporaires et donnent accès au fichier à toute personne
qui les possède. Téléchargez rapidement vos créations ; aucune médiathèque
permanente n’est configurée. Le suivi vidéo est lié à la conversation et expire
après 24 heures (ou une rotation de clé). Les sorties intégrées sont plafonnées à
20 Mio, avec une limite sur le flux encodé pour les chansons. Les générations
ne sont jamais réessayées automatiquement : après une interruption, vérifiez
l’activité OpenRouter avant de payer une nouvelle création.

Vérifications locales : `pnpm typecheck`, `pnpm build`. Pour le test fonctionnel,
utilisez un déploiement Preview avec la clé configurée et un compte autorisé :
création puis téléchargement d’une image, lecture d’une chanson avec voix,
soumission d’une vidéo puis suivi jusqu’au fichier final. Vérifiez aussi le refus
d’approbation, l’absence de clé et le manque de crédits. Les appels réels coûtent
des crédits ; une compilation seule ne prouve pas la génération de médias.

Références : [Images](https://openrouter.ai/docs/guides/overview/multimodal/image-generation),
[Audio](https://openrouter.ai/docs/guides/overview/multimodal/audio),
[Lyria](https://openrouter.ai/google/lyria-3-pro-preview),
[Vidéos](https://openrouter.ai/docs/guides/overview/multimodal/video-generation).

## Learn more

To learn more about eve, explore these resources:

- [eve documentation](https://eve.dev/docs) — learn about eve's features and authoring APIs.
- [eve on GitHub](https://github.com/vercel/eve) — view the source and contribute.

## Deploy on Vercel

Deploy your agent to [Vercel](https://vercel.com) from the project root:

```bash
eve deploy
```

`eve deploy` links a Vercel project if needed and deploys the agent to production. See the [eve deployment documentation](https://eve.dev/docs/guides/deployment/vercel) for authentication, environment variables, and deployment options.
