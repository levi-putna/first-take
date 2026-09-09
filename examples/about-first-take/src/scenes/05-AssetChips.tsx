import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Clapperboard, Image as ImageIcon, Music2 } from "lucide-react";
import {
  GlassSurface,
  enterAt,
  springSnappy,
} from "../components/Act3Ui";
import { theme } from "../components/theme";
import {
  DEFAULT_REAL_MEDIA_BEATS,
  type RealMediaBeats,
} from "../components/talkingHeadLayout";

const ASSETS = [
  {
    id: "video",
    label: "Video",
    hint: "Clips, takes, screen recordings",
    Icon: Clapperboard,
    delay: 0,
  },
  {
    id: "audio",
    label: "Audio",
    hint: "Voice, music, sound design",
    Icon: Music2,
    delay: 39,
  },
  {
    id: "images",
    label: "Images",
    hint: "Stills, frames, product shots",
    Icon: ImageIcon,
    delay: 60,
  },
] as const;

/**
 * Media listing over the full-screen take. Cards land as the host names
 * video, audio and images, then clear before the trim beat.
 */
export default function AssetChips({
  assetsAtSeconds = DEFAULT_REAL_MEDIA_BEATS.assetsAtSeconds,
  trimAtSeconds = DEFAULT_REAL_MEDIA_BEATS.trimAtSeconds,
}: Partial<RealMediaBeats>) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const start = Math.round(assetsAtSeconds * fps);
  const leave = Math.round(trimAtSeconds * fps);

  const hold = interpolate(frame, [leave - 8, leave + 10], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const barIn = enterAt({
    frame: frame - start,
    fps,
    delay: 0,
    config: springSnappy,
  });

  if (frame < start - 4 || hold <= 0.01) return null;

  const cardGap = 16;
  const barPad = width * 0.045;
  const barWidth = width - barPad * 2;
  const cardWidth = (barWidth - cardGap * 2) / 3;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: hold }}>
      {/* Lower-third listing over the talking head */}
      <div
        style={{
          position: "absolute",
          left: barPad,
          right: barPad,
          bottom: height * 0.07,
          display: "flex",
          gap: cardGap,
          opacity: Math.min(1, barIn),
          transform: `translateY(${(1 - Math.min(1, barIn)) * 28}px)`,
        }}
      >
        {ASSETS.map((asset) => {
          const local = enterAt({
            frame: frame - start,
            fps,
            delay: asset.delay,
            config: springSnappy,
          });
          const Icon = asset.Icon;
          return (
            <div
              key={asset.id}
              style={{
                width: cardWidth,
                opacity: Math.min(1, local),
                transform: `translateY(${(1 - local) * 22}px) scale(${0.92 + local * 0.08})`,
              }}
            >
              <GlassSurface
                radius={20}
                padding="16px 18px"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  overflow: "hidden",
                }}
              >
                {/* Icon well */}
                <AssetMark kind={asset.id} frame={frame} size={58} />

                {/* Copy */}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      color: theme.magentaSoft,
                      fontFamily: theme.fontBody,
                      fontWeight: 600,
                      fontSize: 11,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      marginBottom: 4,
                    }}
                  >
                    Asset
                  </div>
                  <div
                    style={{
                      color: theme.white,
                      fontFamily: theme.fontDisplay,
                      fontWeight: 700,
                      fontSize: Math.max(22, width * 0.022),
                      letterSpacing: "-0.03em",
                      lineHeight: 1.1,
                    }}
                  >
                    {asset.label}
                  </div>
                  <div
                    style={{
                      color: "rgba(255,255,255,0.55)",
                      fontFamily: theme.fontBody,
                      fontSize: Math.max(13, width * 0.012),
                      marginTop: 4,
                    }}
                  >
                    {asset.hint}
                  </div>
                </div>
                <Icon size={18} color="rgba(255,255,255,0.18)" />
              </GlassSurface>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

/**
 * Distinct icon plate per media type, with a little extra drawing so the
 * three cards do not read as the same chip.
 */
function AssetMark({
  kind,
  frame,
  size,
}: {
  kind: (typeof ASSETS)[number]["id"];
  frame: number;
  size: number;
}) {
  const pulse = 0.7 + (Math.sin(frame * 0.22) * 0.5 + 0.5) * 0.3;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background: `linear-gradient(160deg, ${theme.magenta} 0%, ${theme.magentaHover} 70%, ${theme.plumMid} 140%)`,
        boxShadow: "0 8px 20px rgba(255,0,115,0.35)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        position: "relative",
      }}
    >
      {kind === "video" ? (
        <>
          <Clapperboard size={size * 0.46} color={theme.white} />
          <div
            style={{
              position: "absolute",
              right: 6,
              bottom: 6,
              width: 14,
              height: 14,
              borderRadius: "50%",
              backgroundColor: theme.white,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 0,
                height: 0,
                marginLeft: 1,
                borderLeft: `6px solid ${theme.magenta}`,
                borderTop: "4px solid transparent",
                borderBottom: "4px solid transparent",
              }}
            />
          </div>
        </>
      ) : null}

      {kind === "audio" ? (
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 3,
            height: size * 0.42,
          }}
        >
          {[0, 1, 2, 3, 4].map((bar) => {
            const h =
              0.35 + Math.abs(Math.sin(frame * 0.28 + bar * 0.9)) * 0.65;
            return (
              <div
                key={bar}
                style={{
                  width: 4,
                  height: `${h * 100}%`,
                  borderRadius: 2,
                  backgroundColor: theme.white,
                  opacity: 0.55 + pulse * 0.45,
                }}
              />
            );
          })}
        </div>
      ) : null}

      {kind === "images" ? (
        <>
          <div
            style={{
              position: "absolute",
              width: size * 0.42,
              height: size * 0.32,
              borderRadius: 4,
              backgroundColor: "rgba(255,255,255,0.28)",
              transform: "rotate(-14deg) translate(-6px, 2px)",
            }}
          />
          <div
            style={{
              position: "absolute",
              width: size * 0.42,
              height: size * 0.32,
              borderRadius: 4,
              backgroundColor: "rgba(255,255,255,0.5)",
              transform: "rotate(10deg) translate(7px, 2px)",
            }}
          />
          <ImageIcon size={size * 0.42} color={theme.white} />
        </>
      ) : null}
    </div>
  );
}
