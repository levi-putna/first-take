import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "first-take";
import { Pause, Play } from "lucide-react";
import { theme } from "./theme";

const MODE_BLIP_FRAMES = 10;

/**
 * Frame counts for the splash lockup, derived from composition fps.
 */
export function splashTiming({ fps }: { fps: number }) {
  const f = (seconds: number) => Math.round(seconds * fps);
  const modeHold = f(1);
  const toPlay = f(3.05);
  const toPause = toPlay + MODE_BLIP_FRAMES + modeHold;
  const toRecord = toPause + MODE_BLIP_FRAMES + modeHold;
  const fadeOutStart = toRecord + MODE_BLIP_FRAMES + f(0.5);
  return {
    arcEnd: f(1.15),
    blip1Start: f(1.05),
    blip1End: f(1.22),
    blip2Start: f(1.2),
    blip2End: f(1.37),
    blip3Start: f(1.35),
    blip3End: f(1.52),
    oneStart: f(1.5),
    oneEnd: f(2.05),
    recordStart: f(1.95),
    recordEnd: f(2.4),
    wordmarkStart: f(2.3),
    wordmarkEnd: f(2.8),
    toPlay,
    playHold: modeHold,
    toPause,
    pauseHold: modeHold,
    toRecord,
    fadeOutStart,
    durationInFrames: fadeOutStart + f(0.4),
  };
}

type ButtonMode = "record" | "play" | "pause";

/**
 * Scale punch when the record button changes mode.
 */
