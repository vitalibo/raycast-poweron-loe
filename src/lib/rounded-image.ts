/**
 * Markdown can't style images, so to round a picture's corners it's embedded into an SVG with a rounded clip path,
 * and the SVG is shown as a data URI like the chart.
 */

const PNG_SIGNATURE = "89504e470d0a1a0a";

/** Width and height from a PNG's IHDR chunk, or undefined if it isn't a PNG. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | undefined {
  if (bytes.length < 24 || Buffer.from(bytes.subarray(0, 8)).toString("hex") !== PNG_SIGNATURE) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

export interface RoundedOptions {
  /** Width the picture is drawn at, in points; the corner radius is relative to it. */
  displayWidth?: number;
  /** Corner radius at `displayWidth`. */
  radius?: number;
}

/** SVG with the PNG embedded and its corners rounded, or undefined if the bytes aren't a PNG. */
export function roundedPngSvg(bytes: Uint8Array, { displayWidth = 700, radius = 12 }: RoundedOptions = {}) {
  const size = pngSize(bytes);
  if (!size) return undefined;
  const { width, height } = size;
  // The SVG keeps the picture's own pixels in its viewBox and is drawn displayWidth wide.
  const r = (radius * width) / displayWidth;
  const displayHeight = Math.round((height * displayWidth) / width);
  const png = Buffer.from(bytes).toString("base64");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"`,
    ` width="${displayWidth}" height="${displayHeight}" viewBox="0 0 ${width} ${height}">`,
    `<defs><clipPath id="r"><rect width="${width}" height="${height}" rx="${r}" ry="${r}"/></clipPath></defs>`,
    `<image width="${width}" height="${height}" clip-path="url(#r)" href="data:image/png;base64,${png}"`,
    ` xlink:href="data:image/png;base64,${png}"/>`,
    `</svg>`,
  ].join("");
}

/** Downloads a picture and returns a markdown image of it with rounded corners, or of the plain URL if it can't. */
export async function roundedImageMarkdown(url: string, alt: string, options?: RoundedOptions): Promise<string> {
  const plain = `![${alt}](${url})`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return plain;
    const svg = roundedPngSvg(new Uint8Array(await res.arrayBuffer()), options);
    return svg ? `![${alt}](data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")})` : plain;
  } catch {
    return plain;
  }
}
