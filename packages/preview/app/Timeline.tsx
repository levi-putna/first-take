import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRightToLine,
  Box,
  Film,
  Keyboard,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Music,
  Repeat,
  ZoomIn,
  ZoomOut,
  Magnet,
  Pause,
  Play,
  Plus,
  Redo2,
  X,
  SkipBack,
  Undo2,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  decimalsForTickFrames,
  formatFlooredTimecode,
  formatTimecode,
} from "./timecode";
import {
  TimelineFocusBar,
  type TimelineFocusChangeReason,
} from "./TimelineFocusBar";
import type { TimelineClip, TimelineLane } from "./timelineModel";
import type { SceneAudioClip } from "./sceneAudioParse";
import { ClipWaveform } from "./ClipWaveform";
import { ClipContextMenu } from "./ClipContextMenu";
import { CLIP_KIND_LABELS, clipKind, type ClipKind } from "./clipKind";
import { fileOrder, screenOrder, soundTrackIds } from "./trackOrder";
import {
  clampPixelsPerFrame,
  defaultPixelsPerFrame,
  durationFromTrimPointer,
  majorRulerStepFrames,
  minVisibleFrames,
  ppfFromVisibleFrames,
  scalePixelsPerFrame,
  scrollableDurationInFrames,
  timelineContentWidth,
  trimEdgeScrollDeltaPx,
  viewportFromScroll,
  type TimelineViewport,
} from "./timelineZoom";
import {
  ROOT_FOCUS_PATH_KEY,
  recallPixelsPerFrame,
  rememberPixelsPerFrame,
  type TimelineZoomByFocusPath,
} from "./focusPath";
import {
  groupMoveDelta,
  moveIndex,
  snapFrame,
  snapTargetsFromClips,
  targetIndexFromDelta,
} from "./timelineEdit";
import {
  moveOutcome,
  signedTimecode,
  snapEdges,
  snapThreshold,
  trimOutcome,
  type NamedClip,
} from "./dragFeedback";
import { DragReadout, type DragFeedback } from "./DragReadout";
import { shortcutBlocked, shortcutFor } from "./shortcuts";
import type { LoopRange } from "./loopRange";
import {
  clampLabelColumnWidth,
  LABEL_COLUMN_KEYBOARD_STEP,
  LABEL_COLUMN_MAX_WIDTH,
  labelColumnDefaultWidth,
  labelColumnMinWidth,
  persistLabelColumnWidth,
  readStoredLabelColumnWidth,
} from "./dockLayout";

const RULER_HEIGHT = 28;
const DRAG_THRESHOLD_PX = 4;
const TRIM_HANDLE_PX = 12;
/** Clips narrower than this cannot be moved, trimmed, or selected. */
const MIN_CLIP_INTERACT_PX = 12;
/** Clips narrower than this have no room for an icon. */
const MIN_CLIP_ICON_PX = 44;
const HOVER_PREVIEW_DELAY_MS = 350;

const CLIP_KIND_ICONS: Record<ClipKind, typeof Box> = {
  scene: Layers,
  video: Film,
  audio: Music,
  image: ImageIcon,
  component: Box,
};

type ClipDragMode = "move" | "move-group" | "trim-end";

type ClipDragState = {
  mode: ClipDragMode;
  sceneId: string;
  sourceTrackId: string;
  originX: number;
  originStart: number;
  originDuration: number;
  moved: boolean;
  previewStart: number;
  previewDuration: number;
  /** Frames the selected group has moved. */
  previewDelta: number;
  targetTrackId: string;
  lastClientX: number;
  pendingScroll: number | null;
  pointerId: number;
};

type TrackReorderState = {
  trackId: string;
  fromIndex: number;
  originY: number;
  originOrder: string[];
  previewOrder: string[];
  laneHeight: number;
  moved: boolean;
};

/**
 * Bottom editor dock: transport, zoomable time ruler, lanes, and focus bar.
 */
