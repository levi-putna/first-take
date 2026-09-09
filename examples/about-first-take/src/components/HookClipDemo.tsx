import {
  Easing,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Audio, staticFile, Video } from "first-take/media";
import { AlertTriangle, Play, Sparkles } from "lucide-react";
import { theme } from "./theme";
import { isTyping, typedText, typingEndFrame } from "./typing";

const DEFAULT_PROMPT =
  "A boy standing out in the grass. He reaches up and plucks the moon out of the sky";

const TILE_COLS = 8;
const TILE_ROWS = 5;

/**
 * Beat times for the prompt → generate → player → badge sequence.
 */
export function hookDemoTiming({
  fps,
  prompt,
}: {
  fps: number;
  prompt: string;
}) {
  const uiIn = Math.round(0.35 * fps);
  const typeStart = Math.round(0.7 * fps);
  const typeEnd = typingEndFrame({ text: prompt, startFrame: typeStart });
  const generateStart = typeEnd + Math.round(0.32 * fps);
  const generateDuration = Math.round(1.4 * fps);
  const playerIn = generateStart + generateDuration;
  const badgeIn = playerIn + Math.round(3.2 * fps);
  return {
    uiIn,
    typeStart,
    typeEnd,
    generateStart,
    generateDuration,
    playerIn,
    badgeIn,
  };
}

/**
 * Prompt composer, a short image-generation beat, then a tilted web
 * player with the finished clip and a slap-on defect badge.
 */
