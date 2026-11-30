# Roadmap

Phases 1–5 make up the MVP: the full journal → playlist loop on Spotify.

- [x] **Phase 0 — Setup:** Next.js scaffold, repo, README, licence, CI
- [x] **Phase 1 — Journal:** text entry, voice-to-text, save entries (on-device for now; Supabase sync to follow)
- [ ] **Phase 2 — Check-in:** AI follow-up questions; store mood (valence, energy) and need (lift / keep / soften)
- [ ] **Phase 3 — Playlist engine:** AI picks 15–25 songs that move from the current mood toward the target
- [ ] **Phase 4 — Spotify:** login, match each song via search, create the playlist, open it in Spotify
- [ ] **Phase 5 — Save & library:** name + date, list of saved playlists
- [ ] **Phase 6 — Calendar & stickers:** sticker set mapped to moods, month view, day detail
- [ ] **Phase 7 — Launch:** deploy to Vercel, privacy page, data export / delete, polish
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
- New Spotify apps start in development mode, where only allowlisted users can sign in.
