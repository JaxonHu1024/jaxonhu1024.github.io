import travelData from "../data/travel.generated.json";

export { travelData };
export const reliefSource = "/assets/atlas-relief.webp";
export type TravelAirport = (typeof travelData.airports)[number];
export type TravelRoute = (typeof travelData.routes)[number];

export const airportByIata = new Map(travelData.airports.map(airport => [airport.iata, airport]));
export const routeId = (route: TravelRoute) => `${route.from}-${route.to}`;
export const routeById = new Map(travelData.routes.map(route => [routeId(route), route]));
export const rankedRoutes = [...travelData.routes].sort((first, second) => second.count - first.count);
export const city = (code: string) => airportByIata.get(code)?.city.split(/ \(|\//)[0] ?? code;

export function describeFlights(count: number) {
  return `${count} ${count === 1 ? "flight" : "flights"}`;
}
