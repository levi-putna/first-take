import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { staticFile, Video } from "first-take/media";
import { RotateCw } from "lucide-react";
import { theme } from "../components/theme";
import {
  DEFAULT_REAL_MEDIA_BEATS,
  talkingHeadBox,
  type RealMediaBeats,
} from "../components/talkingHeadLayout";

const SELECT = "#4C9EFF";
const FILM_TILES = 8;

/**
 * Recorded talking head that starts full-bleed, becomes a timeline clip, then a PIP.
 * Clip audio is on: the nest cuts the ElevenLabs track for this beat.
 */
export default function TalkingHead({
  src = "assets/video/talking_head.mp4",
  volumePercent = 100,
  trimObjectYPercent = 38,
  ...beats
}: {
  src?: string;
  volumePercent?: number;
  /** Vertical crop in the timeline strip (0 = top, 50 = centre). */
  trimObjectYPercent?: number;
} & Partial<RealMediaBeats>) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const resolved = { ...DEFAULT_REAL_MEDIA_BEATS, ...beats };
  const box = talkingHeadBox({
    frame,
    fps,
    width,
    height,
    beats: resolved,
  });

  const cutFlash = interpolate(
    frame,
    [
      Math.round(resolved.cutAtSeconds * fps),
      Math.round(resolved.cutAtSeconds * fps) + 3,
      Math.round(resolved.cutAtSeconds * fps) + 10,
    ],
    [0, 0.55, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const displayWidth = box.width * (1 - box.trim);
  const waveH = box.height * 0.36;
  const filmH = box.height - waveH;
  const objectY = interpolate(box.timelineChrome, [0, 1], [0, trimObjectYPercent], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill>
      {/* Talking-head plate */}
      <div
        style={{
          position: "absolute",
          left: box.x,
          top: box.y,
          width: displayWidth,
          height: box.height,
          borderRadius: box.radius,
          overflow: "hidden",
          backgroundColor: "#000",
          boxShadow:
            box.timelineChrome > 0.2 || box.pipChrome > 0.2
              ? "0 18px 48px rgba(0,0,0,0.45)"
              : undefined,
        }}
      >
        {/* Live take */}
        <Video
          src={staticFile(src)}
          muted={false}
          volume={volumePercent / 100}
          objectFit="cover"
          style={{
            width: "100%",
            height: "100%",
            objectPosition: `center ${objectY}%`,
          }}
        />

        {/* Filmstrip + waveform while it lives on the timeline */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: box.timelineChrome,
            pointerEvents: "none",
          }}
        >
          {/* Tile gutters over the upper film row */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              right: 0,
              height: filmH,
              display: "flex",
            }}
          >
            {Array.from({ length: FILM_TILES }).map((_, index) => (
              <div
                key={index}
                style={{
                  flex: 1,
                  borderRight:
                    index < FILM_TILES - 1
                      ? "1px solid rgba(0,0,0,0.55)"
                      : undefined,
                }}
              />
            ))}
          </div>

          {/* Waveform lane */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: waveH,
              backgroundColor: "rgba(180, 210, 255, 0.82)",
              display: "flex",
              alignItems: "flex-end",
              gap: 2,
              padding: "4px 6px 3px",
            }}
          >
            {Array.from({ length: 56 }).map((_, index) => {
              const t = index / 55;
              const speech =
                Math.abs(Math.sin(index * 1.73) * Math.sin(index * 0.31)) *
                (t > 0.2 && t < 0.27 ? 0.12 : 1);
              const bar = 0.12 + speech * 0.88;
              return (
                <div
                  key={index}
                  style={{
                    flex: 1,
                    height: `${bar * 100}%`,
                    borderRadius: 1,
                    backgroundColor: "rgba(70, 78, 92, 0.85)",
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Timeline selection */}
      {box.timelineChrome > 0.02 ? (
        <div
          style={{
            position: "absolute",
            left: box.x,
            top: box.y,
            width: displayWidth,
            height: box.height,
            borderRadius: box.radius,
            border: `2px solid ${SELECT}`,
            opacity: box.timelineChrome,
            pointerEvents: "none",
          }}
        >
          <TrimGrip side="left" />
          <TrimGrip side="right" />
        </div>
      ) : null}

      {/* PIP transform chrome */}
      {box.pipChrome > 0.02 ? (
        <PipChrome
          x={box.x}
          y={box.y}
          width={box.width}
          height={box.height}
          opacity={box.pipChrome}
        />
      ) : null}

      {/* Cut flash */}
      <AbsoluteFill
        style={{
          backgroundColor: theme.white,
          opacity: cutFlash,
          mixBlendMode: "overlay",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
}

/**
 * Vertical trim handle on a timeline clip edge.
 */
function TrimGrip({ side }: { side: "left" | "right" }) {
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        [side]: -5,
        width: 10,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: 4,
          height: "72%",
          borderRadius: 2,
          backgroundColor: SELECT,
          boxShadow: "0 0 0 1px rgba(0,0,0,0.25)",
        }}
      />
    </div>
  );
}

/**
 * Blue selection outline, side/corner handles, and a rotate control.
 */
function PipChrome({
  x,
  y,
  width,
  height,
  opacity,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
}) {
  const handles: Array<{ left: number; top: number; round: boolean }> = [
    { left: -5, top: -5, round: true },
    { left: width / 2 - 5, top: -5, round: false },
    { left: width - 5, top: -5, round: true },
    { left: width - 5, top: height / 2 - 5, round: false },
    { left: width - 5, top: height - 5, round: true },
    { left: width / 2 - 5, top: height - 5, round: false },
    { left: -5, top: height - 5, round: true },
    { left: -5, top: height / 2 - 5, round: false },
  ];

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width,
        height,
        opacity,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          border: `2px solid ${SELECT}`,
        }}
      />
      {handles.map((handle, index) => (
        <div
          key={index}
          style={{
            position: "absolute",
            left: handle.left,
            top: handle.top,
            width: 10,
            height: 10,
            borderRadius: handle.round ? "50%" : 2,
            backgroundColor: theme.white,
            boxShadow: `0 0 0 1.5px ${SELECT}`,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: width / 2 - 11,
          top: -28,
          width: 22,
          height: 22,
          borderRadius: "50%",
          backgroundColor: theme.white,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 2px 8px rgba(0,0,0,0.28)",
        }}
      >
        <RotateCw size={12} color={SELECT} strokeWidth={2.4} />
      </div>
    </div>
  );
}
