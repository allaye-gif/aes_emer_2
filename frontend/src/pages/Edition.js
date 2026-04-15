import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/hooks/useAuth";
import { useWeatherForecasts, useUpdateForecast, useSyncOpenMeteo, useCountryGeojson, useBulletinTexts, useUpsertBulletinText } from "@/hooks/use-weather";
import { RefreshCw, Save, Loader2, X, Lock, CheckCheck, Layers, Wind, Thermometer, Cloud, Sun, CloudRain, CloudLightning, Snowflake } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// ─── Climate Zones ───
const ZONE_MAP = {
  "Taoudenni": "desert", "Kidal": "desert", "Agadez": "desert",
  "Gao": "sahel_nord", "Menaka": "sahel_nord", "Timbuktu": "sahel_nord",
  "Mopti": "sahel_nord", "Douentza": "sahel_nord", "Bandiagara": "sahel_nord",
  "Liptako": "sahel_nord", "Soum": "sahel_nord", "Yaadga": "sahel_nord",
  "Tahoua": "sahel_nord", "Diffa": "sahel_nord", "Nara": "sahel_nord",
  "Zinder": "sahel_nord", "Tillaberi": "sahel_nord", "Maradi": "sahel_nord",
  "Kayes": "sahel_centre", "Koulikoro": "sahel_centre", "Segou": "sahel_centre",
  "Nioro": "sahel_centre", "Kita": "sahel_centre", "Niamey": "sahel_centre",
  "Dosso": "sahel_centre", "Kadiogo": "sahel_centre", "Koulse": "sahel_centre",
  "Nakambe": "sahel_centre", "Oubri": "sahel_centre",
  "Sikasso": "soudan", "Bougouni": "soudan", "Koutiala": "soudan",
  "Dioila": "soudan", "San": "soudan", "Bamako": "soudan",
  "Tannounyan": "soudan", "Guiriko": "soudan", "Nando": "soudan",
  "Djoro": "soudan", "Sourou": "soudan", "Goulmou": "soudan",
  "Sirba": "soudan", "Tapoa": "soudan", "Bankui": "soudan", "Nazinon": "soudan",
};
function getZone(name) { return ZONE_MAP[name] || "sahel_centre"; }

