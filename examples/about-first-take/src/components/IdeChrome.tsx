import type { CSSProperties, ReactNode } from "react";
import {
  ChevronRight,
  CircleAlert,
  Files,
  GitBranch,
  Search,
  Settings,
} from "lucide-react";
import { theme } from "./theme";

export type FileKind = "tsx" | "ts" | "json" | "mp4" | "mp3" | "svg" | "folder";

/**
 * Magenta caret used in the editor and agent prompt.
 */
export function IdeCaret() {
  return (
    <span
      style={{
        display: "inline-block",
        width: 2,
        height: "0.95em",
        marginLeft: 1,
        backgroundColor: theme.magenta,
        verticalAlign: "text-bottom",
      }}
    />
  );
}

/**
 * Traffic-light window control.
 */
export function IdeTrafficLight({ colour }: { colour: string }) {
  return (
    <span
      style={{
        width: 10,
        height: 10,
        borderRadius: "50%",
        backgroundColor: colour,
      }}
    />
  );
}

/**
 * Activity-bar icon. Active item gets a magenta rail.
 */
export function IdeActivityIcon({
  icon: Icon,
  active = false,
  barWidth = 48,
}: {
  icon: typeof Files;
  active?: boolean;
  barWidth?: number;
}) {
  return (
    <div
      style={{
        position: "relative",
        width: barWidth,
        display: "flex",
        justifyContent: "center",
      }}
    >
      {active ? (
        <span
          style={{
            position: "absolute",
            left: 0,
            top: 2,
            bottom: 2,
            width: 3,
            borderRadius: 2,
            backgroundColor: theme.magenta,
          }}
        />
      ) : null}
      <Icon
        size={19}
        color={active ? theme.white : "rgba(255,255,255,0.35)"}
        strokeWidth={2}
      />
    </div>
  );
}

/**
 * Explorer row. Open folders rotate the chevron; files get a kind chip.
 */
export function IdeTreeRow({
  depth,
  label,
  folder = false,
  open = false,
  active = false,
  kind,
  dimmed = false,
}: {
  depth: number;
  label: string;
  folder?: boolean;
  open?: boolean;
  active?: boolean;
  kind?: FileKind;
  dimmed?: boolean;
}) {
  const kindColour =
    kind === "tsx"
      ? theme.magenta
      : kind === "ts"
        ? "#7DD3FC"
        : kind === "json"
          ? "#C4B5FD"
          : kind === "mp4"
            ? "#F9A8D4"
            : kind === "mp3"
              ? "#86EFAC"
              : kind === "svg"
                ? "#FCD34D"
                : "rgba(255,255,255,0.35)";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 6px",
        paddingLeft: 6 + depth * 12,
        borderRadius: 4,
        backgroundColor: active ? "rgba(255,0,115,0.16)" : "transparent",
        color: active
          ? theme.white
          : dimmed
            ? "rgba(255,255,255,0.28)"
            : "rgba(255,255,255,0.55)",
        fontFamily: theme.fontMono,
        fontSize: 12,
        marginBottom: 1,
      }}
    >
      {folder ? (
        <ChevronRight
          size={11}
          color="rgba(255,255,255,0.35)"
          style={{
            transform: open ? "rotate(90deg)" : undefined,
          }}
        />
      ) : (
        <span
          style={{
            width: 11,
            height: 11,
            borderRadius: 2,
            backgroundColor: kindColour,
            opacity: 0.85,
          }}
        />
      )}
      <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
        {label}
      </span>
    </div>
  );
}

/**
 * macOS-style title bar for the mock IDE window.
 */
export function IdeTitleBar({
  title,
  width,
}: {
  title: string;
  width: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        height: 40,
        padding: "0 16px",
        backgroundColor: "#1C0A14",
        borderBottom: "1px solid rgba(255,255,255,0.07)",
      }}
    >
      <div style={{ display: "flex", gap: 7 }}>
        <IdeTrafficLight colour="#FF5F57" />
        <IdeTrafficLight colour="#FEBC2E" />
        <IdeTrafficLight colour="#28C840" />
      </div>
      <div
        style={{
          flex: 1,
          textAlign: "center",
          color: "rgba(255,255,255,0.55)",
          fontFamily: theme.fontBody,
          fontSize: Math.max(13, width * 0.012),
          fontWeight: 500,
        }}
      >
        {title}
      </div>
      <div style={{ width: 52 }} />
    </div>
  );
}

/**
 * Left activity rail (Files / Search / Git / Settings).
 */
export function IdeActivityBar() {
  return (
    <div
      style={{
        width: 48,
        backgroundColor: "#14040F",
        borderRight: "1px solid rgba(255,255,255,0.06)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "12px 0 10px",
        gap: 16,
      }}
    >
      <IdeActivityIcon icon={Files} active />
      <IdeActivityIcon icon={Search} />
      <IdeActivityIcon icon={GitBranch} />
      <div style={{ flex: 1 }} />
      <IdeActivityIcon icon={Settings} />
    </div>
  );
}

/**
 * Magenta status bar with git branch and cursor position.
 */
export function IdeStatusBar({
  width,
  line,
  column,
  language = "TypeScript",
}: {
  width: number;
  line: number;
  column: number;
  language?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        height: 26,
        padding: "0 12px",
        backgroundColor: theme.magenta,
        color: theme.white,
        fontFamily: theme.fontMono,
        fontSize: Math.max(11, width * 0.01),
        gap: 14,
      }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
        <GitBranch size={11} color={theme.white} />
        main
      </span>
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: 5,
          opacity: 0.85,
        }}
      >
        <CircleAlert size={11} color={theme.white} />
        0
      </span>
      <span style={{ opacity: 0.75 }}>{language}</span>
      <span style={{ opacity: 0.65 }}>UTF-8</span>
      <span style={{ marginLeft: "auto", opacity: 0.9 }}>
        Ln {line}, Col {column}
      </span>
    </div>
  );
}

