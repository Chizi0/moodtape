# Roadmap

Phases 1–5 make up the MVP: the full journal → playlist loop on Spotify.

- [x] **Phase 0 — Setup:** Next.js scaffold, repo, README, licence, CI
- [x] **Phase 1 — Journal:** text entry, voice-to-text, save entries (on-device for now; Supabase sync to follow)
- [x] **Phase 2 — Check-in:** AI follow-up questions; store mood (valence, energy) and need (lift / keep / soften)
- [x] **Phase 3 — Playlist engine:** AI picks 15–25 songs that move from the current mood toward the target
- [x] **Phase 4 — Spotify:** login, match each song via search, create the playlist, open it in Spotify
- [x] **Phase 5 — Save & library:** name + date, list of saved playlists
- [x] **Phase 6 — Calendar & stickers:** sticker set mapped to moods, month view, day detail
- [x] **Phase 7 — Launch (personal):** deployed to Vercel, accounts + sync, privacy page, data export / delete, security hardening and rate limits, installable on phones, playlist fit feedback, track-matching and account-isolation tests. A private beta with others waits until running costs are covered.
- [ ] **Phase 8 — Expand:** Apple Music, YouTube Music, Deezer; reminders; mood trends

## Accounts needed

| Service | Used for | Phase |
|---|---|---|
| Anthropic | Mood analysis, questions, song picks | 2 |
| Supabase | Database and user login | 1 |
| Spotify Developer | Login and playlist creation | 4 |
| Vercel | Hosting | 7 |

## Notes

- Spotify removed its *recommendations* and *audio features* endpoints for new apps
  in November 2024, so song selection is done by the AI model and each suggestion is
  matched with Spotify's search endpoint.
- Spotify's February 2026 changes are followed: playlists are created with `POST /v1/me/playlists`,
  songs added with `POST /v1/playlists/{id}/items`, and search returns at most 10 results.
- In development mode the Spotify app owner needs Spotify Premium, at most 5 users can sign in,
  and every user (owner included) must be added under **User Management** in the Spotify dashboard.

## Launch checks

| Check | How to run | Target | Last result |
|---|---|---|---|
| Track matching accuracy | `npm run eval:matching` (needs Spotify keys in `.env.local`) | ≥95% | 40/40 (100%), Dec 11 2026 |
| Account isolation and deletion | Paste [`supabase/tests/isolation_and_deletion.sql`](../supabase/tests/isolation_and_deletion.sql) into the Supabase SQL Editor and run it | All checks pass | See latest run |
| Playlist fit | 👍/👎 under each playlist; running score on the Account page | ≥80% fit | Collecting |

