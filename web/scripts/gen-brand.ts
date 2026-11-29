// Generates brand assets from src/brand/logo.ts (single source of truth).
// Run: npm run brand   (Node >= 22.6, uses --experimental-strip-types)
import { writeFileSync } from "node:fs";
import { appIconSvg, logoSvg } from "../src/brand/logo.ts";

const out = (name: string, svg: string) => writeFileSync(new URL(`../public/${name}`, import.meta.url), svg + "\n");

out("favicon.svg", logoSvg("dark", "mini", "fav"));
out("brand/logo.svg", logoSvg("dark", "full", "logo"));
out("brand/logo-light.svg", logoSvg("light", "full", "logo-l"));
out("brand/logo-icon.svg", logoSvg("dark", "icon", "logo-i"));
out("brand/logo-mono.svg", logoSvg("mono", "icon", "logo-m"));
out("brand/logo-mono-dark.svg", logoSvg("monoDark", "icon", "logo-md"));
out("brand/app-icon.svg", appIconSvg());
console.log("brand assets written to web/public");
