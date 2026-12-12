import { airportByIata, city, rankedRoutes, reliefSource, travelData, type TravelRoute } from "./flights";
import { drawRelief, frameRoute, mapScale, type Location, type Point, type Relief } from "./relief";

type Camera = Location & { distance: number };
type Surface = { data: Uint8ClampedArray; width: number; height: number };

const radian = Math.PI / 180;
const wrap = (degrees: number) => ((degrees % 360) + 540) % 360 - 180;

function focusRoute(route: TravelRoute): Camera {
  const start = airportByIata.get(route.from)!;
  const end = airportByIata.get(route.to)!;
  const delta = wrap(end.lng - start.lng);
  const span = Math.hypot(delta * Math.cos((start.lat + end.lat) / 2 * radian), end.lat - start.lat);
  return {
    lng: wrap(start.lng + delta / 2 + 1),
    lat: (start.lat + end.lat) / 2 - 5.5,
    distance: 1.54 + Math.max(0, span - 25) * .035,
  };
}

function projectToGlobe(center: Camera, radius: number, middle: number) {
  const { distance } = center;
  const focalLength = Math.sqrt(distance ** 2 - 1);
  const north = Math.sin(center.lat * radian);
  const forward = Math.cos(center.lat * radian);
  return ({ lat, lng }: Location): Point | null => {
    const longitude = (lng - center.lng) * radian;
    const parallel = Math.cos(lat * radian);
    const vertical = Math.sin(lat * radian);
    const depth = parallel * Math.cos(longitude);
    const facing = depth * forward + vertical * north;
    if (facing < 1 / distance) return null;
    const scale = radius * focalLength / (distance - facing);
    return {
      x: middle + scale * parallel * Math.sin(longitude),
      y: middle - scale * (vertical * forward - depth * north),
    };
  };
}

