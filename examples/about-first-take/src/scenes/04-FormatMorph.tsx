import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Monitor, Smartphone, Square } from "lucide-react";
import { MiniVideoFace } from "../components/MiniVideoShared";
import { theme } from "../components/theme";

type FormatId = "16x9" | "9x16" | "1x1";

/**
 * Stage pixel sizes for each format family, fitted into the 16:9 canvas.
 */
function stageSizeForFormat({
  format,
  canvasWidth,
  canvasHeight,
}: {
  format: FormatId;
  canvasWidth: number;
  canvasHeight: number;
}): { width: number; height: number } {
  const maxW = canvasWidth * 0.72;
  const maxH = canvasHeight * 0.78;
  if (format === "16x9") {
    const width = Math.min(maxW, maxH * (16 / 9));
    return { width, height: width * (9 / 16) };
  }
  if (format === "9x16") {
    const height = Math.min(maxH, maxW * (16 / 9));
    return { width: height * (9 / 16), height };
  }
  const side = Math.min(maxW * 0.72, maxH * 0.85);
  return { width: side, height: side };
}

/**
 * Which format is active for a given nest-local frame (morph clip starts at 0).
 * Nest: landscape 613, portrait 640, square 673. morphStartFrame = 480.
 * Local: landscape 133, portrait 160, square 193.
 */
function formatAtLocalFrame({ frame }: { frame: number }): {
  format: FormatId;
  from: FormatId;
  to: FormatId;
  t: number;
} {
  // Hold landscape early, then morph through spoken words.
  const landscapeLocal = 613 - 480; // 133
  const portraitLocal = 640 - 480; // 160
  const squareLocal = 673 - 480; // 193

  if (frame < landscapeLocal - 20) {
    return { format: "16x9", from: "16x9", to: "16x9", t: 0 };
  }
  if (frame < portraitLocal) {
    const t = interpolate(
      frame,
      [landscapeLocal - 8, landscapeLocal + 10],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      },
    );
    // Settling into landscape from enter.
    return { format: "16x9", from: "16x9", to: "16x9", t };
  }
  if (frame < squareLocal) {
    const t = interpolate(frame, [portraitLocal - 6, portraitLocal + 14], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    });
    return { format: t > 0.5 ? "9x16" : "16x9", from: "16x9", to: "9x16", t };
  }
  const t = interpolate(frame, [squareLocal - 6, squareLocal + 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  return { format: t > 0.5 ? "1x1" : "9x16", from: "9x16", to: "1x1", t };
}

/**
 * Interpolate stage size between two format targets.
 */
function lerpStage({
  from,
  to,
  t,
  canvasWidth,
  canvasHeight,
}: {
  from: FormatId;
  to: FormatId;
  t: number;
  canvasWidth: number;
  canvasHeight: number;
}): { width: number; height: number } {
  const a = stageSizeForFormat({
    format: from,
    canvasWidth,
    canvasHeight,
  });
  const b = stageSizeForFormat({
    format: to,
    canvasWidth,
    canvasHeight,
  });
  const ease = t;
  return {
    width: a.width + (b.width - a.width) * ease,
    height: a.height + (b.height - a.height) * ease,
  };
}

/**
 * Act 2: the same playing mini-video morphs 16:9 → stacked 9:16 → 1:1.
 * playFrame continues from morphStartFrame so motion does not restart.
 */
export default function FormatMorph({
  morphStartFrame = 480,
  headline = "Nested scenes",
  support = "Double-click to step in",
  featureLabel = "TitleCard",
  featureLabelUpdated = "Welcome",
}: {
  morphStartFrame?: number;
  headline?: string;
  support?: string;
  featureLabel?: string;
  featureLabelUpdated?: string;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  // Continuous clock from nest start.
  const playFrame = frame + morphStartFrame;

  const enter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.75 },
  });

  const { format, from, to, t } = formatAtLocalFrame({ frame });
  const stage = lerpStage({
    from,
    to,
    t: from === to ? 1 : t,
    canvasWidth: width,
    canvasHeight: height,
  });

  // Early in Act 2: settle into landscape before spoken "landscape".
  const earlyLandscape = stageSizeForFormat({
    format: "16x9",
    canvasWidth: width,
    canvasHeight: height,
  });
  const landscapeLocal = 613 - 480;
  const useEarly =
    frame < landscapeLocal - 8 && from === "16x9" && to === "16x9";
  const stageWidth = useEarly ? earlyLandscape.width : stage.width;
  const stageHeight = useEarly ? earlyLandscape.height : stage.height;

  const showPhone = format === "9x16" || (from === "16x9" && to === "9x16" && t > 0.35);
  const activeFormat: FormatId =
    from === to
      ? format
      : t > 0.5
        ? to
        : from;

  const switcherOpacity = interpolate(frame, [8, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity: Math.min(1, enter),
      }}
    >
      {/* Soft field */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 65% 55% at 50% 45%, rgba(255,0,115,0.14) 0%, rgba(26,6,18,0) 70%)",
          pointerEvents: "none",
        }}
      />

      {/* Format switcher */}
      <div
        style={{
          position: "absolute",
          top: height * 0.06,
          right: width * 0.06,
          opacity: switcherOpacity,
          display: "flex",
          gap: 8,
          padding: 6,
          borderRadius: 12,
          backgroundColor: "rgba(42, 12, 30, 0.92)",
          border: "1px solid rgba(255,255,255,0.18)",
          boxShadow: "0 16px 40px rgba(0,0,0,0.35)",
        }}
      >
        {(
          [
            { id: "16x9" as const, Icon: Monitor, label: "16:9" },
            { id: "9x16" as const, Icon: Smartphone, label: "9:16" },
            { id: "1x1" as const, Icon: Square, label: "1:1" },
          ] as const
        ).map(({ id, Icon, label }) => {
          const active = activeFormat === id;
          return (
            <div
              key={id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 12px",
                borderRadius: 8,
                backgroundColor: active
                  ? "rgba(255,0,115,0.22)"
                  : "transparent",
                border: active
                  ? "1px solid rgba(255,0,115,0.55)"
                  : "1px solid transparent",
                color: active ? theme.white : "rgba(255,255,255,0.45)",
                fontFamily: theme.fontMono,
                fontSize: Math.max(11, width * 0.01),
              }}
            >
              <Icon size={14} color={active ? theme.magenta : "currentColor"} />
              {label}
            </div>
          );
        })}
      </div>

      {/* Morphing stage */}
      <div
        style={{
          transform: `translateY(${(1 - Math.min(1, enter)) * 18}px)`,
        }}
      >
        <MiniVideoFace
          playFrame={playFrame}
          stageWidth={stageWidth}
          stageHeight={stageHeight}
          mode="updated"
          headline={headline}
          support={support}
          featureLabel={featureLabel}
          featureLabelUpdated={featureLabelUpdated}
          showPhoneChrome={showPhone}
        />
      </div>

      {/* Caption under stage */}
      <div
        style={{
          position: "absolute",
          bottom: height * 0.07,
          left: 0,
          right: 0,
          textAlign: "center",
          opacity: switcherOpacity,
          color: theme.magentaSoft,
          fontFamily: theme.fontBody,
          fontSize: Math.max(14, width * 0.014),
          letterSpacing: "0.04em",
        }}
      >
        Same project · {activeFormat === "16x9" ? "landscape" : activeFormat === "9x16" ? "portrait" : "square"}
      </div>
    </AbsoluteFill>
  );
}
