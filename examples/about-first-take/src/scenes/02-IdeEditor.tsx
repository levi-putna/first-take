import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Img, staticFile } from "first-take/media";
import { AtSign, Send, Sparkles } from "lucide-react";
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
  DEFAULT_PROMPT,
  DEFAULT_SUPPORT,
  DEFAULT_SUPPORT_DRAFT,
  titleCardSource,
} from "../components/TitleCardShared";
import { isTyping, typedTextOverDuration } from "../components/typing";

const AGENT_LOGOS = [
  {
    src: "assets/img/cursor.svg",
    label: "Cursor",
    width: 28,
    height: 32,
  },
  {
    src: "assets/img/claude-code.svg",
    label: "Claude Code",
    width: 32,
    height: 32,
  },
  {
    src: "assets/img/github-copilot.svg",
    label: "Copilot",
    width: 36,
    height: 30,
  },
] as const;

/**
 * Cursor-style IDE: explorer + editor, agent chat on the right, agent
 * logos along the bottom. Swallowed by the smash from takeoverStartFrame.
 */
export default function IdeEditor({
  headline = DEFAULT_HEADLINE,
  supportDraft = DEFAULT_SUPPORT_DRAFT,
  support = DEFAULT_SUPPORT,
  prompt = DEFAULT_PROMPT,
  fileName = DEFAULT_FILE_NAME,
  worksWithLabel = "Works with your existing agents",
  promptStartFrame = 18,
  generateStartFrame = 136,
  tweakStartFrame = 191,
  takeoverStartFrame = 313,
  smashScale = 2.6,
}: {
  headline?: string;
  supportDraft?: string;
  support?: string;
  prompt?: string;
  fileName?: string;
  worksWithLabel?: string;
  promptStartFrame?: number;
  generateStartFrame?: number;
  tweakStartFrame?: number;
  takeoverStartFrame?: number;
  smashScale?: number;
}) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const draftSource = titleCardSource({
    headline,
    supportLine: supportDraft,
  });
  const finalSource = titleCardSource({
    headline,
    supportLine: support,
  });

  // Prompt types into the composer, then sends into the thread.
  const promptDuration = Math.max(
    20,
    generateStartFrame - promptStartFrame - 12,
  );
  const typedPrompt = typedTextOverDuration({
    text: prompt,
    frame,
    startFrame: promptStartFrame,
    durationFrames: promptDuration,
  });
  const promptTyping = isTyping({
    text: prompt,
    frame,
    startFrame: promptStartFrame,
    durationFrames: promptDuration,
  });
  const promptInComposer = frame < generateStartFrame;

  // Agent streams the draft source into the editor.
  const generateDuration = Math.max(
    24,
    tweakStartFrame - generateStartFrame - 4,
  );
  const generatedCode = typedTextOverDuration({
    text: draftSource,
    frame,
    startFrame: generateStartFrame,
    durationFrames: generateDuration,
  });

  const tweakDuration = 36;
  const draftDone = frame >= tweakStartFrame;
  let editorCode = generatedCode;
  if (frame >= generateStartFrame + generateDuration && !draftDone) {
    editorCode = draftSource;
  }
  if (draftDone) {
    const typedSupport = typedTextOverDuration({
      text: support,
      frame,
      startFrame: tweakStartFrame + 8,
      durationFrames: tweakDuration,
    });
    const selecting = frame >= tweakStartFrame && frame < tweakStartFrame + 8;
    if (selecting) {
      editorCode = draftSource;
    } else if (frame >= tweakStartFrame + 8) {
      editorCode = titleCardSource({
        headline,
        supportLine: typedSupport || "",
      });
      if (frame >= tweakStartFrame + 8 + tweakDuration) {
        editorCode = finalSource;
      }
    }
  }

  const selectingSupport =
    frame >= tweakStartFrame && frame < tweakStartFrame + 8;
  const tweakTyping = isTyping({
    text: support,
    frame,
    startFrame: tweakStartFrame + 8,
    durationFrames: tweakDuration,
  });
  const generating = frame >= generateStartFrame && frame < tweakStartFrame;
  const promptReady = frame >= generateStartFrame;
  const waitingForAgent = frame < generateStartFrame;
  const caretOn = frame % 16 < 10;
  const sendFlash = interpolate(
    frame,
    [generateStartFrame, generateStartFrame + 10],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // Describe beat punches the agent column, not the whole window.
  const describePunch = interpolate(
    frame,
    [242, 258, 300, takeoverStartFrame],
    [1, 1.06, 1.06, 1.06],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const agentPunch = interpolate(
    frame,
    [generateStartFrame, generateStartFrame + 16],
    [1, 1.03],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const baseScale = Math.max(describePunch, agentPunch);

  const smashLocal = frame - takeoverStartFrame;
  const inSmash = smashLocal >= 0;
  const smashProgress = interpolate(smashLocal, [0, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  const scale = inSmash
    ? baseScale * (1 + smashProgress * (smashScale - 1))
    : baseScale;
  const blur = inSmash ? smashProgress * 14 : 0;
  const opacity = inSmash
    ? interpolate(smashProgress, [0.55, 1], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : interpolate(frame, [0, 14], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const windowIn = interpolate(frame, [0, 16], [18, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const agentSlide = interpolate(frame, [6, 22], [28, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const agentFocus = interpolate(frame, [242, 258], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const panelWidth = Math.min(width * 0.88, 1580);
  const panelHeight = Math.min(height * 0.68, 720);
  const lineHeight = Math.max(24, width * 0.017);
  const displayLines = waitingForAgent
    ? ["// waiting for agent"]
    : editorCode.split("\n");
  const lineCount = Math.max(displayLines.length, 1);
  const cursorLine = waitingForAgent
    ? 1
    : Math.min(lineCount, Math.max(1, displayLines.length));
  const lastLine = displayLines[displayLines.length - 1] ?? "";
  const supportCol = waitingForAgent
    ? lastLine.length + 1
    : 10 +
      (draftDone && !selectingSupport ? support.length : supportDraft.length);
  const statusLabel = generating
    ? "Generating"
    : draftDone
      ? "Ready"
      : "Idle";
  const statusDot = generating
    ? theme.magenta
    : draftDone
      ? "#28C840"
      : "rgba(255,255,255,0.35)";

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        paddingBottom: height * 0.02,
        boxSizing: "border-box",
        opacity,
        filter: blur > 0 ? `blur(${blur}px)` : undefined,
        transform: `translateY(${windowIn}px) scale(${scale})`,
        transformOrigin: "58% 42%",
      }}
    >
      {/* Soft field so the window sits in a product shot, not on flat plum */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 70% 55% at 50% 42%, rgba(255,0,115,0.1) 0%, rgba(26,6,18,0) 70%)",
          pointerEvents: "none",
        }}
      />

      {/* Window + logo lockup */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: height * 0.026,
        }}
      >
        {/* IDE window */}
        <IdeWindowShell panelWidth={panelWidth} panelHeight={panelHeight}>
          <IdeTitleBar title="First Take — about-first-take" width={width} />

          {/* Workspace */}
          <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
            <IdeActivityBar />

            {/* File tree */}
            <div
              style={{
                width: panelWidth * 0.168,
                backgroundColor: "#160611",
                borderRight: "1px solid rgba(255,255,255,0.06)",
                padding: "12px 10px",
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
              <IdeTreeRow depth={1} label="components" folder open />
              <IdeTreeRow depth={2} label="theme.ts" kind="ts" />
              <IdeTreeRow depth={1} label="scenes" folder open />
              <IdeTreeRow depth={2} label={fileName} kind="tsx" active />
              <IdeTreeRow depth={2} label="SplashLogo.tsx" kind="tsx" />
              <IdeTreeRow depth={0} label="video.json" kind="json" />
            </div>

            {/* Editor */}
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                minWidth: 0,
                backgroundColor: "#0E030A",
              }}
            >
              {/* Tabs */}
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
                <IdeTab
                  label={fileName}
                  dirty={generating}
                  width={width}
                />
              </div>

              <IdeBreadcrumb
                parts={["src", "scenes", fileName]}
                width={width}
              />

              {/* Code + minimap */}
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  minHeight: 0,
                  overflow: "hidden",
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
                        line.includes(`<p>${supportDraft}</p>`) ||
                        (line.includes("<p>") &&
                          (selectingSupport || tweakTyping || draftDone));
                      const highlight =
                        selectingSupport &&
                        line.includes(`<p>${supportDraft}</p>`);
                      const current =
                        index === displayLines.length - 1 &&
                        (generating || tweakTyping || waitingForAgent);
                      return (
                        <div
                          key={index}
                          style={{
                            backgroundColor: highlight
                              ? "rgba(255, 0, 115, 0.28)"
                              : current
                                ? "rgba(255,255,255,0.03)"
                                : "transparent",
                            boxShadow: highlight
                              ? "inset 0 0 0 1px rgba(255,0,115,0.45)"
                              : undefined,
                          }}
                        >
                          {waitingForAgent ? (
                            <span style={{ color: "rgba(255,255,255,0.28)" }}>
                              {line}
                            </span>
                          ) : (
                            colouriseIdeLine({
                              line,
                              isSupportLine: !!isSupportLine,
                            })
                          )}
                          {index === displayLines.length - 1 &&
                          (generating || tweakTyping || waitingForAgent) &&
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
            </div>

            {/* Agent sidebar */}
            <div
              style={{
                width: panelWidth * 0.3,
                backgroundColor: "#160812",
                borderLeft: `1px solid ${
                  agentFocus > 0.2
                    ? "rgba(255,0,115,0.45)"
                    : "rgba(255,255,255,0.08)"
                }`,
                boxShadow:
                  agentFocus > 0.2
                    ? "inset 0 0 0 1px rgba(255,0,115,0.18)"
                    : undefined,
                display: "flex",
                flexDirection: "column",
                transform: `translateX(${agentSlide}px)`,
                opacity: interpolate(frame, [6, 20], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
              }}
            >
              {/* Agent header */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 14px",
                  borderBottom: "1px solid rgba(255,255,255,0.07)",
                }}
              >
                <Sparkles size={16} color={theme.magenta} strokeWidth={2.2} />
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
                <div
                  style={{
                    padding: "2px 7px",
                    borderRadius: 4,
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "rgba(255,255,255,0.45)",
                    fontFamily: theme.fontBody,
                    fontSize: Math.max(10, width * 0.009),
                    fontWeight: 500,
                  }}
                >
                  Composer
                </div>
                <div
                  style={{
                    marginLeft: "auto",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "3px 8px",
                    borderRadius: 4,
                    backgroundColor: generating
                      ? "rgba(255,0,115,0.18)"
                      : "rgba(255,255,255,0.06)",
                    color: generating
                      ? theme.magentaSoft
                      : "rgba(255,255,255,0.5)",
                    fontFamily: theme.fontBody,
                    fontWeight: 600,
                    fontSize: Math.max(10, width * 0.009),
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      backgroundColor: statusDot,
                    }}
                  />
                  {statusLabel}
                </div>
              </div>

              {/* Chat thread */}
              <div
                style={{
                  flex: 1,
                  padding: "14px 14px 8px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  overflow: "hidden",
                }}
              >
                {/* Empty thread hint before send */}
                {promptInComposer ? (
                  <div
                    style={{
                      color: "rgba(255,255,255,0.28)",
                      fontFamily: theme.fontBody,
                      fontSize: Math.max(13, width * 0.012),
                      lineHeight: 1.45,
                      padding: "8px 4px",
                    }}
                  >
                    Ask the agent to build the scene. It writes into the open
                    file.
                  </div>
                ) : null}

                {/* Sent user prompt */}
                {promptReady ? (
                  <div
                    style={{
                      alignSelf: "flex-end",
                      maxWidth: "94%",
                      padding: "10px 12px",
                      borderRadius: 8,
                      backgroundColor: "rgba(255,0,115,0.16)",
                      border: "1px solid rgba(255,0,115,0.28)",
                      color: theme.white,
                      fontFamily: theme.fontBody,
                      fontSize: Math.max(14, width * 0.013),
                      lineHeight: 1.4,
                      opacity: interpolate(
                        frame,
                        [generateStartFrame, generateStartFrame + 8],
                        [0, 1],
                        { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
                      ),
                      transform: `translateY(${interpolate(
                        frame,
                        [generateStartFrame, generateStartFrame + 8],
                        [8, 0],
                        { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
                      )}px)`,
                    }}
                  >
                    {prompt}
                  </div>
                ) : null}

                {/* Agent reply */}
                {promptReady ? (
                  <div
                    style={{
                      alignSelf: "flex-start",
                      maxWidth: "94%",
                      padding: "10px 12px",
                      borderRadius: 8,
                      backgroundColor: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      color: "rgba(255,255,255,0.82)",
                      fontFamily: theme.fontBody,
                      fontSize: Math.max(13, width * 0.012),
                      lineHeight: 1.45,
                      opacity: interpolate(
                        frame,
                        [generateStartFrame + 4, generateStartFrame + 12],
                        [0, 1],
                        { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
                      ),
                    }}
                  >
                    {generating ? (
                      <>
                        Creating {fileName}
                        <ThinkingDots frame={frame} />
                      </>
                    ) : draftDone ? (
                      "Scene is in the file. Tweak the support line if you want."
                    ) : (
                      `Creating ${fileName}`
                    )}
                  </div>
                ) : null}
              </div>

              {/* Composer */}
              <div style={{ padding: "0 12px 12px" }}>
                <div
                  style={{
                    borderRadius: 10,
                    border: `1px solid ${
                      promptTyping || agentFocus > 0.4 || sendFlash > 0.4
                        ? theme.magenta
                        : "rgba(255,255,255,0.1)"
                    }`,
                    backgroundColor: "rgba(0,0,0,0.32)",
                    boxShadow:
                      sendFlash > 0
                        ? `0 0 0 3px rgba(255,0,115,${0.22 * sendFlash})`
                        : undefined,
                    overflow: "hidden",
                  }}
                >
                  {/* Context chip row */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 10px 0",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        padding: "3px 8px",
                        borderRadius: 4,
                        backgroundColor: "rgba(255,0,115,0.12)",
                        border: "1px solid rgba(255,0,115,0.22)",
                        color: theme.magentaSoft,
                        fontFamily: theme.fontMono,
                        fontSize: Math.max(10, width * 0.009),
                      }}
                    >
                      <AtSign size={10} color={theme.magenta} />
                      {fileName}
                    </div>
                    <div
                      style={{
                        color: "rgba(255,255,255,0.28)",
                        fontFamily: theme.fontBody,
                        fontSize: Math.max(10, width * 0.009),
                      }}
                    >
                      Add context
                    </div>
                  </div>

                  {/* Input */}
                  <div
                    style={{
                      minHeight: 52,
                      padding: "8px 12px 10px",
                      color: promptInComposer
                        ? theme.white
                        : "rgba(255,255,255,0.32)",
                      fontFamily: theme.fontBody,
                      fontSize: Math.max(13, width * 0.012),
                      lineHeight: 1.4,
                    }}
                  >
                    {promptInComposer ? (
                      <>
                        {typedPrompt}
                        {(promptTyping || caretOn) && <IdeCaret />}
                      </>
                    ) : (
                      "Ask a follow-up"
                    )}
                  </div>

                  {/* Composer footer */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      padding: "0 10px 10px",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        color: "rgba(255,255,255,0.28)",
                        fontFamily: theme.fontMono,
                        fontSize: Math.max(10, width * 0.009),
                      }}
                    >
                      Agent
                    </div>
                    <div style={{ flex: 1 }} />
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 28,
                        height: 28,
                        borderRadius: 6,
                        backgroundColor: theme.magenta,
                      }}
                    >
                      <Send size={13} color={theme.white} strokeWidth={2.4} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <IdeStatusBar
            width={width}
            line={cursorLine}
            column={supportCol}
          />
        </IdeWindowShell>

        {/* Agent logo lockup */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
            opacity: interpolate(frame, [10, 26], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <div
            style={{
              color: theme.magentaSoft,
              fontFamily: theme.fontBody,
              fontWeight: 600,
              fontSize: Math.max(12, width * 0.012),
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            }}
          >
            {worksWithLabel}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 0,
              padding: "12px 22px",
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.12)",
              boxShadow: "0 12px 32px rgba(0,0,0,0.28)",
            }}
          >
            {AGENT_LOGOS.map((logo, index) => {
              const appear = interpolate(
                frame,
                [16 + index * 5, 28 + index * 5],
                [0, 1],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
              );
              return (
                <div
                  key={logo.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  {index > 0 ? (
                    <div
                      style={{
                        width: 1,
                        height: 22,
                        margin: "0 18px",
                        backgroundColor: "rgba(255,255,255,0.14)",
                      }}
                    />
                  ) : null}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      opacity: appear,
                      transform: `translateY(${(1 - appear) * 8}px)`,
                    }}
                  >
                    <Img
                      src={staticFile(logo.src)}
                      style={{
                        width: logo.width,
                        height: logo.height,
                        objectFit: "contain",
                      }}
                    />
                    <span
                      style={{
                        color: theme.white,
                        fontFamily: theme.fontBody,
                        fontWeight: 500,
                        fontSize: Math.max(15, width * 0.015),
                      }}
                    >
                      {logo.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

/**
 * Cursor-style thinking ellipsis while the agent writes the file.
 */
function ThinkingDots({ frame }: { frame: number }) {
  const step = Math.floor(frame / 8) % 4;
  return (
    <span style={{ color: theme.magentaSoft }}>
      {".".repeat(step)}
      <span style={{ opacity: 0 }}>{".".repeat(3 - step)}</span>
    </span>
  );
}
