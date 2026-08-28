import type { VideoManifest } from "first-take/schema";
import Comp0 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/components/BrandBackground.tsx";
import Comp1 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/scenes/01-Hook.tsx";
import Comp2 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/scenes/02-Concept.tsx";
import Comp3 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/scenes/03-Loop.tsx";
import Comp4 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/scenes/07-Land.tsx";
import Comp5 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/scenes/00-SplashLogo.tsx";
import Comp6 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/scenes/SplashSfx.tsx";
import Comp7 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/scenes/04-Screen.tsx";
import Comp8 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/scenes/05-Presenter.tsx";
import Comp9 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/scenes/06-CursorKeys.tsx";
import Comp10 from "/Users/leviputna/workspace/storyboard/examples/about-first-take/src/scenes/Mix.tsx";

export const manifest = {
  "schemaVersion": 3,
  "slug": "about-first-take",
  "title": "About First Take",
  "fps": 30,
  "formats": [
    {
      "id": "16x9",
      "aspectRatio": "16:9",
      "width": 1920,
      "height": 1080
    }
  ],
  "assetsRoot": ".",
  "tracks": [
    {
      "id": "background",
      "title": "Background",
      "description": "Solid plum canvas under the splash logo and the rest of the cut.",
      "scenes": [
        {
          "id": "bg",
          "title": "Brand field",
          "visualType": "component",
          "component": "src/components/BrandBackground.tsx",
          "durationInFrames": 5301,
          "gapBeforeFrames": 0
        }
      ]
    },
    {
      "id": "visual",
      "title": "Graphics",
      "description": "Component scenes. Starts after the splash lockup.",
      "scenes": [
        {
          "id": "01",
          "title": "Hook",
          "visualType": "component",
          "component": "src/scenes/01-Hook.tsx",
          "props": {
            "eyebrow": "Finished clip",
            "headline": "Most AI video tools give you a finished clip.",
            "support": "First Take works differently.",
            "audioStartSeconds": 0,
            "audioEndSeconds": 11.645
          },
          "durationInFrames": 374,
          "gapBeforeFrames": 239
        },
        {
          "id": "02",
          "title": "What it is",
          "visualType": "component",
          "component": "src/scenes/01-Hook.tsx",
          "props": {
            "eyebrow": "Code-based",
            "headline": "A code-based video editor.",
            "support": "Designed so your coding agent can create and edit alongside you.",
            "audioStartSeconds": 12.458,
            "audioEndSeconds": 33.007
          },
          "durationInFrames": 625,
          "gapBeforeFrames": 0
        },
        {
          "id": "03",
          "title": "The project",
          "visualType": "component",
          "component": "src/scenes/02-Concept.tsx",
          "props": {
            "headline": "The video is the project.",
            "audioStartSeconds": 33.286,
            "audioEndSeconds": 57.423
          },
          "durationInFrames": 753,
          "gapBeforeFrames": 0
        },
        {
          "id": "04",
          "title": "In the repo",
          "visualType": "component",
          "component": "src/scenes/03-Loop.tsx",
          "props": {
            "headline": "Same project. Landscape, portrait or square.",
            "audioStartSeconds": 58.375,
            "audioEndSeconds": 83.765
          },
          "durationInFrames": 783,
          "gapBeforeFrames": 0
        },
        {
          "id": "05",
          "title": "Real media",
          "visualType": "component",
          "component": "src/scenes/01-Hook.tsx",
          "props": {
            "eyebrow": "Real media",
            "headline": "Drop in video, audio and images.",
            "support": "Cut them. Trim them. Position them anywhere.",
            "audioStartSeconds": 84.462,
            "audioEndSeconds": 108.913
          },
          "durationInFrames": 743,
          "gapBeforeFrames": 0
        },
        {
          "id": "06",
          "title": "Direct the pass",
          "visualType": "component",
          "component": "src/scenes/01-Hook.tsx",
          "props": {
            "eyebrow": "You direct",
            "headline": "You start with the vision.",
            "support": "Your agent does the editing.",
            "audioStartSeconds": 109.238,
            "audioEndSeconds": 132.864
          },
          "durationInFrames": 719,
          "gapBeforeFrames": 0
        },
        {
          "id": "08",
          "title": "Land",
          "visualType": "component",
          "component": "src/scenes/07-Land.tsx",
          "props": {
            "headline": "You stay the director.",
            "support": "Your agent does the work. And your video stays editable.",
            "command": "the video toolchain for coding agents",
            "audioStartSeconds": 159.164,
            "audioEndSeconds": 168.576
          },
          "durationInFrames": 286,
          "gapBeforeFrames": 779
        }
      ]
    },
    {
      "id": "splash-logo",
      "title": "Logo",
      "description": "Animated First Take mark on a transparent track over the brand field.",
      "scenes": [
        {
          "id": "splash",
          "title": "Splash lockup",
          "visualType": "component",
          "component": "src/scenes/00-SplashLogo.tsx",
          "props": {
            "label": "First Take"
          },
          "durationInFrames": 239,
          "gapBeforeFrames": 0
        }
      ]
    },
    {
      "id": "sfx",
      "title": "SFX",
      "description": "Card-flip hits when the splash record button flips to play, pause, then empty.",
      "scenes": [
        {
          "id": "sfx-play",
          "title": "Play hit",
          "visualType": "component",
          "component": "src/scenes/SplashSfx.tsx",
          "props": {
            "src": "assets/audio/sfx/card-flip.wav",
            "volumePercent": 70
          },
          "durationInFrames": 33,
          "gapBeforeFrames": 92
        },
        {
          "id": "sfx-pause",
          "title": "Pause hit",
          "visualType": "component",
          "component": "src/scenes/SplashSfx.tsx",
          "props": {
            "src": "assets/audio/sfx/card-flip.wav",
            "volumePercent": 70
          },
          "durationInFrames": 33,
          "gapBeforeFrames": 7
        },
        {
          "id": "sfx-empty",
          "title": "Empty hit",
          "visualType": "component",
          "component": "src/scenes/SplashSfx.tsx",
          "props": {
            "src": "assets/audio/sfx/card-flip.wav",
            "volumePercent": 70
          },
          "durationInFrames": 33,
          "gapBeforeFrames": 37
        }
      ]
    },
    {
      "id": "woosh",
      "title": "Woosh",
      "description": "Woosh and click hits on the splash lockup. Drag to time against the mark.",
      "scenes": [
        {
          "id": "woosh-click",
          "title": "Click",
          "visualType": "component",
          "component": "src/scenes/SplashSfx.tsx",
          "props": {
            "src": "assets/audio/sfx/click.mp3",
            "volumePercent": 70
          },
          "durationInFrames": 32,
          "gapBeforeFrames": 60
        },
        {
          "id": "woosh-play",
          "title": "Play woosh",
          "visualType": "component",
          "component": "src/scenes/SplashSfx.tsx",
          "props": {
            "src": "assets/audio/sfx/woosh.mp3",
            "volumePercent": 60
          },
          "durationInFrames": 40,
          "gapBeforeFrames": 0
        },
        {
          "id": "woosh-pause",
          "title": "Pause woosh",
          "visualType": "component",
          "component": "src/scenes/SplashSfx.tsx",
          "props": {
            "src": "assets/audio/sfx/woosh.mp3",
            "volumePercent": 60
          },
          "durationInFrames": 60,
          "gapBeforeFrames": 0
        },
        {
          "id": "woosh-empty",
          "title": "Empty woosh",
          "visualType": "component",
          "component": "src/scenes/SplashSfx.tsx",
          "props": {
            "src": "assets/audio/sfx/woosh.mp3",
            "volumePercent": 60
          },
          "durationInFrames": 60,
          "gapBeforeFrames": 10
        }
      ]
    },
    {
      "id": "screen",
      "title": "Screen",
      "description": "Preview studio capture. Replace assets/clips/screen.mp4.",
      "scenes": [
        {
          "id": "screen-clip",
          "title": "Studio screen",
          "visualType": "component",
          "component": "src/scenes/04-Screen.tsx",
          "props": {
            "src": "assets/clips/screen.mp4",
            "startFrom": 0
          },
          "durationInFrames": 779,
          "gapBeforeFrames": 4236
        }
      ]
    },
    {
      "id": "presenter",
      "title": "Presenter",
      "description": "Talking-head PIP. Replace assets/clips/presenter.mp4. Muted under VO.",
      "scenes": [
        {
          "id": "presenter-clip",
          "title": "Talking head",
          "visualType": "component",
          "component": "src/scenes/05-Presenter.tsx",
          "props": {
            "src": "assets/clips/presenter.mp4",
            "startFrom": 0
          },
          "durationInFrames": 779,
          "gapBeforeFrames": 4236
        }
      ]
    },
    {
      "id": "cursor-keys",
      "title": "Mouse and keyboard",
      "description": "Cursor and key overlay. Replace assets/clips/cursor-keys.mp4. Record on black.",
      "scenes": [
        {
          "id": "cursor-clip",
          "title": "Cursor and keys",
          "visualType": "component",
          "component": "src/scenes/06-CursorKeys.tsx",
          "props": {
            "src": "assets/clips/cursor-keys.mp4",
            "startFrom": 0
          },
          "durationInFrames": 779,
          "gapBeforeFrames": 4236
        }
      ]
    },
    {
      "id": "audio",
      "title": "Audio",
      "description": "Looping music bed plus ElevenLabs narration after the splash.",
      "scenes": [
        {
          "id": "mix",
          "title": "Mix",
          "visualType": "component",
          "component": "src/scenes/Mix.tsx",
          "props": {
            "bed": "assets/audio/music/base.mp3",
            "narration": "assets/audio/narration.mp3",
            "voStartFrame": 239,
            "bedVolumePercent": 12,
            "bedVolumeUnderVoPercent": 8
          },
          "durationInFrames": 5301,
          "gapBeforeFrames": 0
        }
      ]
    }
  ]
} as VideoManifest;
export const components = {
  "src/components/BrandBackground.tsx": Comp0,
  "src/scenes/01-Hook.tsx": Comp1,
  "src/scenes/02-Concept.tsx": Comp2,
  "src/scenes/03-Loop.tsx": Comp3,
  "src/scenes/07-Land.tsx": Comp4,
  "src/scenes/00-SplashLogo.tsx": Comp5,
  "src/scenes/SplashSfx.tsx": Comp6,
  "src/scenes/04-Screen.tsx": Comp7,
  "src/scenes/05-Presenter.tsx": Comp8,
  "src/scenes/06-CursorKeys.tsx": Comp9,
  "src/scenes/Mix.tsx": Comp10
};
export const manifestPath = "/Users/leviputna/workspace/storyboard/examples/about-first-take/video.json";
