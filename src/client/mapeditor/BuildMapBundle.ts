// Minesword Team — ساخت بسته‌ی نقشه‌ی سفارشی از روی نقشه‌ی نقاشی‌شده، با همان توابع مولد نقشه‌ی خود موتور.
import {
  deriveTerrain,
} from "@openfront/engine-lib/mapgen/DeriveTerrain";
import {
  countLandTiles,
  downscaleTerrain,
} from "@openfront/engine-lib/mapgen/TerrainBytes";
import { thumbnailPixels } from "@openfront/engine-lib/mapgen/Thumbnail";
import { encodeScenarioBundle } from "../scenario/ScenarioBundle";

/** Authored terrain bytes (same as the engine's editor): water 0, land 0x80|elevation, impassable 0x9f. */
export const T_WATER = 0;
export const T_IMPASSABLE = 0x9f;
export const landByte = (elevation: number): number => 0x80 | Math.max(0, Math.min(30, elevation));

export type EditorNation = { name: string; x: number; y: number };

export type BuiltMap = {
  bundle: Uint8Array;
  id: string;
  numLandTiles: number;
  thumbnailRgba: { rgba: Uint8Array; width: number; height: number };
};

/** thumbnail.webp bytes from RGBA pixels, via a canvas (browser) or the supplied encoder (tests). */
export type WebpEncoder = (rgba: Uint8Array, width: number, height: number) => Promise<Uint8Array>;

export async function canvasWebp(rgba: Uint8Array, width: number, height: number): Promise<Uint8Array> {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d")!;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  const blob: Blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("webp"))), "image/webp", 0.9));
  return new Uint8Array(await blob.arrayBuffer());
}

function rand8(): string {
  const a = "abcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}

export function safeMapId(): string {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let s = "Custom";
  for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}

export async function buildMapBundle(opts: {
  terrain: Uint8Array; // authored bytes, w*h
  width: number;
  height: number;
  nations: EditorNation[];
  displayName: string; // [a-zA-Z0-9 ().-]{1,29}
  gitCommit: string;
  encodeWebp: WebpEncoder;
}): Promise<BuiltMap> {
  const { width: w, height: h } = opts;
  if (w % 4 || h % 4 || w < 100 || h < 100 || w > 5000 || h > 5000) throw new Error("bad map size");
  const terrain = Uint8Array.from(opts.terrain);
  deriveTerrain(terrain, w, h);
  const w4 = w / 2, h4 = h / 2, w16 = w4 / 2, h16 = h4 / 2;
  const t4 = downscaleTerrain(terrain, w, h);
  deriveTerrain(t4, w4, h4, { source: { terrain, width: w } });
  const t16 = downscaleTerrain(t4, w4, h4);
  deriveTerrain(t16, w16, h16, { source: { terrain: t4, width: w4 } });
  const land = countLandTiles(terrain);
  if (land === 0) throw new Error("map has no land");
  const thumb = thumbnailPixels(t4, w4, h4);
  const webp = await opts.encodeWebp(thumb.rgba, thumb.width, thumb.height);

  const id = safeMapId();
  const nations = opts.nations.map((n, i) => ({ name: n.name || `ملت ${i + 1}`, coordinates: [n.x, n.y] as [number, number] }));
  const manifest = {
    id,
    name: opts.displayName,
    translation_key: "map.custom",
    categories: ["fictional"],
    nations,
    map: { width: w, height: h, num_land_tiles: land },
    map4x: { width: w4, height: h4, num_land_tiles: countLandTiles(t4) },
    map16x: { width: w16, height: h16, num_land_tiles: countLandTiles(t16) },
  };
  const bundle = await encodeScenarioBundle({
    header: {
      scenario: { id: rand8(), version: 0 },
      engineCommit: opts.gitCommit.slice(0, 64),
      nations: nations.map((n, i) => ({ id: `n${String(i + 1).padStart(7, "0")}`, name: n.name, flag: null, playable: true, team: null })),
      playerTeams: undefined,
      kinds: ["map"],
    },
    files: { manifest, mapBin: terrain, map4xBin: t4, map16xBin: t16 },
    thumbnail: webp,
    snapshot: null,
  } as never);
  return { bundle, id, numLandTiles: land, thumbnailRgba: thumb };
}
