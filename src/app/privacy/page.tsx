import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy · Moodtape",
  description: "How Moodtape handles your journal, mood check-ins and music data.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-8 px-4 py-12 sm:px-6">
      <Link href="/" className="font-semibold tracking-tight">
        Moodtape
      </Link>

      <article className="flex flex-col gap-6 leading-relaxed text-foreground/80 [&_h2]:mt-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc">
        <header>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Privacy notice</h1>
          <p className="mt-2 text-sm text-foreground/50">Last updated December 1, 2026</p>
        </header>

        <p>
          Moodtape is a personal journal. Your entries are private, and this notice explains plainly what happens to
          them.
        </p>

        <h2>What Moodtape stores</h2>
        <ul>
          <li>Your journal entries, whether typed or spoken.</li>
          <li>Your mood check-ins: your answers, the mood estimate and what you asked your music to do.</li>
          <li>Playlists you make and save, with the names you give them.</li>
          <li>Your email address, used only to sign you in.</li>
          <li>Your taste preferences and chosen streaming service, kept in your browser.</li>
        </ul>

        <h2>Where it&apos;s kept</h2>
        <p>
          Your journal and library are saved in your browser and in your Moodtape account, which is hosted by Supabase.
          Database rules make each person&apos;s data readable only by them.
        </p>

        <h2>Who else sees it</h2>
        <ul>
          <li>
            <strong>Anthropic (Claude):</strong> when you do a check-in or make a playlist, the entry text, your answers
            and any music preferences are sent to Anthropic&apos;s Claude API to understand your mood and choose songs.
          </li>
          <li>
            <strong>Spotify:</strong> only if you connect it. Song titles and artists are sent to search Spotify, and a
            private playlist is created in your account. Your journal is never sent to Spotify.
          </li>
          <li>
            <strong>Your browser&apos;s speech service:</strong> if you dictate, your browser turns speech into text.
            Some browsers, such as Chrome, send the audio to their own servers to do this.
          </li>
        </ul>
        <p>Moodtape doesn&apos;t sell your data, show ads or use tracking cookies.</p>

        <h2>Cookies</h2>
        <p>
          Moodtape uses only the cookies it needs: one to keep you signed in, and one to keep Spotify connected if you
          connect it. The Spotify one is encrypted.
        </p>

        <h2>Your choices</h2>
        <ul>
          <li>Download everything as a file from the Account page.</li>
          <li>Delete all your entries and playlists, or your whole account, from the Account page.</li>
          <li>Disconnect Spotify at any time from a playlist. Playlists already in Spotify stay there.</li>
        </ul>

        <h2>Not a health service</h2>
        <p>
          Moodtape&apos;s mood reading is a guess to help choose music. It isn&apos;t medical or mental health advice.
          If you&apos;re struggling, please reach out to someone you trust or a local support line.
        </p>
      </article>
    </main>
  );
}
