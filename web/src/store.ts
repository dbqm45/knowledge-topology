import { createContext, useContext } from "react";
import type { BodyArea, SceneData } from "./engine/core";
import type { AreaNode, Change, Issue, Snapshot, Topology } from "./types";

export interface Me { id: string; roles: string[]; groups: string[] }

export interface AppData {
  me: Me | null;
  topology: Topology;
  scene: SceneData;
  /** previous snapshot (for the evolution morph), when there is one */
  prev: { topology: Topology; scene: SceneData } | null;
  snapshots: Snapshot[];
  changes: Change[];
  issues: Issue[];
  thumbs: Record<string, string>;
  prevThumbs: Record<string, string>;
  areaByKey: Map<string, BodyArea>;
  nodeByKey: Map<string, AreaNode>;
  areaOfIssue: (i: Issue) => AreaNode | undefined;
  go: (view: string, arg?: string | null) => void;
  reload: () => void;
}

export const DataCtx = createContext<AppData | null>(null);
export const useData = () => useContext(DataCtx)!;
