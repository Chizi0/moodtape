# Moodtape

> A journal that turns your day into a playlist.

Write or speak about your day. Moodtape asks a couple of questions to understand
how you feel and what you need right now — to **lift** your mood, **keep** it where
it is, or **soften** it — then builds a playlist for that on the streaming platform
of your choice. Save it with a name and date, and a mood sticker marks the day on
your calendar.

> **Status:** MVP complete and deployed at <https://moodtape-puce.vercel.app> for personal use (sign-in is limited to an allowlist). Write or dictate entries, do an AI mood check-in, get a mood-matched playlist, save it to Spotify, keep named, dated playlists in a library, and see each day's mood on a calendar. Installable on phones; synced across devices.

## How it works

1. **Journal** — type an entry or record it with your voice.
2. **Check in** — answer 2–3 short questions about your state of mind and what you need.
3. **Mood model** — your entry is placed on two axes, *valence* (sad ↔ happy) and
   *energy* (calm ↔ excited), plus a direction: lift, keep, or soften.
4. **Playlist** — an AI model picks songs that move from where you are toward where
   you want to be; each song is matched on your streaming service and saved as a playlist.
5. **Calendar** — each day gets a sticker for its mood, so you can look back and reopen
   any entry or playlist.

## Product Requirements (PRD)

> Retrospective MVP specification. Target users, KPI thresholds and launch gates are proposed for validation, not evidence of achieved outcomes.

### Problem statement

Music recommendations based primarily on listening history do not always reflect how listeners feel or how they want to feel in the moment. Searching for the right music can introduce unnecessary decision friction. Moodtape transforms personal reflections into intentional, context-aware music experiences through AI-powered mood analysis and playlist generation.

### Target users

- Primary: music enthusiasts who use music to navigate emotions, people who journal or practice daily self-reflection, and listeners who experience decision fatigue when selecting music.
- Secondary: people developing a journaling habit or exploring the relationship between their moods and music preferences.

### Goals and non-goals

| Goals | Non-goals |
| --- | --- |
| Reduce effort required to find emotionally relevant music | Diagnose mental health conditions or provide therapy |
| Generate personalized playlists aligned with user intent | Replace existing streaming platforms |
| Encourage consistent self-reflection | Automatically decide how users should feel |
| Give users control over emotional direction | Monetize sensitive journal data |
| Build a privacy-conscious journaling experience | Make clinical claims about mood improvement |

### User stories

- As a user, I want to journal through text or voice so I can express myself with minimal friction.
- As a user, I want contextual follow-up questions rather than an unexplained assumption about how I feel.
- As a user, I want to choose whether to lift, keep or soften my mood so I retain control.
- As a listener, I want playlists reflecting my emotional intent and music preferences.
- As a returning user, I want to revisit named, dated playlists and previous entries through my library and calendar.
- As a privacy-conscious user, I want to control, export and delete my personal information.

### Requirements

| Priority | Requirement | Acceptance criteria |
| --- | --- | --- |
| P0 | Text and voice journaling | Users can create and save entries using supported input methods; text remains available when speech recognition is unavailable. |
| P0 | AI-powered check-in | Generate 2–3 contextual follow-up questions based on the entry. |
| P0 | Mood-to-Need engine | Represent mood using valence and energy, respecting the user's selected lift, keep or soften direction. |
| P0 | Playlist generation | Recommend 15–25 songs aligned with emotional intent and stated preferences. |
| P0 | Spotify integration | Match recommended tracks and create a private playlist for authorized users; handle unmatched tracks and failed requests transparently. |
| P0 | Privacy and data ownership | Disclose third-party data processing; validate account isolation and export/deletion controls before launch. |
| P1 | Personal music preferences | Incorporate explicit preferences into recommendations. |
| P1 | Playlist library | Allow users to name, save and revisit dated playlists. |
| P1 | Mood calendar | Display mood stickers and provide access to previous entries. |
| P2 | Expanded streaming integrations | Extend native playlist creation beyond Spotify; distinguish outbound links from native integrations. |
| P2 | Mood insights | Explore historical patterns without clinical interpretation. |

### Success metrics

**North Star Metric:** Weekly emotionally relevant playlist experiences, defined as completed journal-to-playlist sessions that users rate as aligned with their emotional intent.

