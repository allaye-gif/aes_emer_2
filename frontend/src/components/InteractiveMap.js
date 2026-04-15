import { useRef, useEffect, useMemo, useState } from "react";
import { useWeatherForecasts, useCountryGeojson } from "@/hooks/use-weather";
import { motion } from "framer-motion";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ThermometerSun, Wind, Cloud, X } from "lucide-react";

function getTempColor(t) {
  if (t >= 45) return "#e57373";
  if (t >= 42) return "#ef9a9a";
  if (t >= 40) return "#ffab91";
  if (t >= 38) return "#ffcc80";
  if (t >= 35) return "#ffe082";
  if (t >= 32) return "#fff59d";
  if (t >= 28) return "#c5e1a5";
  return "#a5d6a7";
}

function normalize(s) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

// Map GeoJSON names that don't match DB names
const REGION_ALIASES = {
  "timbuktu": "tombouctou",
  "bankui": "bankoui",
  "koulse": "kuilse",
};

function matchName(s) {
  const n = normalize(s);
  return REGION_ALIASES[n] || n;
}

function calcCentroid(geom) {
  let coords = [];
  function flatten(c, type) {
    if (type === "Polygon") c.forEach(ring => ring.forEach(p => coords.push(p)));
    else if (type === "MultiPolygon") c.forEach(poly => poly.forEach(ring => ring.forEach(p => coords.push(p))));
  }
  flatten(geom.coordinates, geom.type);
  if (coords.length === 0) return null;
  let lat = 0, lng = 0;
  coords.forEach(p => { lng += p[0]; lat += p[1]; });
  return [lat / coords.length, lng / coords.length];
}

