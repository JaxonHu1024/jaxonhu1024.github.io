import assert from "node:assert/strict";
import test from "node:test";

import { createFrameRateGate } from "../app/lib/motion-performance.ts";

test("the frame gate keeps one second of 60 Hz callbacks near each visual budget", () => {
  const timestamps = Array.from({ length: 61 }, (_, index) => index * (1000 / 60));
  const mobileGate = createFrameRateGate(30);
  const desktopGate = createFrameRateGate(45);

  const mobileFrames = timestamps.filter((timestamp) => mobileGate.shouldRender(timestamp));
  const desktopFrames = timestamps.filter((timestamp) => desktopGate.shouldRender(timestamp));

  assert.ok(mobileFrames.length >= 30 && mobileFrames.length <= 31, mobileFrames.length);
  assert.ok(desktopFrames.length >= 45 && desktopFrames.length <= 46, desktopFrames.length);
});

test("the frame gate restarts cleanly after an offscreen pause", () => {
  const gate = createFrameRateGate(30);

  assert.equal(gate.shouldRender(0), true);
  assert.equal(gate.shouldRender(16), false);
  gate.reset();
  assert.equal(gate.shouldRender(17), true);
});
