import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/hooks/useAuth";
import { useWeatherAlerts, useCreateWeatherAlert, useUpdateWeatherAlert, useDeleteWeatherAlert, useCountryGeojson } from "@/hooks/use-weather";
import { motion, AnimatePresence } from "framer-motion";
import { X, Pencil, Trash2, AlertTriangle, Shield, Info, Zap, Loader2, Lock, FileDown, Plus, Paintbrush, RotateCcw } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// ─── Professional weather symbol SVGs ───
function getSymbolSvg(type, color, size = 40) {
  const s = size;
  const svgs = {
    poussiere: `<svg viewBox="0 0 64 64" width="${s}" height="${s}"><rect rx="8" width="64" height="64" fill="${color}" opacity="0.18"/><g stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-dasharray="6 4"><path d="M10 22h44"/><path d="M14 32h36"/><path d="M18 42h28"/></g><circle cx="20" cy="16" r="3" fill="${color}" opacity="0.6"/><circle cx="38" cy="12" r="2.5" fill="${color}" opacity="0.5"/><circle cx="48" cy="18" r="2" fill="${color}" opacity="0.4"/><circle cx="28" cy="48" r="2.5" fill="${color}" opacity="0.35"/></svg>`,
    orage: `<svg viewBox="0 0 64 64" width="${s}" height="${s}"><rect rx="8" width="64" height="64" fill="${color}" opacity="0.18"/><path d="M22 18c-7 0-12 5-12 10s5 10 10 10h3" stroke="${color}" stroke-width="2.5" fill="${color}" opacity="0.15"/><path d="M18 20c1-6 6-10 13-10 6 0 11 4 12 9" stroke="${color}" stroke-width="2.5" fill="none"/><path d="M43 19c3 1 5 4 5 7s-2 6-6 6H22" stroke="${color}" stroke-width="2.5" fill="none"/><path d="M34 38l-7 11h9l-6 10" stroke="${color}" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    canicule: `<svg viewBox="0 0 64 64" width="${s}" height="${s}"><rect rx="8" width="64" height="64" fill="${color}" opacity="0.18"/><circle cx="32" cy="32" r="10" fill="${color}" opacity="0.35" stroke="${color}" stroke-width="3"/><g stroke="${color}" stroke-width="3.5" stroke-linecap="round"><line x1="32" y1="6" x2="32" y2="14"/><line x1="32" y1="50" x2="32" y2="58"/><line x1="6" y1="32" x2="14" y2="32"/><line x1="50" y1="32" x2="58" y2="32"/><line x1="13.6" y1="13.6" x2="19.2" y2="19.2"/><line x1="44.8" y1="44.8" x2="50.4" y2="50.4"/><line x1="50.4" y1="13.6" x2="44.8" y2="19.2"/><line x1="19.2" y1="44.8" x2="13.6" y2="50.4"/></g></svg>`,
    inondation: `<svg viewBox="0 0 64 64" width="${s}" height="${s}"><rect rx="8" width="64" height="64" fill="${color}" opacity="0.18"/><path d="M6 28c5-5 10 0 16-5s10 0 16-5 10 0 16-5" stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M6 38c5-5 10 0 16-5s10 0 16-5 10 0 16-5" stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M6 48c5-5 10 0 16-5s10 0 16-5 10 0 16-5" stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.5"/><path d="M28 8l4 8 4-8" stroke="${color}" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M16 14l3 6 3-6" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.6"/></svg>`,
    vent: `<svg viewBox="0 0 64 64" width="${s}" height="${s}"><rect rx="8" width="64" height="64" fill="${color}" opacity="0.18"/><path d="M8 20h30c4 0 7-3 7-7s-3-6-6-6" stroke="${color}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M8 32h38c4 0 7 3 7 7s-3 6-6 6" stroke="${color}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M14 44h22c3 0 5 2.5 5 5.5s-2 5-5 5" stroke="${color}" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg>`,
    brouillard: `<svg viewBox="0 0 64 64" width="${s}" height="${s}"><rect rx="8" width="64" height="64" fill="${color}" opacity="0.18"/><path d="M10 16h44" stroke="${color}" stroke-width="3" stroke-linecap="round" opacity="0.3"/><path d="M8 26h48" stroke="${color}" stroke-width="3.5" stroke-linecap="round" opacity="0.5"/><path d="M10 36h44" stroke="${color}" stroke-width="4" stroke-linecap="round" opacity="0.7"/><path d="M12 46h40" stroke="${color}" stroke-width="4.5" stroke-linecap="round" opacity="0.9"/></svg>`,
    autre: `<svg viewBox="0 0 64 64" width="${s}" height="${s}"><rect rx="8" width="64" height="64" fill="${color}" opacity="0.18"/><path d="M32 8L56 52H8Z" fill="none" stroke="${color}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="32" cy="44" r="3" fill="${color}"/><path d="M32 22v14" stroke="${color}" stroke-width="4" stroke-linecap="round"/></svg>`,
  };
  return svgs[type] || svgs.autre;
}

