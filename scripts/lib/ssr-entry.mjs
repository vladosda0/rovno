// Loads the build-time renderer (dist-ssr/public-pages.js, built by
// `vite build --ssr src/ssr/public-pages.tsx --outDir dist-ssr`).
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export function ssrEntryPath(root) {
  return path.join(root, "dist-ssr", "public-pages.js");
}

/** The renderer module, or null when the SSR bundle has not been built. */
export async function loadSsrEntry(root) {
  const file = ssrEntryPath(root);
  if (!existsSync(file)) return null;
  return await import(pathToFileURL(file).href);
}
