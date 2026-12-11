import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Play } from "lucide-react";
import { theme } from "../components/theme";
import {
  DEFAULT_HEADLINE,
  TitleCardFace,
} from "../components/TitleCardShared";

const TRACKS = [
  {
    id: "graphics",
    label: "Graphics",
    colour: theme.magenta,
    clips: [
      { title: "Hook", left: 2, width: 14 },
      { title: "What it is", left: 17, width: 22 },
      { title: "TitleCard", left: 40, width: 18, selected: true },
      { title: "In the repo", left: 59, width: 16 },
      { title: "Land", left: 76, width: 12 },
    ],
  },
  {
    id: "screen",
    label: "Screen",
    colour: "#7DD3FC",
    clips: [{ title: "studio.mp4", left: 52, width: 28 }],
  },
  {
    id: "presenter",
    label: "Presenter",
    colour: "#C4B5FD",
    clips: [{ title: "presenter.mp4", left: 55, width: 22 }],
  },
  {
    id: "music",
    label: "Music",
    colour: "rgba(255,214,232,0.75)",
    clips: [{ title: "bed-loop", left: 0, width: 92 }],
  },
  {
    id: "narration",
    label: "Narration",
    colour: "#86EFAC",
    clips: [{ title: "narration.mp3", left: 4, width: 88 }],
  },
] as const;

/**
 * Reconstructed First Take preview studio: stage, details sidebar, multi-track
 * timeline with a playhead that starts moving immediately.
 */
