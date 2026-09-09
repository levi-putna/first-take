import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { FileVideo, Music, Sparkles } from "lucide-react";
import {
  IdeActivityBar,
  IdeBreadcrumb,
  IdeCaret,
  IdeMiniMap,
  IdeStatusBar,
  IdeTab,
  IdeTitleBar,
  IdeTreeRow,
  IdeWindowShell,
  colouriseIdeLine,
} from "../components/IdeChrome";
import { theme } from "../components/theme";
import {
  DEFAULT_FILE_NAME,
  DEFAULT_HEADLINE,
  DEFAULT_SUPPORT,
  titleCardSource,
} from "../components/TitleCardShared";
import { isTyping, typedTextOverDuration } from "../components/typing";

type ActiveView = "tsx" | "json" | "assets";

const JSON_SOURCE = [
  "{",
  '  "tracks": [',
  "    {",
  '      "id": "graphics",',
  '      "clips": [',
  "        {",
  '          "id": "title",',
  '          "component": "src/scenes/TitleCard.tsx",',
  '          "durationInFrames": 90',
  "        }",
  "      ]",
  "    }",
  "  ]",
  "}",
].join("\n");

/**
 * Resolve which editor tab / explorer focus is live for this nest frame.
 * Assets is a short beat so the preview has more room later.
 */
function activeViewForFrame({ frame }: { frame: number }): ActiveView {
  if (frame >= 554) return "tsx";
  if (frame >= 189 && frame < 255) return "assets";
  if (frame >= 124 && frame < 189) return "json";
  if (frame >= 63) return "tsx";
  return "tsx";
}

/**
 * The Project nest: Cursor-style IDE showing the video as a real code project.
 * Tab switches through React / JSON / assets, then a precise edit before
 * the preview smash (handled by sibling tracks).
 */
