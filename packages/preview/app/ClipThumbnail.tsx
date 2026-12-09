import { memo, useEffect, useMemo, useState, type ComponentType } from "react";
import type {
  Clip,
  Format,
  SceneClip,
  VideoManifest,
} from "@levi-putna/storyboard-schema";
import { ClipPicture } from "./ClipHoverPreview";

/** Height of the still inside a clip, in pixels. */
export const THUMBNAIL_HEIGHT = 34;

const DRAW_GAP_MS = 60;
const queue: (() => void)[] = [];
let drawing = false;
let versions = 0;

/** Draw waiting stills one at a time, so the editor stays responsive. */
function drawNext() {
  const job = queue.shift();
  drawing = job != null;
  if (!job) return;
  job();
  window.setTimeout(drawNext, DRAW_GAP_MS);
}

/**
 * Width of a still for a shape.
 */
export function thumbnailWidth({ format }: { format: Format }): number {
  return Math.min(
    80,
    Math.round((THUMBNAIL_HEIGHT * format.width) / format.height),
  );
}

type Props = {
  clip: Clip;
  manifest: VideoManifest;
  format: Format;
  components: Record<string, ComponentType<Record<string, unknown>>>;
  ancestors: SceneClip[];
};

/**
 * What the still depends on, so edits elsewhere do not redraw it.
 */
function drawingKey({ clip, manifest, ancestors }: Props): string {
  return JSON.stringify([
    clip,
    manifest.fps,
    ancestors.map((scene) => scene.props),
  ]);
}

/**
 * One still from the middle of a clip, where entrances have usually finished.
 */
export const ClipThumbnail = memo(
  function ClipThumbnail(props: Props) {
    const { clip, manifest, format, components, ancestors } = props;
    const [ready, setReady] = useState(false);
    // New component code gets a fresh picture, clearing any earlier error.
    const version = useMemo(() => ++versions, [components]);

    useEffect(() => {
      const job = () => setReady(true);
      queue.push(job);
      if (!drawing) {
        drawing = true;
        window.setTimeout(drawNext, DRAW_GAP_MS);
      }
      return () => {
        const index = queue.indexOf(job);
        if (index >= 0) queue.splice(index, 1);
      };
    }, []);

    const width = thumbnailWidth({ format });
    const scale = Math.max(
      width / format.width,
      THUMBNAIL_HEIGHT / format.height,
    );

    return (
      <div className="sb-clip-thumb" style={{ width }} inert aria-hidden>
        {ready ? (
          <ClipPicture
            key={version}
            clip={clip}
            frame={Math.floor(clip.durationInFrames / 2)}
            scale={scale}
            manifest={manifest}
            format={format}
            components={components}
            ancestors={ancestors}
          />
        ) : null}
      </div>
    );
  },
  (previous, next) =>
    previous.format === next.format &&
    previous.components === next.components &&
    drawingKey(previous) === drawingKey(next),
);
