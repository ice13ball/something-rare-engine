/// <reference types="vite/client" />

/** `creator` of src/content/basemapSources.json, injected by vite.config.ts (`define`). */
declare const __BASEMAP_CREATOR__: typeof import("./content/basemapSources.json")["creator"];

declare module "*.md?raw" {
  const content: string;
  export default content;
}

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
