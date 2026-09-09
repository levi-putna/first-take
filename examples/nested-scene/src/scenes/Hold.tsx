import { AbsoluteFill } from "first-take";

/**
 * Simple hold after the Welcome nest so the parent timeline has a second beat.
 */
export default function Hold({
  headline = "Next beat",
}: {
  headline?: string;
}) {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#3D0F28",
        alignItems: "center",
        justifyContent: "center",
        color: "#FFFFFF",
        fontFamily: "system-ui, sans-serif",
        fontWeight: 600,
        fontSize: 36,
      }}
    >
      {headline}
    </AbsoluteFill>
  );
}
