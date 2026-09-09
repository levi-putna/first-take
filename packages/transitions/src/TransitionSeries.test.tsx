import { describe, expect, it, afterEach } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { AbsoluteFill, StoryboardProvider } from "@levi-putna/storyboard-core";
import { computeClipPlacements, TransitionSeries } from "./TransitionSeries.js";
import type { ComponentClip } from "@levi-putna/storyboard-schema";

afterEach(() => {
  cleanup();
});

const clips: ComponentClip[] = [
  {
    id: "01",
    title: "A",
    type: "component",
    component: "A",
    durationInFrames: 30,
    gapBeforeFrames: 0,
  },
  {
    id: "02",
    title: "B",
    type: "component",
    component: "B",
    durationInFrames: 30,
    gapBeforeFrames: 0,
  },
];

describe("computeClipPlacements", () => {
  it("abuts sequential clips without overlap", () => {
    const placements = computeClipPlacements(clips);
    expect(placements[0].from).toBe(0);
    expect(placements[1].from).toBe(30);
  });

  it("places a clip after a gap", () => {
    const gapped: ComponentClip[] = [
      {
        id: "a",
        title: "A",
        type: "component",
        component: "A",
        durationInFrames: 20,
        gapBeforeFrames: 10,
      },
      {
        id: "b",
        title: "B",
        type: "component",
        component: "B",
        durationInFrames: 20,
        gapBeforeFrames: 15,
      },
    ];
    const placements = computeClipPlacements(gapped);
    expect(placements[0].from).toBe(10);
    expect(placements[1].from).toBe(45);
  });
});

describe("TransitionSeries", () => {
  it("mounts the active clip at a mid-timeline frame", () => {
    const Red = () => (
      <AbsoluteFill style={{ backgroundColor: "#f00" }}>
        <span data-testid="red">red</span>
      </AbsoluteFill>
    );
    const Blue = () => (
      <AbsoluteFill style={{ backgroundColor: "#00f" }}>
        <span data-testid="blue">blue</span>
      </AbsoluteFill>
    );

    const { getByTestId, queryByTestId } = render(
      <StoryboardProvider
        frame={5}
        config={{
          id: "t",
          fps: 30,
          width: 100,
          height: 100,
          durationInFrames: 60,
        }}
      >
        <TransitionSeries clips={clips} components={{ A: Red, B: Blue }} />
      </StoryboardProvider>,
    );

    expect(getByTestId("red")).toBeTruthy();
    expect(queryByTestId("blue")).toBeNull();
  });

  it("switches to the second clip after the first ends", () => {
    const Red = () => <span data-testid="red">red</span>;
    const Blue = () => <span data-testid="blue">blue</span>;

    const { getByTestId, queryByTestId } = render(
      <StoryboardProvider
        frame={35}
        config={{
          id: "t",
          fps: 30,
          width: 100,
          height: 100,
          durationInFrames: 60,
        }}
      >
        <TransitionSeries clips={clips} components={{ A: Red, B: Blue }} />
      </StoryboardProvider>,
    );

    expect(queryByTestId("red")).toBeNull();
    expect(getByTestId("blue")).toBeTruthy();
  });

  it("cascades scene props into nested component clips", () => {
    const Label = ({ label }: { label?: string }) => (
      <span data-testid="label">{label}</span>
    );

    const { getByTestId } = render(
      <StoryboardProvider
        frame={0}
        config={{
          id: "t",
          fps: 30,
          width: 100,
          height: 100,
          durationInFrames: 30,
        }}
      >
        <TransitionSeries
          clips={[
            {
              id: "welcome",
              title: "Welcome",
              type: "scene",
              durationInFrames: 30,
              gapBeforeFrames: 0,
              props: { label: "Cascaded" },
              tracks: [
                {
                  id: "logo",
                  clips: [
                    {
                      id: "lockup",
                      title: "Lockup",
                      type: "component",
                      component: "Label",
                      durationInFrames: 30,
                      gapBeforeFrames: 0,
                    },
                  ],
                },
              ],
            },
          ]}
          components={{ Label }}
        />
      </StoryboardProvider>,
    );

    expect(getByTestId("label").textContent).toBe("Cascaded");
  });
});
