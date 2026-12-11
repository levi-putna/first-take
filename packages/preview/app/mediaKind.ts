/** Media a path can point at. */
export type MediaKind = "audio" | "video" | "image";

/** What a path prop accepts: one kind of media, or any of them. */
export type FieldKind = MediaKind | "any";

/** File types the studio can serve and import. */
export const MEDIA_EXTENSIONS: Record<MediaKind, string[]> = {
  audio: [".mp3", ".wav", ".m4a", ".aac", ".ogg"],
  video: [".mp4", ".webm", ".mov"],
  image: [".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"],
};

/** The kind of media a file name or path points at, or null. */
export function mediaKind({ path }: { path: string }): MediaKind | null {
  const lower = path.toLowerCase();
  const kinds = Object.keys(MEDIA_EXTENSIONS) as MediaKind[];
  return (
    kinds.find((kind) =>
      MEDIA_EXTENSIONS[kind].some((ext) => lower.endsWith(ext)),
    ) ?? null
  );
}

/**
 * Whether a text prop holds a media path, and of which kind. The value decides
 * when it names a media file; otherwise a name ending in "src" does.
 */
export function fieldKind({
  name,
  value,
}: {
  name: string;
  value: string;
}): FieldKind | null {
  const fromValue = mediaKind({ path: value });
  if (fromValue) return fromValue;
  if (!/src$/i.test(name)) return null;
  if (/audio|sound|music/i.test(name)) return "audio";
  if (/video|clip/i.test(name)) return "video";
  if (/image|img|poster|logo/i.test(name)) return "image";
  return "any";
}

/** Value for a file input's `accept` attribute. */
export function acceptFor({ kind }: { kind: FieldKind }): string {
  const lists =
    kind === "any" ? Object.values(MEDIA_EXTENSIONS) : [MEDIA_EXTENSIONS[kind]];
  return lists.flat().join(",");
}