/**
 * Open editor tab chip.
 */
export function IdeTab({
  label,
  kindLabel = "TSX",
  dirty = false,
  width,
}: {
  label: string;
  kindLabel?: string;
  dirty?: boolean;
  width: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "5px 12px",
        backgroundColor: "#0E030A",
        borderRadius: 4,
        border: "1px solid rgba(255,0,115,0.28)",
        color: theme.white,
        fontFamily: theme.fontMono,
        fontSize: Math.max(12, width * 0.011),
      }}
    >
      <span style={{ color: theme.magenta }}>{kindLabel}</span>
      {label}
      {dirty ? (
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            backgroundColor: theme.magenta,
          }}
        />
      ) : (
        <span
          style={{
            color: "rgba(255,255,255,0.28)",
            fontSize: 13,
            lineHeight: 1,
          }}
        >
          ×
        </span>
      )}
    </div>
  );
}

/**
 * Breadcrumb path under the tab bar.
 */
export function IdeBreadcrumb({
  parts,
  width,
}: {
  parts: string[];
  width: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        height: 28,
        padding: "0 14px",
        gap: 4,
        backgroundColor: "#11040C",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
        color: "rgba(255,255,255,0.38)",
        fontFamily: theme.fontMono,
        fontSize: Math.max(11, width * 0.01),
      }}
    >
      {parts.map((part, index) => (
        <span
          key={`${part}-${index}`}
          style={{ display: "flex", alignItems: "center", gap: 4 }}
        >
          {index > 0 ? (
            <ChevronRight size={11} color="rgba(255,255,255,0.28)" />
          ) : null}
          <span
            style={{
              color:
                index === parts.length - 1
                  ? "rgba(255,255,255,0.72)"
                  : undefined,
            }}
          >
            {part}
          </span>
        </span>
      ))}
    </div>
  );
}

/**
 * Fake editor minimap so the pane reads as a finished IDE.
 */
export function IdeMiniMap({
  lines,
  width,
}: {
  lines: string[];
  width: number;
}) {
  return (
    <div
      style={{
        width: Math.max(36, width * 0.028),
        padding: "14px 8px 14px 0",
        borderLeft: "1px solid rgba(255,255,255,0.04)",
        display: "flex",
        flexDirection: "column",
        gap: 3,
        opacity: 0.55,
      }}
    >
      {lines.map((line, index) => (
        <div
          key={index}
          style={{
            height: 3,
            width: `${Math.max(18, Math.min(92, line.trim().length * 7))}%`,
            borderRadius: 1,
            backgroundColor:
              line.includes("function") ||
              line.includes("return") ||
              line.includes('"tracks"')
                ? theme.magenta
                : line.includes("<") || line.includes("{")
                  ? "#7DD3FC"
                  : "rgba(255,255,255,0.28)",
          }}
        />
      ))}
    </div>
  );
}

/**
 * Lightweight syntax colouring for mock TitleCard / JSON source.
 */
export function colouriseIdeLine({
  line,
  isSupportLine = false,
  mode = "tsx",
}: {
  line: string;
  isSupportLine?: boolean;
  mode?: "tsx" | "json";
}): ReactNode {
  if (!line) return "\u00A0";

  if (mode === "json") {
    if (line.includes('"tracks"') || line.includes('"clips"') || line.includes('"component"')) {
      return <span style={{ color: theme.magentaSoft }}>{line}</span>;
    }
    if (line.includes(":")) {
      return <span style={{ color: "#C4B5FD" }}>{line}</span>;
    }
    return <span style={{ color: "rgba(255,255,255,0.7)" }}>{line}</span>;
  }

  const keyword = /^(export|default|function|return)\b/;
  if (keyword.test(line.trim())) {
    return (
      <span>
        {line
          .split(/(\bexport\b|\bdefault\b|\bfunction\b|\breturn\b)/)
          .map((part, index) =>
            keyword.test(part) ? (
              <span key={index} style={{ color: theme.magenta }}>
                {part}
              </span>
            ) : (
              <span key={index}>{part}</span>
            ),
          )}
      </span>
    );
  }

  if (line.includes("<h1>") || line.includes("<p>") || line.includes("</")) {
    const colour = isSupportLine ? theme.magentaSoft : "#7DD3FC";
    return <span style={{ color: colour }}>{line}</span>;
  }

  if (line.includes("className")) {
    return <span style={{ color: "#C4B5FD" }}>{line}</span>;
  }

  return <span style={{ color: "rgba(255,255,255,0.78)" }}>{line}</span>;
}

/**
 * Outer IDE window shell (border, radius, shadow). Children fill the body.
 */
export function IdeWindowShell({
  children,
  panelWidth,
  panelHeight,
  style,
}: {
  children: ReactNode;
  panelWidth: number;
  panelHeight: number;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        width: panelWidth,
        height: panelHeight,
        backgroundColor: "#10030C",
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.12)",
        boxShadow:
          "0 1px 0 rgba(255,255,255,0.1) inset, 0 40px 100px rgba(0,0,0,0.55)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        ...style,
      }}
    >
      {children}
    </div>
  );
}
