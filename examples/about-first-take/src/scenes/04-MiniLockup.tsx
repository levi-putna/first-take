import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import {
  MiniStageWindow,
  MiniVideoFace,
  type MiniMode,
} from "../components/MiniVideoShared";

/**
 * Resolve mini-video content mode from nest-local frame.
 */
function modeForFrame({ frame }: { frame: number }): MiniMode {
  if (frame >= 278) return "updated";
  if (frame >= 136) return "launch";
  return "explainer";
}

/**
 * Nested mini-video leaf: paints a stage window on the right of the IDE,
 * not a full-bleed fill, so the repo tree stays visible underneath.
 */
export default function MiniLockup({
  headline = "Nested scenes",
  support = "Double-click to step in",
  featureLabel = "TitleCard",
  featureLabelUpdated = "Welcome",
  morphStartFrame = 480,
}: {
  headline?: string;
  support?: string;
  featureLabel?: string;
  featureLabelUpdated?: string;
  morphStartFrame?: number;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const mode = modeForFrame({ frame });

  const enter = spring({
    frame,
    fps,
    config: { damping: 13, stiffness: 140, mass: 0.7 },
  });

  const fadeOut = interpolate(
    frame,
    [morphStartFrame - 24, morphStartFrame],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // Align with the hollow stage in 04-RepoTree (same panel math).
  const panelWidth = Math.min(width * 0.92, 1680);
  const panelHeight = Math.min(height * 0.78, 820);
  const explorerW = panelWidth * 0.22;
  const stageColW = panelWidth * 0.42;
  const stageW = stageColW * 0.92;
  const stageH = stageW * (9 / 16);
  const panelLeft = (width - panelWidth) / 2;
  const panelTop = (height - panelHeight) / 2;

  const titleH = 36;
  const tabsH = 40;
  const breadcrumbH = 28;
  const statusH = 26;
  const pad = 16;
  const contentTop = panelTop + titleH + tabsH + breadcrumbH + pad;
  const contentBottom = panelTop + panelHeight - statusH - pad;
  const contentH = contentBottom - contentTop;
  const stageColumnLeft =
    panelLeft + 48 + explorerW + (panelWidth - 48 - explorerW - pad * 2 - 16 - stageColW) + pad;
  const left = stageColumnLeft + (stageColW - stageW) / 2;
  // MiniStageWindow adds a chrome label row (~24px) above the face.
  const chromeLabelH = 24;
  const top = contentTop + (contentH - stageH - chromeLabelH) / 2;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <MiniStageWindow
        left={left}
        top={top}
        width={stageW}
        height={stageH}
        opacity={fadeOut * Math.min(1, enter)}
        label="video / NestExplainer"
      >
        <MiniVideoFace
          playFrame={frame}
          stageWidth={stageW}
          stageHeight={stageH}
          mode={mode}
          headline={headline}
          support={support}
          featureLabel={featureLabel}
          featureLabelUpdated={featureLabelUpdated}
        />
      </MiniStageWindow>
    </AbsoluteFill>
  );
}