const PHENOMENON_TYPES = {
  poussiere: { label: "Poussiere" },
  orage: { label: "Orages" },
  canicule: { label: "Canicule" },
  inondation: { label: "Inondations" },
  vent: { label: "Vents forts" },
  brouillard: { label: "Brouillard" },
  autre: { label: "Autre" },
};

const DEFAULT_COLORS = {
  poussiere: "#b8860b", orage: "#6366f1", canicule: "#dc2626",
  inondation: "#2563eb", vent: "#0d9488", brouillard: "#64748b", autre: "#7c3aed",
};

const LEVELS = [
  { id: "vert", short: "Vert", color: "#22c55e", bg: "bg-green-50", border: "border-green-400", text: "text-green-700", fill: "bg-green-500" },
  { id: "jaune", short: "Jaune", color: "#eab308", bg: "bg-yellow-50", border: "border-yellow-400", text: "text-yellow-700", fill: "bg-yellow-400" },
  { id: "orange", short: "Orange", color: "#f97316", bg: "bg-orange-50", border: "border-orange-400", text: "text-orange-700", fill: "bg-orange-500" },
  { id: "rouge", short: "Rouge", color: "#ef4444", bg: "bg-red-50", border: "border-red-400", text: "text-red-700", fill: "bg-red-600" },
];

const COUNTRY_TABS = [{ id: "Mali" }, { id: "Burkina Faso" }, { id: "Niger" }];

