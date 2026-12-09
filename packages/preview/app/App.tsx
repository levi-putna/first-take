import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import {
  SceneProvider,
  Sequence,
  StoryboardProvider,
  type VideoConfig,
} from "@levi-putna/storyboard-core";
import {
  isComponentClip,
  isSceneClip,
  listAllClips,
  mergeClipProps,
  totalDurationInFrames,
  type Clip,
  type ComponentClip,
  type Format,
  type SceneClip,
  type VideoManifest,
} from "@levi-putna/storyboard-schema";
import { CompositionFromManifest } from "@levi-putna/storyboard-transitions";
import { ClipErrorBoundary, guardComponents } from "./ClipErrorBoundary";
import { ClipHoverPreview } from "./ClipHoverPreview";
import { fileOrder, screenOrder, soundTrackIds } from "./trackOrder";
import { classifyExternalChange } from "./externalChange";
import { useServerConnected, type Project } from "./projectStore";
import { StudioNotices } from "./StudioNotices";
import { DetailsSidebar } from "./DetailsSidebar";
import {
  PreviewToolbar,
  SafeAreaGuides,
  type PreviewZoom,
} from "./PreviewToolbar";
import { FormatSwitcher } from "./FormatSwitcher";
import { ProjectSwitcher } from "./ProjectSwitcher";
import { Timeline } from "./Timeline";
import { timelineZoomMemoryKey } from "./focusPath";
import { useSceneAudio } from "./useSceneAudio";
import { useComponentSources } from "./useComponentSources";
import {
  clampDockHeight,
  clampSidebarWidth,
  fitDockHeight,
  DOCK_HEIGHT_STORAGE_KEY,
  DOCK_MAX_HEIGHT,
  DOCK_MIN_HEIGHT,
  persistAutoSaveEnabled,
  persistSnapEnabled,
  readStoredAutoSaveEnabled,
  readStoredDockHeight,
  readStoredSidebarWidth,
  readStoredSnapEnabled,
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_WIDTH_STORAGE_KEY,
} from "./dockLayout";
import {
  addTrack,
  applyScenePropOverrides,
  clipTreeIds,
  deleteScene,
  diffScenePropOverrides,
  duplicateScene,
  findClipById,
  findSceneLocation,
  moveScene,
  reorderTracks,
  studioManifestEqual,
  timelineStructureEqual,
  tracksAtFocus,
  trimSceneEnd,
  updateScene,
  updateTrack,
  validFocusStack,
  withFocusedTracks,
} from "./timelineEdit";
import {
  clipBySceneId,
  timelineLanes,
  type TimelineLane,
} from "./timelineModel";
import { studioSnapshotEqual, useEditHistory } from "./editHistory";
import logoSmallUrl from "./img/logo-small.svg?url";

const isEmbed =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).has("embed");

/** Wait for typing/coalesced edits to settle before writing video.json. */
const AUTO_SAVE_MS = 500;

/**
 * Parse JSON from a studio API response. Unknown POST routes come back as an
 * empty 404, which throws if we call `response.json()` directly.
 */
async function readStudioJson({
  response,
  fallback,
}: {
  response: Response;
  fallback: string;
}): Promise<{
  ok?: boolean;
  errors?: string[];
  revision?: string;
  conflict?: boolean;
}> {
  const text = await response.text();
  if (!text.trim()) {
    throw new Error(fallback);
  }
  try {
    return JSON.parse(text) as {
      ok?: boolean;
      errors?: string[];
      revision?: string;
      conflict?: boolean;
    };
  } catch {
    throw new Error(fallback);
  }
}

/**
 * Whether a key press belongs to an open dialog.
 */
function isInDialog(event: KeyboardEvent): boolean {
  return (event.target as HTMLElement | null)?.closest?.("dialog") != null;
}

/**
 * Preview studio: composition stage, details sidebar, and multi-lane timeline.
 * With `?embed=1`, hides chrome and accepts host frame control (First Take).
 */
