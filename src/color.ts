import { PetioleError } from "./errors.js";

/**
 * How a photo's colours are corrected: a `color_reference`'s numbers, as
 * Colour calibration (`color_calibration`) and Leaf greenness
 * (`leaf_greenness`) give them. A result object's `properties` can be
 * passed as they are.
 *
 * - `white`: each channel divided by the pad's white, `white_rgb`.
 * - `white_black`: the black, `black_rgb`, subtracted, then divided by the
 *   white less the black.
 * - `matrix`: either of those, then a 3 × 3 matrix, given row by row.
 * - `none`: the colours could not be corrected, and are left as they are.
 *
 * `white_rgb` and `black_rgb` are linear sRGB, from 0 to 1.
 */
export interface ColorCorrection {
  model: string;
  white_rgb?: readonly number[] | null;
  black_rgb?: readonly number[] | null;
  matrix?: readonly number[] | null;
}

/** RGBA pixels, 8 bits a channel, as a canvas's `getImageData` gives them. */
export type RgbaPixels = Uint8ClampedArray | Uint8Array;

/** An `ImageData`, or anything of its shape: RGBA pixels with their size. */
export interface ImageDataLike {
  readonly data: RgbaPixels;
  readonly width: number;
  readonly height: number;
}

const MODELS = ["white_black", "white", "matrix", "none"] as const;
type Model = (typeof MODELS)[number];

interface Correction {
  model: Model;
  white: readonly number[];
  black: readonly number[];
  matrix: readonly number[] | null;
}

