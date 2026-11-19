import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const howls = vi.hoisted(() => [] as FakeHowl[]);
class FakeHowl {
  src: string; vol: number; playing = false; unloaded = false; fades: [number, number][] = [];
  constructor(o: { src: string[]; volume: number }) { this.src = o.src[0]; this.vol = o.volume; howls.push(this); }
  play() { this.playing = true; }
  volume(v?: number) { if (v === undefined) return this.vol; this.vol = v; return this; }
  fade(from: number, to: number) { this.fades.push([from, to]); this.vol = to; }
  unload() { this.unloaded = true; }
}
vi.mock("howler", () => ({ Howl: FakeHowl }));
vi.mock("@/lib/settings", () => ({ getSettings: () => ({ volume: { music: 0.5, ambience: 0.6 } }) }));

let audio: typeof import("@/lib/room/audio");
beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  vi.resetModules();
  howls.length = 0;
  audio = await import("@/lib/room/audio");
});
afterEach(() => vi.useRealTimers());

describe("playScene", () => {
  it("starts ambience and music silently, fading in at the server's start time", () => {
    audio.playScene("tavern", "calm", 1000);
    expect(howls.map((h) => h.src)).toEqual(["/audio/ambience-tavern.mp3", "/audio/music-calm.mp3"]);
    expect(howls.every((h) => !h.playing && h.vol === 0)).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(howls.map((h) => [h.playing, h.vol])).toEqual([[true, 0.6], [true, 0.5]]);
  });

  it("plays no music for 'none' or a missing track, and prefers a custom track", () => {
    audio.playScene("forest", "none", 0);
    audio.playScene("cave", undefined, 0);
    expect(howls.map((h) => h.src)).toEqual(["/audio/ambience-forest.mp3", "/audio/ambience-cave.mp3"]);
    audio.playScene("cave", "calm", 0, "https://cdn.example/song.mp3");
    expect(howls.at(-1)!.src).toBe("https://cdn.example/song.mp3");
  });
});
