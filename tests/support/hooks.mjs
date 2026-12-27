import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = new URL("../../", import.meta.url);

export async function resolve(specifier, context, next) {
  let target = specifier;
  if (specifier.startsWith("@/")) target = new URL(specifier.slice(2), root).href;
  else if (specifier.startsWith(".") && context.parentURL) target = new URL(specifier, context.parentURL).href;
  if (target.startsWith("file:") && !/\.[cm]?[jt]sx?$/.test(target)) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) {
      const candidate = target + ext;
      if (existsSync(fileURLToPath(candidate))) return next(pathToFileURL(fileURLToPath(candidate)).href, context);
    }
  }
  return next(target, context);
}