function paintEarth(context: CanvasRenderingContext2D, surface: Surface, center: Camera, size: number, relief?: Surface) {
  const { distance } = center;
  const focalLength = Math.sqrt(distance ** 2 - 1);
  const image = context.createImageData(size, size);
  const pixels = image.data;
  const radius = size * .46;
  const north = Math.sin(center.lat * radian);
  const forward = Math.cos(center.lat * radian);
  const offset = (wrap(center.lng) + 180) / 360;
  const { data, width, height } = surface;

  for (let row = 0; row < size; row++) {
    const vertical = (size / 2 - row - .5) / radius;
    for (let column = 0; column < size; column++) {
      const horizontal = (column + .5 - size / 2) / radius;
      const squared = horizontal ** 2 + vertical ** 2;
      const light = Math.max(0, (vertical - horizontal) * .72);
      const violet = Math.min(1, Math.max(0, .48 + horizontal * .77));
      const index = (row * size + column) * 4;
      let brightness = 0;
      const hash = Math.imul(index ^ (index >>> 16), 0x45d9f3b);
      const noise = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 24;
      const rim = Math.abs(squared - 1);
      let glow = (59 + (vertical + 1) * 37) / (1 + rim * 105)
        + (noise > 223 ? 390 / (1 + rim * 96) : 0);
      if (squared > 1) glow *= Math.max(0, 1 - rim * 6);
      if (squared <= 1) {
        const normal = Math.sqrt(1 - squared);
        const depth = (distance - normal) / (1 + squared / (focalLength ** 2));
        const up = vertical * depth / focalLength;
        const front = distance - depth;
        const longitude = Math.atan2(horizontal * depth / focalLength, front * forward - up * north);
        const latitude = Math.asin(Math.min(1, Math.max(-1, up * forward + front * north)));
        const textureX = ((offset + longitude / (2 * Math.PI) + 1) % 1) * width;
        const textureY = (.5 - latitude / Math.PI) * (height - 1);
        const floorX = Math.floor(textureX);
        const floorY = Math.min(height - 2, Math.floor(textureY));
        const sample = 4 * (floorY * width + floorX);
        const right = floorX === width - 1 ? sample - (width - 1) * 4 : sample + 4;
        const blendX = textureX - floorX;
        const blendY = textureY - floorY;
        const top = data[sample] + (data[right] - data[sample]) * blendX;
        const bottom = data[sample + width * 4] * (1 - blendX) + data[right + width * 4] * blendX;
        const tone = top + (bottom - top) * blendY;
        const seed = Math.imul(Math.floor(textureX * 5), 73856093) ^ Math.imul(Math.floor(textureY * 5), 19349663);
        const grain = (Math.imul(seed ^ (seed >>> 13), 1597334677) >>> 24) / 255;
        const land = Math.min(1, Math.max(0, (tone - 8) / 20));
        const ridge = Math.min(100, tone) - 40;
        const sparkle = grain * grain * grain * grain;
        brightness = land * (17 + ridge * .8 + (top - bottom) * .9) * (.82 + 1.65 * light ** 2);
        if (relief && land > 0) {
          const east = textureX * 360 / width - 180;
          const south = 66 - latitude / radian;
          if (east > 0 && east < 180 && south > 0 && south < 120) {
            const col = Math.floor(east * relief.width / 180);
            const line = Math.floor(south * relief.height / 120);
            const contour = relief.data[4 * (line * relief.width + col)];
            const mix = Math.min(1, east / 15, (180 - east) / 15, south / 8, (120 - south) / 8);
            brightness += (contour * (.7 + .48 * light) - brightness) * .88 * mix;
          }
        }
        glow += Math.max(0, tone - 55) * (.18 + 2.9 * sparkle)
          + land * sparkle * sparkle * (21 + 96 * (1 - normal));
      }
      pixels[index] = brightness * .93 + glow * (.08 + .68 * violet);
      pixels[index + 1] = brightness + glow * (1.14 - .91 * violet);
      pixels[index + 2] = brightness * 1.07 + glow * 1.8;
      pixels[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
}

function drawOrbit(context: CanvasRenderingContext2D, middle: number) {
  context.save();
  context.translate(middle, middle * 1.15);
  context.rotate(-.22);
  const orbit = context.createLinearGradient(-middle, 0, middle, 0);
  orbit.addColorStop(0, "#37c9ffa8");
  orbit.addColorStop(.5, "#7397ff50");
  orbit.addColorStop(1, "#cf85ffff");
  context.strokeStyle = orbit;
  context.lineWidth = .85;
  context.beginPath();
  context.ellipse(0, 0, middle * .98, middle * .31, 0, -.3, Math.PI + .41);
  context.stroke();
  context.fillStyle = "#fff";
  context.shadowColor = "#b362ff";
  context.shadowBlur = 9;
  context.beginPath();
  context.arc(middle * .98 * Math.cos(.58), middle * .31 * Math.sin(.58), 2.5, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawNetwork(
  context: CanvasRenderingContext2D, width: number, height: number,
  project: (place: Location) => Point | null, route: TravelRoute, flat: boolean,
) {
  const middle = width / 2;
  const radius = width * .46;
  context.save();
  if (!flat) {
    drawOrbit(context, middle);
    context.beginPath();
    context.arc(middle, middle, radius, 0, 2 * Math.PI);
    context.clip();
  }
  const points = new Map(travelData.airports.map(airport => [airport.iata, project(airport)]));
  const scale = Math.min(1.35, Math.max(.66, height / 810));
  const hits: { index: number; path: Path2D }[] = [];
  let planePath = "";
  const drawArc = (item: TravelRoute, index: number) => {
    const start = points.get(item.from);
    const end = points.get(item.to);
    if (!start || !end) return;
    const active = route === item;
    const left = start.x < end.x ? start : end;
    const right = left === start ? end : start;
    const bend = active ? .42 : .19;
    const controlX = (left.x + right.x) / 2 + (right.y - left.y) * bend;
    const controlY = Math.max(flat ? height * .036 : 0, (left.y + right.y) / 2 - (right.x - left.x) * bend);
    const curve = `M${left.x} ${left.y} Q${controlX} ${controlY} ${right.x} ${right.y}`;
    const path = new Path2D(curve);
    hits.push({ index, path });
    context.save();
    if (active) {
      context.shadowColor = "#ff500b";
      context.shadowBlur = 8 * scale;
      if (Math.hypot(left.x - right.x, left.y - right.y) > 42 * scale) planePath = curve;
    }
    context.lineWidth = (active ? 2.8 : .95) * scale;
    context.strokeStyle = active ? "#ff993f" : flat ? "#ffd2b596" : "#8adaff9c";
    if (!active && (item.from === route.from || item.to === route.from || item.from === route.to || item.to === route.to)) {
      context.globalAlpha = .52;
    }
    context.stroke(path);
    context.restore();
  };
  rankedRoutes.forEach((item, index) => {
    if (item !== route) drawArc(item, index);
  });
  drawArc(route, rankedRoutes.indexOf(route));
  for (const [code, point] of points) {
    if (!point) continue;
    const selected = code === route.from || code === route.to;
    const warm = flat || selected;
    const dot = (selected ? 4.8 : flat ? 1.65 : 1.9) * scale;
    const glow = context.createRadialGradient(point.x, point.y, 0, point.x, point.y, dot * 5);
    glow.addColorStop(0, "#ffead6");
    glow.addColorStop(.16, warm ? "#ff8f42" : "#98f5ff");
    glow.addColorStop(.35, warm ? "#ff4b0b72" : "#1ca8ff70");
    glow.addColorStop(1, "#ff450000");
    context.fillStyle = glow;
    context.fillRect(point.x - dot * 5, point.y - dot * 5, dot * 10, dot * 10);
    context.beginPath();
    context.arc(point.x, point.y, dot * .74, 0, 2 * Math.PI);
    context.fillStyle = selected ? "#fff" : warm ? "#ffd3ac" : "#c8faff";
    context.fill();
    if (selected) {
      context.lineWidth = .8;
      for (const factor of [2.4, 4.2]) {
        context.strokeStyle = factor < 3 ? "#ff984098" : "#ffaa5450";
        context.beginPath();
        context.arc(point.x, point.y, dot * factor, 0, 2 * Math.PI);
        context.stroke();
      }
    }
  }
  context.restore();
  const from = points.get(route.from);
  const to = points.get(route.to);
  if (from && to) {
    context.font = `500 ${Math.max(11, 18 * scale)}px "IBM Plex Mono", monospace`;
    context.textBaseline = "middle";
    context.fillStyle = "white";
    context.lineWidth = 3;
    context.strokeStyle = "#05070b";
    const labels: Point[] = [];
    const label = (point: Point, code: string, side: number) => {
      if (point.x < 0 || point.x > width || point.y < 0 || point.y > height) return;
      const name = city(code).replaceAll("'", "’");
      const detail = flat && width > 750;
      const labelWidth = Math.max(context.measureText(code).width, detail ? context.measureText(name).width * .71 : 0);
      const extent = Math.sqrt(Math.max(0, radius ** 2 - (point.y - middle) ** 2));
      const shift = point.x + side * ((detail ? 27 : 15) * scale + labelWidth / 2);
      const nearEdge = !flat && Math.abs(shift - middle) + labelWidth / 2 > extent;
      const left = Math.max(detail ? width * .19 : 6, Math.min(width - labelWidth - 6, shift - labelWidth / 2));
      const baseline = Math.max(16, Math.min(height - 26, point.y + (detail ? -35 : nearEdge ? 18 : -12) * scale));
      labels.push({ x: left + labelWidth / 2, y: baseline });
      context.save();
      if (detail) {
        context.beginPath();
        context.moveTo(point.x, point.y - 6);
        context.lineTo(side < 0 ? left + labelWidth + 4 : left - 4, baseline + 6);
        context.strokeStyle = "#eee9";
        context.lineWidth = 1;
        context.stroke();
        context.strokeStyle = "#080809";
        context.lineWidth = 4;
      }
      context.strokeText(code, left, baseline);
      context.fillText(code, left, baseline);
      if (detail) {
        context.font = `${13 * scale}px "IBM Plex Mono", monospace`;
        context.strokeText(name, left, baseline + 18 * scale);
        context.fillText(name, left, baseline + 18 * scale);
      }
      context.restore();
    };
    label(from, route.from, from.x < to.x ? -1 : 1);
    label(to, route.to, from.x < to.x ? 1 : -1);
    if (flat && width > 900) {
      context.font = `500 ${Math.max(12, 13 * scale)}px "IBM Plex Mono", monospace`;
      for (const code of ["XIY", "HGH", "SIN", "SYD"]) {
        const point = points.get(code);
        if (!point || point === from || point === to) continue;
        const offset = code === "XIY" ? -39 : 11;
        const left = point.x + offset * scale;
        const baseline = point.y - 14 * scale;
        if (left < width * .25 || left > width * .85 || baseline < height * .14 || baseline > height * .84) continue;
        if (labels.some(label => Math.abs(label.x - left) < 115 * scale && Math.abs(label.y - baseline) < 60 * scale)) continue;
        context.strokeText(code, left, baseline);
        context.fillText(code, left, baseline);
      }
    }
  }
  return { hits, planePath };
}

export function mountGlobe(canvas: HTMLCanvasElement, onPick: (index: number) => void) {
  const context = canvas.getContext("2d");
  const source = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!context || !source || !rankedRoutes.length) {
    canvas.dataset.globeReady = "error";
    return;
  }
  const texture = new Image();
  const terrain = new Image();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let surface: Surface | undefined;
  let contours: Surface | undefined;
  let route = rankedRoutes[0];
  let center = focusRoute(route);
  let relief: Relief | undefined;
  let drag: { id: number; left: number; top: number; start: Location } | undefined;
  let hits: ReturnType<typeof drawNetwork>["hits"] = [];
  let frame = 0;
  let visible = false;
  let dirty = true;
  let travel: { start: Camera; target: Camera; time: number } | undefined;

  function draw(now: number) {
    frame = 0;
    if (!context || !surface || !visible || document.hidden) return;
    if (travel) {
      const progress = reduced.matches ? 1 : Math.max(0, Math.min(1, (now - travel.time) / 425));
      const ease = 1 - (1 - progress) ** 3;
      center = {
        lng: travel.start.lng + ease * wrap(travel.target.lng - travel.start.lng),
        lat: travel.start.lat + ease * (travel.target.lat - travel.start.lat),
        distance: travel.start.distance + ease * (travel.target.distance - travel.start.distance),
      };
      if (progress === 1) travel = undefined;
    }
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const limit = relief ? 2304 : drag || travel ? 400 : 1180;
    const resolution = Math.min(limit, Math.round(width * Math.min(2, devicePixelRatio)));
    const ratio = resolution / width;
    if (canvas.width !== resolution) canvas.width = resolution;
    if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!relief) paintEarth(context, surface, center, resolution, contours);
    const project = relief
      ? drawRelief(context, relief, width, height)
      : projectToGlobe(center, width * .46, width / 2);
    const network = drawNetwork(context, width, height, project, route, Boolean(relief));
    hits = network.hits;
    const path = network.planePath;
    canvas.parentElement?.style.setProperty("--flight-path", path ? `path("${path}")` : "none");
    canvas.dataset.plane = String(Boolean(path));
    canvas.dataset.globeReady = "true";
    canvas.tabIndex = 0;
    canvas.removeAttribute("aria-disabled");
    canvas.dataset.motion = reduced.matches ? "reduced" : drag ? "dragging" : travel ? "moving" : "idle";
    const { lng, lat } = relief ?? center;
    canvas.setAttribute("aria-valuenow", String(Math.round(wrap(lng))));
    canvas.setAttribute("aria-valuetext", `${Math.abs(Math.round(wrap(lng)))}° ${wrap(lng) < 0 ? "west" : "east"}, ${Math.abs(Math.round(lat))}° ${lat < 0 ? "south" : "north"}`);
    dirty = false;
    if (travel) schedule();
  }

  function schedule() {
    dirty = true;
    if (!frame && visible && !document.hidden && surface) frame = requestAnimationFrame(draw);
  }
  function activity() {
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      drag = undefined;
      canvas.dataset.motion = "paused";
    } else if (dirty || canvas.dataset.motion === "paused") schedule();
  }
  function focus(index: number) {
    route = rankedRoutes[index];
    drag = undefined;
    const target = focusRoute(route);
    if (relief) {
      frameRoute(relief, route, canvas.clientWidth, canvas.clientHeight);
      center = target;
    } else if (surface && visible && !document.hidden) {
      travel = { start: center, target, time: performance.now() };
    } else {
      travel = undefined;
      center = target;
    }
    schedule();
  }
  function rotate(lng: number, lat: number) {
    travel = undefined;
    if (relief) {
      relief.lng = Math.min(171, Math.max(9, lng));
      relief.lat = Math.min(59, Math.max(-48, lat));
    } else {
      center = { ...center, lng: wrap(lng), lat: Math.min(85, Math.max(-85, lat)) };
    }
    schedule();
  }
  function zoom(step: number) {
    if (!relief) return;
    const zoom = Math.min(5, Math.max(1, relief.zoom * 1.5 ** step));
    if (zoom === 1) {
      relief.lng = 91;
      relief.lat = 6;
    } else if (relief.zoom === 1 && step > 0) {
      const target = focusRoute(route);
      relief.lng = target.lng;
      relief.lat = target.lat + 5.5;
    }
    relief.zoom = zoom;
    schedule();
  }
  function down(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || !surface) return;
    travel = undefined;
    drag = { id: event.pointerId, left: event.clientX, top: event.clientY, start: { ...(relief ?? center) } };
    canvas.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    const unit = canvas.clientWidth / 96;
    const scale = relief ? mapScale(canvas.clientWidth, canvas.clientHeight, relief.zoom) : { x: unit, y: unit };
    rotate(drag.start.lng - (event.clientX - drag.left) / scale.x,
      drag.start.lat + (event.clientY - drag.top) / scale.y);
  }
  function release(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    if (event.type === "pointerup" && Math.hypot(event.clientX - drag.left, event.clientY - drag.top) < 5 && context) {
      context.save();
      context.resetTransform();
      context.lineWidth = event.pointerType === "touch" ? 32 : 13;
      const hit = hits.find(item => context.isPointInStroke(item.path, event.offsetX, event.offsetY));
      context.restore();
      if (hit) {
        if (hit.index === rankedRoutes.indexOf(route)) focus(hit.index);
        else onPick(hit.index);
      }
    }
    drag = undefined;
    schedule();
  }
  function key(event: KeyboardEvent) {
    const { lng, lat } = relief ?? center;
    if (event.key === "Home" || event.key === "Enter") focus(rankedRoutes.indexOf(route));
    else if (event.key === "ArrowLeft") rotate(lng - 10, lat);
    else if (event.key === "ArrowRight") rotate(lng + 10, lat);
    else if (event.key === "ArrowUp") rotate(lng, lat + 10);
    else if (event.key === "ArrowDown") rotate(lng, lat - 10);
    else if (relief && ["+", "=", "-"].includes(event.key)) zoom(event.key === "-" ? -1 : 1);
    else return;
    event.preventDefault();
  }

  const observer = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    activity();
  });
  const resize = new ResizeObserver(() => {
    if (relief) frameRoute(relief, route, canvas.clientWidth, canvas.clientHeight);
    schedule();
  });
  observer.observe(canvas);
  resize.observe(canvas);
  document.addEventListener("visibilitychange", activity);
  reduced.addEventListener("change", schedule);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);
  canvas.addEventListener("keydown", key);
  const sample = (image: HTMLImageElement) => {
    source.canvas.width = image.naturalWidth;
    source.canvas.height = image.naturalHeight;
    source.drawImage(image, 0, 0);
    const pixels = source.getImageData(0, 0, image.naturalWidth, image.naturalHeight);
    source.canvas.width = 0;
    return pixels;
  };
  terrain.onload = () => {
    contours ??= sample(terrain);
    canvas.dataset.terrain = "ready";
    if (!relief) schedule();
  };
  terrain.onerror = () => { canvas.dataset.terrain = "fallback"; };
  texture.onload = () => {
    surface = sample(texture);
    schedule();
    if (window.matchMedia("(min-width: 901px)").matches) {
      terrain.fetchPriority = "low";
      terrain.src = reliefSource;
    }
  };
  texture.onerror = () => { canvas.dataset.globeReady = "error"; };
  texture.fetchPriority = "low";
  texture.src = "/assets/atlas-surface.webp";
  return {
    focus,
    zoom,
    setRelief(image: HTMLImageElement | null) {
      travel = undefined;
      drag = undefined;
      relief = image ? { image, zoom: 1, lng: 91, lat: 6 } : undefined;
      if (image && !contours) contours = sample(image);
      if (relief) frameRoute(relief, route, canvas.clientWidth, canvas.clientHeight);
      cancelAnimationFrame(frame);
      draw(performance.now());
    },
    dispose() {
      texture.onload = texture.onerror = null;
      terrain.onload = terrain.onerror = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      reduced.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", activity);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", release);
      canvas.removeEventListener("pointercancel", release);
      canvas.removeEventListener("lostpointercapture", release);
      canvas.removeEventListener("keydown", key);
    },
  };
}
