/**
 * How tracks are stacked on screen. The file lists tracks back to front; the
 * timeline shows the front layer on top, with sound-only tracks at the bottom.
 */

/**
 * True when a component renders sound and nothing visible.
 */
export function isSoundOnlySource({ source }: { source: string }): boolean {
  // Opening JSX tags; a "<" straight after a name is a TypeScript generic.
  const tags = [...source.matchAll(/(?<![\w.])<([A-Za-z][\w.]*)/g)].map(
    (match) => match[1],
  );
  // Sound components often sit in an empty AbsoluteFill; allow it unstyled.
  const invisible = ["Audio", "Sequence", "Series", "AbsoluteFill"];
  return (
    tags.includes("Audio") &&
    tags.every((tag) => invisible.includes(tag)) &&
    !/\b(background\w*|color|border\w*|boxShadow|fontSize|className)\s*[:=]/.test(
      source,
    )
  );
}

/**
 * Ids of tracks whose every clip is sound only.
 */
export function soundTrackIds({
  lanes,
  sources,
}: {
  lanes: { trackId: string; clips: { component?: string }[] }[];
  sources: Record<string, string>;
}): Set<string> {
  return new Set(
    lanes
      .filter(
        (lane) =>
          lane.clips.length > 0 &&
          lane.clips.every((clip) =>
            isSoundOnlySource({ source: sources[clip.component ?? ""] ?? "" }),
          ),
      )
      .map((lane) => lane.trackId),
  );
}

/**
 * Top-to-bottom order on screen from the order in the file.
 */
export function screenOrder({
  fileIds,
  soundIds,
}: {
  fileIds: string[];
  soundIds: Set<string>;
}): string[] {
  return [
    ...fileIds.filter((id) => !soundIds.has(id)).reverse(),
    ...fileIds.filter((id) => soundIds.has(id)),
  ];
}

/**
 * File order after tracks are rearranged on screen. Layers swap places with
 * layers and sound tracks with sound tracks; a track cannot cross from one
 * group into the other, so every track keeps its kind of position.
 */
export function fileOrder({
  fileIds,
  screenIds,
  soundIds,
}: {
  fileIds: string[];
  screenIds: string[];
  soundIds: Set<string>;
}): string[] {
  const layers = screenIds.filter((id) => !soundIds.has(id)).reverse();
  const sounds = screenIds.filter((id) => soundIds.has(id));
  let nextLayer = 0;
  let nextSound = 0;
  return fileIds.map((id) =>
    soundIds.has(id) ? sounds[nextSound++] : layers[nextLayer++],
  );
}
