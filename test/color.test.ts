// applyColorCorrection held to the platform's colour correction vectors:
// each model's pixels in, corrected in linear light, and out. In Node
// (npm test) and in Chromium (npm run test:browser), so no Node module
// here.
import { describe, expect, it } from "vitest";

import { correctedLinear } from "../src/color.js";
import { applyColorCorrection, PetioleError, type ColorCorrection } from "../src/index.js";
import vectors from "./color-correction-vectors.json" with { type: "json" };

interface Pixel {
  in: number[];
  corrected: number[];
  out: number[];
}
interface Case {
  name: string;
  reference: ColorCorrection;
  pixels: Pixel[];
}
const CASES = vectors.cases as Case[];

// Each pixel's alpha a different value, which the correction keeps.
const rgba = (pixels: Pixel[], key: "in" | "out") => pixels.flatMap((p, i) => [...p[key], (i * 37) % 256]);

describe.each(CASES)("the vectors: $name", ({ reference, pixels }) => {
  it("gives each pixel's 8 bits, its alpha kept", () => {
    const out = applyColorCorrection(new Uint8ClampedArray(rgba(pixels, "in")), reference);
    expect(Array.from(out)).toEqual(rgba(pixels, "out"));
  });

  it("corrects in linear light as the vectors' corrected", () => {
    for (const pixel of pixels) {
      const corrected = correctedLinear(pixel.in, reference);
      corrected.forEach((value, channel) => expect(Math.abs(value - pixel.corrected[channel]!)).toBeLessThan(1e-10));
    }
  });
});

it("has the five models' cases, each with its pixels", () => {
  expect(CASES.map((c) => c.reference.model)).toEqual(["white_black", "white_black", "white", "none", "matrix"]);
  for (const c of CASES) expect(c.pixels.length).toBeGreaterThan(50);
});

const plate = CASES[2]!.reference;
const input = () => new Uint8ClampedArray(rgba(CASES[2]!.pixels, "in"));

describe("what it takes and gives", () => {
  it("leaves what it is given as it was", () => {
    const pixels = input();
    applyColorCorrection(pixels, plate);
    expect(Array.from(pixels)).toEqual(rgba(CASES[2]!.pixels, "in"));
  });

  it("gives a Uint8Array for a Uint8Array", () => {
    const out = applyColorCorrection(new Uint8Array(input()), plate);
    expect(out).toBeInstanceOf(Uint8Array);
    expect(Array.from(out)).toEqual(rgba(CASES[2]!.pixels, "out"));
  });

  it("gives an image of the same size for one of ImageData's shape", () => {
    const pixels = input();
    const out = applyColorCorrection({ data: pixels, width: pixels.length / 4, height: 1 }, plate);
    expect(out.width).toBe(pixels.length / 4);
    expect(Array.from(out.data)).toEqual(rgba(CASES[2]!.pixels, "out"));
  });

  it.runIf(typeof ImageData !== "undefined")("gives an ImageData for an ImageData, in a browser", () => {
    const pixels = input();
    const out = applyColorCorrection(new ImageData(pixels, pixels.length / 4, 1), plate);
    expect(out).toBeInstanceOf(ImageData);
    expect(Array.from(out.data)).toEqual(rgba(CASES[2]!.pixels, "out"));
  });

  it("gives a copy, as it was, for none", () => {
    const pixels = input();
    const out = applyColorCorrection(pixels, { model: "none" });
    expect(out).not.toBe(pixels);
    expect(Array.from(out)).toEqual(Array.from(pixels));
  });

  it("takes a color_reference's properties as a result gives them", () => {
    const properties: Record<string, unknown> = {
      design: "ring-4x4-kpnw",
      model: "white",
      white_rgb: [0.55834, 0.527115, 0.508881],
      black_rgb: null,
      matrix: null,
      verdict: "usable",
      reasons: ["circles_clipped", "circle_shaded"],
    };
    expect(Array.from(applyColorCorrection(input(), properties))).toEqual(rgba(CASES[2]!.pixels, "out"));
  });
});

describe("what it refuses", () => {
  it.each([
    [{ model: "lut" }, "model"],
    [{ model: "white" }, "white_rgb"],
    [{ model: "white", white_rgb: [0.5, 0.5] }, "white_rgb"],
    [{ model: "white_black", white_rgb: [0.5, 0.5, 0.5], black_rgb: [0.6, 0, 0] }, "above its black"],
    [{ model: "matrix", white_rgb: [0.5, 0.5, 0.5] }, "matrix"],
  ])("a reference of %j", (reference, words) => {
    expect(() => applyColorCorrection(input(), reference as ColorCorrection)).toThrow(PetioleError);
    expect(() => applyColorCorrection(input(), reference as ColorCorrection)).toThrow(words);
  });

  it("bytes that are not RGBA, and an image whose size is not its bytes'", () => {
    expect(() => applyColorCorrection(new Uint8ClampedArray(6), plate)).toThrow("four bytes at a time");
    expect(() => applyColorCorrection({ data: new Uint8ClampedArray(8), width: 3, height: 1 }, plate)).toThrow("12 bytes");
  });
});
