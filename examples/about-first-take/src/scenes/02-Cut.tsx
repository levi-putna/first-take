import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { GlassSurface, enterAt, springSnappy } from "../components/Act3Ui";
import { theme } from "../components/theme";

/**
 * Act 3: a complete camera HUD and a slammed CUT stamp.
 * TitlePreview handles the punch-in; this layer is the edit chrome.
 */
export default function CutShot() {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const smear = interpolate(frame, [0, 3, 7], [0, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const flash = interpolate(frame, [2, 4, 8], [0, 0.5, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const guides = enterAt({ frame, fps, delay: 2, config: springSnappy });
  const stamp = enterAt({ frame, fps, delay: 5, config: springSnappy });
  const hud = enterAt({ frame, fps, delay: 3, config: springSnappy });

  const corner = Math.max(28, width * 0.028);
  const inset = width * 0.07;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Motion-blur smear */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(90deg, transparent, ${theme.magentaSoft}, transparent)`,
          opacity: smear * 0.5,
          filter: "blur(16px)",
          transform: `scaleX(${1 + smear * 2.4})`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundColor: theme.white,
          opacity: flash,
          mixBlendMode: "overlay",
        }}
      />

      {/* Frame guides */}
      <AbsoluteFill style={{ opacity: guides }}>
        <Corner x={inset} y={height * 0.1} size={corner} rot={0} />
        <Corner
          x={width - inset - corner}
          y={height * 0.1}
          size={corner}
          rot={90}
        />
        <Corner
          x={inset}
          y={height * 0.78}
          size={corner}
          rot={270}
        />
        <Corner
          x={width - inset - corner}
          y={height * 0.78}
          size={corner}
          rot={180}
        />
      </AbsoluteFill>

      {/* REC + take chip */}
      <div
        style={{
          position: "absolute",
          left: width * 0.08,
          top: height * 0.12,
          opacity: hud,
          transform: `translateY(${(1 - hud) * -16}px)`,
        }}
      >
        <GlassSurface
          radius={999}
          padding="8px 14px"
          style={{ display: "flex", alignItems: "center", gap: 10 }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: theme.danger,
              boxShadow: `0 0 10px ${theme.danger}`,
            }}
          />
          <span
            style={{
              color: theme.white,
              fontFamily: theme.fontMono,
              fontWeight: 700,
              fontSize: Math.max(13, width * 0.013),
              letterSpacing: "0.08em",
            }}
          >
            REC
          </span>
          <span
            style={{
              width: 1,
              height: 12,
              backgroundColor: "rgba(255,255,255,0.2)",
            }}
          />
          <span
            style={{
              color: "rgba(255,255,255,0.6)",
              fontFamily: theme.fontMono,
              fontSize: Math.max(12, width * 0.012),
            }}
          >
            TAKE 03
          </span>
        </GlassSurface>
      </div>

      {/* Aspect chip */}
      <div
        style={{
          position: "absolute",
          right: width * 0.08,
          top: height * 0.12,
          opacity: hud,
          color: theme.magentaSoft,
          fontFamily: theme.fontMono,
          fontSize: Math.max(13, width * 0.013),
          letterSpacing: "0.12em",
        }}
      >
        16:9
      </div>

      {/* CUT stamp */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          bottom: height * 0.2,
          marginLeft: -width * 0.08,
          opacity: Math.min(1, stamp),
          transform: `rotate(${-8 + (1 - stamp) * -10}deg) scale(${0.4 + stamp * 0.6})`,
        }}
      >
        <div
          style={{
            padding: "8px 18px",
            borderRadius: 6,
            border: `3px solid ${theme.magenta}`,
            color: theme.magenta,
            fontFamily: theme.fontDisplay,
            fontWeight: 800,
            fontSize: Math.max(28, width * 0.032),
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            backgroundColor: "rgba(26,6,18,0.55)",
          }}
        >
          Cut
        </div>
      </div>
    </AbsoluteFill>
  );
}

/**
 * L-shaped viewfinder corner.
 */
function Corner({
  x,
  y,
  size,
  rot,
}: {
  x: number;
  y: number;
  size: number;
  rot: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: size,
        height: size,
        borderLeft: `3px solid ${theme.white}`,
        borderTop: `3px solid ${theme.white}`,
        opacity: 0.85,
        transform: `rotate(${rot}deg)`,
      }}
    />
  );
}
