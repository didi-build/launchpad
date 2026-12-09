// The screenshot manifest's renderer field and the raster fingerprint (ADR 0120 slice 1, copied
// from Foreman's D-540). The renderer records which pinned image and browser drew a bundle; the
// fingerprint is what CI's determinism check (scripts/compare-renders.ts) compares.
import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { decodePng, encodePng } from "../src/adapters/screenshots/png.ts";
import {
  isPinnedImage,
  rasterFingerprint,
  readRenderer,
  readScreenshotManifest,
} from "../src/core/screenshot-manifest.ts";
import { solidRaster } from "../src/core/visual-diff.ts";

const HEAD = "a".repeat(40);

const gallery = (extra: Record<string, unknown> = {}) => ({
  foremanScreenshots: 1,
  kind: "gallery",
  commit: HEAD,
  shots: [
    {
      component: "example-button",
      variant: "Primary",
      file: "gallery/a.png",
      sha256: "0".repeat(64),
      width: 10,
      height: 10,
      specPath: "design/gallery/example-button/spec.md",
    },
  ],
  specs: [],
  ...extra,
});

describe("readScreenshotManifest's renderer", () => {
  it("reads the optional renderer and refuses a malformed one", () => {
    const image = `mcr.microsoft.com/playwright:v1.65.1-noble@sha256:${"d".repeat(64)}`;
    const renderer = { image, browser: "159.0.8154.6" };
    expect(
      readScreenshotManifest(gallery({ renderer }), HEAD, "gallery"),
    ).toMatchObject({
      manifest: { renderer },
    });
    const local = { image: null, browser: "159.0.8154.6" };
    expect(
      readScreenshotManifest(gallery({ renderer: local }), HEAD, "gallery"),
    ).toMatchObject({ manifest: { renderer: local } });
    // Absent, as in every bundle written before it existed: read as before, with no renderer.
    const before = readScreenshotManifest(gallery(), HEAD, "gallery");
    expect(before).toHaveProperty("manifest");
    expect((before as { manifest: object }).manifest).not.toHaveProperty("renderer");

    for (const bad of [
      null,
      "159.0.8154.6",
      { image },
      { ...renderer, extra: 1 },
      { ...renderer, image: "mcr.microsoft.com/playwright:v1.65.1-noble" },
      { ...renderer, image: `playwright@sha256:${"d".repeat(63)}` },
      { ...renderer, browser: "159.0.8154.6 beta" },
      { ...renderer, browser: "" },
    ]) {
      expect(
        readScreenshotManifest(gallery({ renderer: bad }), HEAD, "gallery"),
      ).toEqual({
        problem: "the manifest's renderer is malformed",
      });
    }
    expect(isPinnedImage(image)).toBe(true);
    expect(readRenderer(renderer)).toEqual(renderer);
  });
});

describe("rasterFingerprint", () => {
  it("is SHA-256 over the width and height, 4 bytes big-endian each, then the RGBA bytes", () => {
    const raster = {
      width: 1,
      height: 2,
      data: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]),
    };
    const expected = createHash("sha256")
      .update(new Uint8Array([0, 0, 0, 1, 0, 0, 0, 2, 1, 2, 3, 4, 5, 6, 7, 8]))
      .digest("hex");
    expect(rasterFingerprint(raster)).toBe(expected);
  });

  it("changes with one pixel and with the size, and reads the pixels, not the PNG's bytes", () => {
    const base = solidRaster(4, 4, [255, 255, 255, 255]);
    const one = { ...base, data: Uint8Array.from(base.data) };
    one.data[5 * 4] = 254;
    expect(rasterFingerprint(one)).not.toBe(rasterFingerprint(base));
    // The same bytes laid out as 2 by 8 are another image.
    expect(rasterFingerprint({ ...base, width: 2, height: 8 })).not.toBe(
      rasterFingerprint(base),
    );
    // Through the PNG reader, an image written twice gives the same fingerprint.
    expect(rasterFingerprint(decodePng(encodePng(base)))).toBe(rasterFingerprint(base));
  });
});
