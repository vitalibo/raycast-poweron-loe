import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { pngSize, roundedPngSvg } from "../src/lib/rounded-image";

// Vitest runs from the project root.
const icon = new Uint8Array(readFileSync("assets/extension-icon.png"));

describe("pngSize", () => {
  it("reads width and height from the IHDR chunk", () => {
    expect(pngSize(icon)).toEqual({ width: 512, height: 512 });
  });

  it("rejects anything that isn't a PNG", () => {
    expect(pngSize(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(30).fill(0)]))).toBeUndefined();
    expect(pngSize(new Uint8Array(4))).toBeUndefined();
  });
});

describe("roundedPngSvg", () => {
  it("embeds the PNG, drawn at the display width with a radius relative to it", () => {
    const svg = roundedPngSvg(icon, { displayWidth: 256, radius: 10 })!;
    expect(svg).toContain(`width="256" height="256" viewBox="0 0 512 512"`);
    // 10pt at 256pt wide is 20 of the picture's 512 pixels.
    expect(svg).toContain(`<rect width="512" height="512" rx="20" ry="20"/>`);
    expect(svg).toContain(`clip-path="url(#r)" href="data:image/png;base64,${Buffer.from(icon).toString("base64")}"`);
  });

  it("returns undefined for a non-PNG, so the caller falls back to the plain image", () => {
    expect(roundedPngSvg(new Uint8Array(40))).toBeUndefined();
  });
});