export default function IdeProject({
  headline = DEFAULT_HEADLINE,
  support = DEFAULT_SUPPORT,
  supportEdited = "Editable. Like your app.",
  fileName = DEFAULT_FILE_NAME,
  editStartFrame = 554,
  previewStartFrame = 598,
  smashScale = 2.4,
}: {
  headline?: string;
  support?: string;
  supportEdited?: string;
  fileName?: string;
  editStartFrame?: number;
  previewStartFrame?: number;
  smashScale?: number;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const view = activeViewForFrame({ frame });
  const reading = frame >= 501 && frame < editStartFrame;
  const editing = frame >= editStartFrame && frame < previewStartFrame;
  const caretOn = frame % 16 < 10;

  const selectHold = 8;
  const editDuration = Math.max(
    20,
    previewStartFrame - editStartFrame - selectHold - 4,
  );
  const selecting =
    frame >= editStartFrame && frame < editStartFrame + selectHold;
  const typedSupport = typedTextOverDuration({
    text: supportEdited,
    frame,
    startFrame: editStartFrame + selectHold,
    durationFrames: editDuration,
  });
  const tweakTyping = isTyping({
    text: supportEdited,
    frame,
    startFrame: editStartFrame + selectHold,
    durationFrames: editDuration,
  });

  let supportLine = support;
  if (selecting) {
    supportLine = support;
  } else if (frame >= editStartFrame + selectHold) {
    supportLine =
      frame >= editStartFrame + selectHold + editDuration
        ? supportEdited
        : typedSupport || "";
  }

  const editorCode =
    view === "json"
      ? JSON_SOURCE
      : titleCardSource({ headline, supportLine });
  const displayLines = editorCode.split("\n");
  const lineHeight = Math.max(22, width * 0.0155);
  const cursorLine = Math.max(1, displayLines.length);
  const supportCol = 10 + supportLine.length;

  const windowIn = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 130, mass: 0.75 },
  });
  const tabFlip = spring({
    frame: frame - (view === "json" ? 124 : view === "assets" ? 189 : 63),
    fps,
    config: { damping: 11, stiffness: 180, mass: 0.5 },
  });

  const smashLocal = frame - previewStartFrame;
  const inSmash = smashLocal >= 0;
  const smashProgress = interpolate(smashLocal, [0, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  const scale = inSmash ? 1 + smashProgress * (smashScale - 1) : 1;
  const blur = inSmash ? smashProgress * 12 : 0;
  const opacity = inSmash
    ? interpolate(smashProgress, [0.35, 0.8], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : interpolate(windowIn, [0, 0.35], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const panelWidth = Math.min(width * 0.88, 1580);
  const panelHeight = Math.min(height * 0.72, 760);

  const tabKind = view === "json" ? "JSON" : "TSX";
  const tabLabel = view === "json" ? "video.json" : fileName;
  const breadcrumb =
    view === "json"
      ? ["about-first-take", "video.json"]
      : view === "assets"
        ? ["assets", "clips"]
        : ["src", "scenes", fileName];

  const agentNote =
    editing || frame >= editStartFrame
      ? `Edited ${fileName}`
      : reading
        ? "Reading project…"
        : view === "json"
          ? "Timeline is data"
          : view === "assets"
            ? "Media in source"
            : "Scenes are components";

  // Read sweep: which explorer row is highlighted
  const sweepIndex =
    reading
      ? Math.min(
          5,
          Math.floor(
            interpolate(frame, [501, 534], [0, 5.99], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          ),
        )
      : -1;

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity,
        filter: blur > 0 ? `blur(${blur}px)` : undefined,
        transform: `translateY(${(1 - Math.min(1, windowIn)) * 22}px) scale(${0.94 + Math.min(1, windowIn) * 0.06 * (inSmash ? 0 : 1)}) scale(${scale})`,
        transformOrigin: "50% 45%",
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
        <IdeTitleBar title="First Take — about-first-take" width={width} />

        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          <IdeActivityBar />

          {/* Explorer */}
          <div
            style={{
              width: panelWidth * 0.2,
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
            <IdeTreeRow depth={0} label="src" folder open />
            <IdeTreeRow depth={1} label="scenes" folder open />
            <IdeTreeRow
              depth={2}
              label={fileName}
              kind="tsx"
              active={
                (view === "tsx" && !reading) ||
                sweepIndex === 0 ||
                editing
              }
            />
            <IdeTreeRow
              depth={2}
              label="SplashLogo.tsx"
              kind="tsx"
              active={sweepIndex === 1}
              dimmed={view === "assets"}
            />
            <IdeTreeRow
              depth={0}
              label="video.json"
              kind="json"
              active={(view === "json" && !reading) || sweepIndex === 2}
            />
            <IdeTreeRow
              depth={0}
              label="assets"
              folder
              open={view === "assets" || reading || (frame >= 189 && frame < 280)}
            />
            <IdeTreeRow
              depth={1}
              label="clips"
              folder
              open={view === "assets" || reading}
            />
            <IdeTreeRow
              depth={2}
              label="presenter.mp4"
              kind="mp4"
              active={(view === "assets" && frame < 215) || sweepIndex === 3}
            />
            <IdeTreeRow
              depth={2}
              label="screen.mp4"
              kind="mp4"
              active={view === "assets" && frame >= 215 && frame < 235}
            />
            <IdeTreeRow
              depth={1}
              label="audio"
              folder
              open={view === "assets" || reading}
            />
            <IdeTreeRow
              depth={2}
              label="narration.mp3"
              kind="mp3"
              active={
                (view === "assets" && frame >= 235) || sweepIndex === 4
              }
            />
            <IdeTreeRow
              depth={1}
              label="img"
              folder
              open={view === "assets" || reading}
            />
            <IdeTreeRow
              depth={2}
              label="logo.svg"
              kind="svg"
              active={sweepIndex === 5}
            />
          </div>

          {/* Editor or assets pane */}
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
                height: 36,
                padding: "0 8px",
                backgroundColor: "#160611",
                borderBottom: "1px solid rgba(255,255,255,0.06)",
                gap: 8,
              }}
            >
              {view !== "assets" ? (
                <div
                  style={{
                    transform: `translateY(${(1 - Math.min(1, tabFlip)) * 8}px)`,
                    opacity: Math.min(1, 0.4 + tabFlip),
                  }}
                >
                  <IdeTab
                    label={tabLabel}
                    kindLabel={tabKind}
                    dirty={editing || selecting}
                    width={width}
                  />
                </div>
              ) : (
                <div
                  style={{
                    color: theme.magentaSoft,
                    fontFamily: theme.fontBody,
                    fontWeight: 600,
                    fontSize: Math.max(13, width * 0.012),
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    padding: "0 8px",
                  }}
                >
                  Assets
                </div>
              )}
            </div>

            <IdeBreadcrumb parts={breadcrumb} width={width} />

            {view === "assets" ? (
              <AssetsPane frame={frame} width={width} height={height} />
            ) : (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  minHeight: 0,
                  overflow: "hidden",
                  transform: `perspective(900px) rotateY(${(1 - Math.min(1, tabFlip)) * -8}deg)`,
                  opacity: Math.min(1, 0.35 + tabFlip),
                }}
              >
                <div
                  style={{
                    flex: 1,
                    display: "flex",
                    padding: "14px 0",
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      width: 42,
                      paddingRight: 10,
                      textAlign: "right",
                      color: "rgba(255,255,255,0.2)",
                      fontFamily: theme.fontMono,
                      fontSize: lineHeight * 0.68,
                      lineHeight: `${lineHeight}px`,
                    }}
                  >
                    {displayLines.map((_, index) => (
                      <div key={index}>{index + 1}</div>
                    ))}
                  </div>
                  <div
                    style={{
                      flex: 1,
                      paddingRight: 16,
                      fontFamily: theme.fontMono,
                      fontSize: lineHeight * 0.76,
                      lineHeight: `${lineHeight}px`,
                      whiteSpace: "pre",
                    }}
                  >
                    {displayLines.map((line, index) => {
                      const isSupportLine =
                        view === "tsx" &&
                        (line.includes(`<p>${support}</p>`) ||
                          line.includes(`<p>${supportEdited}</p>`) ||
                          (line.includes("<p>") &&
                            (selecting || tweakTyping || editing)));
                      const highlight =
                        selecting && line.includes(`<p>${support}</p>`);
                      return (
                        <div
                          key={index}
                          style={{
                            backgroundColor: highlight
                              ? "rgba(255, 0, 115, 0.28)"
                              : "transparent",
                            boxShadow: highlight
                              ? "inset 0 0 0 1px rgba(255,0,115,0.45)"
                              : undefined,
                          }}
                        >
                          {colouriseIdeLine({
                            line,
                            isSupportLine: !!isSupportLine,
                            mode: view === "json" ? "json" : "tsx",
                          })}
                          {view === "tsx" &&
                          index === displayLines.length - 1 &&
                          tweakTyping &&
                          caretOn ? (
                            <IdeCaret />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <IdeMiniMap lines={displayLines} width={width} />
              </div>
            )}
          </div>

          {/* Quiet agent column */}
          <div
            style={{
              width: panelWidth * 0.24,
              backgroundColor: "#160812",
              borderLeft: "1px solid rgba(255,255,255,0.08)",
              display: "flex",
              flexDirection: "column",
              padding: "14px",
              gap: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Sparkles size={15} color={theme.magenta} strokeWidth={2.2} />
              <div
                style={{
                  color: theme.white,
                  fontFamily: theme.fontBody,
                  fontWeight: 600,
                  fontSize: Math.max(14, width * 0.013),
                }}
              >
                Agent
              </div>
            </div>
            <div
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                backgroundColor: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.08)",
                color: "rgba(255,255,255,0.78)",
                fontFamily: theme.fontBody,
                fontSize: Math.max(13, width * 0.012),
                lineHeight: 1.4,
              }}
            >
              {agentNote}
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
              }}
            >
              {[fileName, "video.json", "assets/"].map((chip) => (
                <div
                  key={chip}
                  style={{
                    padding: "4px 8px",
                    borderRadius: 4,
                    backgroundColor: "rgba(255,0,115,0.12)",
                    border: "1px solid rgba(255,0,115,0.22)",
                    color: theme.magentaSoft,
                    fontFamily: theme.fontMono,
                    fontSize: Math.max(10, width * 0.009),
                  }}
                >
                  {chip}
                </div>
              ))}
            </div>
          </div>
        </div>

        <IdeStatusBar
          width={width}
          line={cursorLine}
          column={supportCol}
          language={view === "json" ? "JSON" : "TypeScript"}
        />
      </IdeWindowShell>
    </AbsoluteFill>
  );
}

/**
 * Media chips when the explorer is on assets/.
 */
function AssetsPane({
  frame,
  width,
  height,
}: {
  frame: number;
  width: number;
  height: number;
}) {
  const chips = [
    { label: "presenter.mp4", Icon: FileVideo, delay: 0 },
    { label: "screen.mp4", Icon: FileVideo, delay: 4 },
    { label: "narration.mp3", Icon: Music, delay: 8 },
    { label: "logo.svg", Icon: Sparkles, delay: 12 },
  ];

  return (
    <div
      style={{
        flex: 1,
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: 14,
        padding: 20,
        alignContent: "start",
      }}
    >
      {chips.map((chip) => {
        const local = interpolate(
          frame,
          [189 + chip.delay, 200 + chip.delay],
          [0, 1],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        );
        return (
          <div
            key={chip.label}
            style={{
              padding: `${height * 0.028}px ${width * 0.016}px`,
              borderRadius: 14,
              backgroundColor: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              display: "flex",
              alignItems: "center",
              gap: 12,
              opacity: local,
              transform: `translateY(${(1 - local) * 16}px) scale(${0.92 + local * 0.08})`,
            }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: "rgba(255,0,115,0.16)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <chip.Icon size={18} color={theme.magenta} strokeWidth={2.2} />
            </div>
            <div
              style={{
                color: theme.white,
                fontFamily: theme.fontMono,
                fontWeight: 600,
                fontSize: Math.max(14, width * 0.013),
              }}
            >
              {chip.label}
            </div>
          </div>
        );
      })}
    </div>
  );
}
