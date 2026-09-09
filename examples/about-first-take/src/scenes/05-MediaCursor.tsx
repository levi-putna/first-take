import { useCurrentFrame, useVideoConfig } from "first-take";
import EditorPointer from "../components/EditorPointer";
import {
  DEFAULT_REAL_MEDIA_BEATS,
  editorPointerState,
  type RealMediaBeats,
} from "../components/talkingHeadLayout";

/**
 * Mouse overlay for the real-media nest: trim, resize, then wander off the preview.
 */
export default function MediaCursor({
  ...beats
}: Partial<RealMediaBeats>) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const pointer = editorPointerState({
    frame,
    fps,
    width,
    height,
    beats: { ...DEFAULT_REAL_MEDIA_BEATS, ...beats },
  });

  return (
    <EditorPointer
      x={pointer.x}
      y={pointer.y}
      opacity={pointer.opacity}
      pressed={pointer.pressed}
    />
  );
}
