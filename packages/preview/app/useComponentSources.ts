import { useEffect, useState } from "react";

/**
 * Component source by path, refetched whenever the components are reloaded.
 */
export function useComponentSources({
  components,
}: {
  components: object;
}): Record<string, string> {
  const [sources, setSources] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    void fetch("/__storyboard/component-sources")
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as {
          sources?: Record<string, string>;
        };
        if (!cancelled && payload.sources) setSources(payload.sources);
      })
      .catch(() => {
        // Without sources, clips keep the plain component look.
      });
    return () => {
      cancelled = true;
    };
  }, [components]);

  return sources;
}
