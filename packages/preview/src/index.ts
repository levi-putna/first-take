import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { createServer, type ViteDevServer } from "vite";
import type { VideoManifest } from "@levi-putna/storyboard-schema";
import {
  resolveReactPackageRoot,
  resolveStoryboardPackageRoot,
  storyboardViteAliases,
  validateVideoFile,
} from "@levi-putna/storyboard-schema";
import {
  discoverPreviewProjects,
  isAllowedPreviewProject,
  sameManifestPath,
} from "./discover-projects.js";
import { createNeighbourVideo, newVideoParentDir } from "./new-video.js";
import { previewApiPlugin } from "./preview-api.js";
import {
  buildProjectModule,
  componentFiles,
  loadProjectState,
  PROJECT_MODULE_ID,
  projectSignature,
  type ProjectState,
} from "./project-state.js";

export {
  isStoryboardMonorepo,
  resolveDefaultOutDir,
  scaffoldVideoProject,
  storyboardCliCommand,
  titleFromSlug,
} from "./create.js";

const POLL_INTERVAL_MS = 300;

export type StartPreviewOptions = {
  manifestPath: string;
  manifest: VideoManifest;
  port?: number;
  /** Open the system browser (default true). Set false for embedded hosts. */
  open?: boolean;
  /** Directory used when scanning for neighbouring videos (default process.cwd()). */
  cwd?: string;
};

export type PreviewServerHandle = {
  url: string;
  close: () => Promise<void>;
};

/**
 * Start the First Take preview studio for a video.json project.
 *
 * The open video is served as an in-memory module, so each server is separate
 * and changes on disk reach the studio without a page reload.
 */
