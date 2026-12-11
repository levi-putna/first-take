/** The text a video can be found by. */
type Searchable = { title: string; slug: string; group?: string };

/** Whether the text contains every word typed, in any order. */
export function matchesQuery({
  text,
  query,
}: {
  text: string;
  query: string;
}): boolean {
  const haystack = text.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

/**
 * Videos whose title, folder name or group contains every word typed, in the
 * list's own order so rows do not jump around while typing.
 */
export function filterProjects<T extends Searchable>({
  projects,
  query,
}: {
  projects: T[];
  query: string;
}): T[] {
  return projects.filter((project) =>
    matchesQuery({
      text: `${project.title} ${project.slug} ${project.group ?? ""}`,
      query,
    }),
  );
}

/**
 * Split an already ordered list into runs that share a heading. Each row keeps
 * its position in the whole list, which is what the arrow keys move through.
 */
export function groupRows<T extends { group: string }>({
  projects,
}: {
  projects: T[];
}): { group: string; rows: { project: T; index: number }[] }[] {
  const sections: { group: string; rows: { project: T; index: number }[] }[] = [];
  projects.forEach((project, index) => {
    const last = sections.at(-1);
    if (last && last.group === project.group) last.rows.push({ project, index });
    else sections.push({ group: project.group, rows: [{ project, index }] });
  });
  return sections;
}

/**
 * Next highlighted row for an arrow key, wrapping at both ends.
 * Returns -1 when there are no rows.
 */
export function stepIndex({
  index,
  step,
  count,
}: {
  index: number;
  step: 1 | -1;
  count: number;
}): number {
  if (count === 0) return -1;
  return (index + step + count) % count;
}