// ─── Synoptic Situations ───
const SYNOPTIC_SITUATIONS = [
  {
    id: "harmattan", label: "Harmattan", desc: "NE fort · Poussière · Dégagé",
    iconEl: <Wind className="w-5 h-5" />,
    bg: "bg-amber-50 border-amber-300", active: "bg-amber-600 border-amber-600 text-white",
    zones: { desert: "47°C / NE 40 km/h", sahel_nord: "44°C / NE 28", sahel_centre: "41°C / NE 20", soudan: "37°C / NE 14" },
    apply: (v, z) => {
      const t = { desert: [47,28,40,3], sahel_nord: [44,24,28,7], sahel_centre: [41,22,20,10], soudan: [37,20,14,15] }[z];
      return { ...v, t_max: t[0], t_min: t[1], wind_speed: t[2], cloud_cover: t[3], wind_direction: "NE" };
    },
  },
  {
    id: "mousson_active", label: "Mousson active", desc: "SO · Orages · Nébulosité élevée",
    iconEl: <CloudLightning className="w-5 h-5" />,
    bg: "bg-blue-50 border-blue-300", active: "bg-blue-600 border-blue-600 text-white",
    zones: { desert: "38°C / SO 10", sahel_nord: "34°C / SO 20", sahel_centre: "31°C / SO 22", soudan: "28°C / SO 25" },
    apply: (v, z) => {
      const t = { desert: [38,24,10,20], sahel_nord: [34,22,20,50], sahel_centre: [31,21,22,70], soudan: [28,20,25,90] }[z];
      return { ...v, t_max: t[0], t_min: t[1], wind_speed: t[2], cloud_cover: t[3], wind_direction: "SO" };
    },
  },
  {
    id: "mousson_naissante", label: "Mousson naissante", desc: "S-SO · Modéré · Nuages au sud",
    iconEl: <CloudRain className="w-5 h-5" />,
    bg: "bg-teal-50 border-teal-300", active: "bg-teal-600 border-teal-600 text-white",
    zones: { desert: "42°C / N 5", sahel_nord: "38°C / SO 14", sahel_centre: "35°C / SO 18", soudan: "31°C / SO 20" },
    apply: (v, z) => {
      const t = { desert: [42,26,5,8,"N"], sahel_nord: [38,22,14,25,"SO"], sahel_centre: [35,21,18,42,"SO"], soudan: [31,20,20,60,"SO"] }[z];
      return { ...v, t_max: t[0], t_min: t[1], wind_speed: t[2], cloud_cover: t[3], wind_direction: t[4] || v.wind_direction };
    },
  },
  {
    id: "canicule", label: "Canicule", desc: "Chaleur extrême · Dégagé · Calme",
    iconEl: <Thermometer className="w-5 h-5" />,
    bg: "bg-red-50 border-red-300", active: "bg-red-600 border-red-600 text-white",
    zones: { desert: "50°C / calme", sahel_nord: "47°C / calme", sahel_centre: "44°C / calme", soudan: "41°C / calme" },
    apply: (v, z) => {
      const t = { desert: [50,30,5,2], sahel_nord: [47,28,7,3], sahel_centre: [44,26,8,5], soudan: [41,24,8,8] }[z];
      return { ...v, t_max: t[0], t_min: t[1], wind_speed: t[2], cloud_cover: t[3] };
    },
  },
  {
    id: "saison_seche", label: "Saison sèche", desc: "NE régulier · Ciel clair",
    iconEl: <Sun className="w-5 h-5" />,
    bg: "bg-yellow-50 border-yellow-300", active: "bg-yellow-500 border-yellow-500 text-white",
    zones: { desert: "43°C / NE 20", sahel_nord: "40°C / NE 16", sahel_centre: "38°C / NE 14", soudan: "35°C / NE 10" },
    apply: (v, z) => {
      const t = { desert: [43,22,20,3], sahel_nord: [40,20,16,6], sahel_centre: [38,19,14,10], soudan: [35,17,10,12] }[z];
      return { ...v, t_max: t[0], t_min: t[1], wind_speed: t[2], cloud_cover: t[3], wind_direction: "NE" };
    },
  },
  {
    id: "mixte", label: "Mixte / Contrasté", desc: "Vents variables · Nuageux",
    iconEl: <Cloud className="w-5 h-5" />,
    bg: "bg-slate-50 border-slate-300", active: "bg-slate-600 border-slate-600 text-white",
    zones: { desert: "43°C / var.", sahel_nord: "40°C / var.", sahel_centre: "36°C / var.", soudan: "33°C / var." },
    apply: (v, z) => {
      const t = { desert: [43,22,15,10], sahel_nord: [40,21,12,20], sahel_centre: [36,20,10,35], soudan: [33,20,10,50] }[z];
      return { ...v, t_max: t[0], t_min: t[1], wind_speed: t[2], cloud_cover: t[3] };
    },
  },
];

const WIND_DIRS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];

function getTempColor(t) {
  if (t >= 45) return "#e57373";
  if (t >= 42) return "#ef9a9a";
  if (t >= 40) return "#ffab91";
  if (t >= 38) return "#ffcc80";
  if (t >= 35) return "#ffe082";
  return "#c5e1a5";
}

