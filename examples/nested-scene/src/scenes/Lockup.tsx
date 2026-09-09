import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "first-take";

/**
 * Wordmark lockup. Reads `label` from the parent scene props cascade.
 */
export default function Lockup({
  label = "First Take",
}: {
  label?: string;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const opacity = interpolate(frame, [0, 0.4 * fps], [0, 1], {
    extrapolateRight: "clamp",
  });
  const y = interpolate(frame, [0, 0.4 * fps], [12, 0], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity,
      }}
    >
      {/* Cascaded label from the Welcome scene props */}
      <div
        style={{
          transform: `translateY(${y}px)`,
          color: "#FFFFFF",
          fontFamily: "system-ui, sans-serif",
          fontWeight: 700,
          fontSize: Math.min(width, height) * 0.12,
          letterSpacing: "-0.03em",
        }}
      >
        {label}
      </div>
    </AbsoluteFill>
  );
}
