import { useCallback, useEffect, useRef, useState } from "react";
import type { VideoManifest } from "@levi-putna/storyboard-schema";
import { indexClips } from "./agentContext";
import { formatTimecode } from "./timecode";

export type ReviewNote = {
  id: string;
  text: string;
  clipId?: string;
  frame?: number;
  status: "open" | "done";
  createdAt: string;
};

const POLL_MS = 3000;

/**
 * The review notes saved beside the video. An agent can edit the file too, so
 * it is re-read every few seconds while the tab is visible.
 */
export function useReviewNotes() {
  const [notes, setNotes] = useState<ReviewNote[]>([]);
  const notesRef = useRef(notes);
  notesRef.current = notes;
  /** Saves in flight; a read during one could bring back an older list. */
  const writing = useRef(0);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/__storyboard/notes");
      const body = (await response.json()) as { notes?: ReviewNote[] };
      if (writing.current > 0 || !Array.isArray(body.notes)) return;
      if (JSON.stringify(body.notes) !== JSON.stringify(notesRef.current)) {
        setNotes(body.notes);
      }
    } catch {
      // The server may be restarting; try again on the next tick.
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const save = useCallback(async (next: ReviewNote[]) => {
    notesRef.current = next;
    setNotes(next);
    writing.current += 1;
    try {
      await fetch("/__storyboard/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: next }),
      });
    } finally {
      writing.current -= 1;
    }
  }, []);

  return {
    notes,
    add: ({ text, clipId, frame }: { text: string; clipId?: string; frame?: number }) =>
      save([
        ...notesRef.current,
        {
          id: `note-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
          text: text.trim(),
          ...(clipId ? { clipId } : {}),
          ...(frame != null ? { frame } : {}),
          status: "open",
          createdAt: new Date().toISOString(),
        },
      ]),
    setStatus: ({ id, status }: { id: string; status: ReviewNote["status"] }) =>
      save(notesRef.current.map((n) => (n.id === id ? { ...n, status } : n))),
    remove: ({ id }: { id: string }) =>
      save(notesRef.current.filter((n) => n.id !== id)),
  };
}

/**
 * The open notes as text for a chat with an agent.
 */
export function formatNotesForAgent({
  notes,
  manifest,
  file,
}: {
  notes: ReviewNote[];
  manifest: VideoManifest;
  file: string;
}): string {
  const open = notes.filter((note) => note.status === "open");
  if (open.length === 0) return "No open review notes.";
  const byId = new Map(indexClips({ manifest }).map((entry) => [entry.id, entry]));
  const lines = [`Review notes for ${file}. Work through each, then mark it done in the notes file.`];
  open.forEach((note, i) => {
    const clip = note.clipId ? byId.get(note.clipId) : undefined;
    const where = [
      clip
        ? `“${clip.title}” (id ${clip.id}${clip.component ? `, file ${clip.component}` : ""})`
        : note.clipId
          ? `a clip that no longer exists (id ${note.clipId})`
          : null,
      note.frame != null
        ? `at ${formatTimecode({ frame: note.frame, fps: manifest.fps })} (frame ${note.frame})`
        : null,
    ].filter(Boolean);
    lines.push(`${i + 1}. ${note.text}${where.length ? ` — ${where.join(" ")}` : ""}`);
  });
  return lines.join("\n");
}
