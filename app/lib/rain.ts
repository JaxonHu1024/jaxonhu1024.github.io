import { createFrameRateGate } from "./motion-performance";

export function rainOnGlass(canvas: HTMLCanvasElement, scene: HTMLElement) {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const gate = createFrameRateGate(30);
  const finePointer = matchMedia("(pointer: fine)");
  const drops = Array.from({ length: 175 }, () => ({
    side: Math.random() > .5 ? 1 : -1,
    distance: .31 + Math.random() * .19,
    start: Math.random(),
    speed: .015 + Math.random() ** 3 * .1,
    size: .35 + Math.random() * .8,
  }));
  let frame = 0;
  let time = 0;
  let last = 0;
  let scale = 1;
  let pointerX = 0;
  let pointerY = 0;
  let offsetX = 0;
  let offsetY = 0;

  const size = new ResizeObserver(() => {
    scale = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
  });
  size.observe(canvas);

  function move(event: PointerEvent) {
    if (!finePointer.matches || event.pointerType === "touch") return;
    pointerX = (event.clientX / innerWidth - .5) * 11;
    pointerY = (event.clientY / innerHeight - .5) * 7;
  }

  const paint = (now: number) => {
    frame = requestAnimationFrame(paint);
    if (!gate.shouldRender(now)) return;
    time += Math.min(now - last, 70) / 1000;
    last = now;
    const { width, height } = canvas;
    if (Math.abs(pointerX - offsetX) + Math.abs(pointerY - offsetY) > .04) {
      offsetX += (pointerX - offsetX) * .14;
      offsetY += (pointerY - offsetY) * .14;
      scene.style.transform = `translate3d(${-offsetX}px, ${-offsetY}px, 0) scale(1.016)`;
    }
    context.clearRect(0, 0, width, height);
    const total = width < height ? 80 : drops.length;
    for (let index = 0; index < total; index++) {
      const drop = drops[index];
      const phase = (drop.start + time * drop.speed) % 1;
      const descent = phase ** 2;
      const left = (.5 + drop.distance * drop.side) * width + (Math.sin(descent * 13 + index) + offsetX) * scale;
      const top = descent * height * .79;
      const radius = drop.size * scale;
      context.fillStyle = drop.side > 0 && index % 3 ? "#ff7697" : "#88daff";
      context.globalAlpha = .46 * Math.sin(phase * Math.PI) * (.7 + .3 * Math.sin(time * 1.3 + index));
      context.beginPath();
      context.ellipse(left, top, radius, radius * (1 + phase * 1.9), 0, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha *= .34;
      context.fillRect(left, top, radius * .8, -descent * drop.speed * height * .52);
    }
    context.globalAlpha = 1;
  };
  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    window.removeEventListener("pointermove", move);
    scene.style.removeProperty("transform");
    offsetX = offsetY = pointerX = pointerY = 0;
    context.clearRect(0, 0, canvas.width, canvas.height);
  };
  return {
    play() {
      if (frame) return;
      gate.reset();
      last = performance.now();
      window.addEventListener("pointermove", move, { passive: true });
      frame = requestAnimationFrame(paint);
    },
    pause,
    destroy() {
      pause();
      size.disconnect();
    },
  };
}
