import type { CSSProperties, ReactNode } from "react";
import { interpolate } from "first-take";
import { AppMark } from "./Act3Ui";
import { theme } from "./theme";

export type MiniOrientation = "landscape" | "portrait" | "square";
export type MiniMode = "explainer" | "launch" | "updated";

/**
 * Derive orientation from a simulated stage size (not root useVideoConfig).
 */
export function orientationFromStage({
  stageWidth,
  stageHeight,
}: {
  stageWidth: number;
  stageHeight: number;
}): MiniOrientation {
  const aspect = stageWidth / stageHeight;
  if (aspect > 1.15) return "landscape";
  if (aspect < 0.87) return "portrait";
  return "square";
}

/**
 * How far the layout has stacked from row toward column.
 * Landscape is 0; portrait is 1; square stacks strongly too.
 * Input range must be ascending for interpolate().
 */
export function stackProgressFromOrientation({
  orientation,
  stageWidth,
  stageHeight,
}: {
  orientation: MiniOrientation;
  stageWidth: number;
  stageHeight: number;
}): number {
  if (orientation === "landscape") return 0;
  if (orientation === "portrait") return 1;
  const aspect = stageWidth / stageHeight;
  return interpolate(aspect, [0.87, 1, 1.15], [1, 0.9, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

/**
 * Playing mini-video face: product UI + type that reflows with stage size.
 * Motion is driven by `playFrame` so Act 2 morph can keep the same clock.
 */
export function MiniVideoFace({
  playFrame,
  stageWidth,
  stageHeight,
  mode = "explainer",
  headline = "Nested scenes",
  support = "Double-click to step in",
  featureLabel = "TitleCard",
  featureLabelUpdated = "Welcome",
  showPhoneChrome = false,
}: {
  playFrame: number;
  stageWidth: number;
  stageHeight: number;
  mode?: MiniMode;
  headline?: string;
  support?: string;
  featureLabel?: string;
  featureLabelUpdated?: string;
  showPhoneChrome?: boolean;
}) {
  const orientation = orientationFromStage({ stageWidth, stageHeight });
  const stack = stackProgressFromOrientation({
    orientation,
    stageWidth,
    stageHeight,
  });
  const isPortrait = orientation === "portrait";
  const isLaunch = mode === "launch";
  const isUpdated = mode === "updated";
  const buttonLabel = isUpdated ? featureLabelUpdated : featureLabel;

  // Continuous motion from playFrame (does not restart at morph).
  const markDraw = interpolate(playFrame, [4, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const typeIn = interpolate(playFrame, [12, 36], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const productIn = interpolate(playFrame, [8, 30], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const lowerIn = interpolate(playFrame, [40, 58], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pulse = 0.85 + (Math.sin(playFrame * 0.12) * 0.5 + 0.5) * 0.15;

  const pad = Math.min(stageWidth, stageHeight) * 0.06;
  const titleSize = Math.max(
    18,
    Math.min(stageWidth, stageHeight) * (isPortrait ? 0.07 : 0.055),
  );
  const bodySize = Math.max(12, titleSize * 0.42);
  const markSize = Math.max(28, Math.min(stageWidth, stageHeight) * 0.09);

  const launchHeadline = isLaunch ? "Launch week" : headline;
  const launchSupport = isLaunch
    ? "Ship the feature. Ship the video."
    : support;

  const gap = Math.min(stageWidth, stageHeight) * 0.04;
  // Blend row → column: as stack rises, the product block drops under type.
  const flexDirection: CSSProperties["flexDirection"] =
    stack > 0.45 ? "column" : "row";
  const productOrder = stack > 0.45 ? 2 : 1;
  const typeOrder = stack > 0.45 ? 1 : 2;

  return (
    <div
      style={{
        width: stageWidth,
        height: stageHeight,
        backgroundColor: theme.plum,
        borderRadius: showPhoneChrome
          ? Math.min(stageWidth, stageHeight) * 0.08
          : Math.max(10, Math.min(stageWidth, stageHeight) * 0.03),
        overflow: "hidden",
        position: "relative",
        border: showPhoneChrome
          ? `3px solid rgba(255,255,255,0.18)`
          : `1px solid rgba(255,255,255,0.14)`,
        boxShadow:
          "0 1px 0 rgba(255,255,255,0.12) inset, 0 24px 56px rgba(0,0,0,0.45)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Soft brand glow */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 70% 55% at 50% 35%, rgba(255,0,115,0.18) 0%, rgba(26,6,18,0) 70%)",
          pointerEvents: "none",
        }}
      />

      {showPhoneChrome ? (
        <PhoneStatusBar width={stageWidth} height={stageHeight} />
      ) : null}

      {/* Main content: reflows with stack */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection,
          alignItems: stack > 0.45 ? "stretch" : "center",
          justifyContent: "center",
          gap,
          padding: pad,
          paddingTop: showPhoneChrome ? pad * 1.6 : pad,
          paddingBottom: showPhoneChrome ? pad * 2.2 : pad,
          minHeight: 0,
          position: "relative",
          zIndex: 1,
        }}
      >
        {/* Product mock */}
        <div
          style={{
            order: productOrder,
            flex: stack > 0.45 ? "0 0 auto" : "1 1 48%",
            opacity: productIn,
            transform: `translateY(${(1 - productIn) * 12}px)`,
            display: "flex",
            justifyContent: "center",
            width: stack > 0.45 ? "100%" : undefined,
          }}
        >
          <TimelineWidget
            width={
              stack > 0.45
                ? Math.min(stageWidth * 0.72, 340)
                : Math.min(stageWidth * 0.34, 300)
            }
            clipLabel={buttonLabel}
            updated={isUpdated}
            pulse={pulse}
            playFrame={playFrame}
          />
        </div>

        {/* Type / brand column */}
        <div
          style={{
            order: typeOrder,
            flex: stack > 0.45 ? "0 0 auto" : "1 1 48%",
            opacity: typeIn,
            transform: `translateY(${(1 - typeIn) * 10}px)`,
            display: "flex",
            flexDirection: "column",
            alignItems: stack > 0.45 ? "center" : "flex-start",
            textAlign: stack > 0.45 ? "center" : "left",
            gap: Math.min(stageWidth, stageHeight) * 0.02,
            width: stack > 0.45 ? "100%" : undefined,
          }}
        >
          <AppMark size={markSize} draw={markDraw} />
          <div
            style={{
              color: theme.white,
              fontFamily: theme.fontDisplay,
              fontWeight: 700,
              fontSize: titleSize,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              maxWidth: "12em",
            }}
          >
            {launchHeadline}
          </div>
          <div
            style={{
              color: theme.magentaSoft,
              fontFamily: theme.fontBody,
              fontSize: bodySize,
              lineHeight: 1.35,
              maxWidth: "16em",
              opacity: 0.95,
            }}
          >
            {launchSupport}
          </div>
          {stack > 0.5 ? (
            <div
              style={{
                opacity: lowerIn * Math.min(1, (stack - 0.5) / 0.25),
                marginTop: Math.min(stageWidth, stageHeight) * 0.02,
                backgroundColor: theme.magenta,
                color: theme.white,
                fontFamily: theme.fontBody,
                fontWeight: 600,
                fontSize: bodySize,
                padding: `${bodySize * 0.45}px ${bodySize * 1.1}px`,
                borderRadius: 999,
              }}
            >
              Watch the walkthrough
            </div>
          ) : null}
        </div>
      </div>

      {/* Landscape lower-third chip */}
      {stack < 0.4 ? (
        <div
          style={{
            position: "absolute",
            left: pad,
            bottom: pad,
            opacity: lowerIn * (1 - stack / 0.4),
            backgroundColor: "rgba(42, 12, 30, 0.92)",
            border: "1px solid rgba(255,255,255,0.18)",
            borderRadius: 10,
            padding: `${pad * 0.35}px ${pad * 0.7}px`,
            color: theme.white,
            fontFamily: theme.fontBody,
            fontSize: bodySize * 0.9,
            zIndex: 2,
          }}
        >
          {isLaunch ? "Launch · same repo" : "Explainer · beside the feature"}
        </div>
      ) : null}

      {showPhoneChrome ? (
        <PhoneHomeIndicator width={stageWidth} height={stageHeight} />
      ) : null}
    </div>
  );
}

/**
 * Compact preview-timeline widget: multi-track clips, playhead, nest select.
 * Used instead of a product/pricing card so the mini-video reads as First Take.
 */
function TimelineWidget({
  width,
  clipLabel,
  updated,
  pulse,
  playFrame,
}: {
  width: number;
  clipLabel: string;
  updated: boolean;
  pulse: number;
  playFrame: number;
}) {
  const pad = width * 0.055;
  const rowH = Math.max(14, width * 0.055);
  const labelW = Math.max(44, width * 0.22);
  const playhead = 0.28 + (Math.sin(playFrame * 0.08) * 0.5 + 0.5) * 0.2;
  const tracks = [
    {
      id: "graphics",
      label: "Graphics",
      colour: theme.magenta,
      clips: [
        { title: "Hook", left: 4, width: 18 },
        {
          title: clipLabel,
          left: 28,
          width: updated ? 26 : 22,
          selected: true,
          nest: updated,
        },
        { title: "Land", left: 58, width: 16 },
      ],
    },
    {
      id: "screen",
      label: "Screen",
      colour: "#7DD3FC",
      clips: [{ title: "studio.mp4", left: 40, width: 30 }],
    },
    {
      id: "vo",
      label: "Narration",
      colour: "#86EFAC",
      clips: [{ title: "vo.mp3", left: 6, width: 78 }],
    },
  ] as const;

  return (
    <div
      style={{
        width,
        backgroundColor: "#12040E",
        borderRadius: Math.max(8, width * 0.04),
        padding: pad,
        boxShadow: "0 14px 36px rgba(26, 6, 18, 0.4)",
        border: "1px solid rgba(255,255,255,0.12)",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          marginBottom: pad * 0.65,
        }}
      >
        <div
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            backgroundColor: theme.magenta,
            boxShadow: `0 0 8px ${theme.magenta}`,
          }}
        />
        <div
          style={{
            color: "rgba(255,255,255,0.5)",
            fontFamily: theme.fontBody,
            fontWeight: 600,
            fontSize: Math.max(9, width * 0.038),
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          Timeline
        </div>
        <div style={{ flex: 1 }} />
        {updated ? (
          <div
            style={{
              padding: "2px 7px",
              borderRadius: 999,
              backgroundColor: "rgba(125,211,252,0.18)",
              border: "1px solid rgba(125,211,252,0.45)",
              color: "#7DD3FC",
              fontFamily: theme.fontMono,
              fontSize: Math.max(8, width * 0.032),
              fontWeight: 600,
              transform: `scale(${pulse})`,
            }}
          >
            Nest
          </div>
        ) : (
          <div
            style={{
              color: theme.magentaSoft,
              fontFamily: theme.fontMono,
              fontSize: Math.max(8, width * 0.032),
            }}
          >
            0:12
          </div>
        )}
      </div>

      {/* Tracks */}
      <div
        style={{
          position: "relative",
          borderRadius: 6,
          backgroundColor: "rgba(255,255,255,0.03)",
          border: "1px solid rgba(255,255,255,0.07)",
          padding: `${pad * 0.35}px 0`,
          overflow: "hidden",
        }}
      >
        {tracks.map((track, row) => (
          <div
            key={track.id}
            style={{
              display: "flex",
              alignItems: "center",
              height: rowH,
              marginBottom: row < tracks.length - 1 ? 3 : 0,
            }}
          >
            <div
              style={{
                width: labelW,
                paddingLeft: 6,
                color: "rgba(255,255,255,0.38)",
                fontFamily: theme.fontBody,
                fontSize: Math.max(8, width * 0.032),
                fontWeight: 500,
                flexShrink: 0,
              }}
            >
              {track.label}
            </div>
            <div style={{ flex: 1, position: "relative", height: "100%" }}>
              {track.clips.map((clip) => {
                const selected = "selected" in clip && clip.selected;
                const nest = "nest" in clip && clip.nest;
                return (
                  <div
                    key={clip.title}
                    style={{
                      position: "absolute",
                      left: `${clip.left}%`,
                      width: `${clip.width}%`,
                      top: 2,
                      bottom: 2,
                      borderRadius: 3,
                      backgroundColor: nest ? "#7DD3FC" : track.colour,
                      opacity: selected ? 1 : 0.7,
                      boxShadow: selected
                        ? nest
                          ? `0 0 0 1.5px #7DD3FC, 0 0 12px rgba(125,211,252,0.45)`
                          : `0 0 0 1px ${theme.white}`
                        : undefined,
                      overflow: "hidden",
                      padding: "0 4px",
                      display: "flex",
                      alignItems: "center",
                    }}
                  >
                    <span
                      style={{
                        color:
                          track.id === "vo" || nest ? theme.plum : theme.white,
                        fontFamily: theme.fontMono,
                        fontSize: Math.max(7, width * 0.028),
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {clip.title}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Playhead */}
        <div
          style={{
            position: "absolute",
            left: `calc(${labelW}px + (100% - ${labelW}px) * ${playhead})`,
            top: 0,
            bottom: 0,
            width: 1.5,
            backgroundColor: theme.magenta,
            boxShadow: `0 0 10px ${theme.magenta}`,
            zIndex: 2,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              left: -3.5,
              width: 8,
              height: 6,
              backgroundColor: theme.magenta,
              borderRadius: "0 0 2px 2px",
            }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Thin phone status bar for portrait morph.
 */
function PhoneStatusBar({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const barH = Math.max(18, height * 0.045);
  return (
    <div
      style={{
        height: barH,
        padding: `0 ${width * 0.06}px`,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        color: "rgba(255,255,255,0.7)",
        fontFamily: theme.fontBody,
        fontSize: Math.max(10, width * 0.035),
        position: "relative",
        zIndex: 2,
      }}
    >
      <span>9:41</span>
      <div
        style={{
          width: width * 0.22,
          height: barH * 0.45,
          borderRadius: 999,
          backgroundColor: "rgba(0,0,0,0.45)",
        }}
      />
      <span style={{ opacity: 0.8 }}>■■□</span>
    </div>
  );
}

/**
 * Home indicator for portrait phone chrome.
 */
function PhoneHomeIndicator({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        bottom: height * 0.018,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        zIndex: 2,
      }}
    >
      <div
        style={{
          width: width * 0.28,
          height: Math.max(4, height * 0.008),
          borderRadius: 999,
          backgroundColor: "rgba(255,255,255,0.35)",
        }}
      />
    </div>
  );
}

/**
 * Stage window chrome around a MiniVideoFace (used in the nested mini scene).
 */
export function MiniStageWindow({
  children,
  left,
  top,
  width,
  height,
  opacity = 1,
  label = "preview · mini",
}: {
  children: ReactNode;
  left: number;
  top: number;
  width: number;
  height: number;
  opacity?: number;
  label?: string;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width,
        opacity,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        pointerEvents: "none",
      }}
    >
      {/* Window chrome label */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "0 4px",
        }}
      >
        <div style={{ display: "flex", gap: 5 }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
            <span
              key={c}
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                backgroundColor: c,
              }}
            />
          ))}
        </div>
        <span
          style={{
            color: "rgba(255,255,255,0.45)",
            fontFamily: theme.fontMono,
            fontSize: 11,
            letterSpacing: "0.04em",
          }}
        >
          {label}
        </span>
      </div>
      <div style={{ width, height }}>{children}</div>
    </div>
  );
}
