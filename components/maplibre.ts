import * as maplibre from "maplibre-gl";

let configured = false;

export async function loadMapLibre() {
  if (!configured) {
    maplibre.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
    maplibre.setWorkerCount(1);
    configured = true;
  }
  return maplibre;
}