export function Timeline({
  frame,
  durationInFrames,
  fps,
  playing,
  muted,
  loop = false,
  onLoopChange,
  componentSources = {},
  thumbnails = false,
  onThumbnailsChange,
  thumbnailWidth = 0,
  renderThumbnail,
  renderHoverPreview,
  onPlayingChange,
  onMutedChange,
  snapEnabled = true,
  onSnapEnabledChange,
  onFrameChange,
  lanes: trackLanes,
  selectedIds,
  onToggleScene,
  onMoveGroup,
  onLoopClips,
  rate = 1,
  range = null,
  onClearRange,
  rippleEnabled = false,
  onRippleEnabledChange,
  onShowShortcuts,
  onAddClip,
  contentLength,
  selectedTrackId,
  onSelectScene,
  onSelectTrack,
  onIsolateScene,
  isolated,
  focused = false,
  focusTitles = [],
  zoomMemoryKey = ROOT_FOCUS_PATH_KEY,
  projectKey = "",
  onBack,
  editable = false,
  highlightIds,
  soundIds: soundIdsProp,
  onMoveScene,
  onTrimScene,
  onDuplicateScenes,
  onDeleteScenes,
  dropTargetTrackId = null,
  onDropTargetTrackChange,
  onAddTrack,
  onReorderTracks,
  canUndo = false,
  canRedo = false,
  undoHint = "Undo",
  redoHint = "Redo",
  onUndo,
  onRedo,
  sceneAudio = {},
}: {
  frame: number;
  durationInFrames: number;
  fps: number;
  playing: boolean;
  muted: boolean;
  loop?: boolean;
  onLoopChange?: (next: boolean) => void;
  /** Component source by path, used to tell clip kinds apart. */
  componentSources?: Record<string, string>;
  /** Show a still on each picture clip. */
  thumbnails?: boolean;
  onThumbnailsChange?: (enabled: boolean) => void;
  thumbnailWidth?: number;
  renderThumbnail?: (clipId: string) => ReactNode;
  /** Picture of a clip at a frame, shown while hovering. */
  renderHoverPreview?: (args: {
    clipId: string;
    frame: number;
    x: number;
    y: number;
  }) => ReactNode;
  onPlayingChange: (next: boolean) => void;
  onMutedChange: (next: boolean) => void;
  snapEnabled?: boolean;
  onSnapEnabledChange?: (args: { enabled: boolean }) => void;
  onFrameChange: (next: number) => void;
  lanes: TimelineLane[];
  selectedIds: string[];
  /** Shift or Cmd/Ctrl click: add or remove from the selection. */
  onToggleScene?: (sceneId: string) => void;
  onMoveGroup?: (args: { delta: number }) => void;
  onLoopClips?: (sceneIds: string[]) => void;
  /** Playback speed; negative plays backwards. */
  rate?: number;
  range?: LoopRange;
  onClearRange?: () => void;
  rippleEnabled?: boolean;
  onRippleEnabledChange?: (args: { enabled: boolean }) => void;
  onShowShortcuts?: () => void;
  onAddClip?: () => void;
  /** For a scene clip, the length of what is inside it. */
  contentLength?: (sceneId: string) => number | undefined;
  selectedTrackId: string | null;
  onSelectScene: (sceneId: string) => void;
  onSelectTrack: (trackId: string) => void;
  onIsolateScene: (sceneId: string) => void;
  isolated: boolean;
  /** True when the timeline is stepped into a nested scene. */
  focused?: boolean;
  /** Titles from root down for the focus breadcrumb. */
  focusTitles?: string[];
  /**
   * Zoom-memory slot for the current nest / isolate context
   * (`root`, `welcome`, `welcome::isolate:lockup`).
   */
  zoomMemoryKey?: string;
  /** Clears zoom memory when the open project changes (usually the slug). */
  projectKey?: string;
  onBack: () => void;
  editable?: boolean;
  /** Clips changed from outside the studio, outlined for a while. */
  highlightIds?: Set<string>;
  /** Tracks shown with the sound tracks; worked out here when not given. */
  soundIds?: Set<string>;
  onMoveScene?: (args: {
    sceneId: string;
    targetTrackId: string;
    startFrame: number;
  }) => void;
  onTrimScene?: (args: {
    sceneId: string;
    durationInFrames: number;
  }) => void;
  onDuplicateScenes?: (args: { sceneIds: string[] }) => void;
  onDeleteScenes?: (args: { sceneIds: string[]; ripple: boolean }) => void;
  dropTargetTrackId?: string | null;
  onDropTargetTrackChange?: (trackId: string | null) => void;
  onAddTrack?: () => void;
  onReorderTracks?: (args: { trackIds: string[] }) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  undoHint?: string;
  redoHint?: string;
  onUndo?: () => void;
  onRedo?: () => void;
  /** Audio sources detected for each scene, used to paint clip waveforms. */
  sceneAudio?: Record<string, SceneAudioClip[]>;
}) {
  const last = Math.max(0, durationInFrames - 1);
  // Shown as video editors stack them. The file keeps its own order.
  const computedSoundIds = useMemo(
    () => soundTrackIds({ lanes: trackLanes, sources: componentSources }),
    [trackLanes, componentSources],
  );
  const soundIds = soundIdsProp ?? computedSoundIds;
  const lanes = useMemo(() => {
    const byId = new Map(trackLanes.map((lane) => [lane.trackId, lane]));
    const fileIds = trackLanes.map((lane) => lane.trackId);
    return screenOrder({ fileIds, soundIds }).map((id) => byId.get(id)!);
  }, [trackLanes, soundIds]);
  const toFileOrderRef = useRef((screenIds: string[]) => screenIds);
  toFileOrderRef.current = (screenIds) =>
    fileOrder({
      fileIds: trackLanes.map((lane) => lane.trackId),
      screenIds,
      soundIds,
    });
  const [hover, setHover] = useState<{
    clipId: string;
    frame: number;
    x: number;
    y: number;
  } | null>(null);
  const hoverTimerRef = useRef(0);

  /** Hide the hover picture and forget any pending one. */
  function clearHover() {
    window.clearTimeout(hoverTimerRef.current);
    setHover(null);
  }

  useEffect(() => () => window.clearTimeout(hoverTimerRef.current), []);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const laneRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const applyingFocusRef = useRef(false);
  const didInitZoomRef = useRef(false);
  const zoomByFocusPathRef = useRef<TimelineZoomByFocusPath>({});
  const zoomMemoryKeyRef = useRef(zoomMemoryKey);
  const projectKeyRef = useRef(projectKey);
  const applyZoomRef = useRef<
    (args: {
      nextPpf: number;
      startFrame?: number;
      anchorFrame?: number;
      anchorOffsetPx?: number;
    }) => void
  >(() => {});
  const dragging = useRef(false);
  const clipDragRef = useRef<ClipDragState | null>(null);
  const trimRafRef = useRef(0);
  const pixelsPerFrameRef = useRef(1);
  const trackReorderRef = useRef<TrackReorderState | null>(null);
  const onMoveSceneRef = useRef(onMoveScene);
  const onTrimSceneRef = useRef(onTrimScene);
  const onDropTargetTrackChangeRef = useRef(onDropTargetTrackChange);
  const onSelectSceneRef = useRef(onSelectScene);
  const onSelectTrackRef = useRef(onSelectTrack);
  const onReorderTracksRef = useRef(onReorderTracks);
  const lanesRef = useRef(lanes);
  const snapEnabledRef = useRef(snapEnabled);
  const frameRef = useRef(frame);
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;
  const onMoveGroupRef = useRef(onMoveGroup);
  onMoveGroupRef.current = onMoveGroup;
  const [groupDelta, setGroupDelta] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<DragFeedback | null>(null);
  /** Latest values for the drag handlers, which are bound once. */
  const editRef = useRef({ fps, ripple: rippleEnabled, contentLength });
  editRef.current = { fps, ripple: rippleEnabled, contentLength };
  onMoveSceneRef.current = onMoveScene;
  onTrimSceneRef.current = onTrimScene;
  onDropTargetTrackChangeRef.current = onDropTargetTrackChange;
  onSelectSceneRef.current = onSelectScene;
  onSelectTrackRef.current = onSelectTrack;
  onReorderTracksRef.current = onReorderTracks;
  lanesRef.current = lanes;
  snapEnabledRef.current = snapEnabled;
  frameRef.current = frame;

  const [pixelsPerFrame, setPixelsPerFrame] = useState(1);
  pixelsPerFrameRef.current = pixelsPerFrame;
  const [scrollMetrics, setScrollMetrics] = useState({
    scrollLeft: 0,
    clientWidth: 0,
  });
  const [clipPreview, setClipPreview] = useState<{
    sceneId: string;
    trackId: string;
    startFrame: number;
    durationInFrames: number;
  } | null>(null);
  const [trackOrderPreview, setTrackOrderPreview] = useState<string[] | null>(
    null,
  );

  const [clipMenu, setClipMenu] = useState<{
    sceneId: string;
    x: number;
    y: number;
  } | null>(null);

  const canReorderTracks = editable && !isolated && lanes.length > 1;
  const clipCount = lanes.reduce((count, lane) => count + lane.clips.length, 0);
  /** The right-clicked clip, or the whole selection if it is part of it. */
  const menuIds = clipMenu
    ? selectedIds.includes(clipMenu.sceneId)
      ? selectedIds
      : [clipMenu.sceneId]
    : [];
  const canDeleteClip = clipCount > Math.max(1, menuIds.length);
  const canGoBack = isolated || focused;
  const breadcrumb =
    focusTitles.length > 0
      ? ["Video", ...focusTitles].join(" / ")
      : null;
  const [labelWidth, setLabelWidth] = useState(
    () =>
      readStoredLabelColumnWidth() ??
      labelColumnDefaultWidth({ canReorderTracks }),
  );
  const [labelResizing, setLabelResizing] = useState(false);
  const labelResizeStart = useRef({
    x: 0,
    width: labelColumnDefaultWidth({ canReorderTracks: false }),
  });
  const canReorderTracksRef = useRef(canReorderTracks);
  canReorderTracksRef.current = canReorderTracks;
  const displayLanes = useMemo(() => {
    if (!trackOrderPreview) return lanes;
    const byId = new Map(lanes.map((lane) => [lane.trackId, lane]));
    return trackOrderPreview.flatMap((trackId) => {
      const lane = byId.get(trackId);
      return lane ? [lane] : [];
    });
  }, [lanes, trackOrderPreview]);

  const trackWidth = scrollMetrics.clientWidth;
  const previewEnd =
    clipPreview != null
      ? clipPreview.startFrame + clipPreview.durationInFrames
      : 0;
  const stackDurationInFrames = Math.max(durationInFrames, previewEnd);
  const contentWidth = timelineContentWidth({
    durationInFrames: stackDurationInFrames,
    pixelsPerFrame,
    trackWidth,
  });
  const scrollableDuration = scrollableDurationInFrames({
    durationInFrames: stackDurationInFrames,
    trackWidth,
    pixelsPerFrame,
  });

  const overviewClips = useMemo(
    () =>
      lanes.flatMap((lane) =>
        lane.clips.map((clip) => ({
          id: clip.key,
          startFrame: clip.startFrame,
          durationInFrames: clip.durationInFrames,
        })),
      ),
    [lanes],
  );

  /**
   * Keeps the pinned ruler in lock-step with the lane scrollport.
   */
  function syncRulerScroll({ scrollLeft }: { scrollLeft: number }) {
    const ruler = rulerRef.current;
    if (!ruler) return;
    ruler.style.transform = `translateX(${-scrollLeft}px)`;
  }

  /**
   * Reads the current scroll container metrics into state.
   */
  const syncScrollMetrics = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    syncRulerScroll({ scrollLeft: el.scrollLeft });
    setScrollMetrics({
      scrollLeft: el.scrollLeft,
      clientWidth: el.clientWidth,
    });
  }, []);

  useLayoutEffect(() => {
    syncScrollMetrics();
  }, [syncScrollMetrics, pixelsPerFrame, durationInFrames, contentWidth]);

  /**
   * Clamp the track-name column against the current panel and grip state.
   */
  const applyLabelWidth = useCallback(
    ({ width }: { width: number }) => {
      const next = clampLabelColumnWidth({
        width,
        panelWidth: panelRef.current?.clientWidth ?? 0,
        canReorderTracks: canReorderTracksRef.current,
      });
      setLabelWidth(next);
      return next;
    },
    [],
  );

  /**
   * Keep the column inside min/max when the dock or grip availability changes.
   */
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    function clampToPanel() {
      setLabelWidth((current) =>
        clampLabelColumnWidth({
          width: current,
          panelWidth: panelRef.current?.clientWidth ?? 0,
          canReorderTracks: canReorderTracksRef.current,
        }),
      );
    }

    clampToPanel();
    const observer = new ResizeObserver(clampToPanel);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [canReorderTracks]);

  /**
   * Start a drag-resize on the track-name column.
   */
  function beginLabelColumnResize({
    event,
  }: {
    event: ReactPointerEvent<HTMLButtonElement>;
  }) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    labelResizeStart.current = { x: event.clientX, width: labelWidth };
    setLabelResizing(true);
  }

  /**
   * Follow the pointer while the track-name column is being resized.
   */
  function handleLabelResizeMove({
    event,
  }: {
    event: ReactPointerEvent<HTMLButtonElement>;
  }) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const delta = event.clientX - labelResizeStart.current.x;
    applyLabelWidth({ width: labelResizeStart.current.width + delta });
  }

  /**
   * Persist the column width when the resize pointer is released.
   */
  function finishLabelColumnResize({
    event,
  }: {
    event: ReactPointerEvent<HTMLButtonElement>;
  }) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    setLabelResizing(false);
    setLabelWidth((current) => {
      persistLabelColumnWidth({ width: current });
      return current;
    });
  }

  /**
   * Keyboard alternative to dragging the track-name column.
   */
  function handleLabelResizeKey({
    event,
  }: {
    event: ReactKeyboardEvent<HTMLButtonElement>;
  }) {
    let next = labelWidth;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      next = labelWidth - LABEL_COLUMN_KEYBOARD_STEP;
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      next = labelWidth + LABEL_COLUMN_KEYBOARD_STEP;
    } else if (event.key === "Home") {
      event.preventDefault();
      next = labelColumnMinWidth({ canReorderTracks });
    } else if (event.key === "End") {
      event.preventDefault();
      next = LABEL_COLUMN_MAX_WIDTH;
    } else {
      return;
    }
    persistLabelColumnWidth({ width: applyLabelWidth({ width: next }) });
  }

  /**
   * Reset the track-name column to the logical default.
   */
  function resetLabelColumnWidth() {
    persistLabelColumnWidth({
      width: applyLabelWidth({
        width: labelColumnDefaultWidth({ canReorderTracks }),
      }),
    });
  }

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    /**
     * Keeps the focus bar aligned while the user scrolls.
     */
    function handleScroll() {
      syncRulerScroll({ scrollLeft: el!.scrollLeft });
      if (applyingFocusRef.current) return;
      syncScrollMetrics();
    }

    const observer = new ResizeObserver(() => {
      syncScrollMetrics();
    });
    observer.observe(el);
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", handleScroll);
    };
  }, [syncScrollMetrics]);

  // Initialise default zoom once, restore per focus path, then keep ppf clamped.
  useLayoutEffect(() => {
    if (trackWidth <= 0) return;

    // New project: drop nest zoom memory and re-fit.
    if (projectKeyRef.current !== projectKey) {
      projectKeyRef.current = projectKey;
      zoomByFocusPathRef.current = {};
      zoomMemoryKeyRef.current = zoomMemoryKey;
      didInitZoomRef.current = true;
      setPixelsPerFrame(
        defaultPixelsPerFrame({
          trackWidth,
          durationInFrames,
          fps,
        }),
      );
      return;
    }

    // Stepping in/out (or isolate): remember the leaving zoom, restore the next.
    if (zoomMemoryKeyRef.current !== zoomMemoryKey) {
      zoomByFocusPathRef.current = rememberPixelsPerFrame({
        memory: zoomByFocusPathRef.current,
        memoryKey: zoomMemoryKeyRef.current,
        pixelsPerFrame: pixelsPerFrameRef.current,
      });
      zoomMemoryKeyRef.current = zoomMemoryKey;
      const remembered = recallPixelsPerFrame({
        memory: zoomByFocusPathRef.current,
        memoryKey: zoomMemoryKey,
      });
      didInitZoomRef.current = true;
      setPixelsPerFrame(
        remembered != null
          ? clampPixelsPerFrame({
              pixelsPerFrame: remembered,
              trackWidth,
              durationInFrames,
              fps,
            })
          : defaultPixelsPerFrame({
              trackWidth,
              durationInFrames,
              fps,
            }),
      );
      return;
    }

    if (!didInitZoomRef.current) {
      didInitZoomRef.current = true;
      setPixelsPerFrame(
        defaultPixelsPerFrame({
          trackWidth,
          durationInFrames,
          fps,
        }),
      );
      return;
    }

    const clamped = clampPixelsPerFrame({
      pixelsPerFrame,
      trackWidth,
      durationInFrames,
      fps,
    });
    if (Math.abs(clamped - pixelsPerFrame) > 0.0005) {
      setPixelsPerFrame(clamped);
    }
  }, [
    durationInFrames,
    fps,
    pixelsPerFrame,
    trackWidth,
    zoomMemoryKey,
    projectKey,
  ]);

  const viewport: TimelineViewport =
    trackWidth > 0
      ? viewportFromScroll({
          scrollLeft: scrollMetrics.scrollLeft,
          clientWidth: trackWidth,
          pixelsPerFrame,
          durationInFrames: scrollableDuration,
        })
      : { startFrame: 0, endFrame: scrollableDuration };

  const focusMinVisible =
    trackWidth > 0
      ? minVisibleFrames({ trackWidth, fps })
      : Math.max(1, Math.round(2 * fps));

  /**
   * Converts a pointer X position inside the scrollport into a frame index.
   */
  const frameFromClientX = useCallback(
    (clientX: number) => {
      const el = scrollRef.current;
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      const x = clientX - rect.left + el.scrollLeft;
      const next = Math.round(x / Math.max(0.0001, pixelsPerFrame));
      return Math.max(0, Math.min(last, next));
    },
    [last, pixelsPerFrame],
  );

  /**
   * Resolve which lane is under the pointer.
   */
  const trackIdFromClientY = useCallback((clientY: number) => {
    for (const lane of lanesRef.current) {
      const el = laneRefs.current.get(lane.trackId);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (clientY >= rect.top && clientY <= rect.bottom) {
        return lane.trackId;
      }
    }
    return lanesRef.current[0]?.trackId ?? "";
  }, []);

  const seekFromEvent = (event: MouseEvent<HTMLElement>) => {
    if (clipDragRef.current) return;
    dragging.current = true;
    onFrameChange(frameFromClientX(event.clientX));
  };

  useEffect(() => {
    const onMove = (event: globalThis.MouseEvent) => {
      if (!dragging.current) return;
      onFrameChange(frameFromClientX(event.clientX));
    };
    const onUp = () => {
      dragging.current = false;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [frameFromClientX, onFrameChange]);

  useEffect(() => {
    if (!editable) return;

    /** Clips on a lane in the shape the drag calculations use. */
    function namedClips(trackId: string): NamedClip[] {
      const lane = lanesRef.current.find((entry) => entry.trackId === trackId);
      return (lane?.clips ?? []).map((clip) => ({
        sceneId: clip.sceneId,
        title: clip.title,
        from: clip.startFrame,
        durationInFrames: clip.durationInFrames,
      }));
    }

    /** Clip edges on every track, the playhead and zero, minus the dragged. */
    function snapTargets(dragged: string[]): number[] {
      if (!snapEnabledRef.current) return [];
      return snapTargetsFromClips({
        clips: lanesRef.current
          .flatMap((lane) => namedClips(lane.trackId))
          .filter((clip) => !dragged.includes(clip.sceneId)),
        playheadFrame: frameRef.current,
      });
    }

    /** Top edge of a track on screen, where the readout sits. */
    const laneTop = (trackId: string) =>
      laneRefs.current.get(trackId)?.getBoundingClientRect().top ?? 0;

    /**
     * Maps the current pointer to a trim-end duration, then auto-scrolls
     * when the pointer sits in the scrollport edge so the clip can keep growing.
     */
    function applyTrimFromPointer({
      drag,
      scrollLeft,
    }: {
      drag: ClipDragState;
      scrollLeft: number;
    }) {
      const el = scrollRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pointed = durationFromTrimPointer({
        clientX: drag.lastClientX,
        viewportLeft: rect.left,
        viewportWidth: el.clientWidth,
        scrollLeft,
        pixelsPerFrame: pixelsPerFrameRef.current,
        startFrame: drag.originStart,
      });
      const targets = snapTargets([drag.sceneId]);
      const end = snapFrame({
        frame: drag.originStart + pointed,
        targets,
        threshold: snapThreshold({
          pixelsPerFrame: pixelsPerFrameRef.current,
        }),
      });
      const { fps: rate, ripple, contentLength: contents } = editRef.current;
      const { duration, reason } = trimOutcome({
        start: drag.originStart,
        requested: end - drag.originStart,
        next: namedClips(drag.sourceTrackId)
          .filter((clip) => clip.from > drag.originStart)
          .sort((a, b) => a.from - b.from)[0],
        contentLength: contents?.(drag.sceneId),
        ripple,
      });
      drag.previewDuration = duration;
      setFeedback({
        x: drag.lastClientX,
        y: laneTop(drag.sourceTrackId),
        title: `Length ${formatTimecode({ frame: duration, fps: rate })}`,
        detail: signedTimecode({
          frames: duration - drag.originDuration,
          fps: rate,
        }),
        reason,
        guide: targets.includes(drag.originStart + duration)
          ? drag.originStart + duration
          : null,
        ghost: null,
      });
      setClipPreview({
        sceneId: drag.sceneId,
        trackId: drag.sourceTrackId,
        startFrame: drag.originStart,
        durationInFrames: duration,
      });
    }

    /**
     * Continues a trim while the pointer is held in the edge zone, even if still.
     */
    function tickTrimEdgeScroll() {
      const drag = clipDragRef.current;
      const el = scrollRef.current;
      if (!drag || drag.mode !== "trim-end" || !drag.moved || !el) {
        trimRafRef.current = 0;
        return;
      }

      const rect = el.getBoundingClientRect();
      const deltaPx = trimEdgeScrollDeltaPx({
        clientX: drag.lastClientX,
        viewportLeft: rect.left,
        viewportRight: rect.right,
      });
      if (deltaPx !== 0) {
        const nextScroll = Math.max(0, el.scrollLeft + deltaPx);
        drag.pendingScroll = nextScroll;
        applyTrimFromPointer({ drag, scrollLeft: nextScroll });
      }
      trimRafRef.current = requestAnimationFrame(tickTrimEdgeScroll);
    }

    /**
     * Starts the edge-scroll loop once a trim is past the click threshold.
     */
    function startTrimEdgeScroll() {
      if (trimRafRef.current) return;
      trimRafRef.current = requestAnimationFrame(tickTrimEdgeScroll);
    }

    /**
     * Drag or trim a clip while the pointer is down.
     */
    function handlePointerMove(event: PointerEvent) {
      if (trackReorderRef.current) return;
      const drag = clipDragRef.current;
      if (!drag) return;

      drag.lastClientX = event.clientX;
      const deltaX = event.clientX - drag.originX;
      if (!drag.moved && Math.abs(deltaX) < DRAG_THRESHOLD_PX) {
        return;
      }
      drag.moved = true;

      const wanted = Math.round(
        deltaX / Math.max(0.0001, pixelsPerFrameRef.current),
      );
      const threshold = snapThreshold({
        pixelsPerFrame: pixelsPerFrameRef.current,
      });
      const { fps: rate } = editRef.current;
      const startsAt = (start: number) =>
        `Starts ${formatTimecode({ frame: start, fps: rate })}`;

      if (drag.mode === "move-group") {
        const ids = selectedIdsRef.current;
        const snapped = snapEdges({
          start: Math.max(0, drag.originStart + wanted),
          duration: drag.originDuration,
          targets: snapTargets(ids),
          threshold,
        });
        const delta = snapped.start - drag.originStart;
        drag.previewDelta = groupMoveDelta({
          lanes: lanesRef.current.map((lane) => namedClips(lane.trackId)),
          sceneIds: ids,
          delta,
        });
        const held = drag.previewDelta !== delta;
        setGroupDelta(drag.previewDelta);
        setFeedback({
          x: event.clientX,
          y: laneTop(drag.sourceTrackId),
          title: `${ids.length} clips · ${startsAt(drag.originStart + drag.previewDelta)}`,
          detail: signedTimecode({ frames: drag.previewDelta, fps: rate }),
          reason:
            held || drag.originStart + wanted < 0
              ? "Held back by another clip or the start of the video."
              : null,
          guide: held ? null : snapped.line,
          ghost: null,
        });
        return;
      }

      if (drag.mode === "move") {
        const targetTrackId = trackIdFromClientY(event.clientY);
        drag.targetTrackId = targetTrackId;
        const snapped = snapEdges({
          start: Math.max(0, drag.originStart + wanted),
          duration: drag.originDuration,
          targets: snapTargets([drag.sceneId]),
          threshold,
        });
        drag.previewStart = snapped.start;
        const outcome = moveOutcome({
          sceneId: drag.sceneId,
          start: snapped.start,
          duration: drag.originDuration,
          others: namedClips(targetTrackId),
          origin:
            targetTrackId === drag.sourceTrackId ? drag.originStart : undefined,
        });
        onDropTargetTrackChangeRef.current?.(targetTrackId);
        setClipPreview({
          sceneId: drag.sceneId,
          trackId: targetTrackId,
          startFrame: drag.previewStart,
          durationInFrames: drag.originDuration,
        });
        setFeedback({
          x: event.clientX,
          y: laneTop(targetTrackId),
          title: startsAt(outcome.landing),
          detail: signedTimecode({
            frames: outcome.landing - drag.originStart,
            fps: rate,
          }),
          reason:
            drag.originStart + wanted < 0
              ? "This is the start of the video."
              : outcome.reason,
          guide: outcome.reason ? null : snapped.line,
          // Always outlined, so the drop spot is clear, most of all on another row.
          ghost: {
            trackId: targetTrackId,
            start: outcome.landing,
            duration: drag.originDuration,
          },
        });
        return;
      }

      const el = scrollRef.current;
      applyTrimFromPointer({
        drag,
        scrollLeft: el?.scrollLeft ?? 0,
      });
      startTrimEdgeScroll();
    }

    /**
     * Commit or cancel the active clip drag.
     */
    function finishPointer(event?: Event) {
      const drag = clipDragRef.current;
      if (
        event &&
        "pointerId" in event &&
        drag &&
        (event as PointerEvent).pointerId !== drag.pointerId
      ) {
        return;
      }

      if (trimRafRef.current) {
        cancelAnimationFrame(trimRafRef.current);
        trimRafRef.current = 0;
      }

      clipDragRef.current = null;
      onDropTargetTrackChangeRef.current?.(null);
      setClipPreview(null);
      setGroupDelta(null);
      setFeedback(null);

      if (!drag) return;

      if (!drag.moved) {
        onSelectSceneRef.current(drag.sceneId);
        return;
      }

      if (drag.mode === "move-group") {
        onMoveGroupRef.current?.({ delta: drag.previewDelta });
        return;
      }

      if (drag.mode === "move") {
        onMoveSceneRef.current?.({
          sceneId: drag.sceneId,
          targetTrackId: drag.targetTrackId,
          startFrame: drag.previewStart,
        });
        return;
      }

      onTrimSceneRef.current?.({
        sceneId: drag.sceneId,
        durationInFrames: drag.previewDuration,
      });
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", finishPointer);
    window.addEventListener("pointercancel", finishPointer);
    window.addEventListener("lostpointercapture", finishPointer);
    return () => {
      if (trimRafRef.current) {
        cancelAnimationFrame(trimRafRef.current);
        trimRafRef.current = 0;
      }
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", finishPointer);
      window.removeEventListener("pointercancel", finishPointer);
      window.removeEventListener("lostpointercapture", finishPointer);
    };
  }, [editable, trackIdFromClientY]);

  /**
   * Apply auto-scroll after the stack grows so the browser does not clamp it.
   */
  useLayoutEffect(() => {
    const drag = clipDragRef.current;
    const el = scrollRef.current;
    if (!drag || drag.mode !== "trim-end" || drag.pendingScroll == null || !el) {
      return;
    }

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const nextScroll = Math.min(maxScroll, drag.pendingScroll);
    drag.pendingScroll = null;
    if (Math.abs(nextScroll - el.scrollLeft) < 0.5) return;

    applyingFocusRef.current = true;
    el.scrollLeft = nextScroll;
    setScrollMetrics({
      scrollLeft: el.scrollLeft,
      clientWidth: el.clientWidth,
    });
    applyingFocusRef.current = false;
  }, [clipPreview, pixelsPerFrame]);

  useEffect(() => {
    if (!editable) return;

    /**
     * Live-preview track order from pointer travel against equal-height lanes.
     */
    function handlePointerMove(event: PointerEvent) {
      const drag = trackReorderRef.current;
      if (!drag) return;

      const deltaY = event.clientY - drag.originY;
      if (!drag.moved && Math.abs(deltaY) < DRAG_THRESHOLD_PX) {
        return;
      }
      drag.moved = true;

      const toIndex = targetIndexFromDelta({
        fromIndex: drag.fromIndex,
        deltaY,
        itemHeight: drag.laneHeight,
        count: drag.originOrder.length,
      });
      const nextOrder = moveIndex({
        items: drag.originOrder,
        fromIndex: drag.fromIndex,
        toIndex,
      });
      drag.previewOrder = nextOrder;
      setTrackOrderPreview(nextOrder);
    }

    /**
     * Commit the previewed track order, or select the track on a click.
     */
    function finishPointer() {
      const drag = trackReorderRef.current;
      trackReorderRef.current = null;
      setTrackOrderPreview(null);

      if (!drag) return;

      if (!drag.moved) {
        onSelectTrackRef.current(drag.trackId);
        return;
      }

      if (sameTrackOrder(drag.originOrder, drag.previewOrder)) return;
      onReorderTracksRef.current?.({
        trackIds: toFileOrderRef.current(drag.previewOrder),
      });
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", finishPointer);
    window.addEventListener("pointercancel", finishPointer);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", finishPointer);
      window.removeEventListener("pointercancel", finishPointer);
    };
  }, [editable]);

  // Editing can pause mid-drag when the file changes; drop the drag cleanly.
  useEffect(() => {
    if (editable) return;
    clipDragRef.current = null;
    trackReorderRef.current = null;
    onDropTargetTrackChangeRef.current?.(null);
    setClipPreview(null);
    setGroupDelta(null);
    setFeedback(null);
  }, [editable]);

  /**
   * Starts a clip move or trim interaction.
   */
  function beginClipDrag({
    event,
    clip,
    lane,
    mode,
  }: {
    event: ReactPointerEvent<HTMLElement>;
    clip: TimelineClip;
    lane: TimelineLane;
    mode: ClipDragMode;
  }) {
    if (!editable) return;
    if (event.button !== 0 || event.ctrlKey) return;
    if (trackReorderRef.current) return;
    if (
      isClipTooSmall({
        durationInFrames: clip.durationInFrames,
        pixelsPerFrame,
      })
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Capture can fail if this pointer is no longer active.
    }
    // Dragging one of several selected clips moves all of them.
    const grouped =
      mode === "move" &&
      selectedIds.length > 1 &&
      selectedIds.includes(clip.sceneId);
    clipDragRef.current = {
      mode: grouped ? "move-group" : mode,
      sceneId: clip.sceneId,
      sourceTrackId: lane.trackId,
      originX: event.clientX,
      originStart: clip.startFrame,
      originDuration: clip.durationInFrames,
      moved: false,
      previewStart: clip.startFrame,
      previewDuration: clip.durationInFrames,
      previewDelta: 0,
      targetTrackId: lane.trackId,
      lastClientX: event.clientX,
      pendingScroll: null,
      pointerId: event.pointerId,
    };
    setClipMenu(null);
  }

  /**
   * Starts a vertical track reorder from the left-edge grip.
   */
  function beginTrackReorder({
    event,
    trackId,
  }: {
    event: ReactPointerEvent<HTMLElement>;
    trackId: string;
  }) {
    if (!canReorderTracks) return;
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.focus();

    const originOrder = lanesRef.current.map((lane) => lane.trackId);
    const fromIndex = originOrder.indexOf(trackId);
    if (fromIndex < 0) return;

    const laneEl = laneRefs.current.get(trackId);
    const laneHeight = laneEl?.getBoundingClientRect().height || 32;

    trackReorderRef.current = {
      trackId,
      fromIndex,
      originY: event.clientY,
      originOrder,
      previewOrder: originOrder,
      laneHeight,
      moved: false,
    };
    onSelectTrack(trackId);
  }

  /**
   * Keyboard alternative to dragging: move the focused track one slot.
   */
  function handleReorderKey({
    event,
    trackId,
  }: {
    event: ReactKeyboardEvent<HTMLButtonElement>;
    trackId: string;
  }) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const originOrder = lanes.map((lane) => lane.trackId);
    const fromIndex = originOrder.indexOf(trackId);
    const toIndex = event.key === "ArrowUp" ? fromIndex - 1 : fromIndex + 1;
    const nextOrder = moveIndex({
      items: originOrder,
      fromIndex,
      toIndex,
    });
    if (sameTrackOrder(originOrder, nextOrder)) return;
    onSelectTrack(trackId);
    onReorderTracks?.({ trackIds: toFileOrderRef.current(nextOrder) });
  }

  /**
   * Applies a clamped zoom, optionally anchoring a frame under the cursor.
   */
  function applyZoom({
    nextPpf,
    startFrame,
    anchorFrame,
    anchorOffsetPx,
  }: {
    nextPpf: number;
    startFrame?: number;
    anchorFrame?: number;
    anchorOffsetPx?: number;
  }) {
    const el = scrollRef.current;
    if (!el) return;

    const clamped = clampPixelsPerFrame({
      pixelsPerFrame: nextPpf,
      trackWidth: el.clientWidth,
      durationInFrames,
      fps,
    });

    if (Math.abs(clamped - pixelsPerFrame) < 0.0005) return;

    applyingFocusRef.current = true;
    setPixelsPerFrame(clamped);

    requestAnimationFrame(() => {
      const scrollEl = scrollRef.current;
      if (!scrollEl) {
        applyingFocusRef.current = false;
        return;
      }
      const maxScroll = Math.max(
        0,
        timelineContentWidth({
          durationInFrames,
          pixelsPerFrame: clamped,
          trackWidth: scrollEl.clientWidth,
        }) - scrollEl.clientWidth,
      );
      let nextScroll = scrollEl.scrollLeft;
      if (anchorFrame != null && anchorOffsetPx != null) {
        nextScroll = anchorFrame * clamped - anchorOffsetPx;
      } else if (startFrame != null) {
        nextScroll = startFrame * clamped;
      }
      scrollEl.scrollLeft = Math.min(maxScroll, Math.max(0, nextScroll));
      setScrollMetrics({
        scrollLeft: scrollEl.scrollLeft,
        clientWidth: scrollEl.clientWidth,
      });
      applyingFocusRef.current = false;
    });
  }

  applyZoomRef.current = applyZoom;

  // Cmd/Ctrl+wheel or pinch zooms; unmodified vertical wheel scrolls lanes; horizontal wheel pans.
  useEffect(() => {
    const panelEl = panelRef.current;
    if (!panelEl) return;

    /**
     * Routes wheel gestures: modifier/pinch zoom, vertical scroll for overflow, or native pan.
     */
    function handleWheel(event: WheelEvent) {
      const scrollEl = scrollRef.current;
      const panel = panelRef.current;
      if (!scrollEl || !panel) return;

      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);
      const isPinch = event.ctrlKey || event.metaKey;
      const isVertical = absY >= absX && absY > 0;

      if (isPinch) {
        event.preventDefault();

        let deltaY = event.deltaY;
        if (event.deltaMode === 1) deltaY *= 16;
        if (event.deltaMode === 2) deltaY *= scrollEl.clientWidth;

        const factor = Math.exp(-deltaY * 0.0018);
        const rect = scrollEl.getBoundingClientRect();
        const offsetX = event.clientX - rect.left;
        const anchorFrame =
          (scrollEl.scrollLeft + offsetX) / Math.max(0.0001, pixelsPerFrame);

        applyZoomRef.current({
          nextPpf: scalePixelsPerFrame({
            pixelsPerFrame,
            factor,
            trackWidth: scrollEl.clientWidth,
            durationInFrames,
            fps,
          }),
          anchorFrame,
          anchorOffsetPx: offsetX,
        });
        return;
      }

      if (isVertical) {
        const maxScroll = panel.scrollHeight - panel.clientHeight;
        if (maxScroll <= 0) return;

        event.preventDefault();

        let deltaY = event.deltaY;
        if (event.deltaMode === 1) deltaY *= 16;
        if (event.deltaMode === 2) deltaY *= panel.clientHeight;

        panel.scrollTop = Math.min(
          maxScroll,
          Math.max(0, panel.scrollTop + deltaY),
        );
        return;
      }

      if (absX > 0) {
        event.preventDefault();

        let deltaX = event.deltaX;
        if (event.deltaMode === 1) deltaX *= 16;
        if (event.deltaMode === 2) deltaX *= scrollEl.clientWidth;

        const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
        scrollEl.scrollLeft = Math.min(
          maxScroll,
          Math.max(0, scrollEl.scrollLeft + deltaX),
        );
      }
    }

    panelEl.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      panelEl.removeEventListener("wheel", handleWheel);
    };
  }, [durationInFrames, fps, pixelsPerFrame]);

  /**
   * Pans without changing zoom.
   */
  function applyPan({ startFrame }: { startFrame: number }) {
    const el = scrollRef.current;
    if (!el) return;
    applyingFocusRef.current = true;
    const maxScroll = Math.max(
      0,
      timelineContentWidth({
        durationInFrames,
        pixelsPerFrame,
        trackWidth: el.clientWidth,
      }) - el.clientWidth,
    );
    el.scrollLeft = Math.min(maxScroll, Math.max(0, startFrame * pixelsPerFrame));
    setScrollMetrics({
      scrollLeft: el.scrollLeft,
      clientWidth: el.clientWidth,
    });
    applyingFocusRef.current = false;
  }

  /**
   * Routes focus-bar updates to pan-only or zoom paths.
   */
  function handleViewportChange(
    next: TimelineViewport,
    reason: TimelineFocusChangeReason,
  ) {
    if (reason === "pan") {
      applyPan({ startFrame: next.startFrame });
      return;
    }

    const visibleFrames = Math.max(1, next.endFrame - next.startFrame);
    const el = scrollRef.current;
    if (!el) return;
    applyZoom({
      nextPpf: ppfFromVisibleFrames({
        trackWidth: el.clientWidth,
        visibleFrames,
      }),
      startFrame: next.startFrame,
    });
  }

  /**
   * Zoom a step around the playhead (or the centre if it is off screen).
   */
  function zoomBy({ factor }: { factor: number }) {
    const el = scrollRef.current;
    if (!el) return;
    const playheadX = frame * pixelsPerFrame - el.scrollLeft;
    const offset =
      playheadX >= 0 && playheadX <= el.clientWidth
        ? playheadX
        : el.clientWidth / 2;
    applyZoom({
      nextPpf: scalePixelsPerFrame({
        pixelsPerFrame,
        factor,
        trackWidth: el.clientWidth,
        durationInFrames,
        fps,
      }),
      anchorFrame: (el.scrollLeft + offset) / Math.max(0.0001, pixelsPerFrame),
      anchorOffsetPx: offset,
    });
  }

  /**
   * Show the whole video.
   */
  function zoomToFit() {
    const el = scrollRef.current;
    if (!el) return;
    applyZoom({
      nextPpf: ppfFromVisibleFrames({
        trackWidth: el.clientWidth,
        visibleFrames: durationInFrames,
      }),
      startFrame: 0,
    });
  }

  const zoomKeysRef = useRef<(to: "in" | "out" | "fit") => void>(() => {});
  zoomKeysRef.current = (to) => {
    if (to === "fit") zoomToFit();
    else zoomBy({ factor: to === "in" ? 1.5 : 1 / 1.5 });
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (shortcutBlocked(event)) return;
      const shortcut = shortcutFor(event);
      if (shortcut?.type !== "zoom") return;
      event.preventDefault();
      zoomKeysRef.current(shortcut.to);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const rangeStart = range?.in ?? 0;
  const rangeEnd = Math.min(last, range?.out ?? last) + 1;

  const majorStep = majorRulerStepFrames({ pixelsPerFrame, fps });
  const ticks: number[] = [];
  for (let f = 0; f <= stackDurationInFrames; f += majorStep) {
    ticks.push(f);
  }
  const tickDecimals = decimalsForTickFrames({ frames: ticks, fps });

  const playheadLeft = frame * pixelsPerFrame;
  const reorderingTrackId =
    trackOrderPreview && trackReorderRef.current?.moved
      ? trackReorderRef.current.trackId
      : null;

  /**
   * Render a clip with optional trim handle and drag preview.
   */
  function renderClip({
    clip,
    lane,
  }: {
    clip: TimelineClip;
    lane: TimelineLane;
  }) {
    const isPreview =
      clipPreview?.sceneId === clip.sceneId &&
      clipPreview.trackId === lane.trackId;
    const isSelected = selectedIds.includes(clip.sceneId);
    // With ripple on, later clips move as the one before them is trimmed.
    let rippleShift = 0;
    if (
      rippleEnabled &&
      clipPreview &&
      clipDragRef.current?.mode === "trim-end" &&
      clipPreview.trackId === lane.trackId &&
      clip.startFrame > clipDragRef.current.originStart
    ) {
      rippleShift =
        clipPreview.durationInFrames - clipDragRef.current.originDuration;
    }
    const startFrame = isPreview
      ? clipPreview.startFrame
      : clip.startFrame +
        rippleShift +
        (isSelected && groupDelta != null ? groupDelta : 0);
    const duration = isPreview
      ? clipPreview.durationInFrames
      : clip.durationInFrames;
    const isDragging =
      (clipDragRef.current?.sceneId === clip.sceneId && isPreview) ||
      (isSelected && groupDelta != null);
    const audioClips = sceneAudio[clip.sceneId] ?? [];
    const hasAudio = audioClips.length > 0;
    const clipWidth = duration * pixelsPerFrame;
    const kind = clipKind({
      type: clip.type,
      source: componentSources[clip.component ?? ""],
      hasAudio,
    });
    const KindIcon = CLIP_KIND_ICONS[kind];
    // Only clips in or near view, and wide enough to keep a readable title.
    const clipLeft = startFrame * pixelsPerFrame;
    const hasThumbnail =
      thumbnails &&
      kind !== "audio" &&
      !soundIds.has(lane.trackId) &&
      clipWidth >= thumbnailWidth + MIN_CLIP_ICON_PX &&
      clipLeft < scrollMetrics.scrollLeft + 2 * trackWidth &&
      clipLeft + clipWidth > scrollMetrics.scrollLeft - trackWidth;
    const isTooSmall = isClipTooSmall({
      durationInFrames: duration,
      pixelsPerFrame,
    });
    const waveform =
      audioClips.length > 0 ? (
        <span
          className={`sb-clip-wave${hasThumbnail ? " is-over-picture" : ""}`}
          aria-hidden
        >
          <ClipWaveform
            clips={audioClips}
            width={clipWidth}
            durationInFrames={duration}
            fps={fps}
          />
        </span>
      ) : null;

    return (
      <div
        key={clip.key}
        className={`sb-clip-wrap${isSelected ? " is-current" : ""}${isDragging ? " is-dragging" : ""}${isTooSmall ? " is-too-small" : ""}${hasThumbnail ? " has-thumb" : ""}${highlightIds?.has(clip.sceneId) ? " is-changed" : ""} is-${kind}`}
        style={
          {
            left: startFrame * pixelsPerFrame,
            width: clipWidth,
            "--sb-thumb": `${thumbnailWidth}px`,
          } as CSSProperties
        }
        onContextMenu={(event) => {
          if (!editable) return;
          event.preventDefault();
          event.stopPropagation();
          if (!isSelected) onSelectScene(clip.sceneId);
          setClipMenu({
            sceneId: clip.sceneId,
            x: event.clientX,
            y: event.clientY,
          });
        }}
      >
        <button
          type="button"
          className="sb-clip"
          title={isTooSmall ? `${clip.title} · zoom in to edit` : undefined}
          aria-pressed={isSelected}
          aria-label={`${clip.title} · ${CLIP_KIND_LABELS[kind]} · ${duration}f${
            clip.type === "scene" ? " · double-click to edit tracks" : ""
          }`}
          onPointerMove={(event) => {
            if (!renderHoverPreview || playing || event.buttons !== 0) return;
            const rect = event.currentTarget.getBoundingClientRect();
            const next = {
              clipId: clip.sceneId,
              frame: Math.max(
                0,
                Math.min(
                  duration - 1,
                  Math.floor((event.clientX - rect.left) / pixelsPerFrame),
                ),
              ),
              x: event.clientX,
              y: rect.top,
            };
            window.clearTimeout(hoverTimerRef.current);
            if (hover?.clipId === next.clipId) {
              setHover(next);
              return;
            }
            hoverTimerRef.current = window.setTimeout(
              () => setHover(next),
              HOVER_PREVIEW_DELAY_MS,
            );
          }}
          onPointerLeave={clearHover}
          onPointerDown={(event) => {
            clearHover();
            if (isTooSmall) return;
            const adding =
              event.shiftKey ||
              event.metaKey ||
              (event.ctrlKey && !/Mac/.test(navigator.platform));
            if (adding && editable && event.button === 0) {
              event.preventDefault();
              event.stopPropagation();
              onToggleScene?.(clip.sceneId);
              return;
            }
            if (!editable) {
              onSelectScene(clip.sceneId);
              return;
            }
            const rect = event.currentTarget.getBoundingClientRect();
            const nearEnd =
              event.clientX > rect.right - TRIM_HANDLE_PX && editable;
            beginClipDrag({
              event,
              clip,
              lane,
              mode: nearEnd ? "trim-end" : "move",
            });
          }}
          onDoubleClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setClipMenu(null);
            onIsolateScene(clip.sceneId);
          }}
        >
          {/* Waveform sits behind the title so the clip still reads as a scene */}
          {audioClips.length > 0 && !hasThumbnail ? waveform : null}
          {clipWidth >= MIN_CLIP_ICON_PX ? (
            <KindIcon className="sb-clip-icon" size={12} aria-hidden />
          ) : null}
          <span className="sb-clip-title">{clip.title}</span>
        </button>
        {hasThumbnail ? renderThumbnail?.(clip.sceneId) : null}
        {/* With a picture, the sound is drawn over it, as on sound clips. */}
        {audioClips.length > 0 && hasThumbnail ? waveform : null}
        {editable && !isTooSmall ? (
          <div
            className="sb-clip-trim-handle"
            aria-hidden
            onPointerDown={(event) => {
              beginClipDrag({ event, clip, lane, mode: "trim-end" });
            }}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className={`sb-dock${labelResizing ? " is-resizing-labels" : ""}`}>
      {/* Transport: history and snap, playback, timeline zoom */}
      <div className="sb-transport">
        <div className="sb-transport-start">
          {canGoBack ? (
            <button
              type="button"
              className="sb-icon-btn"
              aria-label={
                isolated
                  ? "Back to timeline"
                  : "Step out of scene"
              }
              title={breadcrumb ?? undefined}
              onClick={onBack}
            >
              <ArrowLeft size={16} />
            </button>
          ) : null}
          {breadcrumb && !isolated ? (
            <span className="sb-focus-crumb" title={breadcrumb}>
              {breadcrumb}
            </span>
          ) : null}
          {editable ? (
            <div className="sb-transport-actions">
              <button
                type="button"
                className="sb-icon-btn"
                aria-label="Undo"
                title={`Undo (${undoHint})`}
                disabled={!canUndo}
                onClick={() => onUndo?.()}
              >
                <Undo2 size={16} />
              </button>
              <button
                type="button"
                className="sb-icon-btn"
                aria-label="Redo"
                title={`Redo (${redoHint})`}
                disabled={!canRedo}
                onClick={() => onRedo?.()}
              >
                <Redo2 size={16} />
              </button>
            </div>
          ) : null}
          {editable ? (
            <button
              type="button"
              className="sb-icon-btn"
              aria-pressed={snapEnabled}
              aria-label={snapEnabled ? "Disable snapping" : "Enable snapping"}
              title={snapEnabled ? "Snapping on" : "Snapping off"}
              onClick={() => onSnapEnabledChange?.({ enabled: !snapEnabled })}
            >
              <Magnet size={16} />
            </button>
          ) : null}
          {editable ? (
            <button
              type="button"
              className="sb-icon-btn"
              aria-pressed={rippleEnabled}
              aria-label="Ripple editing"
              title={`Ripple ${rippleEnabled ? "on: later clips move with your edits" : "off: edits leave other clips where they are"} (R)`}
              onClick={() =>
                onRippleEnabledChange?.({ enabled: !rippleEnabled })
              }
            >
              <ArrowRightToLine size={16} />
            </button>
          ) : null}
          {range ? (
            <button
              type="button"
              className="sb-range-chip"
              aria-label="Clear loop range"
              title="Clear loop range (Alt X)"
              onClick={() => onClearRange?.()}
            >
              <span className="sb-mono">
                {formatTimecode({ frame: rangeStart, fps })}–
                {formatTimecode({ frame: rangeEnd - 1, fps })}
              </span>
              <X size={12} aria-hidden />
            </button>
          ) : null}
        </div>

        <div className="sb-transport-center">
          <button
            type="button"
            className="sb-icon-btn"
            aria-label="Go to start"
            onClick={() => {
              onPlayingChange(false);
              onFrameChange(0);
            }}
          >
            <SkipBack size={16} />
          </button>
          <button
            type="button"
            className="sb-icon-btn sb-play-btn"
            aria-pressed={playing}
            aria-label={playing ? "Pause" : "Play"}
            onClick={() => onPlayingChange(!playing)}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button
            type="button"
            className="sb-icon-btn"
            aria-pressed={loop}
            aria-label="Loop playback"
            title={loop ? "Loop on" : "Loop off"}
            onClick={() => onLoopChange?.(!loop)}
          >
            <Repeat size={16} />
          </button>
          <button
            type="button"
            className="sb-icon-btn"
            aria-pressed={muted}
            aria-label={muted ? "Unmute" : "Mute"}
            onClick={() => onMutedChange(!muted)}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <span className="sb-mono">
            {formatTimecode({ frame, fps })} / {formatTimecode({ frame: last, fps })}
          </span>
          <span className="sb-mono">f{frame}</span>
          {playing && rate !== 1 ? (
            <span className="sb-mono sb-rate">{rate}×</span>
          ) : null}
        </div>

        <div className="sb-transport-end">
          <button
            type="button"
            className="sb-icon-btn"
            aria-pressed={thumbnails}
            aria-label="Clip thumbnails"
            title={thumbnails ? "Thumbnails on" : "Thumbnails off"}
            onClick={() => onThumbnailsChange?.(!thumbnails)}
          >
            <ImageIcon size={16} />
          </button>
          <button
            type="button"
            className="sb-icon-btn"
            aria-label="Zoom timeline out"
            title="Zoom out"
            onClick={() => zoomBy({ factor: 1 / 1.5 })}
          >
            <ZoomOut size={16} />
          </button>
          <button
            type="button"
            className="sb-icon-btn"
            aria-label="Zoom timeline in"
            title="Zoom in (or pinch)"
            onClick={() => zoomBy({ factor: 1.5 })}
          >
            <ZoomIn size={16} />
          </button>
          <button
            type="button"
            className="sb-icon-btn"
            aria-label="Fit whole video"
            title="Fit whole video (Shift Z)"
            onClick={zoomToFit}
          >
            <Maximize2 size={16} />
          </button>
          <button
            type="button"
            className="sb-icon-btn"
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
            onClick={() => onShowShortcuts?.()}
          >
            <Keyboard size={16} />
          </button>
        </div>
      </div>

      {/* Ruler + lanes (scroll vertically when dock is short) */}
      <div className="sb-timeline-body">
        <div ref={panelRef} className="sb-timeline-panel">
          {/* Time ticks stay pinned while tracks scroll underneath */}
          <div className="sb-timeline-header">
            <div
              className="sb-timeline-label-gutter"
              style={{ width: labelWidth, height: RULER_HEIGHT }}
            >
              {editable ? (
                <button
                  type="button"
                  className="sb-add-track"
                  aria-label="Add track"
                  title="Add a track in front"
                  onClick={() => onAddTrack?.()}
                >
                  <Plus size={12} aria-hidden />
                  Track
                </button>
              ) : null}
              {editable ? (
                <button
                  type="button"
                  className="sb-add-track"
                  aria-label="Add clip"
                  title="Add a clip from a component at the playhead"
                  onClick={() => onAddClip?.()}
                >
                  <Plus size={12} aria-hidden />
                  Clip
                </button>
              ) : null}
            </div>
            <div className="sb-ruler-viewport">
              <div
                ref={rulerRef}
                className="sb-ruler"
                style={{
                  height: RULER_HEIGHT,
                  width: contentWidth,
                  transform: `translateX(${-scrollMetrics.scrollLeft}px)`,
                }}
                onMouseDown={seekFromEvent}
                role="slider"
                aria-label="Timeline"
                aria-valuemin={0}
                aria-valuemax={last}
                aria-valuenow={frame}
                tabIndex={0}
              >
                {range ? (
                  <div
                    className="sb-range"
                    style={{
                      left: rangeStart * pixelsPerFrame,
                      width: (rangeEnd - rangeStart) * pixelsPerFrame,
                    }}
                  />
                ) : null}
                {ticks.map((tick, index) => (
                  <div
                    key={tick}
                    className={`sb-ruler-tick${rulerTickEdgeClass({
                      index,
                      count: ticks.length,
                    })}`}
                    style={{ left: tick * pixelsPerFrame }}
                  >
                    <span>
                      {formatFlooredTimecode({
                        frame: tick,
                        fps,
                        decimals: tickDecimals,
                      })}
                    </span>
                  </div>
                ))}
                {/* Diamond sits on the ruler/lane boundary */}
                <div
                  className="sb-playhead-diamond"
                  style={{ left: playheadLeft, top: RULER_HEIGHT }}
                  onMouseDown={seekFromEvent}
                />
              </div>
            </div>
          </div>

          <div
            className={`sb-timeline${reorderingTrackId ? " is-reordering-tracks" : ""}${labelResizing ? " is-resizing-labels" : ""}`}
          >
            {/* Track titles sit left of the scrollport; grip only when reorderable */}
            <div className="sb-timeline-labels" style={{ width: labelWidth }}>
              {displayLanes.map((lane) => {
                const isCurrent = selectedTrackId === lane.trackId;
                const isDropTarget = dropTargetTrackId === lane.trackId;
                const isReordering = reorderingTrackId === lane.trackId;
                const rowClass = `${thumbnails ? "has-thumbs " : ""}sb-timeline-label-row${canReorderTracks ? " has-reorder" : ""}${soundIds.has(lane.trackId) ? " is-sound" : ""}${isCurrent ? " is-current" : ""}${isDropTarget ? " is-drop-target" : ""}${isReordering ? " is-reordering" : ""}`;

                return (
                  <div key={lane.trackId} className={rowClass}>
                    {canReorderTracks ? (
                      <button
                        type="button"
                        className="sb-timeline-reorder-handle"
                        aria-label={`Reorder ${lane.title}`}
                        aria-grabbed={isReordering}
                        title="Drag to reorder"
                        onPointerDown={(event) => {
                          beginTrackReorder({ event, trackId: lane.trackId });
                        }}
                        onKeyDown={(event) => {
                          handleReorderKey({ event, trackId: lane.trackId });
                        }}
                      >
                        <GripVertical size={14} aria-hidden />
                      </button>
                    ) : null}
                    {isolated ? (
                      <div
                        className="sb-timeline-label"
                        title={lane.description}
                      >
                        {lane.title}
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="sb-timeline-label"
                        title={lane.description}
                        onClick={() => onSelectTrack(lane.trackId)}
                      >
                        {lane.title}
                      </button>
                    )}
                  </div>
                );
              })}
              {/* Drag the column edge to show more or less of the track names */}
              <button
                type="button"
                className="sb-timeline-label-resize-handle"
                aria-orientation="vertical"
                aria-label="Resize track names"
                aria-valuemin={labelColumnMinWidth({ canReorderTracks })}
                aria-valuemax={LABEL_COLUMN_MAX_WIDTH}
                aria-valuenow={labelWidth}
                title="Drag to resize track names"
                onPointerDown={(event) => {
                  beginLabelColumnResize({ event });
                }}
                onPointerMove={(event) => {
                  handleLabelResizeMove({ event });
                }}
                onPointerUp={(event) => {
                  finishLabelColumnResize({ event });
                }}
                onPointerCancel={(event) => {
                  finishLabelColumnResize({ event });
                }}
                onKeyDown={(event) => {
                  handleLabelResizeKey({ event });
                }}
                onDoubleClick={(event) => {
                  event.preventDefault();
                  resetLabelColumnWidth();
                }}
              />
            </div>

            {/* Scrollport: native scrollbar hidden; trailing gutter keeps the last trim handle grabbable */}
            <div ref={scrollRef} className="sb-timeline-scroll">
              <div
                className="sb-timeline-stack"
                style={{ width: contentWidth }}
              >
                {displayLanes.map((lane) => (
                  <div
                    key={lane.trackId}
                    ref={(node) => {
                      if (node) laneRefs.current.set(lane.trackId, node);
                      else laneRefs.current.delete(lane.trackId);
                    }}
                    className={`sb-lane${thumbnails ? " has-thumbs" : ""}${soundIds.has(lane.trackId) ? " is-sound" : ""}${dropTargetTrackId === lane.trackId ? " is-drop-target" : ""}${reorderingTrackId === lane.trackId ? " is-reordering" : ""}`}
                    data-track-id={lane.trackId}
                  >
                    {lane.clips.map((clip) => renderClip({ clip, lane }))}
                    {feedback?.ghost?.trackId === lane.trackId ? (
                      <div
                        className="sb-ghost"
                        style={{
                          left: feedback.ghost.start * pixelsPerFrame,
                          width: feedback.ghost.duration * pixelsPerFrame,
                        }}
                      />
                    ) : null}
                  </div>
                ))}

                {feedback?.guide != null ? (
                  <div
                    className="sb-snap-guide"
                    style={{ left: feedback.guide * pixelsPerFrame }}
                  />
                ) : null}

                {/* Playhead stem through lanes; diamond lives on the pinned ruler */}
                <div className="sb-playhead" style={{ left: playheadLeft }}>
                  <div className="sb-playhead-stem" />
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Focus bar: full-width pan/zoom overview pinned to the dock bottom */}
        <div className="sb-timeline-focus">
          <TimelineFocusBar
            durationInFrames={scrollableDuration}
            viewport={viewport}
            overviewClips={overviewClips}
            minVisibleFrames={focusMinVisible}
            onViewportChange={handleViewportChange}
          />
        </div>
      </div>
      {feedback ? <DragReadout feedback={feedback} /> : null}
      {hover && !playing && !clipPreview
        ? renderHoverPreview?.(hover)
        : null}
      {editable && clipMenu ? (
        <ClipContextMenu
          x={clipMenu.x}
          y={clipMenu.y}
          canDelete={canDeleteClip}
          count={menuIds.length}
          onDuplicate={() => {
            onDuplicateScenes?.({ sceneIds: menuIds });
            setClipMenu(null);
          }}
          onLoop={() => {
            onLoopClips?.(menuIds);
            setClipMenu(null);
          }}
          onDelete={({ ripple }) => {
            if (!canDeleteClip) return;
            onDeleteScenes?.({ sceneIds: menuIds, ripple });
            setClipMenu(null);
          }}
          onClose={() => setClipMenu(null)}
        />
      ) : null}
    </div>
  );
}

/**
 * Whether two track-id lists are in the same order.
 */
function sameTrackOrder(left: string[], right: string[]): boolean {
  return (
    left.length === right.length && left.every((id, index) => id === right[index])
  );
}

/**
 * Edge class so first/last ruler labels sit against the timeline bounds.
 * Middle ticks stay centred on their time point.
 */
function rulerTickEdgeClass({
  index,
  count,
}: {
  index: number;
  count: number;
}): string {
  if (index === 0) return " is-start";
  if (index === count - 1) return " is-end";
  return "";
}

/**
 * Whether a clip is too narrow at the current zoom to move, trim, or select.
 */
function isClipTooSmall({
  durationInFrames,
  pixelsPerFrame,
}: {
  durationInFrames: number;
  pixelsPerFrame: number;
}): boolean {
  return durationInFrames * pixelsPerFrame < MIN_CLIP_INTERACT_PX;
}
