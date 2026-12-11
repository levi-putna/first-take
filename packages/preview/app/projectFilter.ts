/** The text a video can be found by. */
type Searchable = { title: string; slug: string };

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
 * Videos whose title or folder name contains every word typed, in the list's
 * own order so rows do not jump around while typing.
 */
export function filterProjects<T extends Searchable>({
  projects,
  query,
}: {
  projects: T[];
  query: string;
}): T[] {
  return projects.filter((project) =>
    matchesQuery({ text: `${project.title} ${project.slug}`, query }),
  );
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