function normalize(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
function getLvl(id) { return LEVELS.find(l => l.id === id) || LEVELS[1]; }
function todayStr() { return new Date().toISOString().split("T")[0]; }
function tomorrowStr() { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().split("T")[0]; }

function calcCentroid(geom) {
  let coords = [];
  function flatten(c, type) {
    if (type === "Polygon") c.forEach(ring => ring.forEach(p => coords.push(p)));
    else if (type === "MultiPolygon") c.forEach(poly => poly.forEach(ring => ring.forEach(p => coords.push(p))));
  }
  flatten(geom.coordinates, geom.type);
  if (!coords.length) return null;
  let lat = 0, lng = 0;
  coords.forEach(p => { lng += p[0]; lat += p[1]; });
  return [lat / coords.length, lng / coords.length];
}

// ─── Multi-Paint Alert Map ───
function AlertPaintMap({ country, geojson, paintedRegions, onClickRegion, existingAlerts }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !geojson) return;
    if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
    const map = L.map(containerRef.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: false, minZoom: 4, maxZoom: 9 });
    mapRef.current = map;
    const symbolsLayer = L.layerGroup().addTo(map);
    const activeExisting = (existingAlerts || []).filter(a => a.is_active);

    const geoLayer = L.geoJSON(geojson, {
      style: (feature) => {
        const name = feature?.properties?._resolvedName || "";
        const norm = normalize(name);
        const painted = paintedRegions[name] || Object.entries(paintedRegions).find(([k]) => normalize(k) === norm)?.[1];
        if (painted) {
          const lvl = getLvl(painted.level);
          return { color: lvl.color, weight: 3, fillColor: lvl.color, fillOpacity: 0.35, opacity: 1 };
        }
        const alertMatch = activeExisting.find(a => (a.affected_regions || []).some(r => normalize(r) === norm));
        if (alertMatch) {
          const lvl = getLvl(alertMatch.level);
          return { color: lvl.color, weight: 1.5, fillColor: lvl.color, fillOpacity: 0.15, opacity: 0.7 };
        }
        return { color: "#9ca3af", weight: 1, fillColor: "#f3f0eb", fillOpacity: 0.6, opacity: 0.4 };
      },
      onEachFeature: (feature, layer) => {
        const name = feature?.properties?._resolvedName || "";
        layer.bindTooltip(`<strong>${name}</strong>`, { sticky: true, className: "leaflet-tooltip-custom" });
        layer.on("click", () => { if (name) onClickRegion(name); });
        layer.on("mouseover", function () { this.setStyle({ weight: 3, fillOpacity: 0.55 }); this.bringToFront(); });
        layer.on("mouseout", function () {
          const norm = normalize(name);
          const painted = paintedRegions[name] || Object.entries(paintedRegions).find(([k]) => normalize(k) === norm)?.[1];
          this.setStyle({ weight: painted ? 3 : 1, fillOpacity: painted ? 0.35 : 0.6 });
        });

        // Place symbols
        if (feature.geometry) {
          const centroid = calcCentroid(feature.geometry);
          if (centroid) {
            const norm = normalize(name);
            const painted = paintedRegions[name] || Object.entries(paintedRegions).find(([k]) => normalize(k) === norm)?.[1];
            if (painted) {
              const lvl = getLvl(painted.level);
              const svg = getSymbolSvg(painted.type, lvl.color, 38);
              const icon = L.divIcon({
                className: "",
                html: `<div style="pointer-events:none;text-align:center;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.3))">${svg}</div>`,
                iconSize: [38, 38], iconAnchor: [19, 19],
              });
              L.marker(centroid, { icon, interactive: false }).addTo(symbolsLayer);
            }
            const alertMatch = activeExisting.find(a => (a.affected_regions || []).some(r => normalize(r) === norm));
            if (alertMatch && !painted) {
              const lvl = getLvl(alertMatch.level);
              const svg = getSymbolSvg(alertMatch.type, lvl.color, 30);
              const icon = L.divIcon({
                className: "",
                html: `<div style="pointer-events:none;text-align:center;opacity:0.7;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.2))">${svg}</div>`,
                iconSize: [30, 30], iconAnchor: [15, 15],
              });
              L.marker(centroid, { icon, interactive: false }).addTo(symbolsLayer);
            }
          }
        }
      },
    }).addTo(map);

    const bounds = geoLayer.getBounds();
    if (bounds.isValid()) { map.fitBounds(bounds, { padding: [5, 5] }); map.setMaxBounds(bounds.pad(0.2)); }
    return () => { map.remove(); mapRef.current = null; };
  }, [geojson, country, paintedRegions, existingAlerts, onClickRegion]);

  if (!geojson) return <div className="h-full flex items-center justify-center bg-muted/20 rounded-2xl border-2 border-dashed border-border"><Loader2 className="w-8 h-8 animate-spin text-foreground/20" /></div>;
  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}

