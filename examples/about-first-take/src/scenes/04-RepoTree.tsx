import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import {
  IdeActivityBar,
  IdeBreadcrumb,
  IdeStatusBar,
  IdeTab,
  IdeTitleBar,
  IdeTreeRow,
  IdeWindowShell,
} from "../components/IdeChrome";
import { theme } from "../components/theme";

/**
 * Resolve which monorepo focus is live for this nest frame.
 */
function focusForFrame({ frame }: { frame: number }): {
  appActive: boolean;
  videoActive: boolean;
  checkoutActive: boolean;
  sceneActive: boolean;
  commitGlow: boolean;
  updated: boolean;
} {
  // Explainer 0–111, launch 136–249, ui-change 278–366, commit 387–460
  const commitGlow = frame >= 387 && frame < 480;
  const updated = frame >= 278;
  if (frame >= 387) {
    return {
      appActive: true,
      videoActive: true,
      checkoutActive: true,
      sceneActive: true,
      commitGlow,
      updated,
    };
  }
  if (frame >= 278) {
    return {
      appActive: true,
      videoActive: false,
      checkoutActive: true,
      sceneActive: false,
      commitGlow,
      updated,
    };
  }
  if (frame >= 136) {
    return {
      appActive: false,
      videoActive: true,
      checkoutActive: false,
      sceneActive: true,
      commitGlow,
      updated,
    };
  }
  return {
    appActive: true,
    videoActive: true,
    checkoutActive: true,
    sceneActive: true,
    commitGlow,
    updated,
  };
}

/**
 * Product monorepo IDE for Act 1: app/ beside video/, with a hollow stage
 * on the right for the nested mini-video scene to sit in.
 */
