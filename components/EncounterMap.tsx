"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap, MapGeoJSONFeature } from "maplibre-gl";
import { loadMapLibre } from "@/components/maplibre";
import { categoryMapStyle, CORNWALL_BOUNDS, CORNWALL_INITIAL_BOUNDS, encountersToGeoJson, filterMapEncounters, MAP_CATEGORIES, MAP_CLUSTER_OPTIONS, MAP_STYLE_URL, type PublicMapEncounter } from "@/lib/map-data";

const SOURCE_ID = "published-encounters";

function encounterFromFeature(feature: MapGeoJSONFeature, encounters: PublicMapEncounter[]) {
  const slug = feature.properties?.slug;
  return typeof slug === "string" ? encounters.find((encounter) => encounter.slug === slug) ?? null : null;
}

export function EncounterMap({ encounters }: { encounters: PublicMapEncounter[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const encountersRef = useRef(encounters);
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState<PublicMapEncounter | null>(null);
  const [mapState, setMapState] = useState<"loading" | "ready" | "degraded" | "failed">("loading");
  const [mapAttempt, setMapAttempt] = useState(0);
  const filtered = useMemo(() => filterMapEncounters(encounters, category), [encounters, category]);
  const visibleSelected = selected && filtered.some((encounter) => encounter.slug === selected.slug) ? selected : null;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let active = true;
    let styleReady = false;
    let resizeObserver: ResizeObserver | undefined;
    setMapState("loading");
    void loadMapLibre().then((maplibre) => {
      if (!active || !containerRef.current) return;
      const map = new maplibre.Map({
        container: containerRef.current,
        style: MAP_STYLE_URL,
        bounds: CORNWALL_INITIAL_BOUNDS,
        fitBoundsOptions: { padding: 32 },
        maxBounds: [[CORNWALL_BOUNDS.west, CORNWALL_BOUNDS.south], [CORNWALL_BOUNDS.east, CORNWALL_BOUNDS.north]],
        minZoom: 6.4,
        maxZoom: 16,
        attributionControl: false,
        cooperativeGestures: true,
      });
      mapRef.current = map;
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      map.addControl(new maplibre.AttributionControl({ compact: true, customAttribution: '<a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a>' }), "bottom-right");
      map.on("style.load", () => {
        if (!active) return;
        styleReady = true;
        if (!map.getSource(SOURCE_ID)) {
          map.addSource(SOURCE_ID, { type: "geojson", data: encountersToGeoJson(encountersRef.current), ...MAP_CLUSTER_OPTIONS });
          map.addLayer({ id: "encounter-clusters", type: "circle", source: SOURCE_ID, filter: ["has", "point_count"], paint: { "circle-color": "#15323b", "circle-radius": ["step", ["get", "point_count"], 18, 10, 23, 30, 29], "circle-stroke-color": "#a4ff45", "circle-stroke-width": 2, "circle-opacity": 0.94 } });
          map.addLayer({ id: "encounter-cluster-count", type: "symbol", source: SOURCE_ID, filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 13 }, paint: { "text-color": "#f2e9d8" } });
          map.addLayer({ id: "encounter-points-glow", type: "circle", source: SOURCE_ID, filter: ["!", ["has", "point_count"]], paint: { "circle-radius": 13, "circle-color": ["get", "colour"], "circle-opacity": 0.18, "circle-blur": 0.5 } });
          map.addLayer({ id: "encounter-points", type: "circle", source: SOURCE_ID, filter: ["!", ["has", "point_count"]], paint: { "circle-radius": 7, "circle-color": ["get", "colour"], "circle-stroke-color": "#071118", "circle-stroke-width": 2 } });
          map.on("click", "encounter-clusters", async (event) => {
            const feature = map.queryRenderedFeatures(event.point, { layers: ["encounter-clusters"] })[0];
            const clusterId = Number(feature?.properties?.cluster_id);
            if (!Number.isFinite(clusterId)) return;
            const zoom = await (map.getSource(SOURCE_ID) as GeoJSONSource).getClusterExpansionZoom(clusterId);
            if (feature.geometry.type === "Point") map.easeTo({ center: feature.geometry.coordinates as [number, number], zoom, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450 });
          });
          map.on("click", "encounter-points", (event) => {
            const encounter = event.features?.[0] ? encounterFromFeature(event.features[0], encountersRef.current) : null;
            if (encounter) setSelected(encounter);
          });
          for (const layer of ["encounter-clusters", "encounter-points"]) {
            map.on("mouseenter", layer, () => { map.getCanvas().style.cursor = "pointer"; });
            map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; });
          }
        }
        setMapState("ready");
      });
      map.on("error", () => {
        if (!active) return;
        // Style/worker failures prevent initialization and need an explicit retry.
        // Tile, sprite and glyph failures after style initialization are normally
        // recoverable and must not permanently cover an otherwise usable map.
        setMapState(styleReady ? "degraded" : "failed");
      });
      map.on("idle", () => { if (active && styleReady) setMapState("ready"); });
      resizeObserver = new ResizeObserver(() => map.resize());
      resizeObserver.observe(containerRef.current);
    }).catch(() => { if (active) setMapState("failed"); });
    return () => {
      active = false;
      resizeObserver?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [mapAttempt]);

  useEffect(() => {
    encountersRef.current = filtered;
    const source = mapRef.current?.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    source?.setData(encountersToGeoJson(filtered));
  }, [filtered]);

  function focusEncounter(encounter: PublicMapEncounter) {
    setSelected(encounter);
    mapRef.current?.easeTo({ center: [encounter.longitude, encounter.latitude], zoom: Math.max(mapRef.current.getZoom(), 10), duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450 });
  }

  function resetMap() {
    setSelected(null);
    mapRef.current?.fitBounds(CORNWALL_INITIAL_BOUNDS, { padding: 32, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450 });
  }

  return <>
    <section className="map-panel" aria-labelledby="map-filter-heading">
      <div className="map-toolbar">
        <div><p className="eyebrow" id="map-filter-heading">Plot the unexplained</p><p>{filtered.length} approved {filtered.length === 1 ? "encounter" : "encounters"}</p></div>
        <div className="map-filters" role="group" aria-label="Filter map by encounter category">
          <button type="button" className={category === "all" ? "active" : ""} onClick={() => setCategory("all")}>All</button>
          {Object.entries(MAP_CATEGORIES).map(([slug, item]) => <button type="button" className={category === slug ? "active" : ""} onClick={() => setCategory(slug)} key={slug}><span style={{ "--marker-colour": item.colour } as React.CSSProperties} aria-hidden="true">{item.symbol}</span>{item.label}</button>)}
        </div>
      </div>
      <div className="map-stage">
        <div ref={containerRef} className="encounters-map" role="application" aria-label="Interactive map of published Cornwall encounters" data-map-state={mapState} />
        {mapState === "loading" && <div className="map-message" role="status">Tuning the map receiver…</div>}
        {mapState === "degraded" && <div className="map-resource-notice" role="status"><span>Some map details could not be received.</span><button type="button" onClick={() => setMapAttempt((attempt) => attempt + 1)}>Retry map</button></div>}
        {mapState === "failed" && <div className="map-message map-error" role="alert"><strong>The map signal has faded.</strong><p>The approved encounters remain available in the accessible list and archive below.</p><div className="map-error-actions"><button type="button" className="button button-outline" onClick={() => setMapAttempt((attempt) => attempt + 1)}>Retry the map</button><Link href="/encounters" className="text-link">Open the encounter archive</Link></div></div>}
        {mapState === "ready" && encounters.length === 0 && <p className="map-zero-notice" role="status">No sightings plotted yet. The map is ready for its first report.</p>}
        <button type="button" className="map-reset" onClick={resetMap}>Reset to Cornwall</button>
        {visibleSelected && <article className="map-preview" aria-live="polite">
          <button type="button" className="map-preview-close" aria-label="Close encounter preview" onClick={() => setSelected(null)}>×</button>
          <p className="card-category">{categoryMapStyle(visibleSelected.categorySlug).symbol} {visibleSelected.category}</p>
          <h2>{visibleSelected.title}</h2>
          <dl><div><dt>Approximate place</dt><dd>{visibleSelected.locationLabel}</dd></div>{visibleSelected.date && <div><dt>When</dt><dd>{visibleSelected.date}</dd></div>}</dl>
          <p>{visibleSelected.summary}</p>
          <Link className="text-link" href={`/encounters/${visibleSelected.slug}`}>Read the full encounter</Link>
        </article>}
      </div>
    </section>
    <section className="map-list" aria-labelledby="map-list-heading">
      <div className="map-list-heading"><div><p className="eyebrow">Accessible case list</p><h2 id="map-list-heading">Encounters on this map</h2></div><p>Every point is deliberately generalised and approved for public display.</p></div>
      {filtered.length ? <div className="map-list-grid">{filtered.map((encounter) => <article key={encounter.slug}>
        <span className="map-list-symbol" style={{ "--marker-colour": categoryMapStyle(encounter.categorySlug).colour } as React.CSSProperties} aria-hidden="true">{categoryMapStyle(encounter.categorySlug).symbol}</span>
        <div><p className="card-category">{encounter.category}</p><h3>{encounter.title}</h3><p>{encounter.locationLabel}{encounter.date ? ` · ${encounter.date}` : ""}</p><button type="button" onClick={() => focusEncounter(encounter)}>Show on map</button><Link href={`/encounters/${encounter.slug}`}>Read case file</Link></div>
      </article>)}</div> : <div className="empty-state compact"><span aria-hidden="true">◎</span><h3>{encounters.length === 0 ? "No sightings plotted yet" : "No approved markers in this category"}</h3><p>{encounters.length === 0 ? "The Cornwall map is ready for its first approved report. Published stories remain available in the encounter archive." : "Try another category or browse the complete encounter archive."}</p><Link className="button button-outline" href="/encounters">Browse encounters</Link></div>}
    </section>
  </>;
}
