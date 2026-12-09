import type { Format } from "@levi-putna/storyboard-schema";

export type AspectRatioPreset = Format & {
  /** Plain name shown beside the ratio. */
  name: string;
  /** Where the shape is commonly used. */
  usedFor: string;
  /** What the shape is, in a sentence or two. */
  about: string;
  /** Layout advice for components. */
  tip: string;
};

/**
 * Common output shapes offered in the studio. Names are worked out for display
 * only; video.json stores the id, ratio and pixel size as before.
 */
export const ASPECT_RATIO_PRESETS: AspectRatioPreset[] = [
  {
    id: "16x9",
    aspectRatio: "16:9",
    width: 1920,
    height: 1080,
    name: "Landscape",
    usedFor: "YouTube, LinkedIn, X",
    about: "The standard widescreen video, for players on desktop and TV.",
    tip: "Side-by-side layouts work well. Keep text readable when the player is small.",
  },
  {
    id: "9x16",
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    name: "Mobile",
    usedFor: "TikTok, Reels, Shorts, Stories",
    about: "Full-screen vertical video on a phone.",
    tip: "The apps lay buttons and captions over the top, bottom and right edge. Keep text and faces near the middle; exact margins differ between apps.",
  },
  {
    id: "4x5",
    aspectRatio: "4:5",
    width: 1080,
    height: 1350,
    name: "Portrait",
    usedFor: "Instagram and Facebook feed",
    about: "A tall feed post that fills more of a phone screen than square or widescreen.",
    tip: "Stack content vertically and use large type.",
  },
  {
    id: "1x1",
    aspectRatio: "1:1",
    width: 1080,
    height: 1080,
    name: "Square",
    usedFor: "Instagram, Facebook, LinkedIn, X",
    about: "An equal-sided post that looks the same on phones and desktops.",
    tip: "Centre the subject. It is a safe choice when one version must go to several feeds.",
  },
  {
    id: "3x4",
    aspectRatio: "3:4",
    width: 1080,
    height: 1440,
    name: "Tall portrait",
    usedFor: "Instagram profile grid",
    about: "A taller post that matches the thumbnails on an Instagram profile.",
    tip: "Leave a little room at the sides, which some feeds crop.",
  },
  {
    id: "2x3",
    aspectRatio: "2:3",
    width: 1000,
    height: 1500,
    name: "Pin",
    usedFor: "Pinterest",
    about: "The usual shape for a Pinterest video Pin.",
    tip: "Lead with a clear headline; Pins are scanned quickly.",
  },
  {
    id: "191x100",
    aspectRatio: "1.91:1",
    width: 1200,
    height: 628,
    name: "Link ad",
    usedFor: "Facebook and Instagram link ads",
    about: "A short, wide banner used with link adverts.",
    tip: "There is little height: use one short headline and few elements.",
  },
];

/**
 * Greatest common divisor for reducing pixel sizes to an aspect ratio.
 */
function gcd({ a, b }: { a: number; b: number }): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const next = x % y;
    x = y;
    y = next;
  }
  return x || 1;
}

/**
 * Reduce width/height to an `W:H` aspect-ratio label.
 */
export function ratioFromPixels({
  width,
  height,
}: {
  width: number;
  height: number;
}): string {
  const g = gcd({ a: width, b: height });
  return `${width / g}:${height / g}`;
}

/**
 * The preset with the same shape as a format, whatever its resolution.
 */
function presetFor({
  format,
}: {
  format: Format;
}): AspectRatioPreset | undefined {
  const shape = ratioFromPixels(format);
  return ASPECT_RATIO_PRESETS.find(
    (preset) =>
      preset.aspectRatio === format.aspectRatio ||
      ratioFromPixels(preset) === shape,
  );
}

/**
 * Name, uses and one-line label for a format in video.json.
 */
export function describeFormat({ format }: { format: Format }): {
  name: string;
  usedFor: string;
  label: string;
} {
  const preset = presetFor({ format });
  const name = preset?.name ?? "Custom";
  return {
    name,
    usedFor: preset?.usedFor ?? "",
    label: `${name} · ${format.aspectRatio}`,
  };
}

/**
 * Presets whose shape the video does not have yet, as video.json entries.
 */
export function availableFormatPresets({
  formats,
}: {
  formats: Format[];
}): Format[] {
  const ids = new Set(formats.map((format) => format.id));
  const taken = new Set(
    formats.map((format) => presetFor({ format })?.id).filter(Boolean),
  );
  return ASPECT_RATIO_PRESETS.filter(
    (preset) => !ids.has(preset.id) && !taken.has(preset.id),
  ).map(({ id, aspectRatio, width, height }) => ({
    id,
    aspectRatio,
    width,
    height,
  }));
}

/**
 * A video.json entry for a typed size, or why it cannot be used.
 */
export function customFormat({
  width,
  height,
}: {
  width: number;
  height: number;
}): { format?: Format; error?: string } {
  const valid = [width, height].every(
    (side) => Number.isInteger(side) && side >= 16 && side <= 8192,
  );
  if (!valid) return { error: "Use whole numbers from 16 to 8192." };
  if (width % 2 || height % 2) return { error: "Use even numbers." };
  return {
    format: {
      id: `${width}x${height}`,
      aspectRatio: ratioFromPixels({ width, height }),
      width,
      height,
    },
  };
}
