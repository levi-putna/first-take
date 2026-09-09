import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Check } from "lucide-react";
import { GlassSurface, enterAt, springSnappy } from "../components/Act3Ui";
import { theme } from "../components/theme";
import {
  DEFAULT_REAL_MEDIA_BEATS,
  type RealMediaBeats,
} from "../components/talkingHeadLayout";

const POINTS = [
  { id: "pip", label: "Talking head in the corner", atKey: "pipAtSeconds" },
  {
    id: "screen",
    label: "Screen recording full frame",
    atKey: "previewAtSeconds",
  },
  { id: "still", label: "Still behind the type", atKey: "stillAtSeconds" },
  {
    id: "ui",
    label: "Product UI with animated callouts",
    atKey: "uiAtSeconds",
  },
  { id: "music", label: "Music underneath", atKey: "musicAtSeconds" },
] as const;

/**
 * Key preview / real-media capabilities listed over the edited canvas.
 */
export default function FeatureList({
  pipAtSeconds = DEFAULT_REAL_MEDIA_BEATS.pipAtSeconds,
  previewAtSeconds = DEFAULT_REAL_MEDIA_BEATS.previewAtSeconds,
  stillAtSeconds = DEFAULT_REAL_MEDIA_BEATS.stillAtSeconds,
  uiAtSeconds = DEFAULT_REAL_MEDIA_BEATS.uiAtSeconds,
  musicAtSeconds = DEFAULT_REAL_MEDIA_BEATS.musicAtSeconds,
}: Partial<RealMediaBeats>) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const beats = {
    pipAtSeconds,
    previewAtSeconds,
    stillAtSeconds,
    uiAtSeconds,
    musicAtSeconds,
  };
  const start = Math.round(previewAtSeconds * fps);
  const panel = enterAt({
    frame: frame - start,
    fps,
    delay: 4,
    config: springSnappy,
  });

  if (frame < start) return null;

  const panelWidth = Math.min(420, width * 0.3);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          right: width * 0.045,
          top: height * 0.12,
          width: panelWidth,
          opacity: Math.min(1, panel),
          transform: `translate3d(${(1 - Math.min(1, panel)) * 36}px, 0, 0)`,
        }}
      >
        <GlassSurface padding={20} radius={18}>
          <div
            style={{
              color: theme.magenta,
              fontFamily: theme.fontBody,
              fontWeight: 600,
              fontSize: 12,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              marginBottom: 14,
            }}
          >
            Preview
          </div>
          <div
            style={{
              color: theme.white,
              fontFamily: theme.fontDisplay,
              fontWeight: 700,
              fontSize: Math.max(22, width * 0.02),
              letterSpacing: "-0.03em",
              marginBottom: 16,
            }}
          >
            Real media, in the project
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {POINTS.map((point) => {
              const at = Math.round(beats[point.atKey] * fps);
              const on = interpolate(frame, [at, at + 10], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              return (
                <div
                  key={point.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    opacity: on,
                    transform: `translateX(${(1 - on) * 12}px)`,
                  }}
                >
                  <div
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 999,
                      backgroundColor:
                        on > 0.7
                          ? "rgba(255,0,115,0.22)"
                          : "rgba(255,255,255,0.08)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Check
                      size={13}
                      color={on > 0.7 ? theme.magenta : "rgba(255,255,255,0.35)"}
                    />
                  </div>
                  <div
                    style={{
                      color: theme.white,
                      fontFamily: theme.fontBody,
                      fontSize: Math.max(14, width * 0.014),
                      fontWeight: 500,
                      lineHeight: 1.3,
                    }}
                  >
                    {point.label}
                  </div>
                </div>
              );
            })}
          </div>
        </GlassSurface>
      </div>
    </AbsoluteFill>
  );
}
