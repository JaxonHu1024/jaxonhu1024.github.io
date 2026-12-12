import { airportByIata, type TravelRoute } from "./flights";

export type Location = { lat: number; lng: number };
export type Point = { x: number; y: number };
export type Relief = Location & { image: HTMLImageElement; zoom: number };

export function frameRoute(view: Relief, route: TravelRoute, width: number, height: number) {
  const from = airportByIata.get(route.from)!;
  const to = airportByIata.get(route.to)!;
  const compact = width <= height;
  const longitudeSpan = Math.abs(from.lng - to.lng);
  const latitudeSpan = Math.abs(from.lat - to.lat);
  const detail = Math.min(85 / Math.max(1, longitudeSpan), 66 / Math.max(1, latitudeSpan));
  view.zoom = Math.max(1, Math.min(compact ? 2.25 : 1, detail));
  const weight = compact ? Math.min(1, (view.zoom - 1) * 4) : 0;
  view.lng = 91 + ((from.lng + to.lng) / 2 - 91) * weight;
  view.lat = 6 + ((from.lat + to.lat) / 2 - 6) * weight;
}

export function mapScale(width: number, height: number, zoom: number) {
  const compact = width <= height;
  return {
    x: width * zoom / (compact ? 149 : 177),
    y: height * zoom / (compact ? 126 : 132),
  };
}

export function drawRelief(
  context: CanvasRenderingContext2D, view: Relief, width: number, height: number,
) {
  const compact = width <= height;
  const scale = mapScale(width, height, view.zoom);
  const lean = compact ? 0 : scale.x / 3;
  const left = width * (compact ? .5 : .54) - view.lng * scale.x + (66 - view.lat) * lean;
  const top = height * (compact ? .5 : .52) - (66 - view.lat) * scale.y;
  context.fillStyle = "#000";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.save();
  context.transform(scale.x, 0, -lean, scale.y, left, top);
  context.drawImage(view.image, 0, 0, 180, 120);
  context.restore();
  const sides = context.createLinearGradient(0, 0, width, 0);
  sides.addColorStop(0, "#000");
  sides.addColorStop(compact ? .1 : .17, compact ? "#0000" : "#000e");
  sides.addColorStop(.29, "#0000");
  sides.addColorStop(.86, "#0000");
  sides.addColorStop(1, "#000");
  context.fillStyle = sides;
  context.fillRect(0, 0, width, height);
  const shade = context.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(compact ? 0 : .07, "#000");
  shade.addColorStop(.2, "#0000");
  shade.addColorStop(.82, "#0000");
  shade.addColorStop(1, "#000");
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);
  return ({ lng, lat }: Location): Point => ({
    x: left + lng * scale.x - (66 - lat) * lean,
    y: top + (66 - lat) * scale.y,
  });
}
