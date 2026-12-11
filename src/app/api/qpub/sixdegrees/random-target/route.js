import { randomTarget } from "@/lib/sixdegrees-tmdb";
import { sixDegreesRoute } from "@/lib/sixdegrees-route";

export async function POST(request) {
  return sixDegreesRoute(request, randomTarget);
}