function normalize(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
const REGION_ALIASES = { "timbuktu": "tombouctou", "bankui": "bankoui", "koulse": "kuilse", "segou": "segou" };
function matchName(s) { const n = normalize(s); return REGION_ALIASES[n] || n; }

function EditionMap({ geojsonList, forecasts, selectedIds, onSelectRegion }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const forecastsByRegion = useMemo(() => {
    const m = {};
    if (forecasts) forecasts.forEach(f => { m[matchName(f.regionName)] = f; });
    return m;
  }, [forecasts]);

  useEffect(() => {
    if (!containerRef.current || !geojsonList || !geojsonList.length) return;
    if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
    const map = L.map(containerRef.current, { zoomControl: true, attributionControl: false, scrollWheelZoom: false, minZoom: 4, maxZoom: 9, zoomSnap: 0.1 });
    mapRef.current = map;
    const allBounds = [];
    geojsonList.forEach(item => {
      const geoLayer = L.geoJSON(item.geojson, {
        style: (feature) => {
          const name = feature?.properties?._resolvedName || "";
          const fc = forecastsByRegion[matchName(name)];
          const isSel = fc && selectedIds.has(fc.id);
          return { color: isSel ? "#2563eb" : "#6b7280", weight: isSel ? 3 : 1, fillColor: fc ? getTempColor(fc.t_max) : "#e5e7eb", fillOpacity: isSel ? 0.75 : 0.45, opacity: 0.6 };
        },
        onEachFeature: (feature, layer) => {
          const name = feature?.properties?._resolvedName || "";
          const fc = forecastsByRegion[matchName(name)];
          if (fc) {
            layer.bindTooltip(`<strong>${name}</strong><br/>${fc.t_min}° / ${fc.t_max}°C`, { sticky: true, className: "leaflet-tooltip-custom" });
            layer.on("click", () => onSelectRegion(fc.id));
          }
          layer.on("mouseover", function () { this.setStyle({ weight: 3, fillOpacity: 0.7 }); this.bringToFront(); });
          layer.on("mouseout", function () { const isSel = fc && selectedIds.has(fc.id); this.setStyle({ weight: isSel ? 3 : 1, fillOpacity: isSel ? 0.75 : 0.45 }); });
        },
      }).addTo(map);
      const bounds = geoLayer.getBounds();
      if (bounds.isValid()) allBounds.push(bounds);
    });
    if (allBounds.length) {
      let combined = allBounds[0];
      allBounds.forEach(b => { combined = combined.extend(b); });
      map.fitBounds(combined, { padding: [5, 5] });
      map.setMaxBounds(combined.pad(0.2));
    }
    return () => { map.remove(); mapRef.current = null; };
  }, [geojsonList, forecastsByRegion, selectedIds, onSelectRegion]);
  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}

const BULLETIN_SECTIONS = [
  { slug: "synoptique", title: "Analyse synoptique", placeholder: "Décrivez la situation météorologique générale..." },
  { slug: "previsions", title: "Prévisions J+2 / J+3", placeholder: "Tendances pour les 48-72 prochaines heures..." },
  { slug: "recommandations", title: "Recommandations", placeholder: "Messages à destination des populations et secteurs..." },
  { slug: "conclusion", title: "Conclusion générale", placeholder: "Synthèse conclusive du bulletin..." },
];

export default function Edition() {
  const { isPrevisionniste, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { data: rawForecasts, isLoading } = useWeatherForecasts();
  const { data: geojsonList } = useCountryGeojson();
  const updateForecast = useUpdateForecast();
  const syncOpenMeteo = useSyncOpenMeteo();
  const upsertBulletinText = useUpsertBulletinText();

  const [localData, setLocalData] = useState({});
  const [saveStates, setSaveStates] = useState({});
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [modalId, setModalId] = useState(null);
  const [viewMode, setViewMode] = useState("carte");
  const [filterCountry, setFilterCountry] = useState("all");
  const [bulletinDate, setBulletinDate] = useState(new Date().toISOString().split("T")[0]);
  const { data: serverTexts } = useBulletinTexts(bulletinDate);
  const [localTexts, setLocalTexts] = useState({});
  const [activeSynoptic, setActiveSynoptic] = useState(null);

  useEffect(() => { if (!authLoading && !isPrevisionniste) navigate("/login"); }, [authLoading, isPrevisionniste, navigate]);
  useEffect(() => { if (rawForecasts?.length) { const init = {}; rawForecasts.forEach(f => { init[f.id] = { ...f }; }); setLocalData(init); } }, [rawForecasts]);
  useEffect(() => { if (serverTexts) { const init = {}; serverTexts.forEach(t => { init[t.slug] = t.content; }); setLocalTexts(init); } }, [serverTexts]);

  const allForecasts = useMemo(() => Object.values(localData), [localData]);
  const filteredForecasts = useMemo(() => filterCountry === "all" ? allForecasts : allForecasts.filter(f => f.country === filterCountry), [allForecasts, filterCountry]);
  const dirtyCount = Object.values(saveStates).filter(s => s === "dirty").length;
  const selectedCount = selectedIds.size;

  const handleUpdate = useCallback((id, field, val) => {
    setLocalData(prev => ({ ...prev, [id]: { ...prev[id], [field]: val } }));
    setSaveStates(prev => ({ ...prev, [id]: "dirty" }));
  }, []);

  // Multi-region update
  const handleMultiUpdate = useCallback((field, val) => {
    setLocalData(prev => {
      const next = { ...prev };
      selectedIds.forEach(id => { if (next[id]) { next[id] = { ...next[id], [field]: val }; } });
      return next;
    });
    setSaveStates(prev => {
      const next = { ...prev };
      selectedIds.forEach(id => { next[id] = "dirty"; });
      return next;
    });
  }, [selectedIds]);

  // Apply synoptic situation to selected or all regions
  const applySynoptic = useCallback((sit) => {
    setActiveSynoptic(sit.id);
    const targets = selectedIds.size > 0 ? selectedIds : new Set(Object.keys(localData));
    setLocalData(prev => {
      const next = { ...prev };
      targets.forEach(id => {
        if (next[id]) {
          const zone = getZone(next[id].regionName);
          next[id] = sit.apply({ ...next[id] }, zone);
        }
      });
      return next;
    });
    setSaveStates(prev => {
      const next = { ...prev };
      targets.forEach(id => { next[id] = "dirty"; });
      return next;
    });
  }, [selectedIds, localData]);

  const handleSave = useCallback(async (id) => {
    const local = localData[id];
    if (!local) return;
    setSaveStates(prev => ({ ...prev, [id]: "saving" }));
    try {
      await updateForecast.mutateAsync({ id, data: { t_min: local.t_min, t_max: local.t_max, wind_direction: local.wind_direction, wind_speed: local.wind_speed, cloud_cover: local.cloud_cover } });
      setSaveStates(prev => ({ ...prev, [id]: "saved" }));
      setTimeout(() => setSaveStates(prev => ({ ...prev, [id]: "idle" })), 2000);
    } catch { setSaveStates(prev => ({ ...prev, [id]: "error" })); }
  }, [localData, updateForecast]);

  const handleSaveAll = useCallback(async () => {
    const ids = Object.entries(saveStates).filter(([, s]) => s === "dirty").map(([id]) => id);
    for (const id of ids) await handleSave(id);
  }, [saveStates, handleSave]);

  const toggleSelect = useCallback((id) => {
    setSelectedIds(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }, []);

  const selectAll = useCallback(() => {
    const ids = new Set(filteredForecasts.map(f => f.id));
    setSelectedIds(ids);
  }, [filteredForecasts]);

  const selectNone = useCallback(() => setSelectedIds(new Set()), []);

  const handleSync = useCallback(async () => {
    try { const r = await syncOpenMeteo.mutateAsync(); alert(`Synchronisation : ${r.synced} régions OK, ${r.failed} erreurs`); }
    catch (e) { alert("Erreur : " + e.message); }
  }, [syncOpenMeteo]);

  const modalForecast = modalId ? localData[modalId] : null;

  if (authLoading || isLoading) return <Layout><div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div></Layout>;
  if (!isPrevisionniste) return <Layout><div className="flex flex-col items-center justify-center py-20 gap-4"><Lock className="w-12 h-12 text-foreground/20" /><p className="text-lg font-bold text-foreground/40">Accès réservé aux prévisionnistes</p></div></Layout>;

  return (
    <Layout>
      <div className="space-y-5 pb-8" data-testid="edition-page">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="text-xs font-bold text-primary tracking-widest uppercase mb-1">Prévisions</p>
            <h1 className="text-3xl font-bold text-foreground" style={{ fontFamily: "var(--font-display)" }}>Studio d'Édition</h1>
            <p className="text-sm text-foreground/50 mt-1">Modifiez les prévisions — sélectionnez des régions puis appliquez une situation</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleSync} disabled={syncOpenMeteo.isPending} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-bold hover:bg-teal-700 disabled:opacity-50 transition-all shadow-sm" data-testid="btn-sync">
              {syncOpenMeteo.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Sync Open-Meteo
            </button>
            {dirtyCount > 0 && (
              <button onClick={handleSaveAll} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-all shadow-md" data-testid="btn-save-all">
                <Save className="w-4 h-4" /> Sauvegarder tout ({dirtyCount})
              </button>
            )}
          </div>
        </div>

        {/* Synoptic Situations */}
        <div className="card-elevated p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-foreground" style={{ fontFamily: "var(--font-display)" }}>Situations Synoptiques</h3>
            <span className="text-[10px] font-bold text-foreground/40">
              {selectedCount > 0 ? `Appliquée à ${selectedCount} régions sélectionnées` : "Appliquée à toutes les régions"}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {SYNOPTIC_SITUATIONS.map(sit => (
              <button key={sit.id} onClick={() => applySynoptic(sit)}
                className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-center ${activeSynoptic === sit.id ? sit.active : sit.bg + " hover:shadow-md"}`}
                data-testid={`synoptic-${sit.id}`}>
                {sit.iconEl}
                <span className="text-xs font-bold leading-tight">{sit.label}</span>
                <span className={`text-[9px] leading-tight ${activeSynoptic === sit.id ? "text-white/80" : "text-foreground/40"}`}>{sit.desc}</span>
              </button>
            ))}
          </div>
          {activeSynoptic && (
            <div className="mt-3 p-3 rounded-xl bg-muted/40 border border-border">
              <p className="text-[10px] font-bold text-foreground/50 uppercase mb-2">Valeurs par zone climatique</p>
              <div className="grid grid-cols-4 gap-2">
                {["desert", "sahel_nord", "sahel_centre", "soudan"].map(z => {
                  const sit = SYNOPTIC_SITUATIONS.find(s => s.id === activeSynoptic);
                  return (
                    <div key={z} className="text-center">
                      <p className="text-[9px] font-bold text-foreground/40 uppercase">{z.replace("_", " ")}</p>
                      <p className="text-[10px] font-bold text-foreground">{sit?.zones[z]}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Tabs & Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {[{ id: "carte", label: "Carte + Édition" }, { id: "grille", label: "Grille rapide" }, { id: "textes", label: "Textes du bulletin" }].map(v => (
            <button key={v.id} onClick={() => setViewMode(v.id)}
              className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${viewMode === v.id ? "bg-primary text-primary-foreground border-primary" : "bg-white border-border text-foreground/50"}`}
              data-testid={`tab-${v.id}`}>{v.label}</button>
          ))}
          <div className="flex-1" />
          {viewMode !== "textes" && (
            <div className="flex items-center gap-1.5">
              <button onClick={selectAll} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-border bg-white text-foreground/50 hover:bg-muted/40" data-testid="btn-select-all">
                <CheckCheck className="w-3.5 h-3.5 inline mr-1" />Tout
              </button>
              {selectedCount > 0 && (
                <button onClick={selectNone} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-red-200 bg-red-50 text-red-600 hover:bg-red-100" data-testid="btn-select-none">
                  <X className="w-3.5 h-3.5 inline mr-0.5" />{selectedCount}
                </button>
              )}
              {["all", "Mali", "Burkina Faso", "Niger"].map(c => (
                <button key={c} onClick={() => setFilterCountry(c)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${filterCountry === c ? "bg-primary text-primary-foreground border-primary" : "bg-white border-border text-foreground/50"}`}
                  data-testid={`filter-ed-${c}`}>{c === "all" ? "Tous" : c}</button>
              ))}
            </div>
          )}
        </div>

        {/* Multi-edit bar */}
        {selectedCount > 1 && viewMode !== "textes" && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="card-elevated p-4 border-2 border-primary/30">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-bold text-primary">{selectedCount} regions selectionnees</span>
              <span className="text-[10px] text-foreground/40">— Correction rapide</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Temperature increments */}
              <button onClick={() => { selectedIds.forEach(id => { const f = localData[id]; if (f) handleUpdate(id, "t_max", f.t_max - 2); }); }}
                className="px-2.5 py-1.5 text-[10px] font-bold rounded-lg border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100">-2° Tmax</button>
              <button onClick={() => { selectedIds.forEach(id => { const f = localData[id]; if (f) handleUpdate(id, "t_max", f.t_max - 1); }); }}
                className="px-2.5 py-1.5 text-[10px] font-bold rounded-lg border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100">-1° Tmax</button>
              <button onClick={() => { selectedIds.forEach(id => { const f = localData[id]; if (f) handleUpdate(id, "t_max", f.t_max + 1); }); }}
                className="px-2.5 py-1.5 text-[10px] font-bold rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100">+1° Tmax</button>
              <button onClick={() => { selectedIds.forEach(id => { const f = localData[id]; if (f) handleUpdate(id, "t_max", f.t_max + 2); }); }}
                className="px-2.5 py-1.5 text-[10px] font-bold rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100">+2° Tmax</button>

              <span className="w-px h-5 bg-border mx-1" />

              {/* Cloud cover */}
              <button onClick={() => { selectedIds.forEach(id => { const f = localData[id]; if (f) handleUpdate(id, "cloud_cover", Math.max(0, f.cloud_cover - 10)); }); }}
                className="px-2.5 py-1.5 text-[10px] font-bold rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100">-10%</button>
              <button onClick={() => { selectedIds.forEach(id => { const f = localData[id]; if (f) handleUpdate(id, "cloud_cover", Math.min(100, f.cloud_cover + 10)); }); }}
                className="px-2.5 py-1.5 text-[10px] font-bold rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100">+10%</button>

              <span className="w-px h-5 bg-border mx-1" />

              {/* Wind direction quick buttons */}
              {["NE", "N", "SO", "S"].map(d => (
                <button key={d} onClick={() => handleMultiUpdate("wind_direction", d)}
                  className="px-2.5 py-1.5 text-[10px] font-bold rounded-lg border border-teal-200 bg-teal-50 text-teal-600 hover:bg-teal-100">{d}</button>
              ))}

              <span className="w-px h-5 bg-border mx-1" />

              {/* Wind speed increments */}
              <button onClick={() => { selectedIds.forEach(id => { const f = localData[id]; if (f) handleUpdate(id, "wind_speed", Math.max(0, f.wind_speed - 10)); }); }}
                className="px-2.5 py-1.5 text-[10px] font-bold rounded-lg border border-border text-foreground/50 hover:bg-muted/40">-10km/h</button>
              <button onClick={() => { selectedIds.forEach(id => { const f = localData[id]; if (f) handleUpdate(id, "wind_speed", f.wind_speed + 10); }); }}
                className="px-2.5 py-1.5 text-[10px] font-bold rounded-lg border border-teal-200 bg-teal-50 text-teal-600 hover:bg-teal-100">+10km/h</button>
              <button onClick={() => { selectedIds.forEach(id => { const f = localData[id]; if (f) handleUpdate(id, "wind_speed", f.wind_speed + 20); }); }}
                className="px-2.5 py-1.5 text-[10px] font-bold rounded-lg border border-teal-200 bg-teal-50 text-teal-600 hover:bg-teal-100">+20km/h</button>
            </div>
          </motion.div>
        )}

        {/* Map + Sidebar */}
        {viewMode === "carte" && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-3 rounded-2xl overflow-hidden border-2 border-border" style={{ height: 520 }}>
              <EditionMap geojsonList={geojsonList} forecasts={filteredForecasts} selectedIds={selectedIds}
                onSelectRegion={(id) => { toggleSelect(id); setModalId(id); }} />
            </div>
            <div className="lg:col-span-2 space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {filteredForecasts.map(f => {
                const ss = saveStates[f.id] || "idle";
                const isSel = selectedIds.has(f.id);
                return (
                  <div key={f.id} className={`card-elevated p-3 cursor-pointer transition-all hover:shadow-md ${isSel ? "ring-2 ring-primary bg-primary/5" : ""} ${ss === "dirty" ? "border-l-4 border-l-amber-400" : ""}`}
                    onClick={() => toggleSelect(f.id)} onDoubleClick={() => setModalId(f.id)} data-testid={`region-card-${f.regionName}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full border-2 ${isSel ? "bg-primary border-primary" : "border-border"}`} />
                        <span className="font-bold text-sm text-foreground">{f.regionName}</span>
                        <span className="text-[9px] text-foreground/30 font-semibold">{getZone(f.regionName)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <span className="text-blue-600">{f.t_min}°</span>
                        <span className="text-red-600">{f.t_max}°</span>
                        <span className="text-foreground/30">{f.wind_direction} {f.wind_speed}</span>
                        {ss === "dirty" && <span className="text-[8px] bg-amber-100 text-amber-700 px-1 py-0.5 rounded-full font-black">M</span>}
                        {ss === "saved" && <span className="text-[8px] bg-green-100 text-green-700 px-1 py-0.5 rounded-full font-black">OK</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Grid */}
        {viewMode === "grille" && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {filteredForecasts.map(f => {
              const ss = saveStates[f.id] || "idle";
              const isSel = selectedIds.has(f.id);
              return (
                <div key={f.id} className={`card-elevated p-3 cursor-pointer transition-all hover:shadow-md ${isSel ? "ring-2 ring-primary" : ""} ${ss === "dirty" ? "border-l-4 border-l-amber-400" : ""}`}
                  onClick={() => toggleSelect(f.id)} onDoubleClick={() => setModalId(f.id)} data-testid={`grid-card-${f.regionName}`}>
                  <p className="font-bold text-xs text-foreground truncate">{f.regionName}</p>
                  <p className="text-[9px] text-foreground/30">{f.country}</p>
                  <div className="mt-1.5 flex justify-between text-xs">
                    <span className="text-blue-600 font-bold">{f.t_min}°</span>
                    <span className="text-red-600 font-bold">{f.t_max}°</span>
                    <span className="text-foreground/40">{f.wind_direction} {f.wind_speed}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bulletin Texts */}
        {viewMode === "textes" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <label className="text-[11px] font-bold text-foreground/50 uppercase">Date</label>
              <input type="date" value={bulletinDate} onChange={e => setBulletinDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-border bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30" data-testid="bulletin-date" />
            </div>
            {BULLETIN_SECTIONS.map(sec => {
              const text = localTexts[sec.slug] || "";
              const srvText = (serverTexts || []).find(t => t.slug === sec.slug);
              const dirty = text !== (srvText?.content || "");
              return (
                <div key={sec.slug} className={`card-elevated overflow-hidden ${dirty ? "border-amber-300" : ""}`}>
                  <div className="px-5 py-3 flex items-center justify-between border-b border-border/50 bg-muted/20">
                    <h3 className="font-bold text-sm">{sec.title}</h3>
                    <button onClick={async () => { await upsertBulletinText.mutateAsync({ date: bulletinDate, slug: sec.slug, title: sec.title, content: text }); }}
                      disabled={!dirty} className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${dirty ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground cursor-not-allowed"}`}
                      data-testid={`save-text-${sec.slug}`}>{upsertBulletinText.isPending ? "..." : "Sauvegarder"}</button>
                  </div>
                  <textarea value={text} onChange={e => setLocalTexts(p => ({ ...p, [sec.slug]: e.target.value }))} rows={5} placeholder={sec.placeholder}
                    className="w-full px-5 py-3 text-sm bg-transparent border-none resize-y focus:outline-none placeholder:text-foreground/25" data-testid={`textarea-${sec.slug}`} />
                </div>
              );
            })}
          </div>
        )}

        {/* Inline Edit Panel (replaces overlay modal) */}
        <AnimatePresence>
          {modalForecast && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
              className="fixed right-0 top-0 bottom-0 w-[380px] z-40 bg-white border-l-2 border-border shadow-2xl flex flex-col" data-testid="region-edit-panel">
              <div className="px-5 pt-5 pb-3 border-b border-border flex items-center justify-between bg-muted/20">
                <div>
                  <h2 className="text-lg font-bold" style={{ fontFamily: "var(--font-display)" }}>{modalForecast.regionName}</h2>
                  <p className="text-[10px] text-foreground/40">{modalForecast.country} &middot; {getZone(modalForecast.regionName)}</p>
                </div>
                <button onClick={() => setModalId(null)} className="p-2 rounded-xl hover:bg-black/10" data-testid="close-edit-panel"><X className="w-5 h-5 text-foreground/40" /></button>
              </div>
              <div className="overflow-y-auto flex-1 px-5 py-5 space-y-5">
                <div>
                  <div className="flex justify-between text-[10px] font-bold text-foreground/40 mb-2"><span>T. min ({modalForecast.t_min}°C)</span><span>T. max ({modalForecast.t_max}°C)</span></div>
                  <input type="range" min={10} max={38} value={modalForecast.t_min} onChange={e => handleUpdate(modalForecast.id, "t_min", Math.min(+e.target.value, modalForecast.t_max - 1))} className="w-full h-2.5 rounded-full accent-blue-500 bg-blue-100" />
                  <input type="range" min={15} max={52} value={modalForecast.t_max} onChange={e => handleUpdate(modalForecast.id, "t_max", Math.max(+e.target.value, modalForecast.t_min + 1))} className="w-full h-2.5 rounded-full accent-red-500 bg-gradient-to-r from-blue-200 via-yellow-200 to-red-300 mt-3" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-foreground/40 mb-2">Nebulosite ({modalForecast.cloud_cover}%)</p>
                  <input type="range" min={0} max={100} value={modalForecast.cloud_cover} onChange={e => handleUpdate(modalForecast.id, "cloud_cover", +e.target.value)} className="w-full h-2.5 rounded-full accent-primary bg-muted" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-foreground/40 mb-2">Direction du vent</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {WIND_DIRS.map(d => (<button key={d} onClick={() => handleUpdate(modalForecast.id, "wind_direction", d)}
                      className={`py-2 text-xs font-bold rounded-lg border ${modalForecast.wind_direction === d ? "bg-primary text-white border-primary" : "border-border text-foreground/50 hover:bg-muted/40"}`}>{d}</button>))}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-foreground/40 mb-2">Vitesse ({modalForecast.wind_speed} km/h)</p>
                  <input type="range" min={0} max={80} value={modalForecast.wind_speed} onChange={e => handleUpdate(modalForecast.id, "wind_speed", +e.target.value)} className="w-full h-2.5 rounded-full accent-primary bg-muted" />
                </div>
              </div>
              <div className="px-5 py-4 border-t flex gap-3 bg-muted/20">
                <button onClick={() => setModalId(null)} className="px-4 py-2.5 rounded-xl text-sm font-bold border border-border bg-white hover:bg-muted/40">Fermer</button>
                <button onClick={() => { handleSave(modalForecast.id); setModalId(null); }}
                  disabled={(saveStates[modalForecast.id] || "idle") !== "dirty"}
                  className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-bold ${(saveStates[modalForecast.id] || "idle") === "dirty" ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground"}`}
                  data-testid="panel-save">Enregistrer</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
