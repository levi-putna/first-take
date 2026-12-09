/**
 * "headlineText" or "headline_text" as "Headline text".
 */
export function propLabel({ name }: { name: string }): string {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : name;
}
