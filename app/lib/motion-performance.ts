const FRAME_TIME_TOLERANCE_MS = 0.5;

export function createFrameRateGate(maxFramesPerSecond: number) {
  const frameInterval = 1000 / maxFramesPerSecond;
  let nextFrameAt: number | null = null;

  return {
    reset() {
      nextFrameAt = null;
    },
    shouldRender(timestamp: number) {
      if (nextFrameAt === null) {
        nextFrameAt = timestamp + frameInterval;
        return true;
      }

      if (timestamp + FRAME_TIME_TOLERANCE_MS < nextFrameAt) return false;

      const overdueBy = timestamp - nextFrameAt;
      nextFrameAt = overdueBy > frameInterval * 2
        ? timestamp + frameInterval
        : nextFrameAt + frameInterval;
      return true;
    },
  };
}
