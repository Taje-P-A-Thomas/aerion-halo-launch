// Test loader (Node strips the TypeScript types itself): "@/..." resolves from the project root and
// extensionless imports find their .ts file, as they do in Next.js.
import { register } from "node:module";

register("./hooks.mjs", import.meta.url);
