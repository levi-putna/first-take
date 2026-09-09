import { Easing, interpolate } from "first-take";

/**
 * Spoken-beat times (seconds from the start of the talking-head clip).
 * Timed to the recorded take, using the same order as the real-media VO.
 */
export type RealMediaBeats = {
  assetsAtSeconds: number;
  cutAtSeconds: number;
  trimAtSeconds: number;
  positionAtSeconds: number;
  pipAtSeconds: number;
  previewAtSeconds: number;
  stillAtSeconds: number;
  uiAtSeconds: number;
  musicAtSeconds: number;
  agentAtSeconds: number;
};

export const DEFAULT_REAL_MEDIA_BEATS: RealMediaBeats = {
  assetsAtSeconds: 3.61,
  cutAtSeconds: 6.52,
  trimAtSeconds: 7.42,
  positionAtSeconds: 8.55,
  pipAtSeconds: 10.45,
  previewAtSeconds: 12.21,
  stillAtSeconds: 14.5,
  uiAtSeconds: 16.31,
  musicAtSeconds: 19.06,
  agentAtSeconds: 20.62,
};

export type HeadBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  /** 0 = full source, 1 = right edge trimmed in on the timeline strip. */
  trim: number;
  timelineChrome: number;
  pipChrome: number;
};

export type PointerState = {
  x: number;
  y: number;
  opacity: number;
  pressed: boolean;
};

/**
 * Convert a beat time in seconds to a nest-local frame.
 */
export function beatFrame({
  seconds,
  fps,
}: {
  seconds: number;
  fps: number;
}): number {
  return Math.round(seconds * fps);
}

/**
 * Mix two layout boxes.
 */
function mixBox({
  from,
  to,
  t,
}: {
  from: Omit<HeadBox, "trim" | "timelineChrome" | "pipChrome">;
  to: Omit<HeadBox, "trim" | "timelineChrome" | "pipChrome">;
  t: number;
}): Omit<HeadBox, "trim" | "timelineChrome" | "pipChrome"> {
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    width: from.width + (to.width - from.width) * t,
    height: from.height + (to.height - from.height) * t,
    radius: from.radius + (to.radius - from.radius) * t,
  };
}

/**
 * Talking-head rectangle for this nest frame: full screen, timeline strip, then PIP.
 */
export function talkingHeadBox({
  frame,
  fps,
  width,
  height,
  beats = DEFAULT_REAL_MEDIA_BEATS,
}: {
  frame: number;
  fps: number;
  width: number;
  height: number;
  beats?: RealMediaBeats;
}): HeadBox {
  const trimAt = beatFrame({ seconds: beats.trimAtSeconds, fps });
  const pipAt = beatFrame({ seconds: beats.pipAtSeconds, fps });
  const shrinkFrames = Math.round(0.55 * fps);
  const pipFrames = Math.round(0.7 * fps);

  const pipWidth = Math.round(width * 0.3);
  const pipHeight = Math.round(pipWidth * (9 / 16));
  const pad = Math.round(width * 0.028);

  const full = {
    x: 0,
    y: 0,
    width,
    height,
    radius: 0,
  };
  const timeline = {
    x: width * 0.05,
    y: height * 0.34,
    width: width * 0.9,
    height: height * 0.28,
    radius: 8,
  };
  const pip = {
    x: pad,
    y: height - pad - pipHeight,
    width: pipWidth,
    height: pipHeight,
    radius: 6,
  };

  const timelineT = interpolate(frame, [trimAt, trimAt + shrinkFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const pipT = interpolate(frame, [pipAt, pipAt + pipFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  const between = mixBox({ from: full, to: timeline, t: timelineT });
  const box = mixBox({ from: between, to: pip, t: pipT });

  const trim = interpolate(
    frame,
    [trimAt + shrinkFrames, pipAt - Math.round(0.2 * fps)],
    [0, 0.22],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  const timelineChrome = interpolate(
    frame,
    [trimAt + 4, trimAt + shrinkFrames, pipAt, pipAt + Math.round(0.35 * fps)],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const pipChrome = interpolate(
    frame,
    [pipAt + Math.round(0.25 * fps), pipAt + pipFrames],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return {
    ...box,
    trim: pipT > 0.05 ? 0 : trim,
    timelineChrome,
    pipChrome,
  };
}

/**
 * Mouse path: trim the strip, resize into the corner, wander the preview, then leave.
 */
export function editorPointerState({
  frame,
  fps,
  width,
  height,
  beats = DEFAULT_REAL_MEDIA_BEATS,
}: {
  frame: number;
  fps: number;
  width: number;
  height: number;
  beats?: RealMediaBeats;
}): PointerState {
  const box = talkingHeadBox({ frame, fps, width, height, beats });
  const trimAt = beatFrame({ seconds: beats.trimAtSeconds, fps });
  const pipAt = beatFrame({ seconds: beats.pipAtSeconds, fps });
  const previewAt = beatFrame({ seconds: beats.previewAtSeconds, fps });
  const stillAt = beatFrame({ seconds: beats.stillAtSeconds, fps });
  const uiAt = beatFrame({ seconds: beats.uiAtSeconds, fps });
  const fadeAt = beatFrame({ seconds: beats.uiAtSeconds + 1.4, fps });
  const shrinkFrames = Math.round(0.55 * fps);
  const appear = trimAt + shrinkFrames - 4;
  const trimDone = pipAt - Math.round(0.25 * fps);
  const resizeDone = pipAt + Math.round(0.7 * fps);

  const right = box.x + box.width * (1 - box.trim);
  const midY = box.y + box.height * 0.5;
  const cornerX = box.x + box.width;
  const cornerY = box.y + box.height;

  const x = interpolate(
    frame,
    [
      appear,
      appear + 6,
      trimDone,
      pipAt,
      resizeDone,
      previewAt + 8,
      stillAt,
      uiAt,
      fadeAt,
    ],
    [
      right + 28,
      right,
      right,
      cornerX,
      cornerX,
      width * 0.52,
      width * 0.64,
      width * 0.72,
      width * 0.78,
    ],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const y = interpolate(
    frame,
    [
      appear,
      appear + 6,
      trimDone,
      pipAt,
      resizeDone,
      previewAt + 8,
      stillAt,
      uiAt,
      fadeAt,
    ],
    [
      midY,
      midY,
      midY,
      cornerY,
      cornerY,
      height * 0.42,
      height * 0.28,
      height * 0.38,
      height * 0.22,
    ],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const opacity = interpolate(
    frame,
    [appear - 4, appear + 6, fadeAt, fadeAt + Math.round(0.45 * fps)],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const trimming = frame >= appear + 6 && frame <= trimDone;
  const resizing = frame >= pipAt && frame <= resizeDone;
  const clickA = Math.abs(frame - (previewAt + 10)) < 5;
  const clickB = Math.abs(frame - stillAt) < 5;
  const pressed = trimming || resizing || clickA || clickB;

  return { x, y, opacity, pressed };
}
