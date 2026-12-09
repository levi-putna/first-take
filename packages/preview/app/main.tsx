import { createRoot } from "react-dom/client";
import { App } from "./App";
import { useProject } from "./projectStore";
import "./studio.css";

(window as unknown as { __STORYBOARD_ASSET_BASE__: string }).__STORYBOARD_ASSET_BASE__ =
  "/";

/**
 * Remount the studio when a different video is opened.
 */
function Root() {
  const project = useProject();
  return <App key={project.manifestPath} project={project} />;
}

createRoot(document.getElementById("root")!).render(<Root />);