export function HookClipDemo({
  prompt = DEFAULT_PROMPT,
  clipSrc = "assets/clips/bad hands.mp4",
  clipEndAt = 4,
  badgeLeft = 70,
  badgeTop = 22,
}: {
  prompt?: string;
  clipSrc?: string;
  clipEndAt?: number;
  /** Badge left edge as a percent of composition width. */
  badgeLeft?: number;
  /** Badge top edge as a percent of composition height. */
  badgeTop?: number;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const timing = hookDemoTiming({ fps, prompt });
  const typed = typedText({ text: prompt, frame, startFrame: timing.typeStart });
  const typing = isTyping({ text: prompt, frame, startFrame: timing.typeStart });
  const focused =
    frame >= timing.typeStart - 6 && frame < timing.generateStart;
  const caretOn = focused && frame % 16 < 10;
  const generateProgress = interpolate(
    frame,
    [timing.generateStart, timing.generateStart + timing.generateDuration],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const showingGenerate = frame >= timing.generateStart;
  const cardOpacity = interpolate(frame, [timing.uiIn, timing.uiIn + 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cardY = interpolate(frame, [timing.uiIn, timing.uiIn + 14], [22, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cardRecede = interpolate(
    frame,
    [timing.playerIn, timing.playerIn + 14],
    [1, 0.42],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const clickScale = interpolate(
    frame,
    [timing.generateStart - 8, timing.generateStart - 4, timing.generateStart],
    [1, 0.9, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const cardWidth = Math.round(width * 0.36);
  const cardLeft = width * 0.58;
  const cardTop = height * 0.26;
  const typeDuration = Math.max(1, timing.typeEnd - timing.typeStart);

  return (
    <>
      {/* Looping light keyboard while the prompt types */}
      <Sequence from={timing.typeStart} durationInFrames={typeDuration}>
        <Audio
          src={staticFile("assets/audio/sfx/keyboard-type.mp3")}
          loop
          volume={0.32}
        />
      </Sequence>

      {/* Prompt composer, then generation well */}
      <div
        style={{
          position: "absolute",
          left: cardLeft,
          top: cardTop,
          width: cardWidth,
          opacity: cardOpacity * cardRecede,
          transform: `translateY(${cardY}px) scale(${0.94 + cardRecede * 0.06})`,
          transformOrigin: "center center",
          backgroundColor: theme.white,
          borderRadius: theme.radiusSm,
          boxShadow: "0 18px 48px rgba(26, 6, 18, 0.35)",
          overflow: "hidden",
        }}
      >
        {/* Tool chrome */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 18px",
            borderBottom: `1px solid ${theme.border}`,
            backgroundColor: theme.offWhite,
          }}
        >
          <Sparkles size={18} color={theme.magenta} strokeWidth={2.4} />
          <div
            style={{
              fontFamily: theme.fontBody,
              fontWeight: 600,
              fontSize: Math.max(15, width * 0.014),
              color: theme.plum,
            }}
          >
            Generate video
          </div>
        </div>

        {/* Prompt field or generation graphic */}
        <div style={{ padding: 18 }}>
          {showingGenerate ? (
            <GenerationWell
              progress={generateProgress}
              width={cardWidth - 36}
              height={Math.round(height * 0.22)}
            />
          ) : (
            <div
              style={{
                minHeight: Math.round(height * 0.18),
                padding: "14px 16px",
                borderRadius: theme.radiusSm,
                border: `2px solid ${focused ? theme.magenta : theme.border}`,
                backgroundColor: theme.offWhite,
                fontFamily: theme.fontBody,
                fontSize: Math.max(18, width * 0.016),
                lineHeight: 1.45,
                color: theme.plum,
              }}
            >
              {typed}
              {caretOn ? (
                <span
                  style={{
                    display: "inline-block",
                    width: 2,
                    height: "1em",
                    marginLeft: 1,
                    backgroundColor: theme.magenta,
                    transform: "translateY(3px)",
                    opacity: typing || frame % 16 < 10 ? 1 : 0.2,
                  }}
                />
              ) : null}
            </div>
          )}

          {/* Generate action */}
          <div
            style={{
              marginTop: 14,
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                transform: `scale(${clickScale})`,
                backgroundColor: theme.magenta,
                color: theme.white,
                fontFamily: theme.fontBody,
                fontWeight: 600,
                fontSize: Math.max(15, width * 0.014),
                padding: "10px 18px",
                borderRadius: theme.radiusSm,
              }}
            >
              <Sparkles size={16} color={theme.white} strokeWidth={2.4} />
              {showingGenerate
                ? `${Math.round(generateProgress * 100)}%`
                : "Generate"}
            </div>
          </div>
        </div>
      </div>

      {/* Finished clip in a little web player */}
      <Sequence from={timing.playerIn} layout="none">
        <ClipPlayer
          src={clipSrc}
          endAt={clipEndAt}
          width={width}
          height={height}
        />
      </Sequence>

      {/* Defect stamp over the player */}
      <Sequence from={timing.badgeIn} layout="none">
        <BadHandsBadge
          width={width}
          height={height}
          leftPercent={badgeLeft}
          topPercent={badgeTop}
        />
      </Sequence>
    </>
  );
}

/**
 * Quick diffusion-style still: tiles resolve into a night field and moon.
 */
function GenerationWell({
  progress,
  width,
  height,
}: {
  progress: number;
  width: number;
  height: number;
}) {
  const scanY = interpolate(progress, [0, 1], [0, height]);
  const moonScale = interpolate(progress, [0.25, 0.7], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const boyOpacity = interpolate(progress, [0.55, 0.85], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const tileW = width / TILE_COLS;
  const tileH = height / TILE_ROWS;

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        borderRadius: theme.radiusSm,
        overflow: "hidden",
        backgroundColor: "#071018",
      }}
    >
      {/* Resolving tiles */}
      {Array.from({ length: TILE_ROWS * TILE_COLS }, (_, index) => {
        const col = index % TILE_COLS;
        const row = Math.floor(index / TILE_COLS);
        const appearAt = (row * TILE_COLS + col) / (TILE_COLS * TILE_ROWS);
        const tileProgress = interpolate(
          progress,
          [appearAt * 0.55, appearAt * 0.55 + 0.28],
          [0, 1],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        );
        const noise = ((col * 17 + row * 31) % 10) / 10;
        const sky = row < 3;
        const resolved = sky
          ? `hsl(222 48% ${12 + row * 4}%)`
          : `hsl(130 22% ${10 + row}%)`;
        const noisy = `hsl(${210 + noise * 40} 18% ${8 + noise * 18}%)`;
        return (
          <div
            key={index}
            style={{
              position: "absolute",
              left: col * tileW,
              top: row * tileH,
              width: tileW + 1,
              height: tileH + 1,
              backgroundColor: tileProgress > 0.5 ? resolved : noisy,
              opacity: 0.55 + tileProgress * 0.45,
            }}
          />
        );
      })}

      {/* Moon forming */}
      <div
        style={{
          position: "absolute",
          left: "52%",
          top: "18%",
          width: height * 0.28,
          height: height * 0.28,
          marginLeft: -(height * 0.14),
          borderRadius: "50%",
          background:
            "radial-gradient(circle at 35% 35%, #fff6d2 0%, #e8d48a 55%, #c9a84a 100%)",
          boxShadow: "0 0 28px rgba(255, 236, 170, 0.55)",
          transform: `scale(${moonScale})`,
        }}
      />

      {/* Boy silhouette */}
      <div
        style={{
          position: "absolute",
          left: "46%",
          bottom: "12%",
          width: height * 0.12,
          height: height * 0.28,
          opacity: boyOpacity,
          background: "linear-gradient(180deg, #0b0f14 0%, #05070a 100%)",
          borderRadius: "40% 40% 20% 20%",
        }}
      />

      {/* Scan line */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: scanY,
          width: "100%",
          height: 3,
          background: `linear-gradient(90deg, transparent, ${theme.magenta}, transparent)`,
          opacity: 0.85,
          boxShadow: `0 0 12px ${theme.magenta}`,
        }}
      />

      {/* Status */}
      <div
        style={{
          position: "absolute",
          left: 10,
          bottom: 10,
          fontFamily: theme.fontMono,
          fontSize: 12,
          color: theme.white,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          textShadow: "0 1px 8px rgba(0,0,0,0.7)",
        }}
      >
        Generating image
      </div>
    </div>
  );
}

/**
 * Mini browser player, slightly rotated and floating over the composer.
 */
function ClipPlayer({
  src,
  endAt,
  width,
  height,
}: {
  src: string;
  endAt: number;
  width: number;
  height: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame,
    fps,
    from: 0,
    to: 1,
    config: { damping: 12, stiffness: 130, mass: 0.85 },
  });
  const floatY = Math.sin(frame / 18) * 7;
  const floatRotate = -6.5 + Math.sin(frame / 26) * 1.4;
  const playerWidth = Math.round(width * 0.44);
  const playerHeight = Math.round(playerWidth * (9 / 16) + 86);
  const clipFrames = Math.max(1, Math.round(endAt * fps));
  const played = Math.min(1, frame / clipFrames);
  const seconds = Math.min(endAt, frame / fps);

  return (
    <div
      style={{
        position: "absolute",
        left: width * 0.54,
        top: height * 0.18,
        width: playerWidth,
        height: playerHeight,
        opacity: Math.min(1, enter * 1.15),
        transform: `translateY(${(1 - enter) * 36 + floatY}px) rotate(${floatRotate}deg) scale(${0.86 + enter * 0.14})`,
        transformOrigin: "center center",
        zIndex: 3,
        backgroundColor: theme.plum,
        borderRadius: 8,
        overflow: "hidden",
        boxShadow: "0 28px 64px rgba(0, 0, 0, 0.45)",
        border: "1px solid rgba(255,255,255,0.12)",
      }}
    >
      {/* Browser chrome */}
      <div
        style={{
          height: 36,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "0 12px",
          backgroundColor: theme.plumMid,
        }}
      >
        <div style={{ display: "flex", gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: "#FF5F57",
            }}
          />
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: "#FEBC2E",
            }}
          />
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: "#28C840",
            }}
          />
        </div>
        <div
          style={{
            flex: 1,
            height: 20,
            borderRadius: 4,
            backgroundColor: "rgba(255,255,255,0.08)",
            color: "rgba(255,255,255,0.7)",
            fontFamily: theme.fontMono,
            fontSize: 11,
            display: "flex",
            alignItems: "center",
            padding: "0 10px",
          }}
        >
          generate.video/watch
        </div>
      </div>

      {/* Clip */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: playerHeight - 36 - 40,
          backgroundColor: "#000",
        }}
      >
        <Video
          src={staticFile(src)}
          startFrom={0}
          endAt={endAt}
          muted
          objectFit="cover"
          style={{ width: "100%", height: "100%" }}
        />
      </div>

      {/* Playback bar */}
      <div
        style={{
          height: 40,
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "0 12px",
          backgroundColor: theme.plumMid,
        }}
      >
        <Play size={14} color={theme.white} fill={theme.white} />
        <div
          style={{
            flex: 1,
            height: 4,
            borderRadius: 2,
            backgroundColor: "rgba(255,255,255,0.18)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${played * 100}%`,
              height: "100%",
              backgroundColor: theme.magenta,
            }}
          />
        </div>
        <div
          style={{
            fontFamily: theme.fontMono,
            fontSize: 11,
            color: "rgba(255,255,255,0.7)",
          }}
        >
          {formatPlayerTime(seconds)} / {formatPlayerTime(endAt)}
        </div>
      </div>
    </div>
  );
}

