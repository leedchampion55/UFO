"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { loadMapLibre } from "@/components/maplibre";
import { CORNWALL_BOUNDS, CORNWALL_INITIAL_BOUNDS, MAP_STYLE_URL } from "@/lib/map-data";

type Props = {
  latitude: number | null;
  longitude: number | null;
  locationLabel: string | null;
  visible: boolean;
  canPublish: boolean;
  title: string;
  category: string;
  date: string | null;
};

export function AdminMapEditor({ latitude: initialLatitude, longitude: initialLongitude, locationLabel: initialLocationLabel, visible, canPublish, title, category, date }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const [latitude, setLatitude] = useState<number | "">(initialLatitude ?? "");
  const [longitude, setLongitude] = useState<number | "">(initialLongitude ?? "");
  const [locationLabel, setLocationLabel] = useState(initialLocationLabel ?? "");
  const [mapFailed, setMapFailed] = useState(false);

  function setPoint(nextLongitude: number, nextLatitude: number) {
    const roundedLongitude = Number(nextLongitude.toFixed(3));
    const roundedLatitude = Number(nextLatitude.toFixed(3));
    setLongitude(roundedLongitude);
    setLatitude(roundedLatitude);
    markerRef.current?.setLngLat([roundedLongitude, roundedLatitude]);
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let active = true;
    void loadMapLibre().then((maplibre) => {
      if (!active || !containerRef.current) return;
      const map = new maplibre.Map({ container: containerRef.current, style: MAP_STYLE_URL, bounds: CORNWALL_INITIAL_BOUNDS, fitBoundsOptions: { padding: 24 }, maxBounds: [[CORNWALL_BOUNDS.west, CORNWALL_BOUNDS.south], [CORNWALL_BOUNDS.east, CORNWALL_BOUNDS.north]], minZoom: 6.4, maxZoom: 16, attributionControl: false });
      mapRef.current = map;
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      map.addControl(new maplibre.AttributionControl({ compact: true, customAttribution: '<a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a>' }));
      const marker = new maplibre.Marker({ color: "#a4ff45", draggable: true });
      markerRef.current = marker;
      if (typeof initialLatitude === "number" && typeof initialLongitude === "number") marker.setLngLat([initialLongitude, initialLatitude]).addTo(map);
      map.on("click", (event) => {
        if (!marker.getElement().isConnected) marker.setLngLat(event.lngLat).addTo(map);
        setPoint(event.lngLat.lng, event.lngLat.lat);
      });
      marker.on("dragend", () => { const point = marker.getLngLat(); setPoint(point.lng, point.lat); });
      map.on("error", () => { if (active && !map.loaded()) setMapFailed(true); });
    }).catch(() => { if (active) setMapFailed(true); });
    return () => { active = false; mapRef.current?.remove(); mapRef.current = null; markerRef.current = null; };
  }, [initialLatitude, initialLongitude]);

  function updateNumeric(kind: "latitude" | "longitude", value: string) {
    const parsed = value === "" ? "" : Number(value);
    if (kind === "latitude") setLatitude(parsed);
    else setLongitude(parsed);
    const nextLatitude = kind === "latitude" ? parsed : latitude;
    const nextLongitude = kind === "longitude" ? parsed : longitude;
    if (typeof nextLatitude === "number" && typeof nextLongitude === "number") {
      if (!markerRef.current?.getElement().isConnected) markerRef.current?.setLngLat([nextLongitude, nextLatitude]).addTo(mapRef.current!);
      else markerRef.current?.setLngLat([nextLongitude, nextLatitude]);
      mapRef.current?.easeTo({ center: [nextLongitude, nextLatitude] });
    }
  }

  return <div className="admin-map-editor">
    <div className="admin-map-canvas" ref={containerRef} aria-label="Choose a deliberately generalised public encounter location" />
    {mapFailed && <p className="community-alert">The basemap is unavailable. Coordinates can still be entered manually.</p>}
    <p className="map-admin-note">Click the map or drag the marker. Coordinates are rounded to three decimal places; choose a general area, never a home or exact witness position.</p>
    <div className="form-row">
      <div className="form-field"><label htmlFor="publicMapLatitude">Public latitude</label><input id="publicMapLatitude" name="publicMapLatitude" type="number" step="0.001" min={CORNWALL_BOUNDS.south} max={CORNWALL_BOUNDS.north} value={latitude} onChange={(event) => updateNumeric("latitude", event.target.value)} /></div>
      <div className="form-field"><label htmlFor="publicMapLongitude">Public longitude</label><input id="publicMapLongitude" name="publicMapLongitude" type="number" step="0.001" min={CORNWALL_BOUNDS.west} max={CORNWALL_BOUNDS.east} value={longitude} onChange={(event) => updateNumeric("longitude", event.target.value)} /></div>
    </div>
    <div className="form-field"><label htmlFor="publicMapLocationLabel">Public location label</label><input id="publicMapLocationLabel" name="publicMapLocationLabel" maxLength={120} value={locationLabel} onChange={(event) => setLocationLabel(event.target.value)} placeholder="For example: Near St Ives, west Cornwall" /></div>
    <label className="check-field"><input type="checkbox" name="publicMapVisible" defaultChecked={visible} disabled={!canPublish} /><span>Show this deliberately generalised marker on the public map</span></label>
    {!canPublish && <p className="map-admin-note">Publish the encounter before making its marker visible. You can prepare a hidden location now.</p>}
    <article className="admin-map-public-preview"><p className="eyebrow">Public card preview</p><p className="card-category">{category}</p><h3>{title}</h3><p>{locationLabel || "Add a public location label"}{date ? ` · ${date}` : ""}</p><small>Only the deliberately generalised label and marker will be shown.</small></article>
  </div>;
}
