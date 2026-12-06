import { useSyncExternalStore } from "react";
import { currentPose, type Pose } from "./pose.ts";

const subscribe = (cb: () => void) => {
  window.addEventListener("duo-pose", cb);
  return () => window.removeEventListener("duo-pose", cb);
};

/** The Duo pose (app/duo/pose.ts), or null on every other device. */
export function useDuoPose(): Pose | null {
  return useSyncExternalStore(subscribe, currentPose, () => null);
}