/**
 * QC-style sticker that slaps onto the clip when the hands go wrong.
 */
function BadHandsBadge({
  width,
  height,
  leftPercent,
  topPercent,
}: {
  width: number;
  height: number;
  leftPercent: number;
  topPercent: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slap = spring({
    frame,
    fps,
    from: 0,
    to: 1,
    config: { damping: 9, stiffness: 220, mass: 0.65 },
  });
  const rotate = interpolate(slap, [0, 1], [22, -11]);

  return (
    <div
      style={{
        position: "absolute",
        left: width * (leftPercent / 100),
        top: height * (topPercent / 100),
        opacity: Math.min(1, slap * 1.2),
        transform: `scale(${0.35 + slap * 0.65}) rotate(${rotate}deg)`,
        transformOrigin: "center center",
        zIndex: 4,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "12px 18px",
        backgroundColor: theme.warningSoft,
        border: `3px solid ${theme.warning}`,
        borderRadius: 2,
        boxShadow: "0 12px 28px rgba(26, 6, 18, 0.35)",
        color: theme.warning,
        fontFamily: theme.fontDisplay,
        fontWeight: 700,
        fontSize: Math.max(22, width * 0.022),
        letterSpacing: "0.06em",
        textTransform: "uppercase",
      }}
    >
      <AlertTriangle size={22} color={theme.warning} strokeWidth={2.6} />
      Bad hands
    </div>
  );
}

/**
 * Compact player clock, mm:ss.
 */
function formatPlayerTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