// IEC 61966-2-1's decoding of each 8-bit sRGB code to linear light.
const LINEAR = new Float64Array(256);
for (let code = 0; code < 256; code++) {
  const value = code / 255;
  LINEAR[code] = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function encode(linear: number): number {
  return linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055;
}

function numbers(value: unknown, count: number, name: string, model: string): readonly number[] {
  if (!Array.isArray(value) || value.length !== count || !value.every((n) => typeof n === "number" && Number.isFinite(n))) {
    throw new PetioleError(`A ${model} correction needs ${name}: ${count} numbers.`);
  }
  return value;
}

function correction(reference: ColorCorrection): Correction {
  const model = reference?.model;
  if (!MODELS.includes(model as Model)) {
    throw new PetioleError(`A colour correction's model is ${MODELS.join(", ")}, not ${String(model)}.`);
  }
  if (model === "none") return { model, white: [1, 1, 1], black: [0, 0, 0], matrix: null };
  const white = numbers(reference.white_rgb, 3, "white_rgb", model);
  // As the platform: white alone takes no black, and a white_black or a
  // matrix whose black was not read takes none either.
  const black = model !== "white" && reference.black_rgb != null ? numbers(reference.black_rgb, 3, "black_rgb", model) : [0, 0, 0];
  if (white.some((w, channel) => !(w > black[channel]!))) {
    throw new PetioleError(`A ${model} correction needs a white_rgb above its black in each channel.`);
  }
  const matrix = model === "matrix" ? numbers(reference.matrix, 9, "matrix", model) : null;
  return { model: model as Model, white, black, matrix };
}

/**
 * One pixel's linear colour corrected and clipped to 0 to 1, from its
 * three 8-bit sRGB codes: the vectors' `corrected`.
 */
function correctLinear(r: number, g: number, b: number, c: Correction, out: Float64Array): Float64Array {
  const { white, black, matrix } = c;
  const x = (LINEAR[r]! - black[0]!) / (white[0]! - black[0]!);
  const y = (LINEAR[g]! - black[1]!) / (white[1]! - black[1]!);
  const z = (LINEAR[b]! - black[2]!) / (white[2]! - black[2]!);
  if (matrix) {
    out[0] = matrix[0]! * x + matrix[1]! * y + matrix[2]! * z;
    out[1] = matrix[3]! * x + matrix[4]! * y + matrix[5]! * z;
    out[2] = matrix[6]! * x + matrix[7]! * y + matrix[8]! * z;
  } else {
    out[0] = x;
    out[1] = y;
    out[2] = z;
  }
  for (let channel = 0; channel < 3; channel++) out[channel] = Math.min(1, Math.max(0, out[channel]!));
  return out;
}

/** The vectors' `corrected` for one pixel: for the tests. */
export function correctedLinear(rgb: readonly number[], reference: ColorCorrection): number[] {
  const c = correction(reference);
  if (c.model === "none") return rgb.map((code) => LINEAR[code]!);
  return Array.from(correctLinear(rgb[0]!, rgb[1]!, rgb[2]!, c, new Float64Array(3)));
}

function correctPixels(pixels: RgbaPixels, reference: ColorCorrection): RgbaPixels {
  if (!(pixels instanceof Uint8ClampedArray || pixels instanceof Uint8Array)) {
    throw new PetioleError("The pixels to correct are an ImageData, a Uint8ClampedArray or a Uint8Array of RGBA.");
  }
  if (pixels.length % 4 !== 0) {
    throw new PetioleError(`RGBA pixels come four bytes at a time, and these are ${pixels.length} bytes.`);
  }
  const c = correction(reference);
  const out = pixels.slice();
  if (c.model === "none") return out;
  const linear = new Float64Array(3);
  for (let i = 0; i < out.length; i += 4) {
    correctLinear(out[i]!, out[i + 1]!, out[i + 2]!, c, linear);
    // Rounded to 8 bits half up, as the platform: floor(v × 255 + 0.5).
    out[i] = Math.floor(encode(linear[0]!) * 255 + 0.5);
    out[i + 1] = Math.floor(encode(linear[1]!) * 255 + 0.5);
    out[i + 2] = Math.floor(encode(linear[2]!) * 255 + 0.5);
  }
  return out;
}

/**
 * A photo's colours corrected by a `color_reference`'s numbers, as the
 * platform corrects them (the docs' Colour calibration page, "Correcting a
 * photo"): each pixel decoded from sRGB to linear light, corrected by the
 * model, clipped to 0 to 1, encoded to sRGB and rounded to 8 bits. Alpha is
 * kept. Held to the platform's test vectors.
 *
 * Takes an `ImageData`, or RGBA bytes, and returns new ones of the same
 * kind; what it is given is not changed. A `none` correction returns a
 * copy as it was.
 *
 * ```ts
 * const result = await petiole.analyze(photo, { workflow: "color_calibration" });
 * const reference = result.result?.objects.find((o) => o.objectType === "color_reference");
 * const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
 * context.putImageData(applyColorCorrection(pixels, reference!.properties), 0, 0);
 * ```
 *
 * The photo must be the one the reference was read from, upright and in
 * sRGB, as the platform measured it.
 */
export function applyColorCorrection<T extends ImageDataLike | RgbaPixels>(
  pixels: T,
  reference: ColorCorrection | Record<string, unknown>,
): T {
  const ref = reference as ColorCorrection;
  if (pixels instanceof Uint8ClampedArray || pixels instanceof Uint8Array) {
    return correctPixels(pixels, ref) as T;
  }
  const image = pixels as ImageDataLike;
  if (typeof image !== "object" || image === null || !("data" in image)) {
    throw new PetioleError("The pixels to correct are an ImageData, a Uint8ClampedArray or a Uint8Array of RGBA.");
  }
  if (image.data.length !== image.width * image.height * 4) {
    throw new PetioleError(`An image of ${image.width} × ${image.height} has ${image.width * image.height * 4} bytes of RGBA, not ${image.data.length}.`);
  }
  const data = correctPixels(image.data, ref);
  if (typeof ImageData !== "undefined" && image instanceof ImageData) {
    return new ImageData(data as Uint8ClampedArray<ArrayBuffer>, image.width, image.height, { colorSpace: image.colorSpace }) as unknown as T;
  }
  return { data, width: image.width, height: image.height } as unknown as T;
}
