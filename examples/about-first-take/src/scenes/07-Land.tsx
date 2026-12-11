import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { theme } from "../components/theme";

/**
 * Local seconds from `audio/alignment.json` (land VO starts 159.161s).
 * Springs lead the spoken word by a few frames so type settles as you hear it.
 */
const BEATS = {
  headline: 0,
  agent: 1.65,
  editable: 3.6,
  tagline: 6.05,
} as const;

const TAGLINE_WORD_AT = [6.83, 6.95, 7.36, 7.94, 8.1, 8.51] as const;

/**
 * Opacity and lift for a type line that eases in at a spoken beat.
 */
function lineIn({
  frame,
  fps,
  atSeconds,
}: {
  frame: number;
  fps: number;
  atSeconds: number;
}) {
  const from = atSeconds * fps;
  const to = from + 0.4 * fps;
  return {
    opacity: interpolate(frame, [from, to], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
    y: interpolate(frame, [from, to], [16, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  };
}

/**
 * Split support copy on sentence boundaries for staggered beats.
 */
function supportLines({ support }: { support: string }): string[] {
  return support
    .split(/(?<=\.)\s+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Two-line lockup: break before "for" when that word is present.
 */
function taglineRows({ words }: { words: string[] }): string[][] {
  const forIndex = words.findIndex((word) => word.replace(/\.$/, "") === "for");
  if (forIndex > 0) {
    return [words.slice(0, forIndex), words.slice(forIndex)];
  }
  return [words];
}

/**
 * Closing land: three spoken beats as type, then the tagline lands.
 */
export default function LandScene({
  headline = "You stay the director.",
  support = "Your agent does the work. And your video stays editable.",
  command = "",
}: {
  headline?: string;
  support?: string;
  command?: string;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const lines = supportLines({ support });
  const words = command.trim().split(/\s+/).filter(Boolean);
  const aligned =
    words.length === TAGLINE_WORD_AT.length ? TAGLINE_WORD_AT : null;

  const headlineIn = lineIn({ frame, fps, atSeconds: BEATS.headline });
  const bar = interpolate(
    frame,
    [BEATS.tagline * fps, BEATS.tagline * fps + 14],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.plum,
        justifyContent: "center",
        padding: width * 0.08,
        boxSizing: "border-box",
      }}
    >
      {/* Quiet field, same family as the outro */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 50% 46% at 28% 42%, rgba(255,0,115,0.12) 0%, rgba(26,6,18,0) 68%)",
          pointerEvents: "none",
        }}
      />

      {/* Spoken beats */}
      <div>
        <div
          style={{
            opacity: headlineIn.opacity,
            transform: `translateY(${headlineIn.y}px)`,
            color: theme.white,
            fontFamily: theme.fontDisplay,
            fontWeight: 700,
            fontSize: Math.max(36, width * 0.048),
            lineHeight: 1.15,
            letterSpacing: "-0.02em",
            marginBottom: height * 0.028,
          }}
        >
          {headline}
        </div>
        {lines.map((line, index) => {
          const atSeconds =
            lines.length === 1 || index === 0 ? BEATS.agent : BEATS.editable;
          const enter = lineIn({ frame, fps, atSeconds });
          return (
            <div
              key={line}
              style={{
                opacity: enter.opacity,
                transform: `translateY(${enter.y}px)`,
                color: theme.magentaSoft,
                fontFamily: theme.fontBody,
                fontSize: Math.max(20, width * 0.022),
                lineHeight: 1.45,
                maxWidth: "22em",
                marginTop: index === 0 ? 0 : height * 0.012,
              }}
            >
              {line}
            </div>
          );
        })}
      </div>

      {/* Tagline: accent bar, then words land with the VO */}
      {command ? (
        <div style={{ marginTop: height * 0.08 }}>
          <div
            style={{
              width: Math.max(48, width * 0.056),
              height: 5,
              borderRadius: 3,
              backgroundColor: theme.magenta,
              transform: `scaleX(${bar})`,
              transformOrigin: "left center",
              marginBottom: height * 0.028,
            }}
          />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.08em",
              color: theme.white,
              fontFamily: theme.fontDisplay,
              fontWeight: 700,
              fontSize: Math.max(28, width * 0.036),
              lineHeight: 1.2,
              letterSpacing: "-0.025em",
            }}
          >
            {taglineRows({ words }).map((row, rowIndex, rows) => (
              <div
                key={row.join(" ")}
                style={{ display: "flex", columnGap: "0.28em" }}
              >
                {row.map((word, localIndex) => {
                  const index =
                    rows
                      .slice(0, rowIndex)
                      .reduce((count, earlier) => count + earlier.length, 0) +
                    localIndex;
                  const atSeconds = aligned
                    ? aligned[index]
                    : BEATS.tagline + index * 0.22;
                  const wordSpring = spring({
                    frame: frame - Math.round(atSeconds * fps) + 8,
                    fps,
                    config: { damping: 14, stiffness: 140, mass: 0.7 },
                  });
                  const shown = Math.min(1, Math.max(0, wordSpring));
                  const accent = word.replace(/\.$/, "") === "toolchain";
                  const underline = accent
                    ? interpolate(
                        frame,
                        [atSeconds * fps, atSeconds * fps + 10],
                        [0, 1],
                        {
                          extrapolateLeft: "clamp",
                          extrapolateRight: "clamp",
                        },
                      )
                    : 0;

                  return (
                    <span
                      key={`${word}-${index}`}
                      style={{
                        position: "relative",
                        display: "inline-block",
                        opacity: shown,
                        transform: `translateY(${(1 - shown) * 14}px)`,
                        color: accent ? theme.magenta : theme.white,
                      }}
                    >
                      {word}
                      {accent ? (
                        <span
                          style={{
                            position: "absolute",
                            left: 0,
                            right: 0,
                            bottom: "-0.08em",
                            height: 4,
                            borderRadius: 2,
                            backgroundColor: theme.magenta,
                            transform: `scaleX(${underline})`,
                            transformOrigin: "left center",
                          }}
                        />
                      ) : null}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
}
