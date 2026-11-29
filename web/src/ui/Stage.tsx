import { useEffect, useRef, type ReactNode } from "react";
import { webglAvailable } from "../engine/core";
import { mountStage, type StageContext, type Tick } from "../engine/viewport";

const GL = typeof document !== "undefined" && webglAvailable();

/** Hosts the shared WebGL viewport. `deps` decide when the scene is rebuilt. */
export default function Stage({ setup, deps, className, children, fallback }: {
  setup: (ctx: StageContext) => Tick | void; deps: unknown[]; className?: string; children?: ReactNode; fallback?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!GL || !ref.current) return;
    return mountStage(ref.current, setup);
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className={className}>
      {!GL && <div className="nogl">{fallback ?? "Ta przeglądarka nie obsługuje WebGL. Użyj widoku 2D."}</div>}
      {children}
    </div>
  );
}
export const hasWebGL = GL;
