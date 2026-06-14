import { Composition } from "remotion";
import { DrSiemShowcase } from "./Showcase";

export const FPS = 30;
export const DURATION_IN_FRAMES = 90 * FPS;

export function RemotionRoot() {
  return (
    <Composition
      id="DrSiemShowcase"
      component={DrSiemShowcase}
      durationInFrames={DURATION_IN_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
  );
}
