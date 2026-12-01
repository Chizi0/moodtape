import { describe, expect, it } from "vitest";
import {
  artistsMatch,
  filterText,
  mapLimit,
  normalizeTitle,
  pickBestMatch,
  safeReturnTo,
  splitArtists,
  titlesMatch,
} from "./spotify-match";

describe("normalizeTitle", () => {
  it("drops versions, features and punctuation", () => {
    expect(normalizeTitle("Here Comes the Sun - Remastered 2009")).toBe("here comes the sun");
    expect(normalizeTitle("Essence (feat. Tems)")).toBe("essence");
    expect(normalizeTitle("Love Nwantiti (Ah Ah Ah)")).toBe("love nwantiti");
    expect(normalizeTitle("Gymnopédie No. 1")).toBe("gymnopedie no 1");
    expect(normalizeTitle("Don't Stop Me Now")).toBe("dont stop me now");
  });
});

describe("titlesMatch", () => {
  it("matches the same song in different versions", () => {
    expect(titlesMatch("Here Comes the Sun", "Here Comes The Sun - Remastered 2009")).toBe(true);
    expect(titlesMatch("Love Nwantiti (Ah Ah Ah)", "love nwantiti (ah ah ah)")).toBe(true);
    expect(titlesMatch("An Ending (Ascent)", "An Ending (Ascent) - Remastered 2019")).toBe(true);
    expect(titlesMatch("Calm Down", "Calm Down Remix With Selena Gomez")).toBe(true);
  });

  it("does not match different songs", () => {
    expect(titlesMatch("Water", "Waterfalls")).toBe(false);
    expect(titlesMatch("Joro", "Jorja")).toBe(false);
    expect(titlesMatch("Up", "Up All Night")).toBe(false); // too short to prefix-match
  });
});

describe("artistsMatch", () => {
  it("handles features, groups and leading 'The'", () => {
    expect(artistsMatch("Wizkid feat. Tems", ["Wizkid", "Tems"])).toBe(true);
    expect(artistsMatch("The Beatles", ["Beatles"])).toBe(true);
    expect(artistsMatch("Beyoncé", ["Beyonce"])).toBe(true);
    expect(artistsMatch("Rema", ["Rema", "Selena Gomez"])).toBe(true);
    expect(artistsMatch("Calvin Harris & Dua Lipa", ["Dua Lipa"])).toBe(true);
  });

  it("rejects other artists, including covers", () => {
    expect(artistsMatch("Bon Iver", ["Bon Iver Tribute Band"])).toBe(false);
    expect(artistsMatch("Nick Drake", ["Norah Jones"])).toBe(false);
  });

  it("splits combined artist names", () => {
    expect(splitArtists("A, B x C & D feat. E")).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("pickBestMatch", () => {
  const song = { title: "Holocene", artist: "Bon Iver" };

  it("returns the first candidate matching both title and artist", () => {
    const result = pickBestMatch(song, [
      { uri: "spotify:track:cover", name: "Holocene", artists: ["Some Cover Artist"] },
      { uri: "spotify:track:right", name: "Holocene", artists: ["Bon Iver"] },
      { uri: "spotify:track:live", name: "Holocene - Live", artists: ["Bon Iver"] },
    ]);
    expect(result?.uri).toBe("spotify:track:right");
  });

  it("prefers the original recording over live or remix versions", () => {
    const candidates = [
      { uri: "live", name: "Cherry Wine - Live", artists: ["Hozier"] },
      { uri: "studio", name: "Cherry Wine", artists: ["Hozier"] },
    ];
    expect(pickBestMatch({ title: "Cherry Wine", artist: "Hozier" }, candidates)?.uri).toBe("studio");
    // ...unless the suggestion asks for that version, or it's the only one.
    expect(pickBestMatch({ title: "Cherry Wine (Live)", artist: "Hozier" }, candidates)?.uri).toBe("live");
    expect(pickBestMatch({ title: "Cherry Wine", artist: "Hozier" }, [candidates[0]])?.uri).toBe("live");
    // Remasters count as the original.
    expect(
      pickBestMatch({ title: "An Ending (Ascent)", artist: "Brian Eno" }, [
        { uri: "remaster", name: "An Ending (Ascent) - Remastered 2005", artists: ["Brian Eno"] },
      ])?.uri,
    ).toBe("remaster");
  });

  it("returns null when nothing matches", () => {
    expect(pickBestMatch(song, [{ uri: "x", name: "Skinny Love", artists: ["Bon Iver"] }])).toBeNull();
    expect(pickBestMatch(song, [])).toBeNull();
  });
});

describe("helpers", () => {
  it("cleans text for search filters", () => {
    expect(filterText(`Don't "Stop": Me  Now`)).toBe("Don t Stop Me Now");
  });

  it("only allows same-site return paths", () => {
    expect(safeReturnTo("/journal/abc/check-in")).toBe("/journal/abc/check-in");
    expect(safeReturnTo("https://evil.example")).toBe("/journal");
    expect(safeReturnTo("//evil.example")).toBe("/journal");
    expect(safeReturnTo("/\\evil.example")).toBe("/journal");
    expect(safeReturnTo(null)).toBe("/journal");
  });

  it("maps with limited concurrency and keeps order", async () => {
    let running = 0;
    let peak = 0;
    const result = await mapLimit([1, 2, 3, 4, 5, 6], 2, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return n * 10;
    });
    expect(result).toEqual([10, 20, 30, 40, 50, 60]);
    expect(peak).toBe(2);
  });
});