| KPI | Proposed validation target |
| --- | --- |
| First-session activation | ≥75% of users starting their first journal-to-playlist flow complete it |
| Playlist relevance | ≥80% positive ratings among rated playlists |
| Playlist save rate | ≥60% of generated playlists saved |
| Time to first playlist | Under 3 minutes median, including check-in |
| Track matching accuracy | ≥95% correct artist and track matches on a labeled test set |
| Seven-day retention | ≥35% of activated users return on day seven |
| Playlist generation reliability | ≥95% successful generation requests |
| Data isolation | Zero unauthorized cross-account access in validation tests |

These targets require user research and instrumentation; they are not measured results. Use consent-based, privacy-preserving measurement without recording raw journal content in analytics. Track feedback response rates alongside relevance scores to identify selection bias.

### Launch plan

1. **MVP development (complete):** text and voice journaling, AI mood check-in, Mood-to-Need playlist generation, Spotify playlist creation, library and mood calendar are implemented and deployed to Vercel for personal use, with accounts, sync, data export/deletion, security hardening and per-user rate limits.
2. **Private beta:** deploy to a controlled environment, recruit invited users within streaming API access limits, and evaluate emotional relevance, usability, matching accuracy and failure handling. Test privacy controls and account isolation.
3. **Launch readiness:** resolve critical issues, validate deletion and export, verify authentication and third-party integrations, establish consent-based measurement, and confirm streaming platform access requirements before expanding availability.
4. **Growth and iteration:** expand native streaming integrations, improve personalization through explicit feedback, explore optional reminders and non-clinical mood trends, and prioritize releases using adoption, retention and research.

### Product guardrails

Moodtape is a personal reflection and music discovery product, not a medical or mental health service. AI mood interpretations are estimates; users retain control of emotional intent. Sensitive journal information must not be used for advertising or unnecessary tracking. Communicate AI and speech-service data processing transparently, and do not imply that recommendations diagnose or treat a condition.

## Tech stack

| Area | Choice |
|---|---|
| App | [Next.js](https://nextjs.org) (App Router), TypeScript, Tailwind CSS — web first, installable as a PWA |
| AI | [Claude API](https://docs.anthropic.com) for mood analysis, questions and song selection |
| Data & auth | [Supabase](https://supabase.com) (Postgres with row-level security) |
| Music | Spotify Web API first; Apple Music, YouTube Music and Deezer later |
| Voice | Browser Web Speech API (with a hosted transcription option later) |
| Hosting | [Vercel](https://vercel.com) |

## Getting started

Requires Node.js 20.9 or newer.

```bash
git clone https://github.com/Chizi0/moodtape.git
cd moodtape
npm install
cp .env.example .env.local   # then fill in your keys
npm run dev
```

Open <http://127.0.0.1:3000>. Without Supabase keys, the app runs in local-only mode (no sign-in; data stays in the browser).

### Setting up services

| Service | What to do | `.env.local` keys |
|---|---|---|
| **Anthropic** | Create an API key at console.anthropic.com | `ANTHROPIC_API_KEY` |
| **Supabase** | Create a project. Run the scripts in [`supabase/migrations/`](supabase/migrations/) in order (0001, 0002, 0003) in the SQL Editor. Turn off **Allow new users to sign up** after creating your own account (invite others from Authentication → Users). Under Authentication → URL Configuration, set Site URL to `http://127.0.0.1:3000` and add `http://127.0.0.1:3000/auth/callback` to Redirect URLs. | `NEXT_PUBLIC_SUPABASE_URL` (base URL, no `/rest/v1`), `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (never the secret key) |
| **Spotify** | Create an app at developer.spotify.com/dashboard with redirect URI `http://127.0.0.1:3000/api/auth/spotify/callback` and the Web API enabled. | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI` |
| **Session secret** | Generate with `openssl rand -hex 32` | `SESSION_SECRET` |
| **Access (optional)** | Comma-separated emails allowed to sign in | `ALLOWED_EMAILS` |

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` | Lint with ESLint |
| `npm run typecheck` | Type-check with TypeScript |
| `npm test` | Run unit tests (Vitest) |

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md).

## Privacy

Journal entries are personal. Moodtape is designed so that each user can only read
their own data, entries are sent to the AI provider only for analysis, and you can
export or delete everything at any time.

## License

[MIT](LICENSE)