export async function startPreview({
  manifestPath,
  manifest,
  port = 3333,
  open = true,
  cwd = process.cwd(),
}: StartPreviewOptions): Promise<PreviewServerHandle> {
  const here = import.meta.url;
  const previewPkgRoot = resolveStoryboardPackageRoot({
    pkg: "preview",
    from: here,
  });
  const appRoot = path.join(previewPkgRoot, "app");

  let resolvedManifestPath = path.resolve(manifestPath);
  const resolvedCwd = path.resolve(cwd);

  const reactDir = resolveReactPackageRoot({ name: "react", from: here });
  const reactDomDir = resolveReactPackageRoot({
    name: "react-dom",
    from: here,
  });
  const require = createRequire(import.meta.url);
  let lucideEntry = "lucide-react";
  try {
    lucideEntry = require.resolve("lucide-react");
  } catch {
    // Fall through to Vite default resolution.
  }
  const storyboardAliases = storyboardViteAliases({ from: here });

  let state: ProjectState = loadProjectState({
    manifestPath: resolvedManifestPath,
    fallback: manifest,
  });
  let appliedSignature = projectSignature({ state });
  let pendingSignature: string | null = null;
  let viteServer: ViteDevServer | undefined;
  const resolvedModuleId = `\0${PROJECT_MODULE_ID}`;

  /**
   * Re-read the open video and hand it to connected studios without a page reload.
   */
  const refresh = () => {
    state = loadProjectState({
      manifestPath: resolvedManifestPath,
      fallback: state.manifest,
    });
    appliedSignature = projectSignature({ state });
    pendingSignature = null;
    if (state.errors.length > 0) {
      console.warn(
        `[first-take preview] video.json has errors, showing the last good version:\n  ${state.errors.join("\n  ")}`,
      );
    }
    const server = viteServer;
    const module = server?.moduleGraph.getModuleById(resolvedModuleId);
    if (server && module) {
      server.reloadModule(module).catch((err: unknown) => {
        console.warn("[first-take preview] reload failed:", err);
      });
    }
  };

  /**
   * Polling (rather than file events) survives editors that save by replacing
   * the file. A change must hold for two polls so half-written files are skipped.
   */
  const poll = setInterval(() => {
    try {
      const signature = projectSignature({ state });
      if (signature === appliedSignature) {
        pendingSignature = null;
        return;
      }
      if (signature !== pendingSignature) {
        pendingSignature = signature;
        return;
      }
      refresh();
    } catch (err) {
      console.warn("[first-take preview] could not check video.json:", err);
    }
  }, POLL_INTERVAL_MS);

  const server = await createServer({
    configFile: false,
    root: appRoot,
    publicDir: false,
    plugins: [
      {
        name: "first-take-project",
        resolveId: (id: string) =>
          id === PROJECT_MODULE_ID ? resolvedModuleId : undefined,
        load: (id: string) =>
          id === resolvedModuleId ? buildProjectModule({ state }) : undefined,
      },
      previewApiPlugin({
        session: {
          getManifestPath: () => resolvedManifestPath,
          getContextRoot: () => resolvedCwd,
          getAssetsRoot: () =>
            path.resolve(
              path.dirname(resolvedManifestPath),
              state.manifest.assetsRoot ?? ".",
            ),
          listProjects: () =>
            discoverPreviewProjects({
              manifestPath: resolvedManifestPath,
              cwd: resolvedCwd,
            }),
          refresh,
          newVideoFolder: () =>
            path.relative(
              resolvedCwd,
              newVideoParentDir({
                manifestPath: resolvedManifestPath,
                cwd: resolvedCwd,
              }),
            ),
          createProject: ({ title }) =>
            createNeighbourVideo({
              title,
              manifestPath: resolvedManifestPath,
              cwd: resolvedCwd,
            }),
          openProject: ({ manifestPath: nextPath }) => {
            const resolved = path.resolve(nextPath);
            if (
              !isAllowedPreviewProject({
                candidatePath: resolved,
                currentManifestPath: resolvedManifestPath,
                cwd: resolvedCwd,
              })
            ) {
              return {
                ok: false,
                errors: ["That video is not in the current workspace"],
              };
            }
            if (
              sameManifestPath({
                left: resolved,
                right: resolvedManifestPath,
              })
            ) {
              return { ok: true };
            }
            const result = validateVideoFile({
              manifestPath: resolved,
              checkAssets: false,
            });
            if (!result.ok) return result;

            resolvedManifestPath = resolved;
            state = {
              manifestPath: resolved,
              manifest: result.manifest,
              revision: "",
              errors: [],
            };
            refresh();
            return { ok: true };
          },
        },
      }),
    ],
    // file: installs copy package tsconfigs that extend the monorepo base — force
    // automatic JSX so consumer previews do not fall back to classic React.createElement.
    esbuild: {
      jsx: "automatic",
    },
    server: {
      port,
      host: "127.0.0.1",
      open,
      strictPort: false,
    },
    define: {
      "window.__STORYBOARD_ASSET_BASE__": JSON.stringify("/"),
    },
    resolve: {
      alias: {
        ...storyboardAliases,
        "react/jsx-runtime": path.join(reactDir, "jsx-runtime.js"),
        "react/jsx-dev-runtime": path.join(reactDir, "jsx-dev-runtime.js"),
        react: reactDir,
        "react-dom": reactDomDir,
        "lucide-react": lucideEntry,
      },
    },
    optimizeDeps: {
      // The scanner cannot look inside the virtual module, so list components.
      entries: [
        "main.tsx",
        ...componentFiles({ state })
          .map((file) => file.absolute)
          .filter((file) => fs.existsSync(file)),
      ],
      // Everything the studio loads is listed up front. A dependency found
      // late makes Vite rebuild its cache and reload, which can leave two
      // copies of React running ("Invalid hook call" on the first open).
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "lucide-react",
      ],
    },
  });

  viteServer = server;

  await server.listen();
  const info = server.resolvedUrls;
  const url = info?.local?.[0] ?? `http://127.0.0.1:${port}`;
  console.log(`First Take preview: ${url}`);

  return {
    url,
    close: async () => {
      clearInterval(poll);
      await server.close();
    },
  };
}
