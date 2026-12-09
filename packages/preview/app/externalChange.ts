import type { VideoManifest } from "@levi-putna/storyboard-schema";
import { studioManifestEqual } from "./timelineEdit";

/**
 * What to do when video.json changes on disk.
 *
 * - `matches`: the file already holds what is on screen.
 * - `unrelated`: nothing the studio edits changed (formats, for example).
 * - `reload`: take the file; there is no unsaved work to lose.
 * - `conflict`: both sides changed, so the user chooses.
 */
export type ExternalChange = "matches" | "unrelated" | "reload" | "conflict";

/**
 * Compare the new file with the last saved version and the working copy.
 */
export function classifyExternalChange({
  saved,
  working,
  disk,
}: {
  saved: VideoManifest;
  working: VideoManifest;
  disk: VideoManifest;
}): ExternalChange {
  if (studioManifestEqual({ left: disk, right: working })) return "matches";
  if (studioManifestEqual({ left: disk, right: saved })) return "unrelated";
  if (studioManifestEqual({ left: saved, right: working })) return "reload";
  return "conflict";
}