export default function RepoTree({
  morphStartFrame = 480,
}: {
  morphStartFrame?: number;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const focus = focusForFrame({ frame });

  const windowIn = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 130, mass: 0.75 },
  });

  // Recede before Act 2 morph takes over.
  const fadeOut = interpolate(
    frame,
    [morphStartFrame - 24, morphStartFrame],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const panelWidth = Math.min(width * 0.92, 1680);
  const panelHeight = Math.min(height * 0.78, 820);
  const explorerW = panelWidth * 0.22;
  const stageW = panelWidth * 0.42;
  const stageH = stageW * (9 / 16);

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity: fadeOut * Math.min(1, windowIn * 2),
        transform: `translateY(${(1 - Math.min(1, windowIn)) * 20}px) scale(${0.94 + Math.min(1, windowIn) * 0.06})`,
      }}
    >
      {/* Soft field */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 70% 55% at 50% 42%, rgba(255,0,115,0.1) 0%, rgba(26,6,18,0) 70%)",
          pointerEvents: "none",
        }}
      />

      <IdeWindowShell panelWidth={panelWidth} panelHeight={panelHeight}>
        <IdeTitleBar title="First Take — preview-studio" width={width} />

        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          <IdeActivityBar />

          {/* Explorer: product monorepo */}
          <div
            style={{
              width: explorerW,
              backgroundColor: "#160611",
              borderRight: "1px solid rgba(255,255,255,0.06)",
              padding: "12px 10px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                color: "rgba(255,255,255,0.38)",
                fontFamily: theme.fontBody,
                fontWeight: 600,
                fontSize: Math.max(10, width * 0.0095),
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                marginBottom: 12,
              }}
            >
              Explorer
            </div>
            <IdeTreeRow
              depth={0}
              label="app"
              folder
              open
              active={focus.appActive && !focus.videoActive}
            />
            <IdeTreeRow
              depth={1}
              label="Timeline.tsx"
              kind="tsx"
              active={focus.checkoutActive}
            />
            <IdeTreeRow depth={1} label="Preview.tsx" kind="tsx" dimmed />
            <IdeTreeRow
              depth={0}
              label="video"
              folder
              open
              active={focus.videoActive}
            />
            <IdeTreeRow depth={1} label="scenes" folder open />
            <IdeTreeRow
              depth={2}
              label="NestExplainer.tsx"
              kind="tsx"
              active={focus.sceneActive}
            />
            <IdeTreeRow
              depth={1}
              label="video.json"
              kind="json"
              active={focus.videoActive && frame >= 136 && frame < 278}
            />
            <IdeTreeRow depth={1} label="assets" folder open={frame >= 278} />
            <IdeTreeRow
              depth={2}
              label="studio.mp4"
              kind="mp4"
              active={frame >= 278 && frame < 387}
              dimmed={frame < 278}
            />
          </div>

          {/* Editor + hollow stage */}
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
              backgroundColor: "#0E030A",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 12px 0",
                borderBottom: "1px solid rgba(255,255,255,0.05)",
                minHeight: 40,
              }}
            >
              <IdeTab
                label={
                  focus.videoActive && !focus.checkoutActive
                    ? "NestExplainer.tsx"
                    : "Timeline.tsx"
                }
                kindLabel="TSX"
                dirty={focus.updated}
                width={width}
              />
            </div>
            <IdeBreadcrumb
              parts={
                focus.videoActive && !focus.checkoutActive
                  ? ["video", "scenes", "NestExplainer.tsx"]
                  : ["app", "Timeline.tsx"]
              }
              width={width}
            />

            <div
              style={{
                flex: 1,
                display: "flex",
                minHeight: 0,
                padding: 16,
                gap: 16,
              }}
            >
              {/* Source pane */}
              <div
                style={{
                  flex: 1,
                  fontFamily: theme.fontMono,
                  fontSize: Math.max(12, width * 0.012),
                  lineHeight: 1.65,
                  color: "rgba(255,255,255,0.72)",
                  overflow: "hidden",
                }}
              >
                {focus.videoActive && !focus.checkoutActive ? (
                  <MiniSourceLines launch={frame >= 136} />
                ) : (
                  <TimelineSourceLines updated={focus.updated} />
                )}
              </div>

              {/* Hollow stage — nested mini-video sits here */}
              <div
                style={{
                  width: stageW,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    width: stageW * 0.92,
                    height: stageH,
                    borderRadius: 12,
                    border: `1px dashed rgba(255,0,115,${focus.commitGlow ? 0.55 : 0.28})`,
                    backgroundColor: "rgba(255,0,115,0.04)",
                    boxShadow: focus.commitGlow
                      ? "0 0 24px rgba(255,0,115,0.25)"
                      : undefined,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "rgba(255,214,232,0.2)",
                    fontFamily: theme.fontMono,
                    fontSize: Math.max(11, width * 0.01),
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                  }}
                />
              </div>
            </div>

            <IdeStatusBar
              width={width}
              line={focus.updated ? 24 : 18}
              column={12}
              language="TypeScript"
            />
          </div>
        </div>
      </IdeWindowShell>

      {/* Commit highlight rails on explorer files */}
      {focus.commitGlow ? (
        <div
          style={{
            position: "absolute",
            left: (width - panelWidth) / 2 + 48 + 10,
            top: (height - panelHeight) / 2 + 90,
            width: explorerW - 20,
            height: 52,
            borderRadius: 6,
            border: "1px solid rgba(255,0,115,0.45)",
            boxShadow: "0 0 20px rgba(255,0,115,0.2)",
            pointerEvents: "none",
            opacity: interpolate(frame, [387, 400, 450, 470], [0, 1, 1, 0.4], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
}

/**
 * Mock Timeline.tsx source — selected clip becomes a nest when updated.
 */
function TimelineSourceLines({ updated }: { updated: boolean }) {
  const clip = updated ? 'type: "scene"' : 'type: "component"';
  const lines = [
    { text: "const clip = {", colour: theme.magenta },
    { text: '  id: "welcome",', colour: "rgba(255,255,255,0.72)" },
    {
      text: `  ${clip},`,
      colour: updated ? theme.magentaSoft : "#C4B5FD",
    },
    { text: '  title: "Welcome",', colour: "#7DD3FC" },
    { text: "  tracks: [ /* … */ ],", colour: "#7DD3FC" },
    { text: "};", colour: "rgba(255,255,255,0.72)" },
  ];
  return (
    <div>
      {lines.map((line, index) => (
        <div key={index} style={{ color: line.colour }}>
          <span style={{ color: "rgba(255,255,255,0.22)", marginRight: 12 }}>
            {String(index + 1).padStart(2, " ")}
          </span>
          {line.text}
        </div>
      ))}
    </div>
  );
}

/**
 * Mock NestExplainer scene source.
 */
function MiniSourceLines({ launch }: { launch: boolean }) {
  const headline = launch ? "Launch week" : "Nested scenes";
  const lines = [
    { text: "export default function Scene() {", colour: theme.magenta },
    { text: "  return (", colour: "rgba(255,255,255,0.72)" },
    { text: "    <AbsoluteFill>", colour: "#7DD3FC" },
    {
      text: `      <h1>${headline}</h1>`,
      colour: launch ? theme.magentaSoft : "#7DD3FC",
    },
    { text: "      <TimelineWidget />", colour: "#C4B5FD" },
    { text: "    </AbsoluteFill>", colour: "#7DD3FC" },
    { text: "  );", colour: "rgba(255,255,255,0.72)" },
    { text: "}", colour: "rgba(255,255,255,0.72)" },
  ];
  return (
    <div>
      {lines.map((line, index) => (
        <div key={index} style={{ color: line.colour }}>
          <span style={{ color: "rgba(255,255,255,0.22)", marginRight: 12 }}>
            {String(index + 1).padStart(2, " ")}
          </span>
          {line.text}
        </div>
      ))}
    </div>
  );
}
