import { PLATFORM_INFO, searchUrl, STAGE_INFO, STAGES, type Platform, type Track } from "@/lib/playlist";

/** Songs grouped by stage of the mood journey, each linking to a search on `platform`. */
export function TrackList({ tracks, platform }: { tracks: Track[]; platform: Platform }) {
  return (
    <div className="flex flex-col gap-5">
      {STAGES.map((stage) => {
        const inStage = tracks.filter((t) => t.stage === stage);
        if (!inStage.length) return null;
        const offset = tracks.indexOf(inStage[0]);
        return (
          <div key={stage}>
            <h4 className="mb-2 text-xs uppercase tracking-widest text-foreground/50">{STAGE_INFO[stage].title}</h4>
            <ol className="flex flex-col">
              {inStage.map((track, i) => (
                <li key={`${track.title}|${track.artist}`}>
                  <a
                    href={searchUrl(platform, track)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-baseline gap-3 rounded-lg px-2 py-2 hover:bg-foreground/5"
                    aria-label={`${track.title} by ${track.artist}, find on ${PLATFORM_INFO[platform].name}`}
                  >
                    <span className="w-5 shrink-0 text-right text-xs tabular-nums text-foreground/40">{offset + i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{track.title}</span>
                      <span className="block truncate text-sm text-foreground/60">{track.artist}</span>
                    </span>
                    <span aria-hidden className="text-foreground/30">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </div>
  );
}
