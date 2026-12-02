# Moodtape

> A journal that turns your day into a playlist.

Write or speak about your day. Moodtape asks a couple of questions to understand
how you feel and what you need right now — to **lift** your mood, **keep** it where
it is, or **soften** it — then builds a playlist for that on the streaming platform
of your choice. Save it with a name and date, and a mood sticker marks the day on
your calendar.

> **Status:** early development. You can write or dictate journal entries and do an AI mood check-in, and get a mood-matched playlist with links to Spotify, Apple Music or YouTube Music (all saved in your browser), save playlists straight to your Spotify account, keep named, dated playlists in your library, and see each day's mood as a sticker on a calendar. Deployment is next.

## How it works

1. **Journal** — type an entry or record it with your voice.
2. **Check in** — answer 2–3 short questions about your state of mind and what you need.
3. **Mood model** — your entry is placed on two axes, *valence* (sad ↔ happy) and
   *energy* (calm ↔ excited), plus a direction: lift, keep, or soften.
4. **Playlist** — an AI model picks songs that move from where you are toward where
   you want to be; each song is matched on your streaming service and saved as a playlist.
5. **Calendar** — each day gets a sticker for its mood, so you can look back and reopen
   any entry or playlist.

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