function blipScale({
  frame,
  startFrame,
  durationFrames = MODE_BLIP_FRAMES,
  bounce = false,
}: {
  frame: number;
  startFrame: number;
  durationFrames?: number;
  bounce?: boolean;
}): number {
  const local = frame - startFrame;
  if (local < 0 || local > durationFrames) return 1;
  if (bounce) {
    return interpolate(
      local,
      [0, durationFrames * 0.3, durationFrames * 0.62, durationFrames],
      [1, 1.24, 0.92, 1],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
  }
  return interpolate(
    local,
    [0, durationFrames * 0.4, durationFrames],
    [1, 1.16, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
}

/**
 * Frame-driven First Take mark: arc, three blips, the 1, then record / play / pause / record.
 */
export function AnimatedLogoMark({
  size,
}: {
  size: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = splashTiming({ fps });

  const arc = interpolate(frame, [0, t.arcEnd], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const blip1 = interpolate(frame, [t.blip1Start, t.blip1End], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const blip2 = interpolate(frame, [t.blip2Start, t.blip2End], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const blip3 = interpolate(frame, [t.blip3Start, t.blip3End], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const one = interpolate(frame, [t.oneStart, t.oneEnd], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const recordLocal = frame - t.recordStart;
  const recordAppear =
    recordLocal < 0
      ? 0
      : spring({
          frame: recordLocal,
          fps,
          from: 0,
          to: 1,
          durationInFrames: t.recordEnd - t.recordStart,
        });

  let mode: ButtonMode = "record";
  if (frame >= t.toRecord) mode = "record";
  else if (frame >= t.toPause) mode = "pause";
  else if (frame >= t.toPlay) mode = "play";

  const buttonBlipStart =
    frame >= t.toRecord ? t.toRecord : frame >= t.toPause ? t.toPause : t.toPlay;
  const buttonScale =
    recordAppear *
    blipScale({
      frame,
      startFrame: buttonBlipStart,
      bounce: frame >= t.toRecord,
    });

  const iconSize = Math.round(size * 0.14);

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
      }}
    >
      {/* Mark paths */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 686 686"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M433.459 656.198C384.008 670.481 331.877 672.851 281.334 663.114C230.79 653.377 183.271 631.811 142.664 600.18C102.058 568.548 69.5184 527.751 47.7092 481.127C25.9 434.503 15.4409 383.378 17.188 331.935C18.935 280.492 32.8385 230.194 57.7606 185.157C82.6826 140.12 117.915 101.624 160.574 72.8207C203.233 44.0171 252.106 25.7242 303.193 19.439C354.281 13.1539 406.131 19.0552 454.499 36.6599"
          stroke="url(#aboutFtArc)"
          strokeWidth="34"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - arc}
        />
        <path
          d="M496.048 55.1589C536.386 76.6068 571.765 106.294 599.892 142.294"
          stroke={theme.magenta}
          strokeWidth="34"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - blip1}
        />
        <path
          d="M628.126 184.952C644.711 214.872 656.483 247.215 663.01 280.796"
          stroke="#FF6BAD"
          strokeWidth="34"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - blip2}
        />
        <path
          d="M668.801 331.623C669.596 354.389 668.003 377.175 664.047 399.609"
          stroke={theme.magentaSoft}
          strokeWidth="34"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - blip3}
        />
        <path
          d="M218.464 237.197C218.464 225.197 225.464 216.197 237.464 213.197C269.464 205.197 295.464 188.197 316.464 162.197C322.464 154.197 331.464 150.197 342.464 150.197H385.464C400.464 150.197 409.464 159.197 409.464 174.197V512.197C409.464 528.197 400.464 537.197 384.464 537.197H331.464C315.464 537.197 306.464 528.197 306.464 512.197V285.197C289.464 297.197 269.464 307.197 246.464 314.197C229.464 319.197 218.464 311.197 218.464 294.197V237.197Z"
          fill="url(#aboutFtOne)"
          clipPath="url(#aboutFtOneClip)"
        />
        <defs>
          <clipPath id="aboutFtOneClip">
            <rect x="200" y="140" width="230" height={one * 420} />
          </clipPath>
          <linearGradient
            id="aboutFtArc"
            x1="185.464"
            y1="37.1973"
            x2="560.464"
            y2="677.197"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="white" />
            <stop offset="1" stopColor="#F0F0F0" />
          </linearGradient>
          <linearGradient
            id="aboutFtOne"
            x1="130.464"
            y1="22.1974"
            x2="505.464"
            y2="662.197"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="white" />
            <stop offset="1" stopColor="#E4E4E4" />
          </linearGradient>
        </defs>
      </svg>

      {/* Record / play / pause control */}
      <div
        style={{
          position: "absolute",
          left: `${((605 - 76) / 686) * 100}%`,
          top: `${((573 - 76) / 686) * 100}%`,
          width: `${(152 / 686) * 100}%`,
          height: `${(152 / 686) * 100}%`,
          borderRadius: "50%",
          background: "linear-gradient(160deg, #FF665A 0%, #EB443D 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: recordAppear,
          transform: `scale(${buttonScale})`,
          transformOrigin: "center",
        }}
      >
        {mode === "play" ? (
          <Play
            size={iconSize}
            color={theme.white}
            fill={theme.white}
            strokeWidth={1.5}
            style={{ marginLeft: iconSize * 0.08 }}
          />
        ) : null}
        {mode === "pause" ? (
          <Pause
            size={iconSize}
            color={theme.white}
            fill={theme.white}
            strokeWidth={1.5}
          />
        ) : null}
      </div>
    </div>
  );
}

/**
 * Finished mark for the outro: no draw-on. Dot lands, holds ~2s as record,
 * flips to play for ~2s, then back to record for the end hold.
 */
export function outroTiming({ fps }: { fps: number }) {
  const f = (seconds: number) => Math.round(seconds * fps);
  const modeHold = f(2);
  const blip = MODE_BLIP_FRAMES;
  const dotStart = f(0.55);
  const toPlay = dotStart + f(0.4) + modeHold;
  const toRecord = toPlay + blip + modeHold;
  const consoleStart = toRecord + f(0.5);
  const typeStart = consoleStart + f(0.4);
  const typeDuration = f(2.2);
  return {
    wordmarkStart: f(0.3),
    wordmarkEnd: f(0.7),
    dotStart,
    toPlay,
    toRecord,
    ctaStart: f(1.6),
    consoleStart,
    typeStart,
    typeDuration,
    durationInFrames: typeStart + typeDuration + f(1.2),
  };
}

/**
 * Finished mark for the outro: no draw-on. The red dot springs in, holds,
 * flips to play, holds, then snaps back to the empty record disc.
 */
export function OutroLogoMark({
  size,
}: {
  size: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = outroTiming({ fps });

  const dotIn = spring({
    frame: frame - t.dotStart,
    fps,
    config: { damping: 12, stiffness: 180, mass: 0.55 },
  });

  let mode: ButtonMode = "record";
  if (frame >= t.toPlay && frame < t.toRecord) mode = "play";

  const blipStart = frame >= t.toRecord ? t.toRecord : t.toPlay;
  const modeScale =
    frame < t.toPlay
      ? 1
      : blipScale({
          frame,
          startFrame: blipStart,
          durationFrames: MODE_BLIP_FRAMES,
          bounce: frame >= t.toRecord,
        });

  const iconSize = Math.round(size * 0.14);
  const showDot = frame >= t.dotStart;

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
      }}
    >
      {/* Static finished mark (no path draw) */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 686 686"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M433.459 656.198C384.008 670.481 331.877 672.851 281.334 663.114C230.79 653.377 183.271 631.811 142.664 600.18C102.058 568.548 69.5184 527.751 47.7092 481.127C25.9 434.503 15.4409 383.378 17.188 331.935C18.935 280.492 32.8385 230.194 57.7606 185.157C82.6826 140.12 117.915 101.624 160.574 72.8207C203.233 44.0171 252.106 25.7242 303.193 19.439C354.281 13.1539 406.131 19.0552 454.499 36.6599"
          stroke="url(#outroFtArc)"
          strokeWidth="34"
          strokeLinecap="round"
        />
        <path
          d="M496.048 55.1589C536.386 76.6068 571.765 106.294 599.892 142.294"
          stroke={theme.magenta}
          strokeWidth="34"
          strokeLinecap="round"
        />
        <path
          d="M628.126 184.952C644.711 214.872 656.483 247.215 663.01 280.796"
          stroke="#FF6BAD"
          strokeWidth="34"
          strokeLinecap="round"
        />
        <path
          d="M668.801 331.623C669.596 354.389 668.003 377.175 664.047 399.609"
          stroke={theme.magentaSoft}
          strokeWidth="34"
          strokeLinecap="round"
        />
        <path
          d="M218.464 237.197C218.464 225.197 225.464 216.197 237.464 213.197C269.464 205.197 295.464 188.197 316.464 162.197C322.464 154.197 331.464 150.197 342.464 150.197H385.464C400.464 150.197 409.464 159.197 409.464 174.197V512.197C409.464 528.197 400.464 537.197 384.464 537.197H331.464C315.464 537.197 306.464 528.197 306.464 512.197V285.197C289.464 297.197 269.464 307.197 246.464 314.197C229.464 319.197 218.464 311.197 218.464 294.197V237.197Z"
          fill="url(#outroFtOne)"
        />
        <defs>
          <linearGradient
            id="outroFtArc"
            x1="185.464"
            y1="37.1973"
            x2="560.464"
            y2="677.197"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="white" />
            <stop offset="1" stopColor="#F0F0F0" />
          </linearGradient>
          <linearGradient
            id="outroFtOne"
            x1="130.464"
            y1="22.1974"
            x2="505.464"
            y2="662.197"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="white" />
            <stop offset="1" stopColor="#E4E4E4" />
          </linearGradient>
        </defs>
      </svg>

      {/* Record / play blip */}
      {showDot ? (
        <div
          style={{
            position: "absolute",
            left: `${((605 - 76) / 686) * 100}%`,
            top: `${((573 - 76) / 686) * 100}%`,
            width: `${(152 / 686) * 100}%`,
            height: `${(152 / 686) * 100}%`,
            borderRadius: "50%",
            background: "linear-gradient(160deg, #FF665A 0%, #EB443D 100%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: Math.min(1, dotIn),
            transform: `scale(${Math.min(1, dotIn) * modeScale})`,
            transformOrigin: "center",
          }}
        >
          {mode === "play" ? (
            <Play
              size={iconSize}
              color={theme.white}
              fill={theme.white}
              strokeWidth={1.5}
              style={{ marginLeft: iconSize * 0.08 }}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
