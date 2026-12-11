import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { MiniVideoFace } from "../components/MiniVideoShared";
import {
  DEFAULT_REAL_MEDIA_BEATS,
  type RealMediaBeats,
} from "../components/talkingHeadLayout";

/**
 * Full-bleed preview canvas that comes up behind the talking-head PIP.
 * Reads as a screen recording of the product UI being edited.
 */
export default function PreviewEdit({
  previewAtSeconds = DEFAULT_REAL_MEDIA_BEATS.previewAtSeconds,
  headline = "First Take",
  support = "A code-based video editor",
}: Partial<RealMediaBeats> & {
  headline?: string;
  support?: string;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const start = Math.round(previewAtSeconds * fps);

  const enter = interpolate(frame, [start, start + Math.round(0.45 * fps)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  if (enter <= 0.01) return null;

  const inset = Math.round(width * 0.018);
  const stageW = width - inset * 2;
  const stageH = height - inset * 2;

  return (
    <AbsoluteFill
      style={{
        opacity: enter,
        padding: inset,
        boxSizing: "border-box",
      }}
    >
      {/* Editor canvas */}
      <div
        style={{
          width: stageW,
          height: stageH,
          borderRadius: 18,
          overflow: "hidden",
          backgroundColor: "#090509",
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 24px 64px rgba(0,0,0,0.4)",
        }}
      >
        {/* Screen recording of the product UI */}
        <MiniVideoFace
          playFrame={Math.max(0, frame - start)}
          stageWidth={stageW}
          stageHeight={stageH}
          headline={headline}
          support={support}
          featureLabel="Preview"
        />
      </div>
    </AbsoluteFill>
  );
}
