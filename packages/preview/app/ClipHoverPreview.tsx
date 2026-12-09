import type { ComponentType } from "react";
import { createPortal } from "react-dom";
import { StoryboardProvider } from "@levi-putna/storyboard-core";
import type {
  Clip,
  Format,
  SceneClip,
  VideoManifest,
} from "@levi-putna/storyboard-schema";
import { CompositionFromManifest } from "@levi-putna/storyboard-transitions";
import { singleClipManifest } from "./clipKind";
import { ClipErrorBoundary } from "./ClipErrorBoundary";
import { formatTimecode } from "./timecode";

const PREVIEW_MAX = 240;

/**
 * Small picture of a clip at the frame under the pointer. Only one is ever
 * mounted, so long timelines and heavy components stay cheap.
 */
export function ClipHoverPreview({
  clip,
  frame,
  x,
  y,
  manifest,
  format,
  components,
  ancestors,
}: {
  clip: Clip;
  /** Frames from the start of the clip. */
  frame: number;
  /** Pointer X and the top edge of the hovered clip, in viewport pixels. */
  x: number;
  y: number;
  manifest: VideoManifest;
  format: Format;
  components: Record<string, ComponentType<Record<string, unknown>>>;
  ancestors: SceneClip[];
}) {
  const scale = PREVIEW_MAX / Math.max(format.width, format.height);
  const width = format.width * scale;
  const left = Math.min(
    Math.max(8, x - width / 2),
    window.innerWidth - width - 8,
  );

  return createPortal(
    <div
      className="sb-hover-preview"
      style={{ left, bottom: window.innerHeight - y + 8, width }}
      aria-hidden
    >
      <ClipPicture
        clip={clip}
        frame={frame}
        scale={scale}
        manifest={manifest}
        format={format}
        components={components}
        ancestors={ancestors}
      />
      <div className="sb-hover-preview-caption">
        <span>{clip.title}</span>
        <span className="sb-mono">
          {formatTimecode({ frame, fps: manifest.fps })}
        </span>
      </div>
    </div>,
    document.body,
  );
}

/**
 * One clip drawn on its own at a frame, scaled down.
 */
export function ClipPicture({
  clip,
  frame,
  scale,
  manifest,
  format,
  components,
  ancestors,
}: {
  clip: Clip;
  frame: number;
  scale: number;
  manifest: VideoManifest;
  format: Format;
  components: Record<string, ComponentType<Record<string, unknown>>>;
  ancestors: SceneClip[];
}) {
  return (
    <div
      style={{
        width: format.width * scale,
        height: format.height * scale,
        overflow: "hidden",
      }}
      aria-hidden
    >
      <div
        style={{
          position: "relative",
          width: format.width,
          height: format.height,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <ClipErrorBoundary
          name="Preview"
          quiet
          // A fixed clip must draw again, not stay on its old error.
          resetKey={`${frame}:${JSON.stringify(clip)}:${Object.keys(components).join(",")}`}
        >
          <StoryboardProvider
            frame={frame}
            muted
            config={{
              id: `hover-${clip.id}`,
              fps: manifest.fps,
              width: format.width,
              height: format.height,
              durationInFrames: clip.durationInFrames,
            }}
          >
            <CompositionFromManifest
              manifest={singleClipManifest({ manifest, clip })}
              components={components}
              ancestors={ancestors}
            />
          </StoryboardProvider>
        </ClipErrorBoundary>
      </div>
    </div>
  );
}
