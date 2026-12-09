/// <reference types="vite/client" />

declare module "virtual:first-take/project" {
  export const manifest: import("@levi-putna/storyboard-schema").VideoManifest;
  export const manifestPath: string;
  export const revision: string;
  export const errors: string[];
  export const components: Record<
    string,
    import("react").ComponentType<Record<string, unknown>>
  >;
  export const componentErrors: Record<string, string>;
}