export default function PreviewStudio({
  headline = DEFAULT_HEADLINE,
  support = "Editable. Like your app.",
  supportEdited,
  previewInFrame = 598,
  exportStartFrame = 675,
}: {
  headline?: string;
  support?: string;
  supportEdited?: string;
  previewInFrame?: number;
  exportStartFrame?: number;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 13, stiffness: 140, mass: 0.7 },
  });
  const smear = interpolate(frame, [0, 4, 10], [0.55, 0.2, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Playhead starts almost immediately and keeps travelling.
  const leaveAt = Math.max(8, exportStartFrame - previewInFrame);
  const playhead = interpolate(frame, [0, leaveAt], [0.12, 0.72], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.linear,
  });

  const leave = interpolate(frame, [leaveAt - 8, leaveAt + 12], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const cardSupport = supportEdited ?? support;
  const shellWidth = Math.min(width * 0.9, 1480);
  const stageHeight = Math.min(height * 0.42, 420);
  const timelineHeight = 28 + TRACKS.length * 26;
  const detailsWidth = Math.min(shellWidth * 0.22, 260);

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity: Math.min(1, enter) * leave,
        paddingBottom: height * 0.02,
        boxSizing: "border-box",
      }}
    >
      {/* Smash smear on entry */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(90deg, transparent, ${theme.magentaSoft}, transparent)`,
          opacity: smear,
          filter: "blur(14px)",
          transform: `scaleX(${1 + smear * 1.8})`,
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          width: shellWidth,
          transform: `translateY(${(1 - Math.min(1, enter)) * 24}px) scale(${0.94 + Math.min(1, enter) * 0.06})`,
          borderRadius: 14,
          backgroundColor: "#12040E",
          border: "1px solid rgba(255,255,255,0.12)",
          boxShadow:
            "0 1px 0 rgba(255,255,255,0.08) inset, 0 36px 80px rgba(0,0,0,0.5)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            height: 40,
            padding: "0 16px",
            borderBottom: "1px solid rgba(255,255,255,0.07)",
            gap: 10,
          }}
        >
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: theme.magenta,
              boxShadow: `0 0 10px ${theme.magenta}`,
            }}
          />
          <div
            style={{
              color: "rgba(255,255,255,0.55)",
              fontFamily: theme.fontBody,
              fontWeight: 600,
              fontSize: Math.max(12, width * 0.011),
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            Preview · about-first-take
          </div>
          <div style={{ flex: 1 }} />
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "4px 10px",
              borderRadius: 999,
              backgroundColor: "rgba(255,0,115,0.16)",
              color: theme.magentaSoft,
              fontFamily: theme.fontMono,
              fontSize: 11,
            }}
          >
            <Play size={10} color={theme.magenta} fill={theme.magenta} />
            Live
          </div>
        </div>

        {/* Stage + details */}
        <div style={{ display: "flex", minHeight: 0 }}>
          {/* Stage */}
          <div
            style={{
              flex: 1,
              padding: 14,
              minWidth: 0,
            }}
          >
            <div
              style={{
                height: stageHeight,
                borderRadius: 10,
                backgroundColor: theme.plum,
                backgroundImage: `radial-gradient(circle at 50% 45%, ${theme.plumMid} 0%, ${theme.plum} 70%)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
            >
              <TitleCardFace
                headline={headline}
                support={cardSupport}
                width={shellWidth * 0.7}
                height={stageHeight}
                scale={0.88}
              />
            </div>
          </div>

          {/* Details sidebar */}
          <div
            style={{
              width: detailsWidth,
              borderLeft: "1px solid rgba(255,255,255,0.08)",
              backgroundColor: "#160611",
              padding: "14px 14px 12px",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div
              style={{
                color: "rgba(255,255,255,0.4)",
                fontFamily: theme.fontBody,
                fontWeight: 600,
                fontSize: 11,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
              }}
            >
              Details
            </div>
            <DetailField label="Title" value="TitleCard" />
            <DetailField label="Component" value="src/scenes/TitleCard.tsx" mono />
            <DetailField label="Type" value="component" />
            <DetailField label="Duration" value="90f · 3.00s" mono />
            <div
              style={{
                height: 1,
                backgroundColor: "rgba(255,255,255,0.08)",
                margin: "2px 0",
              }}
            />
            <DetailField label="headline" value={headline} />
            <DetailField label="support" value={cardSupport} accent />
            <div style={{ flex: 1 }} />
            <div
              style={{
                padding: "8px 10px",
                borderRadius: 8,
                backgroundColor: "rgba(255,0,115,0.12)",
                border: "1px solid rgba(255,0,115,0.25)",
                color: theme.magentaSoft,
                fontFamily: theme.fontBody,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              Props updated
            </div>
          </div>
        </div>

        {/* Timeline */}
        <div
          style={{
            borderTop: "1px solid rgba(255,255,255,0.08)",
            backgroundColor: "#0E030A",
            padding: "10px 12px 12px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              marginBottom: 8,
              gap: 10,
            }}
          >
            <div
              style={{
                color: "rgba(255,255,255,0.4)",
                fontFamily: theme.fontBody,
                fontWeight: 600,
                fontSize: 11,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
              }}
            >
              Timeline
            </div>
            <div
              style={{
                color: theme.magentaSoft,
                fontFamily: theme.fontMono,
                fontSize: 11,
              }}
            >
              {formatTimecode(playhead * 177)}
            </div>
          </div>

          <div
            style={{
              position: "relative",
              height: timelineHeight,
              borderRadius: 8,
              backgroundColor: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.07)",
              overflow: "hidden",
            }}
          >
            {/* Track rows */}
            {TRACKS.map((track, row) => (
              <div
                key={track.id}
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 8 + row * 26,
                  height: 22,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <div
                  style={{
                    width: 78,
                    paddingLeft: 10,
                    color: "rgba(255,255,255,0.4)",
                    fontFamily: theme.fontBody,
                    fontSize: 11,
                    fontWeight: 500,
                    flexShrink: 0,
                  }}
                >
                  {track.label}
                </div>
                <div style={{ flex: 1, position: "relative", height: "100%" }}>
                  {track.clips.map((clip) => (
                    <div
                      key={clip.title}
                      style={{
                        position: "absolute",
                        left: `${clip.left}%`,
                        width: `${clip.width}%`,
                        top: 2,
                        height: 18,
                        borderRadius: 3,
                        backgroundColor: track.colour,
                        opacity: "selected" in clip && clip.selected ? 1 : 0.72,
                        boxShadow:
                          "selected" in clip && clip.selected
                            ? `0 0 0 1px ${theme.white}`
                            : undefined,
                        overflow: "hidden",
                        padding: "0 6px",
                        display: "flex",
                        alignItems: "center",
                      }}
                    >
                      <span
                        style={{
                          color:
                            track.id === "music" || track.id === "narration"
                              ? theme.plum
                              : theme.white,
                          fontFamily: theme.fontMono,
                          fontSize: 10,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {clip.title}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {/* Playhead */}
            <div
              style={{
                position: "absolute",
                left: `calc(78px + (100% - 78px) * ${playhead})`,
                top: 0,
                bottom: 0,
                width: 2,
                backgroundColor: theme.magenta,
                boxShadow: `0 0 14px ${theme.magenta}`,
                zIndex: 2,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: -4,
                  width: 10,
                  height: 8,
                  backgroundColor: theme.magenta,
                  borderRadius: "0 0 2px 2px",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

/**
 * One details-sidebar field.
 */
function DetailField({
  label,
  value,
  mono = false,
  accent = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  accent?: boolean;
}) {
  return (
    <div>
      <div
        style={{
          color: "rgba(255,255,255,0.35)",
          fontFamily: theme.fontBody,
          fontSize: 10,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          marginBottom: 3,
        }}
      >
        {label}
      </div>
      <div
        style={{
          color: accent ? theme.magentaSoft : theme.white,
          fontFamily: mono ? theme.fontMono : theme.fontBody,
          fontSize: 13,
          fontWeight: accent ? 600 : 500,
          lineHeight: 1.35,
          wordBreak: "break-word",
        }}
      >
        {value}
      </div>
    </div>
  );
}

/**
 * Rough mm:ss from a seconds value.
 */
function formatTimecode(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(whole / 60)).padStart(2, "0");
  const ss = String(whole % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