export function InteractiveMap() {
  const { data: forecasts } = useWeatherForecasts();
  const { data: geojsonList } = useCountryGeojson();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [selectedRegion, setSelectedRegion] = useState(null);

  const forecastsByRegion = useMemo(() => {
    const map = {};
    if (forecasts) forecasts.forEach(f => { map[matchName(f.regionName)] = f; });
    return map;
  }, [forecasts]);

  useEffect(() => {
    if (!containerRef.current || !geojsonList || geojsonList.length === 0) return;
    if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }

    const map = L.map(containerRef.current, {
      zoomControl: true, attributionControl: false,
      scrollWheelZoom: false, doubleClickZoom: true, dragging: true,
      minZoom: 4, maxZoom: 9,
      zoomSnap: 0.1,
    });
    mapRef.current = map;

    const labelsLayer = L.layerGroup().addTo(map);
    const allBounds = [];

    geojsonList.forEach((item) => {
      const geoLayer = L.geoJSON(item.geojson, {
        style: (feature) => {
          const name = feature?.properties?._resolvedName || "";
          const fc = forecastsByRegion[matchName(name)];
          const fillColor = fc ? getTempColor(fc.t_max) : "#e8e8e8";
          return { color: "#8b7355", weight: 1, fillColor, fillOpacity: 0.75, opacity: 0.5 };
        },
        onEachFeature: (feature, layer) => {
          const name = feature?.properties?._resolvedName || "Région";
          const fc = forecastsByRegion[matchName(name)];

          const ttContent = `<div style="font-family:'DM Sans',sans-serif;line-height:1.4;min-width:150px;padding:2px">
            <strong style="font-size:14px;font-family:'Instrument Serif',Georgia,serif">${name}</strong> <span style="font-size:10px;color:#888">${item.country}</span><br/>
            ${fc ? `<span style="color:#c62828;font-weight:700;font-size:13px">${fc.t_max}°</span> / <span style="color:#1565c0;font-weight:700;font-size:12px">${fc.t_min}°</span>
            &nbsp;| &darr; ${fc.wind_speed} km/h | &#9729; ${fc.cloud_cover}%` : `<span style="color:#999">Pas de données</span>`}
          </div>`;
          layer.bindTooltip(ttContent, { sticky: true, className: "leaflet-tooltip-custom", direction: "top", offset: [0, -8] });

          layer.on("click", (e) => {
            if (fc) {
              // Calculate position relative to map container
              const containerRect = containerRef.current.getBoundingClientRect();
              const clickY = e.originalEvent.clientY - containerRect.top;
              const clickX = e.originalEvent.clientX - containerRect.left;
              const panelPos = clickY < 250 ? "bottom" : "top";
              setSelectedRegion({ ...fc, name, country: item.country, panelPos });
            }
          });
          layer.on("mouseover", function () { this.setStyle({ weight: 2.5, fillOpacity: 0.9 }); this.bringToFront(); });
          layer.on("mouseout", function () { this.setStyle({ weight: 1, fillOpacity: 0.75 }); });

          // Labels ON the map - ONLY for larger regions to avoid overlap
          if (feature.geometry) {
            const centroid = calcCentroid(feature.geometry);
            if (centroid) {
              // Calculate region area to decide label size
              let coordCount = 0;
              if (feature.geometry.type === "Polygon") {
                coordCount = feature.geometry.coordinates[0]?.length || 0;
              } else if (feature.geometry.type === "MultiPolygon") {
                feature.geometry.coordinates.forEach(p => p.forEach(r => { coordCount += r.length; }));
              }

              const isLarge = coordCount > 80;
              const isMedium = coordCount > 30;

              // Skip labels for very small regions to prevent overlap
              if (!isMedium && !isLarge) {
                // Tiny region: name only, no temp
                const tinyHtml = `<div style="font-size:7px;color:#555;text-align:center;pointer-events:none;font-weight:600;text-shadow:0 1px 3px #fff,0 0 2px #fff;white-space:nowrap">${name}</div>`;
                const icon = L.divIcon({ className: "", html: tinyHtml, iconSize: [60, 12], iconAnchor: [30, 6] });
                L.marker(centroid, { icon, interactive: false }).addTo(labelsLayer);
              } else {
                const fontSize = isLarge ? "10px" : "8px";
                const tempSize = isLarge ? "11px" : "9px";

                const tempHtml = fc
                  ? `<div style="text-align:center;pointer-events:none;text-shadow:0 1px 4px #fff,0 0 2px #fff;line-height:1.2">
                      <div style="font-family:'Instrument Serif',Georgia,serif;font-size:${fontSize};font-weight:700;color:#333;white-space:nowrap">${name}</div>
                      <div style="white-space:nowrap"><span style="color:#c62828;font-weight:800;font-size:${tempSize}">${fc.t_max}°</span><span style="color:#777;font-size:7px"> / </span><span style="color:#1565c0;font-weight:700;font-size:8px">${fc.t_min}°</span></div>
                    </div>`
                  : `<div style="font-size:7px;color:#888;text-align:center;pointer-events:none;text-shadow:0 1px 3px #fff">${name}</div>`;

                const icon = L.divIcon({
                  className: "",
                  html: tempHtml,
                  iconSize: [80, 24],
                  iconAnchor: [40, 12],
                });
                L.marker(centroid, { icon, interactive: false }).addTo(labelsLayer);
              }
            }
          }
        },
      }).addTo(map);
      const bounds = geoLayer.getBounds();
      if (bounds.isValid()) allBounds.push(bounds);
    });

    if (allBounds.length > 0) {
      let combined = allBounds[0];
      allBounds.forEach(b => { combined = combined.extend(b); });
      // Fit bounds tightly to fill the container
      map.fitBounds(combined, { padding: [5, 5] });
      map.setMaxBounds(combined.pad(0.2));
    }

    return () => { map.remove(); mapRef.current = null; };
  }, [geojsonList, forecastsByRegion]);

  return (
    <section id="cartes" className="space-y-5" data-testid="map-section">
      <div>
        <p className="text-xs font-bold text-primary tracking-widest uppercase mb-1">Cartographie</p>
        <h2 className="section-title" data-testid="text-map-title">Carte Interactive AES</h2>
        <p className="text-sm text-foreground/50 mt-1">Cliquez sur une région pour afficher ses données météorologiques détaillées</p>
      </div>
      <div className="relative" id="map-export-area">
        <div ref={containerRef} className="rounded-2xl overflow-hidden border-2 border-border bg-[#f5f0e8]" style={{ height: 700 }} data-testid="map-container" />
        {selectedRegion && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className={`absolute ${selectedRegion.panelPos === "bottom" ? "bottom-4" : "top-4"} right-4 z-[1000] bg-white/95 backdrop-blur-md rounded-2xl border-2 border-border shadow-xl p-5 w-72`}
            data-testid="region-detail-panel">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-lg text-foreground" style={{ fontFamily: "var(--font-display)" }}>{selectedRegion.name}</h3>
                <p className="text-xs text-foreground/50 font-semibold">{selectedRegion.country}</p>
              </div>
              <button onClick={() => setSelectedRegion(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors" data-testid="close-region-panel">
                <X className="w-4 h-4 text-foreground/40" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-blue-50 to-red-50 border border-border/50">
                <ThermometerSun className="w-5 h-5 text-orange-500" />
                <div>
                  <p className="text-[10px] text-foreground/50 font-bold uppercase">Température</p>
                  <p className="font-bold text-sm"><span className="text-blue-600">{selectedRegion.t_min}°C</span> <span className="text-foreground/30 mx-1">/</span> <span className="text-red-600">{selectedRegion.t_max}°C</span></p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-teal-50/50 border border-border/50">
                <Wind className="w-5 h-5 text-teal-600" />
                <div>
                  <p className="text-[10px] text-foreground/50 font-bold uppercase">Vent</p>
                  <p className="font-bold text-sm">{selectedRegion.wind_direction} {selectedRegion.wind_speed} km/h</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-border/50">
                <Cloud className="w-5 h-5 text-slate-500" />
                <div>
                  <p className="text-[10px] text-foreground/50 font-bold uppercase">Nébulosité</p>
                  <p className="font-bold text-sm">{selectedRegion.cloud_cover}%</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>
      <div className="flex items-center gap-3 justify-center flex-wrap">
        <span className="text-[10px] font-bold text-foreground/40 uppercase">Légende :</span>
        {[{ label: "< 28°C", color: "#a5d6a7" }, { label: "28-32", color: "#c5e1a5" }, { label: "32-35", color: "#fff59d" },
          { label: "35-38", color: "#ffe082" }, { label: "38-40", color: "#ffcc80" }, { label: "40-42", color: "#ffab91" },
          { label: "42-45", color: "#ef9a9a" }, { label: "> 45°C", color: "#e57373" }].map(l => (
          <span key={l.label} className="flex items-center gap-1 text-[10px] font-semibold text-foreground/50">
            <span className="w-4 h-3 rounded-sm border border-black/10" style={{ background: l.color }} />{l.label}
          </span>
        ))}
      </div>
    </section>
  );
}
