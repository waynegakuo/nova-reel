<div align="center">

# Nova Reel

### *AI-Powered Movie & TV Show Discovery Built with Angular 20, Firebase & Genkit*

[![Angular](https://img.shields.io/badge/Angular%2020-DD0031?style=for-the-badge&logo=angular&logoColor=white)](https://angular.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-039BE5?style=for-the-badge&logo=firebase&logoColor=white)](https://firebase.google.com/)
[![Genkit](https://img.shields.io/badge/Genkit%20AI-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://genkit.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

---

Nova Reel is a full-stack Angular SSR movie and TV discovery application powered by **The Movie Database (TMDB)**, **Firebase**, and **Google Genkit**. It pairs a distraction-free **Minimal Cinema** interface (Dark & Light Mode) with multimodal Gemini AI workflows for personalized recommendations, natural-language search, screenshot identification, review Q&A, and interactive trivia.

</div>

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/landing-dark.png" alt="Nova Reel Discover — Dark Mode" width="100%" />
  <br />
  <em>Full-bleed Hero Spotlight (Dark Mode) with transparent navigation, Watch Trailer modal, spotlight pager, sliding segmented tabs, and 2:3 poster catalog</em>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/landing-light.png" alt="Nova Reel Discover — Light Mode" width="100%" />
      <br />
      <em>Light Mode — seamless transition from cinema hero into clean matte light surfaces</em>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/media-details.png" alt="Media Details & Review Q&A" width="100%" />
      <br />
      <em>Media Details — trailer player, streaming providers, cast modal, Trivia & Review Q&amp;A</em>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/smart-recommendations.png" alt="Smart Recommendations" width="100%" />
      <br />
      <em>Smart Recommendations — natural-language mood &amp; theme discovery with query history</em>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/guess-the-movie.png" alt="Guess the Movie" width="100%" />
      <br />
      <em>Guess the Movie — multimodal screenshot identification powered by Gemini Vision</em>
    </td>
  </tr>
</table>

---

## Key Features

<table>
<tr>
<td width="50%" valign="top">

### Discovery & Watchlist
- **Hero Spotlight**: Full-bleed featured backdrop with smooth decode-gated reveal, A/B crossfades, 5-title pager controls, and an inline **Watch Trailer** modal.
- **Catalog & Search**: Joined sliding segmented control (**Movies**, **TV Shows**, **Favorites**), separated category filters (*Popular*, *Top Rated*, *Now Playing*, *Upcoming*, *On The Air*, *Airing Today*), debounced real-time search, and pagination.
- **Media Details**: Full overview, streaming Watch Providers by region, expandable Top Cast with actor biography & filmography modals, and Web Share / clipboard sharing.
- **Favorites & Shareable Watchlist**: Synced to Firestore with one-click shareable watchlist links (`/shared-watchlist`).

</td>
<td width="50%" valign="top">

### Genkit AI Experiences
- **For You**: Favorites-based recommendations cached in Firestore with two-stage ghost loading and automatic background refresh that surfaces **`New picks (N)`** without disrupting what you're viewing.
- **Smart Recommendations**: Natural-language prompts (e.g., *"Slow-burn detective thrillers with great twists"*) with local recommendation history.
- **Guess the Movie**: Upload any frame (`JPEG`, `PNG`, `WebP`) to identify the movie or TV show via Gemini multimodal vision + TMDB verification.
- **Review Q&A**: Slide-out conversational assistant on every title page grounded in real TMDB audience reviews.
- **Trivia Challenge & History**: Timed 30-second AI-generated multiple-choice trivia sessions with scoring, explanations, achievements, and persisted history.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Minimal Cinema UI & Brand Craft
- **Dual Dark & Light Mode**: Persisted via `ThemeService` with a zero-flash inline boot script and adaptive Nova Reel logo lockups.
- **Animated Nova Reel Projector Icon**: Custom inline vector replica of the Nova Reel camera with synchronized spinning film reels and advancing curved film strip for hero accents and active AI generation states.
- **Zero Generic Spinners**: Geometry-matched, GPU-composited ghost shimmer skeletons (`prefers-reduced-motion` aware) across every page.

</td>
<td width="50%" valign="top">

### Performance & SSR Architecture
- **Angular 20 SSR & Prerendering**: Static prerendering for `/` and dynamic SSR for `/details/:type/:id` (plus Open Graph / Twitter meta-tag injection for rich social previews).
- **TransferState + Stale-While-Revalidate**: TMDB lists and details hydrate synchronously from Angular `TransferState` (preventing hydration mismatch and skeleton flash) and silently revalidate in the background when stale.
- **SSR-Safe Auth & Self-Healing Posters**: Defers authenticated fetches until client Firebase Auth restores from IndexedDB; automatically resolves broken AI poster paths via TMDB.

</td>
</tr>
</table>

---

## Architecture Overview

```mermaid
flowchart LR
  subgraph Client["Angular 20 SSR App (Firebase Hosting / SSR)"]
    UI["Standalone Components + Signals\n(Dark/Light Theme, TransferState, SWR)"]
    Auth["Firebase Auth\n(Google Sign-In)"]
    FSClient["Firestore Client\n(Favorites, Watchlist, Trivia, Cache)"]
  end

  subgraph Functions["Firebase Cloud Functions v2 (africa-south1)"]
    TmdbFn["getTmdbData (onCall)"]
    RecsFlow["getRecommendationsFlow (onCallGenkit)"]
    GuessFn["guessMovieFromScreenshot (onCall)\n-> identifyMovieFromScreenshot (Flow)"]
    TriviaFlow["generateTriviaFlow (onCallGenkit)"]
    ChatFlow["aiReviewChat (onCallGenkit)"]
    TmdbTool["getTmdbDataTool (ai.defineTool)"]
  end

  subgraph External["AI & Data Services"]
    Gemini["Google AI / Gemini\n(@genkit-ai/google-genai)"]
    TMDB["TMDB REST API v3"]
    Storage["Firebase Storage\n(Temporary Signed Frames)"]
    FSAdmin["Firestore Admin"]
  end

  UI --> TmdbFn --> TMDB
  UI --> Auth
  UI --> FSClient
  UI --> RecsFlow --> Gemini
  UI --> GuessFn --> Storage
  GuessFn --> Gemini
  UI --> TriviaFlow --> Gemini
  UI --> ChatFlow --> Gemini

  RecsFlow --> TmdbTool --> TMDB
  RecsFlow --> FSAdmin
  GuessFn --> TmdbTool
  TriviaFlow --> TmdbTool
  ChatFlow --> TMDB
```

---

## How the AI Works with Genkit

All generative AI logic lives in [functions/src/index.ts](functions/src/index.ts), built on **Genkit (`genkit`, `@genkit-ai/google-genai`, `@genkit-ai/firebase`)** with **Firebase Telemetry** (`enableFirebaseTelemetry()`) enabled and exposed via **Firebase Cloud Functions v2** (`onCallGenkit` / `onCall` in `africa-south1`).

### 1. Genkit Setup & Shared TMDB Tool

Genkit is initialized once with the Google AI plugin and a default Gemini model, alongside a Zod-typed tool (`getTmdbDataTool`) so flows and Gemini tool-calling can fetch live, verifiable TMDB data:

```typescript
import { genkit } from 'genkit';
import { enableFirebaseTelemetry } from '@genkit-ai/firebase';
import { googleAI } from '@genkit-ai/google-genai';
import { z } from 'zod';

enableFirebaseTelemetry();

const ai = genkit({
  plugins: [googleAI({ apiKey: process.env.GEMINI_API_KEY })],
  model: googleAI.model('gemini-2.5-flash'), // Set your preferred Gemini model
});

export const getTmdbDataTool = ai.defineTool(
  {
    name: 'getTmdbData',
    description: 'Fetches movie or TV show data from TMDB using specific endpoint, ID, or query.',
    inputSchema: z.object({
      endpoint: z.string(),
      id: z.number().optional(),
      query: z.string().optional(),
    }),
    outputSchema: z.any(),
  },
  async ({ endpoint, id, query }) => {
    const url = constructTmdbUrl(endpoint, { id, query });
    return await executeTmdbRequest(url, 'getTmdbDataTool');
  }
);
```

### 2. The 4 Genkit AI Flows

| Feature | Genkit Flow / Function | How It Works |
| :--- | :--- | :--- |
| **For You & Smart Recommendations** | `getRecommendationsFlow` (`onCallGenkit`) | Reads the user's saved `favorites` from Firestore for taste context. In **Smart Recommendations** mode, analyzes the natural-language prompt for mood, genre, themes, and audience; in **For You** mode, recommends new titles while excluding existing favorites. Uses `ai.generate()` with `tools: [getTmdbDataTool]` and strict Zod JSON output (`RecommendationOutputSchema`), then verifies and hydrates every returned `poster_path` and `tmdbId` directly against TMDB before returning. |
| **Guess the Movie** | `guessMovieFromScreenshot` (`onCall`) + `identifyMovieFromScreenshot` (`ai.defineFlow`) | Accepts a base64 screenshot from the client, uploads it to a temporary path in Firebase Cloud Storage, generates a 15-minute signed URL, and passes it as multimodal `{ media: { url } }` input to Gemini to predict `{ title, type }`. Stage 2 queries TMDB via `getTmdbDataTool` to verify the match, compute a title-similarity confidence score, and enrich poster/overview/year before deleting the temporary file from Storage. |
| **Trivia Challenge** | `generateTriviaFlow` (`onCallGenkit`) | Fetches full TMDB metadata plus top 10 cast and key crew (*Director*, *Producer*, *Writer*, *Screenplay*) for the chosen title (or genre context), then generates structured, Zod-validated multiple-choice questions (`TriviaFlowOutputSchema`) with difficulty levels, explanations, and estimated duration. |
| **Review Q&A** | `aiReviewChat` (`onCallGenkit`) | Pulls real TMDB audience reviews and title overview on the server, injects them into a grounded `system` prompt, and appends the client's `chatHistory` + latest user message into `ai.generate({ messages })` for multi-turn sentiment analysis and Q&A. |

### 3. Caching & Resilience Strategy on the Frontend

- **For You Two-Stage Loading + Background Refresh**: On initial visit, the UI renders silent ghost skeletons while checking Firestore (`users/{uid}/recommendations/forYou`). On a cache hit, saved picks slot in with zero layout shift; 1 second later, `ForYouComponent` silently triggers `refreshForYouInBackground()` and either reveals a **`New picks (N)`** button + toast or notifies that picks are already up to date. On a cache miss, the skeleton smoothly expands to show the animated Nova Reel camera while Gemini generates fresh picks.
- **Self-Healing Posters**: If any cached or AI-generated recommendation has a broken or missing TMDB `poster_path`, `MediaCardComponent` automatically resolves the verified poster via TMDB details or search and fades it in cleanly.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Angular 20 (Standalone Components, Signals, SSR & Prerendering), SCSS Design Tokens, RxJS, AngularFire 20 |
| **Backend & AI** | Firebase Cloud Functions v2 (Node 22), Genkit (`^1.15.0`), `@genkit-ai/google-genai`, `@genkit-ai/firebase`, Zod |
| **Data & Auth** | Firebase Authentication (Google), Cloud Firestore, Firebase Storage, TMDB REST API v3 |
| **Hosting & SEO** | Firebase Hosting (with PR Preview Channels & SSR Open Graph meta-tag injection) |

---

## Getting Started

### Quick Start with Firebase Studio

<div align="center">

<a href="https://studio.firebase.google.com/import?url=https%3A%2F%2Fgithub.com%2Fwaynegakuo%2Fnova-reel">
  <picture>
    <source
      media="(prefers-color-scheme: dark)"
      srcset="https://cdn.firebasestudio.dev/btn/try_dark_32.svg">
    <source
      media="(prefers-color-scheme: light)"
      srcset="https://cdn.firebasestudio.dev/btn/try_light_32.svg">
    <img
      height="32"
      alt="Try in Firebase Studio"
      src="https://cdn.firebasestudio.dev/btn/try_blue_32.svg">
  </picture>
</a>

</div>

### Prerequisites

- **Node.js 22+** (required by `functions/package.json`)
- **Firebase CLI** (`npm install -g firebase-tools`)
- A **Firebase project on the Blaze plan** (required for Cloud Functions v2 & Secret Manager)
- A **TMDB API Read Access Token** (Bearer Token from [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api))
- A **Gemini API Key** (from [Google AI Studio](https://aistudio.google.com/app/apikey))

---

## Configuration & Setup

### 1. Install Dependencies

```bash
npm install
npm --prefix functions install
```

### 2. Create & Link Your Firebase Project

1. Create a project in the [Firebase Console](https://console.firebase.google.com/) and upgrade to the **Blaze** plan.
2. Enable the following Firebase services in the Console:
   - **Authentication** -> Enable **Google** sign-in provider.
   - **Firestore Database** -> Create a default database (Standard Edition).
   - **Storage** -> Enable Firebase Storage (used temporarily by **Guess the Movie** for signed frame analysis).
3. Enable **Secret Manager API** in the [Google Cloud Console](https://console.cloud.google.com/) for your project.
4. Log in and link the project:
   ```bash
   firebase login
   firebase use YOUR_PROJECT_ID
   ```

### 3. Configure Angular Environment Files

Register a Web App in Firebase Console (**Project settings -> Your apps**) and update both `src/environments/environment.ts` and `src/environments/environment.development.ts`:

```typescript
export const environment = {
  production: true, // false in environment.development.ts
  siteUrl: 'https://your-project.web.app',
  firebaseConfig: {
    apiKey: 'your-api-key',
    authDomain: 'your-project.firebaseapp.com',
    projectId: 'your-project-id',
    storageBucket: 'your-project.firebasestorage.app',
    messagingSenderId: '123456789',
    appId: 'your-app-id',
    measurementId: 'your-measurement-id',
  },
};
```

> **Note:** Cloud Functions are configured in region `africa-south1` in both `src/app/app.config.ts` and `functions/src/index.ts`. If you change regions, update both places to match.

### 4. Set Firebase Secrets & Local Env

Set your TMDB Bearer Token and Gemini API key in Firebase Secret Manager:

```bash
firebase functions:secrets:set TMDB_API_BEARER_TOKEN
firebase functions:secrets:set GEMINI_API_KEY
```

For local Functions development/emulation, create `functions/.env`:

```bash
echo "GEMINI_API_KEY=your_actual_gemini_api_key_here" > functions/.env
```

### 5. Deploy Functions & Run Locally

```bash
# 1. Build and deploy Cloud Functions (includes all Genkit flows + TMDB proxy)
npm --prefix functions run build
firebase deploy --only functions

# 2. Start the Angular SSR development server at http://localhost:4200
npm start
```

---

## Development Scripts

| Command | Description |
| :--- | :--- |
| `npm start` | Runs Angular dev server with SSR at `http://localhost:4200` |
| `npm run build` | Builds browser + SSR bundles and prerenders static routes into `dist/nova-reel` |
| `npm run serve:ssr:nova-reel` | Serves the production SSR Express app locally on port `4000` |
| `npm test` | Runs unit tests via Karma |
| `npm --prefix functions run build` | Compiles Firebase Cloud Functions & Genkit TypeScript (`functions/lib/`) |
| `firebase deploy --only functions` | Deploys Cloud Functions and Genkit flows |
| `firebase deploy --only hosting` | Deploys built Angular app to Firebase Hosting |

---

## Navigation Overview

| Route / Tab | Description |
| :--- | :--- |
| `/` (`Discover`) | Hero spotlight, **Movies** / **TV Shows** / **Favorites** segmented picker, category filters, and search |
| `/?tab=For You` | Personalized AI picks from your favorites with Firestore cache + background refresh |
| `/?tab=Smart Recommendations` | Natural-language AI movie & TV discovery with saved prompt history |
| `/?tab=Guess the Movie` | Upload a screenshot to identify the title with Gemini multimodal vision |
| `/details/:type/:id` | Full title page with trailer player, watch providers, cast modal, Trivia trigger, and Review Q&A |
| `/watchlist` & `/shared-watchlist` | Manage your personal watchlist and share encoded watchlist links |
| `/trivia` & `/trivia-history` | Timed AI trivia challenges and past session analytics |

---

## Resources

<div align="center">

[![Genkit Docs](https://img.shields.io/badge/Genkit-Documentation-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://genkit.dev/)
[![Firebase Docs](https://img.shields.io/badge/Firebase-Documentation-039BE5?style=for-the-badge&logo=firebase&logoColor=white)](https://firebase.google.com/docs)
[![Angular Docs](https://img.shields.io/badge/Angular-Documentation-DD0031?style=for-the-badge&logo=angular&logoColor=white)](https://angular.dev/overview)
[![TMDB API](https://img.shields.io/badge/TMDB-API%20Docs-01B4E4?style=for-the-badge&logo=themoviedatabase&logoColor=white)](https://developer.themoviedb.org/docs/getting-started)

</div>

---

<div align="center">

**MIT License** — See the [LICENSE](LICENSE) file for details.

*Movie and TV metadata provided by [TMDB](https://www.themoviedb.org/). Built with Angular, Firebase, Genkit, and Gemini.*

</div>