export function App({ project }: { project: Project }) {
  const { manifest } = project;
  const connected = useServerConnected();
  const components = useMemo(
    () =>
      guardComponents({
        components: project.components,
        componentErrors: project.componentErrors,
      }),
    [project.components, project.componentErrors],
  );
  const [formatId, setFormatId] = useState(manifest.formats[0].id);
  const format =
    manifest.formats.find((entry) => entry.id === formatId) ?? manifest.formats[0];
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(readStoredSnapEnabled);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(
    readStoredAutoSaveEnabled,
  );
  const lastTs = useRef<number | null>(null);
  const accum = useRef(0);
  const hostDriven = useRef(isEmbed);
  const shellRef = useRef<HTMLDivElement>(null);
  const wellRef = useRef<HTMLDivElement>(null);
  const [well, setWell] = useState({ w: 900, h: 500 });
  /** Set once the user drags the timeline; otherwise it fits the tracks. */
  const [userDockHeight, setUserDockHeight] = useState<number | null>(() =>
    readStoredDockHeight({ shellHeight: window.innerHeight }),
  );
  const [shellHeight, setShellHeight] = useState(window.innerHeight);
  const [dockResizing, setDockResizing] = useState(false);
  const dockResizeStart = useRef({ y: 0, height: 0 });
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT_WIDTH);
  const [sidebarResizing, setSidebarResizing] = useState(false);
  const sidebarResizeStart = useRef({ x: 0, width: SIDEBAR_DEFAULT_WIDTH });
  const {
    present: studioPresent,
    canUndo,
    canRedo,
    commit: commitStudio,
    undo: undoStudio,
    redo: redoStudio,
    reset: resetStudio,
    replacePresent: replaceStudioPresent,
  } = useEditHistory({
    initialSnapshot: {
      workingManifest: manifest,
      propOverrides: {},
    },
  });
  const workingManifest = studioPresent.workingManifest;
  const propOverrides = studioPresent.propOverrides;
  const studioPresentRef = useRef(studioPresent);
  studioPresentRef.current = studioPresent;
  const [savedBaseline, setSavedBaseline] = useState(manifest);
  const savedBaselineRef = useRef(savedBaseline);
  savedBaselineRef.current = savedBaseline;

  useEffect(() => {
    const title = workingManifest.title?.trim();
    document.title = title ? `First Take — ${title}` : "First Take";
  }, [workingManifest.title]);

  const [dropTargetTrackId, setDropTargetTrackId] = useState<string | null>(
    null,
  );

  const compositionDuration = totalDurationInFrames(workingManifest);
  const [requestedFocus, setFocusStack] = useState<string[]>([]);
  const focusStack = useMemo(
    () =>
      validFocusStack({
        manifest: workingManifest,
        focusStack: requestedFocus,
      }),
    [workingManifest, requestedFocus],
  );
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [isolatedSceneId, setIsolatedSceneId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loop, setLoop] = useState(false);
  const loopRef = useRef(loop);
  loopRef.current = loop;
  const [zoom, setZoom] = useState<PreviewZoom>("fit");
  const [guides, setGuides] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const autoSaveTimerRef = useRef<number | null>(null);
  const [flushSave, setFlushSave] = useState(false);
  const [conflict, setConflict] = useState(false);
  const conflictRef = useRef(conflict);
  conflictRef.current = conflict;
  const projectRef = useRef(project);
  projectRef.current = project;
  const savingRef = useRef(false);
  /** Revision of video.json that savedBaseline came from. */
  const baseRevisionRef = useRef(project.revision);
  const seenRevisionRef = useRef(project.revision);
  /** Revisions this tab wrote, so their echo is not treated as an outside edit. */
  const ownRevisionsRef = useRef(new Set<string>());

  const focusedTracks = useMemo(
    () => tracksAtFocus({ manifest: workingManifest, focusStack }),
    [workingManifest, focusStack],
  );
  const componentSources = useComponentSources({
    components: project.components,
  });
  const focusedManifest = useMemo(
    (): VideoManifest => ({
      ...workingManifest,
      tracks: focusedTracks,
    }),
    [workingManifest, focusedTracks],
  );
  const mergedWorking = useMemo(
    () =>
      applyScenePropOverrides({
        manifest: workingManifest,
        overrides: propOverrides,
      }),
    [workingManifest, propOverrides],
  );
  const focusAncestors = useMemo((): SceneClip[] => {
    const ancestors: SceneClip[] = [];
    for (const clipId of focusStack) {
      const clip = findClipById({ manifest: mergedWorking, clipId });
      if (clip && isSceneClip(clip)) ancestors.push(clip);
    }
    return ancestors;
  }, [mergedWorking, focusStack]);
  const focusTitles = useMemo(
    () => focusAncestors.map((clip) => clip.title),
    [focusAncestors],
  );
  const focusedSceneDuration = useMemo(() => {
    if (focusStack.length === 0) return compositionDuration;
    const leaf = focusAncestors[focusAncestors.length - 1];
    return leaf?.durationInFrames ?? compositionDuration;
  }, [focusStack.length, focusAncestors, compositionDuration]);

  const focusedLanes = useMemo(
    () => timelineLanes({ manifest: focusedManifest }),
    [focusedManifest],
  );
  const soundIds = useMemo(
    () =>
      soundTrackIds({
        lanes: focusedLanes,
        sources: componentSources,
      }),
    [focusedLanes, componentSources],
  );
  /** Visual layers as listed on the timeline, front first. */
  const layerIds = screenOrder({
    fileIds: focusedLanes.map((lane) => lane.trackId),
    soundIds,
  }).filter((id) => !soundIds.has(id));
  const studioDirty = useMemo(
    () => !studioManifestEqual({ left: savedBaseline, right: mergedWorking }),
    [savedBaseline, mergedWorking],
  );

  /**
   * Show the file on disk, discarding the working copy and its undo history
   * (undoing past an outside edit would silently revert it).
   */
  function loadDiskVersion() {
    resetStudio({
      snapshot: { workingManifest: manifest, propOverrides: {} },
    });
    setSavedBaseline(manifest);
    baseRevisionRef.current = project.revision;
    setConflict(false);
    setSaveError(null);
  }

  // video.json changed on disk. Wait for any save in flight before judging it.
  useEffect(() => {
    if (saving || seenRevisionRef.current === project.revision) return;
    seenRevisionRef.current = project.revision;
    if (ownRevisionsRef.current.delete(project.revision)) return;
    if (project.errors.length > 0) return;

    const present = studioPresentRef.current;
    const change = classifyExternalChange({
      saved: savedBaselineRef.current,
      working: applyScenePropOverrides({
        manifest: present.workingManifest,
        overrides: present.propOverrides,
      }),
      disk: manifest,
    });

    if (change === "conflict") {
      setConflict(true);
      return;
    }
    if (change === "reload") {
      loadDiskVersion();
      return;
    }
    // Keep undo history; only move the baseline forward.
    replaceStudioPresent({
      snapshot:
        change === "matches"
          ? { workingManifest: manifest, propOverrides: {} }
          : {
              ...present,
              workingManifest: {
                ...present.workingManifest,
                formats: manifest.formats,
              },
            },
    });
    setSavedBaseline(manifest);
    baseRevisionRef.current = project.revision;
    setConflict(false);
  }, [project.revision, saving]);

  // A selected or isolated clip can disappear through undo or an outside edit.
  useEffect(() => {
    const exists = (clipId: string) =>
      findClipById({ manifest: workingManifest, clipId }) != null;
    if (isolatedSceneId && !exists(isolatedSceneId)) setIsolatedSceneId(null);
    if (selectedSceneId && !exists(selectedSceneId)) setSelectedSceneId(null);
  }, [workingManifest, isolatedSceneId, selectedSceneId]);

  // Warn before closing when edits cannot reach the file by themselves.
  useEffect(() => {
    const atRisk =
      studioDirty &&
      (!autoSaveEnabled || conflict || !connected || project.errors.length > 0);
    if (isEmbed || !atRisk) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [studioDirty, autoSaveEnabled, conflict, connected, project.errors]);

  const isolatedClipRaw = isolatedSceneId
    ? findClipById({ manifest: workingManifest, clipId: isolatedSceneId })
    : null;
  const isolatedComponent: ComponentClip | undefined =
    isolatedClipRaw && isComponentClip(isolatedClipRaw)
      ? isolatedClipRaw
      : undefined;
  const isolatedTimelineClip = isolatedSceneId
    ? clipBySceneId({ lanes: focusedLanes, sceneId: isolatedSceneId })
    : undefined;
  const isolatedMergedProps = isolatedComponent
    ? mergeClipProps({
        ancestors: focusAncestors,
        clip: isolatedComponent,
        override: propOverrides[isolatedComponent.id],
      })
    : {};

  const sceneAudio = useSceneAudio({
    manifest: workingManifest,
    lanes: focusedLanes,
    isolated: Boolean(isolatedSceneId),
  });

  const duration = isolatedComponent
    ? isolatedComponent.durationInFrames
    : focusedSceneDuration;

  // Keep the playhead inside the active duration after stepping in/out.
  useEffect(() => {
    setFrame((current) => Math.max(0, Math.min(current, Math.max(0, duration - 1))));
  }, [duration]);

  const lanes: TimelineLane[] = isolatedComponent
    ? [
        {
          trackId: "focus",
          title: isolatedComponent.title,
          clips: [
            {
              key: isolatedComponent.id,
              sceneId: isolatedComponent.id,
              title: isolatedComponent.title,
              type: "component",
              startFrame: 0,
              durationInFrames: isolatedComponent.durationInFrames,
            },
          ],
        },
      ]
    : focusedLanes;

  const config: VideoConfig = useMemo(
    () => ({
      id: `${manifest.slug}-${format.id}`,
      fps: manifest.fps,
      width: format.width,
      height: format.height,
      durationInFrames: duration,
    }),
    [format, duration, workingManifest.fps, workingManifest.slug],
  );

  /**
   * Clear scene and track selection to show video details.
   */
  function clearSelection() {
    setSelectedSceneId(null);
    setSelectedTrackId(null);
  }

  /**
   * Step back: leave isolate, then pop the focus stack, then clear selection.
   */
  function goBack() {
    if (isolatedSceneId) {
      backToTimeline();
      return;
    }
    if (focusStack.length > 0) {
      const poppedId = focusStack[focusStack.length - 1];
      const parentStack = focusStack.slice(0, -1);
      const parentLanes = timelineLanes({
        manifest: {
          ...workingManifest,
          tracks: tracksAtFocus({
            manifest: workingManifest,
            focusStack: parentStack,
          }),
        },
      });
      const clip = clipBySceneId({ lanes: parentLanes, sceneId: poppedId });
      setFocusStack(parentStack);
      setPlaying(false);
      setFrame(clip?.startFrame ?? 0);
      clearSelection();
      return;
    }
    clearSelection();
  }

  /**
   * Select a clip from the timeline. Seeks if the playhead is outside the clip.
   */
  function selectScene({ sceneId }: { sceneId: string }) {
    setSelectedSceneId(sceneId);
    setSelectedTrackId(null);
    setPlaying(false);
    if (isolatedSceneId) {
      setIsolatedSceneId(sceneId);
      setFrame(0);
      return;
    }
    const clip = clipBySceneId({ lanes: focusedLanes, sceneId });
    if (!clip) return;
    if (
      frame < clip.startFrame ||
      frame >= clip.startFrame + clip.durationInFrames
    ) {
      setFrame(clip.startFrame);
    }
  }

  /**
   * Select a track from the timeline lane label.
   */
  function selectTrack({ trackId }: { trackId: string }) {
    setSelectedTrackId(trackId);
    setSelectedSceneId(null);
    setPlaying(false);
  }

  /**
   * Double-click a clip: step into a scene, or isolate a component leaf.
   */
  function activateClip({ clipId }: { clipId: string }) {
    const clip =
      findClipById({ manifest: focusedManifest, clipId }) ??
      findClipById({ manifest: workingManifest, clipId });
    if (!clip) return;

    if (isSceneClip(clip)) {
      setFocusStack((stack) => [...stack, clip.id]);
      setIsolatedSceneId(null);
      setSelectedSceneId(null);
      setSelectedTrackId(null);
      setPlaying(false);
      setFrame(0);
      return;
    }

    if (isComponentClip(clip)) {
      isolateScene({ sceneId: clip.id });
    }
  }

  /**
   * Isolate a component clip on a local clock (double-click).
   */
  function isolateScene({ sceneId }: { sceneId: string }) {
    const clip = findClipById({ manifest: workingManifest, clipId: sceneId });
    if (!clip || !isComponentClip(clip)) return;
    setSelectedSceneId(sceneId);
    setSelectedTrackId(null);
    setIsolatedSceneId(sceneId);
    setPlaying(false);
    setFrame(0);
  }

  /**
   * Leave isolate mode and restore the focused-timeline playhead.
   */
  function backToTimeline() {
    const clip = isolatedTimelineClip;
    setIsolatedSceneId(null);
    setPlaying(false);
    setFrame(clip?.startFrame ?? 0);
  }

  /**
   * Commit a new working manifest while keeping prop overrides.
   */
  function commitManifest({
    updater,
  }: {
    updater: (current: VideoManifest) => VideoManifest;
  }) {
    commitStudio({
      next: {
        workingManifest: updater(workingManifest),
        propOverrides,
      },
    });
  }

  /**
   * Apply an edit against the focused nest, then write tracks back.
   */
  function commitFocusedEdit({
    edit,
  }: {
    edit: (focused: VideoManifest) => VideoManifest;
  }) {
    commitManifest({
      updater: (current) =>
        withFocusedTracks({
          manifest: current,
          focusStack,
          edit,
        }),
    });
  }

  /**
   * Commit new prop overrides while keeping the working manifest.
   */
  function commitPropOverrides({
    nextOverrides,
    coalesce = false,
  }: {
    nextOverrides: Record<string, Record<string, unknown>>;
    coalesce?: boolean;
  }) {
    commitStudio({
      next: {
        workingManifest,
        propOverrides: nextOverrides,
      },
      coalesce,
    });
  }

  /**
   * Apply a timeline move from the clip editor.
   */
  function applyMoveScene({
    sceneId,
    targetTrackId,
    startFrame,
  }: {
    sceneId: string;
    targetTrackId: string;
    startFrame: number;
  }) {
    try {
      commitFocusedEdit({
        edit: (focused) =>
          moveScene({
            manifest: focused,
            sceneId,
            targetTrackId,
            startFrame,
            playheadFrame: frame,
            snap: snapEnabled,
          }),
      });
      setSaveError(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Move a layer one row up (-1) or down (1) as shown on the timeline.
   */
  function shiftTrack({ trackId, by }: { trackId: string; by: 1 | -1 }) {
    const screenIds = [...layerIds];
    const from = screenIds.indexOf(trackId);
    const to = from + by;
    if (from < 0 || to < 0 || to >= screenIds.length) return;
    [screenIds[from], screenIds[to]] = [screenIds[to], screenIds[from]];
    const trackIds = fileOrder({
      fileIds: focusedManifest.tracks.map((track) => track.id),
      screenIds,
      soundIds,
    });
    commitFocusedEdit({
      edit: (focused) => reorderTracks({ manifest: focused, trackIds }),
    });
  }

  /**
   * Toggle timeline snapping and remember the preference.
   */
  function handleSnapEnabledChange({ enabled }: { enabled: boolean }) {
    setSnapEnabled(enabled);
    persistSnapEnabled({ enabled });
  }

  /**
   * Toggle auto-save to video.json and remember the preference.
   */
  function handleAutoSaveEnabledChange({ enabled }: { enabled: boolean }) {
    setAutoSaveEnabled(enabled);
    persistAutoSaveEnabled({ enabled });
  }

  /**
   * Apply a clip end-trim from the timeline editor.
   */
  function applyTrimScene({
    sceneId,
    durationInFrames,
  }: {
    sceneId: string;
    durationInFrames: number;
  }) {
    try {
      commitFocusedEdit({
        edit: (focused) =>
          trimSceneEnd({
            manifest: focused,
            sceneId,
            durationInFrames,
          }),
      });
      setSaveError(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Duplicate the focused clip onto the same track, placed after it.
   */
  function applyDuplicateScene({ sceneId }: { sceneId: string }) {
    try {
      const reservedIds = listAllClips(workingManifest).map((clip) => clip.id);
      let clipId = "";
      let idMap: Record<string, string> = {};
      const nextManifest = withFocusedTracks({
        manifest: workingManifest,
        focusStack,
        edit: (focused) => {
          const result = duplicateScene({
            manifest: focused,
            sceneId,
            reservedIds,
          });
          clipId = result.clipId;
          idMap = result.idMap;
          return result.manifest;
        },
      });
      const nextOverrides = { ...propOverrides };
      for (const [fromId, toId] of Object.entries(idMap)) {
        const props = propOverrides[fromId];
        if (props) nextOverrides[toId] = { ...props };
      }
      commitStudio({
        next: {
          workingManifest: nextManifest,
          propOverrides: nextOverrides,
        },
      });
      setSelectedSceneId(clipId);
      setSelectedTrackId(null);
      setSaveError(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Delete the focused clip without rippling later start frames.
   */
  function applyDeleteScene({ sceneId }: { sceneId: string }) {
    try {
      const location = findSceneLocation({
        manifest: focusedManifest,
        sceneId,
      });
      if (!location) {
        throw new Error(`Unknown scene "${sceneId}"`);
      }
      const removedIds = clipTreeIds({ clip: location.scene });
      const nextManifest = withFocusedTracks({
        manifest: workingManifest,
        focusStack,
        edit: (focused) => deleteScene({ manifest: focused, sceneId }),
      });
      const nextOverrides = { ...propOverrides };
      for (const id of removedIds) {
        delete nextOverrides[id];
      }
      commitStudio({
        next: {
          workingManifest: nextManifest,
          propOverrides: nextOverrides,
        },
      });
      setSelectedSceneId(null);
      setSelectedTrackId(location.track.id);
      setSaveError(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Write the current studio snapshot to video.json.
   */
  const persistStudio = useCallback(async ({ overwrite = false } = {}) => {
    if (isEmbed || savingRef.current) return;
    if (projectRef.current.errors.length > 0) return;
    if (conflictRef.current && !overwrite) return;

    const snapshot = studioPresentRef.current;
    const merged = applyScenePropOverrides({
      manifest: snapshot.workingManifest,
      overrides: snapshot.propOverrides,
    });
    if (studioManifestEqual({ left: savedBaselineRef.current, right: merged })) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSaveError(null);

    const hasTimelineChanges =
      savedBaselineRef.current.title !== snapshot.workingManifest.title ||
      !timelineStructureEqual({
        left: savedBaselineRef.current,
        right: snapshot.workingManifest,
      });
    const overrides = diffScenePropOverrides({
      from: savedBaselineRef.current,
      to: merged,
    });

    try {
      const response = await fetch("/__storyboard/save-props", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overrides,
          timeline: hasTimelineChanges ? snapshot.workingManifest : undefined,
          // "Keep my edits" writes over the version the user was just shown.
          baseRevision: overwrite
            ? projectRef.current.revision
            : baseRevisionRef.current,
        }),
      });
      const payload = await readStudioJson({
        response,
        fallback: "Could not save changes",
      });
      if (payload.conflict) {
        setConflict(true);
        return;
      }
      if (!response.ok || !payload.ok) {
        throw new Error(payload.errors?.join("; ") || "Could not save changes");
      }
      if (payload.revision) {
        baseRevisionRef.current = payload.revision;
        // After an overwrite the file may also hold outside edits: read it back.
        if (!overwrite) ownRevisionsRef.current.add(payload.revision);
      }
      setConflict(false);
      setSavedBaseline(merged);
      // Edits made while saving stay pending for the next save.
      if (
        studioSnapshotEqual({
          left: studioPresentRef.current,
          right: snapshot,
        })
      ) {
        replaceStudioPresent({
          snapshot: { workingManifest: merged, propOverrides: {} },
        });
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [replaceStudioPresent]);

  /**
   * Blur the focused field so it commits, then persist on the next render.
   */
  const requestSave = useCallback(() => {
    if (isEmbed) return;
    if (autoSaveTimerRef.current != null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    setFlushSave(true);
  }, []);

  useEffect(() => {
    if (!flushSave) return;
    setFlushSave(false);
    void persistStudio();
  }, [flushSave, persistStudio]);

  // Host bridge for First Take (and other embedders).
  useEffect(() => {
    if (!isEmbed) return;

    const api = {
      setFrame: (next: number) => {
        hostDriven.current = true;
        setFrame(Math.max(0, Math.min(duration - 1, Math.floor(next))));
      },
      setSeconds: (seconds: number) => {
        hostDriven.current = true;
        const next = Math.round(seconds * manifest.fps);
        setFrame(Math.max(0, Math.min(duration - 1, next)));
      },
      setPlaying: (next: boolean) => {
        hostDriven.current = true;
        setPlaying(next);
      },
    };

    (
      window as unknown as { __FIRST_TAKE_PREVIEW__?: typeof api }
    ).__FIRST_TAKE_PREVIEW__ = api;

    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        source?: string;
        type?: string;
        frame?: number;
        seconds?: number;
        playing?: boolean;
      } | null;
      if (!data || data.source !== "first-take") return;
      if (data.type === "setFrame" && typeof data.frame === "number") {
        api.setFrame(data.frame);
      } else if (data.type === "setSeconds" && typeof data.seconds === "number") {
        api.setSeconds(data.seconds);
      } else if (data.type === "setPlaying" && typeof data.playing === "boolean") {
        api.setPlaying(data.playing);
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      delete (window as unknown as { __FIRST_TAKE_PREVIEW__?: typeof api })
        .__FIRST_TAKE_PREVIEW__;
    };
  }, [duration]);

  // Pressing play at the end starts again from the beginning.
  useEffect(() => {
    if (isEmbed || !playing) return;
    setFrame((current) => (current >= duration - 1 ? 0 : current));
  }, [playing]);

  // Play advances integer frames at fps.
  useEffect(() => {
    if (isEmbed) return;
    if (!playing) {
      lastTs.current = null;
      return;
    }
    let raf = 0;
    const tick = (ts: number) => {
      if (lastTs.current == null) lastTs.current = ts;
      const delta = (ts - lastTs.current) / 1000;
      lastTs.current = ts;
      accum.current += delta * config.fps;
      if (accum.current >= 1) {
        const steps = Math.floor(accum.current);
        accum.current -= steps;
        setFrame((current) => {
          const next = current + steps;
          if (next >= duration) {
            if (loopRef.current) return next % Math.max(1, duration);
            setPlaying(false);
            return Math.max(0, duration - 1);
          }
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, config.fps, duration]);

  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 900,
    h: typeof window !== "undefined" ? window.innerHeight : 500,
  }));

  useEffect(() => {
    if (!isEmbed) return;
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (isEmbed) return;
    const el = wellRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      setWell({ w: rect.width, h: rect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isEmbed]);

  const pad = fullscreen ? 0 : 32;
  const fitScale = Math.max(
    0.01,
    Math.min(
      fullscreen ? Infinity : 1,
      (well.w - pad) / format.width,
      (well.h - pad) / format.height,
    ),
  );
  const scale = isEmbed
    ? Math.min(viewport.w / format.width, viewport.h / format.height)
    : fullscreen || zoom === "fit"
      ? fitScale
      : zoom / 100;

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement != null);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Space toggles playback unless a field is focused.
  useEffect(() => {
    if (isEmbed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space" || isInDialog(event)) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      event.preventDefault();
      setPlaying((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Cmd/Ctrl+S flushes pending edits to video.json immediately.
  useEffect(() => {
    if (isEmbed) return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "s") {
        return;
      }
      event.preventDefault();
      requestSave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestSave]);

  const undoRef = useRef(undoStudio);
  undoRef.current = undoStudio;
  const redoRef = useRef(redoStudio);
  redoRef.current = redoStudio;
  const canUndoRef = useRef(canUndo);
  canUndoRef.current = canUndo;
  const canRedoRef = useRef(canRedo);
  canRedoRef.current = canRedo;

  // Undo/redo for committed studio edits (not while typing in a field).
  useEffect(() => {
    if (isEmbed) return;
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const mod = event.metaKey || event.ctrlKey;
      if (!mod || isInDialog(event)) return;

      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        if (!canUndoRef.current) return;
        event.preventDefault();
        undoRef.current();
        return;
      }

      const isRedo =
        (key === "z" && event.shiftKey) || (key === "y" && !event.metaKey);
      if (isRedo) {
        if (!canRedoRef.current) return;
        event.preventDefault();
        redoRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Escape leaves isolate, then pops the focus stack, then clears selection.
  useEffect(() => {
    if (isEmbed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.fullscreenElement) return;
      if (isInDialog(event)) return;
      if (
        !isolatedSceneId &&
        focusStack.length === 0 &&
        !selectedSceneId &&
        !selectedTrackId
      ) {
        return;
      }
      event.preventDefault();
      goBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    isEmbed,
    isolatedSceneId,
    focusStack.length,
    selectedSceneId,
    selectedTrackId,
  ]);

  // Auto-save committed edits to video.json after a short debounce.
  useEffect(() => {
    if (!autoSaveEnabled || !studioDirty || isEmbed) return;
    if (saving || conflict || project.errors.length > 0) return;
    if (autoSaveTimerRef.current != null) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      void persistStudio();
    }, AUTO_SAVE_MS);
    return () => {
      if (autoSaveTimerRef.current != null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [
    autoSaveEnabled,
    studioDirty,
    mergedWorking,
    persistStudio,
    saving,
    conflict,
    project.errors,
  ]);

  // Flush when the tab hides so a last edit is less likely to be lost.
  useEffect(() => {
    if (isEmbed || !autoSaveEnabled) return;
    const onHide = () => {
      if (document.visibilityState !== "hidden") return;
      if (!studioDirty) return;
      requestSave();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [autoSaveEnabled, studioDirty, requestSave]);

  const savedLanes = useMemo(
    () =>
      timelineLanes({
        manifest: {
          ...savedBaseline,
          tracks: tracksAtFocus({
            manifest: savedBaseline,
            focusStack,
          }),
        },
      }),
    [savedBaseline, focusStack],
  );

  const selectedTrackDirty = useMemo(() => {
    if (!selectedTrackId) return false;
    const lane = focusedLanes.find((entry) => entry.trackId === selectedTrackId);
    const savedLane = savedLanes.find(
      (entry) => entry.trackId === selectedTrackId,
    );
    if (!lane || !savedLane) return false;
    return (
      savedLane.title !== lane.title ||
      (savedLane.description ?? "") !== (lane.description ?? "")
    );
  }, [focusedLanes, savedLanes, selectedTrackId]);

  // Restore and clamp dock + sidebar sizes when the shell resizes.
  useEffect(() => {
    if (isEmbed) return;

    const syncLayoutSizes = () => {
      const shellWidth = shellRef.current?.clientWidth ?? window.innerWidth;
      setShellHeight(shellRef.current?.clientHeight ?? window.innerHeight);

      setSidebarWidth((current) => {
        const stored = readStoredSidebarWidth({ shellWidth });
        return clampSidebarWidth({
          width: stored ?? current,
          shellWidth,
        });
      });
    };

    syncLayoutSizes();
    window.addEventListener("resize", syncLayoutSizes);
    return () => window.removeEventListener("resize", syncLayoutSizes);
  }, []);

  const dockHeight =
    userDockHeight != null
      ? clampDockHeight({ height: userDockHeight, shellHeight })
      : fitDockHeight({ laneCount: lanes.length, shellHeight });

  /**
   * Drag the handle above the timeline to resize the dock.
   */
  function beginDockResize({ clientY }: { clientY: number }) {
    dockResizeStart.current = { y: clientY, height: dockHeight };
    setDockResizing(true);
  }

  /**
   * Drag the handle beside the sidebar to resize it.
   */
  function beginSidebarResize({ clientX }: { clientX: number }) {
    sidebarResizeStart.current = { x: clientX, width: sidebarWidth };
    setSidebarResizing(true);
  }

  useEffect(() => {
    if (isEmbed || !dockResizing) return;

    const onMove = (event: MouseEvent) => {
      const shellHeight = shellRef.current?.clientHeight ?? window.innerHeight;
      const delta = dockResizeStart.current.y - event.clientY;
      setUserDockHeight(
        clampDockHeight({
          height: dockResizeStart.current.height + delta,
          shellHeight,
        }),
      );
    };

    const onUp = () => {
      setDockResizing(false);
      setUserDockHeight((current) => {
        if (current != null) {
          window.localStorage.setItem(DOCK_HEIGHT_STORAGE_KEY, String(current));
        }
        return current;
      });
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dockResizing]);

  useEffect(() => {
    if (isEmbed || !sidebarResizing) return;

    const onMove = (event: MouseEvent) => {
      const shellWidth = shellRef.current?.clientWidth ?? window.innerWidth;
      const delta = sidebarResizeStart.current.x - event.clientX;
      setSidebarWidth(
        clampSidebarWidth({
          width: sidebarResizeStart.current.width + delta,
          shellWidth,
        }),
      );
    };

    const onUp = () => {
      setSidebarResizing(false);
      setSidebarWidth((current) => {
        window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(current));
        return current;
      });
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [sidebarResizing]);

  const selectedClip: Clip | undefined =
    selectedSceneId != null
      ? (findClipById({
          manifest: workingManifest,
          clipId: selectedSceneId,
        }) ?? undefined)
      : undefined;
  // Inside a scene with nothing selected, the inspector shows that scene.
  const openScene =
    !selectedClip && !selectedTrackId
      ? focusAncestors[focusAncestors.length - 1]
      : undefined;
  const inspectedClip =
    selectedClip ??
    (openScene
      ? findClipById({ manifest: workingManifest, clipId: openScene.id }) ??
        undefined
      : undefined);
  const inspectedProps = inspectedClip
    ? propOverrides[inspectedClip.id] ?? inspectedClip.props ?? {}
    : {};
  /** Nest that holds the inspected clip, for edits to its timing. */
  const inspectedStack = openScene ? focusStack.slice(0, -1) : focusStack;
  const inspectedLanes = openScene
    ? timelineLanes({
        manifest: {
          ...workingManifest,
          tracks: tracksAtFocus({
            manifest: workingManifest,
            focusStack: inspectedStack,
          }),
        },
      })
    : focusedLanes;
  const saveHint =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
      ? "⌘S"
      : "Ctrl+S";
  const undoHint =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
      ? "⌘Z"
      : "Ctrl+Z";
  const redoHint =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
      ? "⌘⇧Z"
      : "Ctrl+Shift+Z";

  const Isolated = isolatedComponent
    ? (components[isolatedComponent.component] as
        | ComponentType<Record<string, unknown>>
        | undefined)
    : undefined;

  const composition = (
      <CompositionFrame
        width={format.width}
        height={format.height}
        scale={scale}
        embed={isEmbed}
      >
        <ClipErrorBoundary
          name="Preview"
          resetKey={`${project.revision}:${frame}`}
        >
        <StoryboardProvider
          frame={frame}
          config={config}
          playing={playing}
          muted={isEmbed ? true : muted}
        >
          {isolatedComponent && Isolated ? (
            <Sequence
              from={0}
              durationInFrames={isolatedComponent.durationInFrames}
            >
              <SceneProvider sceneId={isolatedComponent.id}>
                <Isolated {...isolatedMergedProps} />
              </SceneProvider>
            </Sequence>
          ) : focusStack.length > 0 ? (
            <CompositionFromManifest
              manifest={focusedManifest}
              components={components}
              scenePropOverrides={propOverrides}
              ancestors={focusAncestors}
            />
          ) : (
            <CompositionFromManifest
              manifest={workingManifest}
              components={components}
              scenePropOverrides={propOverrides}
            />
          )}
        </StoryboardProvider>
        </ClipErrorBoundary>
        {guides && !isEmbed ? <SafeAreaGuides scale={scale} /> : null}
      </CompositionFrame>
  );

  const stage = isEmbed ? (
    <main
      style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#000",
        width: "100%",
        height: "100%",
        overflow: "hidden",
      }}
    >
      {composition}
    </main>
  ) : (
    <main className="sb-stage-well">
      <div ref={wellRef} className="sb-stage-viewport">
        {composition}
      </div>
      <PreviewToolbar
        zoom={zoom}
        scale={fitScale}
        onZoomChange={setZoom}
        guides={guides}
        onGuidesChange={setGuides}
        onFullscreen={() => {
          void wellRef.current?.requestFullscreen().catch(() => {
            // Some embedded browsers do not allow full screen.
          });
        }}
      />
    </main>
  );

  if (isEmbed) {
    return (
      <div style={{ display: "flex", height: "100%", width: "100%" }}>
        {stage}
      </div>
    );
  }

  const addFormat = async (next: Format) => {
    const response = await fetch("/__storyboard/add-format", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    const payload = await readStudioJson({
      response,
      fallback: "Could not add format",
    });
    if (!response.ok || !payload.ok) {
      throw new Error(payload.errors?.join("; ") || "Could not add format");
    }
  };

  /**
   * Remove a format from the open video.json. The studio reloads the file after a successful write.
   */
  const removeFormat = async ({ id }: { id: string }) => {
    const response = await fetch("/__storyboard/remove-format", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const payload = await readStudioJson({
      response,
      fallback:
        "Could not delete format. Restart the preview server to pick up the new API.",
    });
    if (!response.ok || !payload.ok) {
      throw new Error(payload.errors?.join("; ") || "Could not delete format");
    }
  };

  return (
    <div
      ref={shellRef}
      className={`sb-shell${dockResizing ? " is-dock-resizing" : ""}${sidebarResizing ? " is-sidebar-resizing" : ""}`}
      style={
        {
          "--sb-sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      {/* Top bar: wordmark / video switcher + format control */}
      <header className="sb-header">
        <div className="sb-title">
          <img
            className="sb-mark"
            src={logoSmallUrl}
            width={36}
            height={36}
            alt="First Take"
          />
          <strong className="sb-wordmark">First Take</strong>
          <ProjectSwitcher title={workingManifest.title} />
        </div>
        <FormatSwitcher
          formats={manifest.formats}
          formatId={format.id}
          onFormatChange={setFormatId}
          onFormatAdd={addFormat}
          onFormatRemove={removeFormat}
        />
      </header>

      <StudioNotices
        errors={project.errors}
        connected={connected}
        conflict={conflict}
        onLoadDisk={loadDiskVersion}
        onKeepMine={() => void persistStudio({ overwrite: true })}
      />

      {/* Composition preview */}
      {stage}

      {/* Right: selection-driven details panel */}
      <div className="sb-sidebar-host">
        <DetailsSidebar
          manifest={focusedManifest}
          compositionDuration={compositionDuration}
          fullLanes={focusedLanes}
          clipLanes={inspectedLanes}
          selectedSceneId={selectedSceneId}
          selectedTrackId={selectedTrackId}
          selectedClip={inspectedClip}
          selectedProps={inspectedProps}
          isolated={Boolean(isolatedSceneId)}
          focused={focusStack.length > 0}
          trackDirty={selectedTrackDirty}
          saveDirty={studioDirty}
          saving={saving}
          saveError={saveError}
          savePaused={conflict || project.errors.length > 0 || !connected}
          saveHint={saveHint}
          autoSaveEnabled={autoSaveEnabled}
          onAutoSaveChange={handleAutoSaveEnabledChange}
          onBack={goBack}
          onRequestSave={requestSave}
          onPropChange={(next) => {
            if (!inspectedClip) return;
            commitPropOverrides({
              nextOverrides: {
                ...propOverrides,
                [inspectedClip.id]: next,
              },
              coalesce: true,
            });
          }}
          onVideoTitleChange={({ title }) => {
            commitManifest({
              updater: (current) => ({ ...current, title }),
            });
          }}
          onSceneTitleChange={({ sceneId, title }) => {
            commitManifest({
              updater: (current) =>
                updateScene({ manifest: current, sceneId, title }),
            });
          }}
          onSceneDurationChange={({ sceneId, durationInFrames }) => {
            try {
              commitManifest({
                updater: (current) =>
                  withFocusedTracks({
                    manifest: current,
                    focusStack: inspectedStack,
                    edit: (focused) =>
                      trimSceneEnd({
                        manifest: focused,
                        sceneId,
                        durationInFrames,
                      }),
                  }),
              });
              setSaveError(null);
            } catch (err) {
              setSaveError(err instanceof Error ? err.message : String(err));
            }
          }}
          onTrackTitleChange={({ trackId, title }) => {
            commitFocusedEdit({
              edit: (focused) =>
                updateTrack({ manifest: focused, trackId, title }),
            });
          }}
          onTrackDescriptionChange={({ trackId, description }) => {
            commitFocusedEdit({
              edit: (focused) =>
                updateTrack({
                  manifest: focused,
                  trackId,
                  description: description || null,
                }),
            });
          }}
          layerIds={layerIds}
          onTrackMoveUp={(trackId) => shiftTrack({ trackId, by: -1 })}
          onTrackMoveDown={(trackId) => shiftTrack({ trackId, by: 1 })}
        />

        {/* Sidebar resize handle */}
        <div
          className="sb-sidebar-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          aria-valuemin={SIDEBAR_MIN_WIDTH}
          aria-valuemax={SIDEBAR_MAX_WIDTH}
          aria-valuenow={sidebarWidth}
          onMouseDown={(event) => {
            event.preventDefault();
            beginSidebarResize({ clientX: event.clientX });
          }}
          onDoubleClick={() => {
            const shellWidth =
              shellRef.current?.clientWidth ?? window.innerWidth;
            const next = clampSidebarWidth({
              width: SIDEBAR_DEFAULT_WIDTH,
              shellWidth,
            });
            setSidebarWidth(next);
            window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(next));
          }}
        />
      </div>

      {/* Resize handle */}
      <div
        className="sb-dock-resize-handle"
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize timeline"
        aria-valuemin={DOCK_MIN_HEIGHT}
        aria-valuemax={DOCK_MAX_HEIGHT}
        aria-valuenow={dockHeight}
        onMouseDown={(event) => {
          event.preventDefault();
          beginDockResize({ clientY: event.clientY });
        }}
        onDoubleClick={() => {
          setUserDockHeight(null);
          window.localStorage.removeItem(DOCK_HEIGHT_STORAGE_KEY);
        }}
      />

      {/* Bottom: transport + multi-lane timeline */}
      <div className="sb-dock-host" style={{ height: dockHeight }}>
        <Timeline
          frame={frame}
          durationInFrames={duration}
          fps={workingManifest.fps}
          playing={playing}
          muted={muted}
          loop={loop}
          onLoopChange={setLoop}
          componentSources={componentSources}
          renderHoverPreview={({ clipId, frame: clipFrame, x, y }) => {
            const clip = findClipById({ manifest: mergedWorking, clipId });
            return clip ? (
              <ClipHoverPreview
                clip={clip}
                frame={clipFrame}
                x={x}
                y={y}
                manifest={mergedWorking}
                format={format}
                components={components}
                ancestors={focusAncestors}
              />
            ) : null;
          }}
          onPlayingChange={setPlaying}
          onMutedChange={setMuted}
          snapEnabled={snapEnabled}
          onSnapEnabledChange={handleSnapEnabledChange}
          onFrameChange={setFrame}
          lanes={lanes}
          selectedSceneId={selectedSceneId}
          selectedTrackId={selectedTrackId}
          onSelectScene={(sceneId) => selectScene({ sceneId })}
          onSelectTrack={(trackId) => selectTrack({ trackId })}
          onIsolateScene={(sceneId) => activateClip({ clipId: sceneId })}
          isolated={Boolean(isolatedSceneId)}
          focused={focusStack.length > 0}
          focusTitles={focusTitles}
          zoomMemoryKey={timelineZoomMemoryKey({
            focusStack,
            isolatedSceneId,
          })}
          projectKey={workingManifest.slug}
          onBack={goBack}
          editable={!isolatedSceneId}
          onMoveScene={applyMoveScene}
          onTrimScene={applyTrimScene}
          onDuplicateScene={applyDuplicateScene}
          onDeleteScene={applyDeleteScene}
          dropTargetTrackId={dropTargetTrackId}
          onDropTargetTrackChange={setDropTargetTrackId}
          onAddTrack={() => {
            commitFocusedEdit({
              edit: (focused) => addTrack({ manifest: focused }),
            });
          }}
          onReorderTracks={({ trackIds }) => {
            commitFocusedEdit({
              edit: (focused) =>
                reorderTracks({ manifest: focused, trackIds }),
            });
          }}
          canUndo={canUndo}
          canRedo={canRedo}
          undoHint={undoHint}
          redoHint={redoHint}
          onUndo={undoStudio}
          onRedo={redoStudio}
          sceneAudio={sceneAudio}
        />
      </div>
    </div>
  );
}

/**
 * Scaled composition viewport.
 */
function CompositionFrame({
  width,
  height,
  scale,
  embed,
  children,
}: {
  width: number;
  height: number;
  scale: number;
  embed: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={embed ? undefined : "sb-frame"}
      style={{
        width: width * scale,
        height: height * scale,
      }}
    >
      <div
        style={{
          width,
          height,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          position: "relative",
          overflow: "hidden",
          background: "#000",
        }}
      >
        {children}
      </div>
    </div>
  );
}
