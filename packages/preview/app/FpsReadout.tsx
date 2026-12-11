import { useEffect, useRef, useState } from "react";
import { expectedFps, isBelowExpected } from "./frameRate";

const SAMPLE_MS = 500;

/**
 * Frames the preview actually drew per second, against what the video needs.
 * Playback skips frames to stay on time, so a slow preview shows up here
 * rather than as slow motion.
 */
export function FpsReadout({
  frame,
  playing,
  fps,
  rate,
}: {
  frame: number;
  playing: boolean;
  fps: number;
  rate: number;
}) {
  const drawn = useRef(0);
  const [measured, setMeasured] = useState<number | null>(null);

  // Runs once per frame React commits to the stage.
  useEffect(() => {
    drawn.current += 1;
  }, [frame]);

  useEffect(() => {
    setMeasured(null);
    if (!playing) return;
    let since = performance.now();
    drawn.current = 0;
    const restart = () => {
      since = performance.now();
      drawn.current = 0;
    };
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - since;
      setMeasured((drawn.current * 1000) / elapsed);
      restart();
    }, SAMPLE_MS);
    // A hidden tab stops drawing, which says nothing about the video.
    document.addEventListener("visibilitychange", restart);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [playing, rate]);

  const expected = expectedFps({ fps, rate });
  const low = measured !== null && isBelowExpected({ measured, expected });
  const shown =
    measured === null ? null : Math.round(Math.min(measured, expected));

  return (
    <span
      className="sb-fps"
      data-low={low || undefined}
      title={
        low
          ? "The preview is dropping frames, so motion looks less smooth than the export"
          : "Preview frames per second"
      }
    >
      {shown === null ? `${fps} fps` : `${shown} / ${Math.round(expected)} fps`}
    </span>
  );
}
