import { useMemo } from "react";
import { logoSvg, type LogoSize, type LogoTheme } from "../brand/logo";

export default function Logo({ size = 30, variant = "icon", theme = "dark", title }: { size?: number; variant?: LogoSize; theme?: LogoTheme; title?: string }) {
  const svg = useMemo(() => logoSvg(theme, variant, "kt-ui").replace("<svg ", `<svg width="${size}" height="${size}" `), [size, variant, theme]);
  return <span className="logo-mark" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true} dangerouslySetInnerHTML={{ __html: svg }} />;
}