// ─── Alert Card ───
function AlertCard({ alert, onEdit, onDelete, onToggle }) {
  const lvl = getLvl(alert.level);
  const pType = PHENOMENON_TYPES[alert.type] || PHENOMENON_TYPES.autre;
  const symbolColor = alert.is_active ? lvl.color : "#9ca3af";
  const symbolSvg = getSymbolSvg(alert.type, symbolColor, 34);
  const now = new Date();
  const expired = new Date(alert.valid_until) < now;
  const ongoing = new Date(alert.valid_from) <= now && now <= new Date(alert.valid_until);
  const faded = !alert.is_active || expired;
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      className={`rounded-xl border-2 overflow-hidden ${faded ? "opacity-50 border-border" : lvl.border + " bg-white shadow-sm"}`} data-testid={`alert-card-${alert.id}`}>
      <div className={`h-1.5 ${faded ? "bg-muted" : lvl.fill}`} />
      <div className="px-4 py-3">
        <div className="flex items-start gap-3">
          <div dangerouslySetInnerHTML={{ __html: symbolSvg }} className="flex-shrink-0" style={{ filter: faded ? "grayscale(1)" : "drop-shadow(0 1px 2px rgba(0,0,0,0.15))" }} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap mb-1">
              <p className="font-bold text-sm text-foreground">{alert.title}</p>
              {ongoing && alert.is_active && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 animate-pulse">EN COURS</span>}
              {expired && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">EXPIREE</span>}
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold ${lvl.text}`}>{lvl.short}</span>
              <span className="text-[10px] text-foreground/40">{pType.label} &middot; {alert.country}</span>
            </div>
            {alert.affected_regions?.length > 0 && (
              <p className="text-[10px] text-foreground/40 mt-1 truncate">{alert.affected_regions.join(", ")}</p>
            )}
          </div>
          <div className="flex flex-col gap-1 flex-shrink-0">
            <button onClick={(e) => { e.stopPropagation(); onToggle(); }} className={`p-1.5 rounded text-[9px] font-bold ${alert.is_active ? "text-green-600 bg-green-50" : "text-muted-foreground bg-muted"}`}>{alert.is_active ? "ON" : "OFF"}</button>
            <button onClick={(e) => { e.stopPropagation(); onEdit(); }} className="p-1.5 rounded hover:bg-muted/60 text-foreground/40 hover:text-primary"><Pencil className="w-3.5 h-3.5" /></button>
            <button onClick={(e) => { e.stopPropagation(); onDelete(); }} className="p-1.5 rounded bg-red-50 text-red-400 hover:bg-red-100 hover:text-red-600" data-testid={`delete-alert-${alert.id}`}><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Main Component ───
export default function Alertes() {
  const { isPrevisionniste, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { data: alerts, isLoading } = useWeatherAlerts();
  const { data: geojsonList } = useCountryGeojson();
  const createAlert = useCreateWeatherAlert();
  const updateAlert = useUpdateWeatherAlert();
  const deleteAlert = useDeleteWeatherAlert();

  // Multi-paint state: { regionName: { type, level } }
  const [paintedRegions, setPaintedRegions] = useState({});
  // Current brush
  const [brushType, setBrushType] = useState("orage");
  const [brushLevel, setBrushLevel] = useState("jaune");
  // Alert metadata
  const [alertTitle, setAlertTitle] = useState("");
  const [alertDesc, setAlertDesc] = useState("");
  const [alertCountry, setAlertCountry] = useState("AES");
  const [validFrom, setValidFrom] = useState(todayStr() + "T06:00");
  const [validUntil, setValidUntil] = useState(tomorrowStr() + "T06:00");
  // UI state
  const [activeTab, setActiveTab] = useState("Mali");
  const [filterLevel, setFilterLevel] = useState("all");
  const [editingId, setEditingId] = useState(null);

  useEffect(() => { if (!authLoading && !isPrevisionniste) navigate("/login"); }, [authLoading, isPrevisionniste, navigate]);

  const geojsonByCountry = useMemo(() => { const m = {}; if (geojsonList) geojsonList.forEach(i => { m[i.country] = i.geojson; }); return m; }, [geojsonList]);
  const activeAlerts = useMemo(() => (alerts || []).filter(a => a.is_active && new Date(a.valid_until) > new Date()), [alerts]);
  const filtered = (alerts || []).filter(a => filterLevel === "all" || a.level === filterLevel);
  const isPending = createAlert.isPending || updateAlert.isPending;

  // Paint a region with the current brush
  const handlePaintRegion = useCallback((regionName) => {
    setPaintedRegions(prev => {
      const copy = { ...prev };
      const norm = normalize(regionName);
      const existing = copy[regionName];
      // If already painted with same brush, remove it
      if (existing && existing.type === brushType && existing.level === brushLevel) {
        delete copy[regionName];
      } else {
        // Paint with current brush
        copy[regionName] = { type: brushType, level: brushLevel };
      }
      return copy;
    });
  }, [brushType, brushLevel]);

  const clearPainted = useCallback(() => setPaintedRegions({}), []);

  // Count painted regions grouped by type+level
  const paintedGroups = useMemo(() => {
    const groups = {};
    Object.entries(paintedRegions).forEach(([region, { type, level }]) => {
      const key = `${type}|${level}`;
      if (!groups[key]) groups[key] = { type, level, regions: [] };
      groups[key].regions.push(region);
    });
    return Object.values(groups);
  }, [paintedRegions]);

  const paintedCount = Object.keys(paintedRegions).length;

  // Publish ALL painted regions as ONE combined alert
  async function handlePublish() {
    if (paintedCount === 0) { alert("Selectionnez des regions sur la carte"); return; }
    if (!alertTitle.trim()) { alert("Titre obligatoire"); return; }
    try {
      // Combine all painted regions into one alert
      const allRegions = Object.keys(paintedRegions);
      // Use the most severe level
      const severityOrder = ["rouge", "orange", "jaune", "vert"];
      const levels = [...new Set(Object.values(paintedRegions).map(p => p.level))];
      const mainLevel = severityOrder.find(s => levels.includes(s)) || levels[0] || brushLevel;
      // Use the most common type
      const typeCounts = {};
      Object.values(paintedRegions).forEach(p => { typeCounts[p.type] = (typeCounts[p.type] || 0) + 1; });
      const mainType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || brushType;

      await createAlert.mutateAsync({
        type: mainType,
        level: mainLevel,
        title: alertTitle,
        description: alertDesc || alertTitle,
        country: alertCountry,
        affected_regions: allRegions,
        valid_from: validFrom,
        valid_until: validUntil,
        is_active: true,
      });
      clearPainted();
      setAlertTitle("");
      setAlertDesc("");
    } catch (err) { alert("Erreur : " + err.message); }
  }

  // Edit existing alert
  function startEdit(al) {
    setPaintedRegions({});
    const regionMap = {};
    (al.affected_regions || []).forEach(r => { regionMap[r] = { type: al.type, level: al.level }; });
    setPaintedRegions(regionMap);
    setBrushType(al.type);
    setBrushLevel(al.level);
    setAlertTitle(al.title);
    setAlertDesc(al.description);
    setAlertCountry(al.country);
    setValidFrom((al.valid_from || "").replace("Z", "").slice(0, 16));
    setValidUntil((al.valid_until || "").replace("Z", "").slice(0, 16));
    setEditingId(al.id);
    if (al.country !== "AES" && COUNTRY_TABS.some(c => c.id === al.country)) setActiveTab(al.country);
  }

  async function handleUpdate() {
    if (!editingId) return;
    const allRegions = Object.keys(paintedRegions);
    try {
      await updateAlert.mutateAsync({
        id: editingId,
        data: { type: brushType, level: brushLevel, title: alertTitle, description: alertDesc, country: alertCountry, affected_regions: allRegions, valid_from: validFrom, valid_until: validUntil }
      });
      clearPainted();
      setAlertTitle("");
      setAlertDesc("");
      setEditingId(null);
    } catch (err) { alert("Erreur : " + err.message); }
  }

  function resetForm() { clearPainted(); setAlertTitle(""); setAlertDesc(""); setEditingId(null); }
  async function handleDelete(id) { if (!window.confirm("Supprimer cette alerte ?")) return; await deleteAlert.mutateAsync(id); }
  async function handleToggle(al) { await updateAlert.mutateAsync({ id: al.id, data: { is_active: !al.is_active } }); }

  // Export alert composition as PDF
  const handleExportAlertPDF = async () => {
    try {
      const { default: html2canvas } = await import("html2canvas");
      const { default: jsPDF } = await import("jspdf");
      const el = document.querySelector("[data-testid='alertes-content']");
      if (!el) return;
      const loading = document.createElement("div");
      loading.id = "pdf-loading";
      loading.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(255,255,255,0.95);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:sans-serif";
      loading.innerHTML = '<div style="font-size:18px;font-weight:700;color:#333;margin-bottom:8px">Export PDF alertes...</div><div style="font-size:13px;color:#888">Capture haute qualite</div>';
      document.body.appendChild(loading);
      await new Promise(r => setTimeout(r, 500));
      const canvas = await html2canvas(el, { scale: 3, useCORS: true, backgroundColor: "#faf8f5", windowWidth: 1400, logging: false });
      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      const imgW = 210, pageH = 297;
      const imgH = (canvas.height * imgW) / canvas.width;
      const pdf = new jsPDF("p", "mm", "a4");
      let left = imgH, pos = 0;
      pdf.addImage(imgData, "JPEG", 0, pos, imgW, imgH);
      left -= pageH;
      while (left > 0) { pos -= pageH; pdf.addPage(); pdf.addImage(imgData, "JPEG", 0, pos, imgW, imgH); left -= pageH; }
      pdf.save(`alertes_aes_${todayStr()}.pdf`);
      document.body.removeChild(loading);
    } catch (err) { console.error(err); alert("Erreur export PDF"); const ld = document.getElementById("pdf-loading"); if (ld) ld.remove(); }
  };

  if (authLoading) return <Layout><div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div></Layout>;
  if (!isPrevisionniste) return <Layout><div className="flex flex-col items-center justify-center py-20 gap-4"><Lock className="w-12 h-12 text-foreground/20" /><p className="text-lg font-bold text-foreground/40">Acces reserve aux previsionnistes</p></div></Layout>;

  const currentLvl = getLvl(brushLevel);

  return (
    <Layout>
      <div className="space-y-4 pb-8" data-testid="alertes-page">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <p className="text-xs font-bold text-primary tracking-widest uppercase mb-1">Bulletin meteo AES</p>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Alertes & Vigilances</h1>
            <p className="text-sm text-foreground/50 mt-1">Peignez chaque region avec son phenomene et niveau - publiez</p>
          </div>
          <button onClick={handleExportAlertPDF} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold border bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100" data-testid="btn-export-alert-pdf">
            <FileDown className="w-4 h-4" /> Export PDF
          </button>
        </div>

        <div data-testid="alertes-content">
          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {[{ label: "Actives", value: activeAlerts.length, icon: <Shield className="w-5 h-5 text-green-500" />, color: "text-green-700" },
              { label: "Orange/Rouge", value: activeAlerts.filter(a => ["rouge", "orange"].includes(a.level)).length, icon: <AlertTriangle className="w-5 h-5 text-orange-500" />, color: "text-orange-700" },
              { label: "Total", value: (alerts || []).length, icon: <Info className="w-5 h-5 text-blue-500" />, color: "text-blue-700" },
              { label: "Peintes", value: paintedCount, icon: <Paintbrush className="w-5 h-5 text-purple-500" />, color: "text-purple-700" }
            ].map((s, i) => (
              <div key={i} className="card-elevated px-4 py-3.5 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-muted/40 flex items-center justify-center flex-shrink-0">{s.icon}</div>
                <div><p className={`text-2xl font-bold ${s.color}`} style={{ fontFamily: "var(--font-display)" }}>{s.value}</p><p className="text-[10px] text-foreground/40 font-semibold">{s.label}</p></div>
              </div>
            ))}
          </div>

          {/* Brush Selector: Type + Level */}
          <div className="card-elevated p-4 mb-4">
            <div className="flex items-center gap-2 mb-3">
              <Paintbrush className="w-4 h-4 text-primary" />
              <span className="text-sm font-bold text-foreground">Pinceau actif :</span>
              <span className="text-sm font-bold" style={{ color: currentLvl.color }}>{(PHENOMENON_TYPES[brushType] || {}).label} - {currentLvl.short}</span>
            </div>
            <div className="flex gap-4 flex-col sm:flex-row">
              {/* Phenomenon */}
              <div className="flex-1">
                <label className="text-[10px] font-bold text-foreground/40 uppercase block mb-1.5">Phenomene</label>
                <div className="grid grid-cols-7 gap-1.5">
                  {Object.entries(PHENOMENON_TYPES).map(([key, pType]) => {
                    const isActive = brushType === key;
                    const displayColor = isActive ? currentLvl.color : DEFAULT_COLORS[key];
                    const svg = getSymbolSvg(key, displayColor, 32);
                    return (
                      <button key={key} onClick={() => setBrushType(key)}
                        className={`flex flex-col items-center gap-1 py-2 rounded-xl border-2 transition-all ${isActive ? "shadow-md" : "border-border hover:border-primary/30"}`}
                        style={isActive ? { borderColor: currentLvl.color, backgroundColor: currentLvl.color + "20" } : {}}
                        data-testid={`type-${key}`}>
                        <span dangerouslySetInnerHTML={{ __html: svg }} />
                        <span className={`text-[7px] font-bold leading-tight ${isActive ? "" : "text-foreground/50"}`} style={isActive ? { color: currentLvl.color } : {}}>{pType.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              {/* Level */}
              <div className="w-auto sm:w-48">
                <label className="text-[10px] font-bold text-foreground/40 uppercase block mb-1.5">Niveau</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {LEVELS.map(l => (
                    <button key={l.id} onClick={() => setBrushLevel(l.id)}
                      className={`flex flex-col items-center gap-1 py-2 rounded-xl border-2 ${brushLevel === l.id ? `${l.border} ${l.bg}` : "border-border"}`} data-testid={`level-${l.id}`}>
                      <span className={`w-5 h-5 rounded-full ${l.fill}`} />
                      <span className={`text-[8px] font-bold ${brushLevel === l.id ? l.text : "text-foreground/40"}`}>{l.short}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Main: Map + Sidebar */}
          <div className="flex gap-4 items-start flex-col lg:flex-row">
            {/* Map Area */}
            <div className="flex-1 min-w-0 flex flex-col gap-2">
              <div className="flex items-center gap-1.5">
                {COUNTRY_TABS.map(c => (
                  <button key={c.id} onClick={() => setActiveTab(c.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${activeTab === c.id ? "bg-primary text-primary-foreground border-primary" : "bg-white border-border text-foreground/50"}`}
                    data-testid={`tab-country-${c.id}`}>{c.id}</button>
                ))}
                {paintedCount > 0 && (
                  <button onClick={clearPainted} className="ml-auto inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-red-200 bg-red-50 text-red-600 hover:bg-red-100">
                    <RotateCcw className="w-3 h-3" /> Effacer ({paintedCount})
                  </button>
                )}
              </div>
              <div className="rounded-2xl overflow-hidden border-2 border-border bg-[#f5f0e8]" style={{ height: 560 }}>
                <AlertPaintMap key={activeTab} country={activeTab} geojson={geojsonByCountry[activeTab]}
                  paintedRegions={paintedRegions} onClickRegion={handlePaintRegion} existingAlerts={activeAlerts} />
              </div>
              {/* Painted regions summary */}
              <div className="min-h-[32px] flex flex-wrap gap-1 items-center">
                {paintedGroups.length > 0 ? paintedGroups.map((group, gi) => {
                  const lvl = getLvl(group.level);
                  const pType = PHENOMENON_TYPES[group.type] || PHENOMENON_TYPES.autre;
                  return (
                    <div key={gi} className="flex items-center gap-1 flex-wrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg" style={{ backgroundColor: lvl.color + "20", color: lvl.color, border: `1px solid ${lvl.color}40` }}>
                        {pType.label} {lvl.short}: {group.regions.join(", ")}
                      </span>
                    </div>
                  );
                }) : <p className="text-[10px] text-foreground/30 italic">Cliquez les regions sur la carte pour les peindre avec le pinceau actif</p>}
              </div>
            </div>

            {/* Sidebar: Form + List */}
            <div className="lg:w-[360px] w-full flex-shrink-0 flex flex-col gap-3">
              {/* Publish form */}
              <div className={`card-elevated p-4 border-2 ${editingId ? "border-amber-300" : "border-transparent"}`}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-bold text-sm" style={{ fontFamily: "var(--font-display)" }}>{editingId ? "Modifier l'alerte" : "Publier les alertes"}</h2>
                  {editingId && <button onClick={resetForm} className="p-1 rounded-lg hover:bg-muted/60"><X className="w-4 h-4 text-foreground/40" /></button>}
                </div>
                <div className="space-y-2.5">
                  {/* Country scope */}
                  <div className="flex gap-1 flex-wrap">
                    {[{ id: "AES", label: "Espace AES" }, { id: "Mali", label: "Mali" }, { id: "Burkina Faso", label: "BF" }, { id: "Niger", label: "Niger" }].map(c => (
                      <button key={c.id} onClick={() => setAlertCountry(c.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${alertCountry === c.id ? "bg-primary border-primary text-white" : "border-border text-foreground/50"}`}>{c.label}</button>
                    ))}
                  </div>
                  <input value={alertTitle} onChange={e => setAlertTitle(e.target.value)} placeholder="Titre de l'alerte *"
                    className="w-full px-3 py-2.5 rounded-xl border border-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30" data-testid="input-alert-title" />
                  <textarea value={alertDesc} onChange={e => setAlertDesc(e.target.value)} rows={3} placeholder="Description / message *"
                    className="w-full px-3 py-2.5 rounded-xl border border-border text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" data-testid="textarea-alert-desc" />
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-[9px] font-bold text-foreground/40">Du</label><input type="datetime-local" value={validFrom} onChange={e => setValidFrom(e.target.value)} className="w-full px-2 py-1.5 rounded-xl border border-border text-xs" /></div>
                    <div><label className="text-[9px] font-bold text-foreground/40">Au</label><input type="datetime-local" value={validUntil} onChange={e => setValidUntil(e.target.value)} className="w-full px-2 py-1.5 rounded-xl border border-border text-xs" /></div>
                  </div>

                  {/* Painted summary */}
                  {paintedGroups.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-muted/30 border border-border/50">
                      <p className="text-[9px] font-bold text-foreground/40 uppercase mb-1.5">Composition ({paintedCount} regions)</p>
                      {paintedGroups.map((g, i) => {
                        const lvl = getLvl(g.level);
                        const pType = PHENOMENON_TYPES[g.type] || {};
                        return (
                          <div key={i} className="flex items-center gap-2 mb-1">
                            <span dangerouslySetInnerHTML={{ __html: getSymbolSvg(g.type, lvl.color, 20) }} />
                            <span className="text-[10px] font-bold" style={{ color: lvl.color }}>{pType.label} {lvl.short}</span>
                            <span className="text-[10px] text-foreground/40">{g.regions.length} regions</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex gap-2">
                    {editingId && <button onClick={resetForm} className="px-3 py-2.5 rounded-xl border border-border text-xs font-bold">Annuler</button>}
                    <button onClick={editingId ? handleUpdate : handlePublish} disabled={paintedCount === 0 || !alertTitle || isPending}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 disabled:opacity-50 shadow-md" data-testid="button-save-alert">
                      {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                      {isPending ? "..." : editingId ? "Mettre a jour" : `Publier l'alerte`}
                    </button>
                  </div>
                </div>
              </div>

              {/* Existing Alert list */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest">Alertes ({filtered.length})</h3>
                  <div className="flex gap-0.5">
                    {["all", ...LEVELS.map(l => l.id)].map(lvl => (
                      <button key={lvl} onClick={() => setFilterLevel(lvl)}
                        className={`px-1.5 py-0.5 rounded text-[8px] font-bold border ${filterLevel === lvl ? "bg-primary border-primary text-white" : "bg-white border-border text-foreground/30"}`}>
                        {lvl === "all" ? "Tous" : getLvl(lvl).short}
                      </button>
                    ))}
                  </div>
                </div>
                {isLoading && <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />}
                {!isLoading && !filtered.length && <p className="text-center py-6 text-foreground/30 text-xs">Aucune alerte</p>}
                <div className="space-y-1.5 max-h-[40vh] overflow-y-auto">
                  <AnimatePresence>{filtered.map(al => (<AlertCard key={al.id} alert={al} onEdit={() => startEdit(al)} onDelete={() => handleDelete(al.id)} onToggle={() => handleToggle(al)} />))}</AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
