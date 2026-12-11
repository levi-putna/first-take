import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Clapperboard, Plus, Search } from "lucide-react";
import { NewVideoDialog } from "./NewVideoDialog";
import { filterProjects, groupRows, stepIndex } from "./projectFilter";

export type PreviewProjectItem = {
  manifestPath: string;
  title: string;
  slug: string;
  group: string;
  current: boolean;
};

/**
 * Header control: a filterable list to switch between nearby videos, with a
 * way to start a new one. Shows the plain title until the list loads. Follows the WAI-ARIA combobox pattern: focus
 * stays in the filter field while the arrow keys move the highlighted row.
 */
export function ProjectSwitcher({ title }: { title: string }) {
  const [projects, setProjects] = useState<PreviewProjectItem[] | null>(null);
  const [open, setOpen] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [creating, setCreating] = useState(false);
  const [newVideoFolder, setNewVideoFolder] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/__storyboard/projects");
        const payload = (await response.json()) as {
          projects?: PreviewProjectItem[];
          newVideoFolder?: string;
        };
        if (cancelled) return;
        setProjects(payload.projects ?? []);
        setNewVideoFolder(payload.newVideoFolder ?? "");
      } catch {
        if (!cancelled) setProjects([]);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setError(null);
      }
    };
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, [open]);

  // Keep the highlighted row in view as the arrow keys move through the list.
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector(".is-active")
      ?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex, query]);

  const openProject = async ({ manifestPath }: { manifestPath: string }) => {
    setError(null);
    setPendingPath(manifestPath);
    try {
      const response = await fetch("/__storyboard/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manifestPath }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        errors?: string[];
      };
      if (!response.ok || !payload.ok) {
        throw new Error(payload.errors?.join("; ") || "Could not open that video");
      }
      window.location.reload();
    } catch (err) {
      setPendingPath(null);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  if (!projects || projects.length === 0) {
    return <span>{title}</span>;
  }

  const current = projects.find((project) => project.current) ?? projects[0];
  const matches = filterProjects({ projects, query });
  const optionId = (index: number) => `${listId}-option-${index}`;

  /** Show the full list, highlighting the video that is already open. */
  const openList = () => {
    setQuery("");
    setActiveIndex(Math.max(projects.indexOf(current), 0));
    setError(null);
    setOpen(true);
  };

  /** Close the list; keyboard users get focus back on the trigger. */
  const closeList = ({ refocus }: { refocus: boolean }) => {
    setOpen(false);
    setError(null);
    if (refocus) triggerRef.current?.focus();
  };

  const choose = ({ project }: { project: PreviewProjectItem }) => {
    if (pendingPath != null) return;
    if (project.current) {
      closeList({ refocus: true });
      return;
    }
    void openProject({ manifestPath: project.manifestPath });
  };

  /**
   * Keys for the open list. preventDefault also stops the editor's own
   * shortcuts from acting on the same press.
   */
  const onFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex((index) =>
          stepIndex({
            index,
            step: event.key === "ArrowDown" ? 1 : -1,
            count: matches.length,
          }),
        );
        return;
      case "Enter": {
        event.preventDefault();
        const project = matches[activeIndex];
        if (project) choose({ project });
        return;
      }
      case "Escape":
        // Only close the list, not also step back in the timeline.
        event.preventDefault();
        event.stopPropagation();
        closeList({ refocus: true });
        return;
    }
  };

  return (
    <div className="sb-format" ref={rootRef}>
      {/* Video switcher — same control language as the format menu */}
      <button
        ref={triggerRef}
        type="button"
        className="sb-format-trigger"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Switch video"
        onClick={() => (open ? closeList({ refocus: false }) : openList())}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          openList();
        }}
      >
        <Clapperboard size={14} strokeWidth={2} aria-hidden />
        <span className="sb-format-trigger-label">{current.title}</span>
        <ChevronDown size={14} strokeWidth={2} aria-hidden />
      </button>
      {open ? (
        <div className="sb-menu sb-menu-left sb-picker">
          <div className="sb-picker-filter">
            <Search size={14} strokeWidth={2} aria-hidden />
            <input
              autoFocus
              type="text"
              role="combobox"
              aria-label="Filter videos"
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={
                matches[activeIndex] ? optionId(activeIndex) : undefined
              }
              autoComplete="off"
              spellCheck={false}
              placeholder="Find a video…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={onFilterKeyDown}
            />
          </div>
          <div
            ref={listRef}
            id={listId}
            className="sb-picker-list"
            role="listbox"
            aria-label="Videos"
            // Clicking in the list must not take focus from the filter field.
            onMouseDown={(event) => event.preventDefault()}
          >
            {groupRows({ projects: matches }).map(({ group, rows }) => {
              const options = rows.map(({ project, index }) => (
                <button
                  key={project.manifestPath}
                  id={optionId(index)}
                  type="button"
                  tabIndex={-1}
                  className={
                    index === activeIndex
                      ? "sb-menu-item is-active"
                      : "sb-menu-item"
                  }
                  role="option"
                  aria-selected={index === activeIndex}
                  disabled={pendingPath != null}
                  // Mouse movement, not mouseenter: scrolling under a resting
                  // pointer must not steal the highlight from the keyboard.
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => choose({ project })}
                >
                  <Clapperboard size={16} aria-hidden />
                  <span style={{ flex: 1 }}>
                    {project.title}
                    <small>{project.slug}</small>
                  </span>
                  {project.current ? (
                    <Check size={16} role="img" aria-label="Open now" />
                  ) : null}
                </button>
              ));
              // Ungrouped videos are plain rows with no heading.
              if (!group) return options;
              const headingId = `${listId}-group-${rows[0].index}`;
              return (
                <div key={group} role="group" aria-labelledby={headingId}>
                  <div id={headingId} role="presentation" className="sb-picker-group">
                    {group}
                  </div>
                  {options}
                </div>
              );
            })}
          </div>
          {matches.length === 0 ? (
            <p className="sb-picker-empty" role="status">
              No matching videos
            </p>
          ) : null}
          {error ? <p className="sb-error">{error}</p> : null}
          <div className="sb-picker-footer">
            <button
              type="button"
              className="sb-menu-item"
              aria-haspopup="dialog"
              onClick={() => {
                closeList({ refocus: false });
                setCreating(true);
              }}
              onKeyDown={(event) => {
                // Tabbing past the last control leaves the menu.
                if (event.key === "Tab" && !event.shiftKey) {
                  closeList({ refocus: true });
                  return;
                }
                if (event.key !== "Escape") return;
                event.preventDefault();
                event.stopPropagation();
                closeList({ refocus: true });
              }}
            >
              <Plus size={16} aria-hidden />
              <span>New video…</span>
            </button>
          </div>
        </div>
      ) : null}
      {creating ? (
        <NewVideoDialog
          folder={newVideoFolder}
          onClose={() => {
            setCreating(false);
            triggerRef.current?.focus();
          }}
        />
      ) : null}
    </div>
  );
}
