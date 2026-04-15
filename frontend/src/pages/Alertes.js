import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/hooks/useAuth";
import { useWeatherAlerts, useCreateWeatherAlert, useUpdateWeatherAlert, useDeleteWeatherAlert, useCountryGeojson } from "@/hooks/use-weather";
import { motion, AnimatePresence } from "framer-motion";
import { X, Pencil, Trash2, AlertTriangle, Shield, Info, Zap, Loader2, MapPin, Lock, FileDown, Plus } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// ─── Weather phenomenon definitions ───
const PHENOMENON_TYPES = {
  poussiere: { label: "Poussiere" },
  orage: { label: "Orages" },
  canicule: { label: "Canicule" },
  inondation: { label: "Inondations" },
  vent: { label: "Vents forts" },
  brouillard: { label: "Brouillard" },
  autre: { label: "Autre" },
};

// Generate SVG string with dynamic color for map markers
function getPhenomenonSvg(type, color, size = 28) {
  const svgs = {
    poussiere: `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><circle cx="24" cy="24" r="22" fill="${color}" opacity="0.2" stroke="${color}" stroke-width="2.5"/><path d="M10 18h28M12 24h24M14 30h20" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4 3"/><circle cx="18" cy="15" r="2" fill="${color}" opacity="0.5"/><circle cx="30" cy="20" r="1.5" fill="${color}" opacity="0.4"/></svg>`,
    orage: `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><circle cx="24" cy="24" r="22" fill="${color}" opacity="0.2" stroke="${color}" stroke-width="2.5"/><path d="M20 10c-6 0-10 4-10 9s4 8 8 8h2" stroke="${color}" stroke-width="2" fill="none"/><path d="M35 21c2 .5 3 2.5 3 4.5S36 30 33 30H18" stroke="${color}" stroke-width="2" fill="none"/><path d="M27 28l-5 8h7l-4 7" stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    canicule: `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><circle cx="24" cy="24" r="22" fill="${color}" opacity="0.2" stroke="${color}" stroke-width="2.5"/><circle cx="24" cy="24" r="7" fill="${color}" opacity="0.3" stroke="${color}" stroke-width="2.5"/><g stroke="${color}" stroke-width="2.5" stroke-linecap="round"><line x1="24" y1="5" x2="24" y2="11"/><line x1="24" y1="37" x2="24" y2="43"/><line x1="5" y1="24" x2="11" y2="24"/><line x1="37" y1="24" x2="43" y2="24"/><line x1="10.5" y1="10.5" x2="14.8" y2="14.8"/><line x1="33.2" y1="33.2" x2="37.5" y2="37.5"/><line x1="37.5" y1="10.5" x2="33.2" y2="14.8"/><line x1="14.8" y1="33.2" x2="10.5" y2="37.5"/></g></svg>`,
    inondation: `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><circle cx="24" cy="24" r="22" fill="${color}" opacity="0.2" stroke="${color}" stroke-width="2.5"/><path d="M8 22c4-4 8 0 12-4s8 0 12-4" stroke="${color}" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M8 30c4-4 8 0 12-4s8 0 12-4" stroke="${color}" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M8 38c4-4 8 0 12-4s8 0 12-4" stroke="${color}" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.5"/></svg>`,
    vent: `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><circle cx="24" cy="24" r="22" fill="${color}" opacity="0.2" stroke="${color}" stroke-width="2.5"/><path d="M8 16h22a4 4 0 10-4-4" stroke="${color}" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M8 24h28a4 4 0 110 8H34" stroke="${color}" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M12 32h16a3 3 0 110 6" stroke="${color}" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`,
    brouillard: `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><circle cx="24" cy="24" r="22" fill="${color}" opacity="0.2" stroke="${color}" stroke-width="2.5"/><path d="M10 16h28" stroke="${color}" stroke-width="2.5" stroke-linecap="round" opacity="0.4"/><path d="M8 22h32" stroke="${color}" stroke-width="2.5" stroke-linecap="round" opacity="0.7"/><path d="M10 28h28" stroke="${color}" stroke-width="2.5" stroke-linecap="round" opacity="0.85"/><path d="M12 34h24" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/></svg>`,
    autre: `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><circle cx="24" cy="24" r="22" fill="${color}" opacity="0.2" stroke="${color}" stroke-width="2.5"/><circle cx="24" cy="36" r="2.5" fill="${color}"/><path d="M24 10v18" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/></svg>`,
  };
  return svgs[type] || svgs.autre;
}

// For backwards compat (with default colors per phenomenon for legend)
const PHENOMENON_DEFAULT_COLORS = {
  poussiere: "#d4a574", orage: "#6366f1", canicule: "#ef4444",
  inondation: "#3b82f6", vent: "#14b8a6", brouillard: "#94a3b8", autre: "#a855f7",
};

const LEVELS = [
  { id: "vert", short: "Vert", color: "#22c55e", bg: "bg-green-50", border: "border-green-400", text: "text-green-700", fill: "bg-green-500" },
  { id: "jaune", short: "Jaune", color: "#fbbf24", bg: "bg-yellow-50", border: "border-yellow-400", text: "text-yellow-700", fill: "bg-yellow-400" },
  { id: "orange", short: "Orange", color: "#f97316", bg: "bg-orange-50", border: "border-orange-400", text: "text-orange-700", fill: "bg-orange-500" },
  { id: "rouge", short: "Rouge", color: "#ef4444", bg: "bg-red-50", border: "border-red-400", text: "text-red-700", fill: "bg-red-600" },
];

const COUNTRIES_FORM = [{ id: "AES", label: "Espace AES" }, { id: "Mali", label: "Mali" }, { id: "Burkina Faso", label: "BF" }, { id: "Niger", label: "Niger" }];
const COUNTRY_TABS = [{ id: "Mali" }, { id: "Burkina Faso" }, { id: "Niger" }];

function normalize(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
function getLvl(id) { return LEVELS.find(l => l.id === id) || LEVELS[1]; }
function todayStr() { return new Date().toISOString().split("T")[0]; }
function tomorrowStr() { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().split("T")[0]; }

const DEFAULT_FORM = { type: "orage", level: "jaune", title: "", description: "", country: "Mali", affected_regions: [], valid_from: todayStr() + "T06:00", valid_until: tomorrowStr() + "T06:00", is_active: true };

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

function AlertMap({ country, geojson, selectedRegions, onToggleRegion, allAlerts, currentLevel, currentType }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !geojson) return;
    if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
    const map = L.map(containerRef.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: false, minZoom: 4, maxZoom: 9 });
    mapRef.current = map;

    const symbolsLayer = L.layerGroup().addTo(map);
    const activeAlerts = allAlerts.filter(a => a.is_active);

    const geoLayer = L.geoJSON(geojson, {
      style: (feature) => {
        const name = feature?.properties?._resolvedName || "";
        const norm = normalize(name);
        const isSel = selectedRegions.some(r => normalize(r) === norm);
        if (isSel) {
          const lvl = getLvl(currentLevel);
          return { color: lvl.color, weight: 3.5, fillColor: lvl.color, fillOpacity: 0.35, opacity: 1 };
        }
        const alertMatch = activeAlerts.find(a => a.affected_regions.some(r => normalize(r) === norm));
        if (alertMatch) {
          const lvl = getLvl(alertMatch.level);
          return { color: lvl.color, weight: 1.5, fillColor: lvl.color, fillOpacity: 0.2, opacity: 0.8 };
        }
        return { color: "#9ca3af", weight: 1, fillColor: "#f3f0eb", fillOpacity: 0.7, opacity: 0.5 };
      },
      onEachFeature: (feature, layer) => {
        const name = feature?.properties?._resolvedName || "";
        layer.bindTooltip(`<strong>${name}</strong>`, { sticky: true, className: "leaflet-tooltip-custom" });
        layer.on("click", () => { if (name) onToggleRegion(name); });
        layer.on("mouseover", function () { this.setStyle({ weight: 3, fillOpacity: 0.5 }); this.bringToFront(); });
        layer.on("mouseout", function () {
          const isSel = selectedRegions.some(r => normalize(r) === normalize(name));
          this.setStyle({ weight: isSel ? 3.5 : 1, fillOpacity: isSel ? 0.35 : 0.7 });
        });

        // Place weather symbols colored by alert level
        if (feature.geometry) {
          const centroid = calcCentroid(feature.geometry);
          if (centroid) {
            const norm = normalize(name);
            const isSel = selectedRegions.some(r => normalize(r) === norm);
            if (isSel) {
              // Symbol takes the color of the CURRENT selected alert level
              const lvl = getLvl(currentLevel);
              const svg = getPhenomenonSvg(currentType, lvl.color, 32);
              const icon = L.divIcon({
                className: "",
                html: `<div style="pointer-events:none;text-align:center;filter:drop-shadow(0 1px 3px rgba(0,0,0,0.2))">${svg}</div>`,
                iconSize: [32, 32], iconAnchor: [16, 16],
              });
              L.marker(centroid, { icon, interactive: false }).addTo(symbolsLayer);
            }
            // Existing active alert symbols colored by their own alert level
            const alertMatch = activeAlerts.find(a => a.affected_regions.some(r => normalize(r) === norm));
            if (alertMatch && !isSel) {
              const lvl = getLvl(alertMatch.level);
              const svg = getPhenomenonSvg(alertMatch.type, lvl.color, 28);
              const icon = L.divIcon({
                className: "",
                html: `<div style="pointer-events:none;text-align:center;opacity:0.85;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.15))">${svg}</div>`,
                iconSize: [28, 28], iconAnchor: [14, 14],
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
  }, [geojson, country, selectedRegions, allAlerts, currentLevel, currentType, onToggleRegion]);

  if (!geojson) return <div className="h-full flex items-center justify-center bg-muted/20 rounded-2xl border-2 border-dashed border-border"><MapPin className="w-10 h-10 text-foreground/20" /></div>;
  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}

function AlertCard({ alert, onEdit, onDelete, onToggle }) {
  const lvl = getLvl(alert.level);
  const pType = PHENOMENON_TYPES[alert.type] || PHENOMENON_TYPES.autre;
  const symbolColor = alert.is_active ? lvl.color : "#9ca3af";
  const symbolSvg = getPhenomenonSvg(alert.type, symbolColor, 32);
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
          <div dangerouslySetInnerHTML={{ __html: symbolSvg }} className="flex-shrink-0 mt-0.5" style={{ filter: faded ? "grayscale(1)" : "drop-shadow(0 1px 2px rgba(0,0,0,0.1))" }} />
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
            <button onClick={onToggle} className={`p-1.5 rounded text-[9px] font-bold ${alert.is_active ? "text-green-600 bg-green-50" : "text-muted-foreground bg-muted"}`} data-testid={`toggle-alert-${alert.id}`}>{alert.is_active ? "ON" : "OFF"}</button>
            <button onClick={onEdit} className="p-1.5 rounded hover:bg-muted/60 text-foreground/30" data-testid={`edit-alert-${alert.id}`}><Pencil className="w-3.5 h-3.5" /></button>
            <button onClick={onDelete} className="p-1.5 rounded hover:bg-red-50 text-foreground/20 hover:text-red-500" data-testid={`delete-alert-${alert.id}`}><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function Alertes() {
  const { isPrevisionniste, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { data: alerts, isLoading } = useWeatherAlerts();
  const { data: geojsonList } = useCountryGeojson();
  const createAlert = useCreateWeatherAlert();
  const updateAlert = useUpdateWeatherAlert();
  const deleteAlert = useDeleteWeatherAlert();

  const [form, setForm] = useState({ ...DEFAULT_FORM });
  const [editingId, setEditingId] = useState(null);
  const [activeTab, setActiveTab] = useState("Mali");
  const [filterLevel, setFilterLevel] = useState("all");

  useEffect(() => { if (!authLoading && !isPrevisionniste) navigate("/login"); }, [authLoading, isPrevisionniste, navigate]);

  const geojsonByCountry = useMemo(() => { const m = {}; if (geojsonList) geojsonList.forEach(i => { m[i.country] = i.geojson; }); return m; }, [geojsonList]);
  const activeAlerts = useMemo(() => (alerts || []).filter(a => a.is_active && new Date(a.valid_until) > new Date()), [alerts]);
  const filtered = (alerts || []).filter(a => filterLevel === "all" || a.level === filterLevel);
  const isPending = createAlert.isPending || updateAlert.isPending;

  const toggleRegion = useCallback((name) => {
    setForm(f => ({
      ...f,
      affected_regions: f.affected_regions.some(r => normalize(r) === normalize(name))
        ? f.affected_regions.filter(r => normalize(r) !== normalize(name))
        : [...f.affected_regions, name]
    }));
  }, []);

  function startEdit(al) {
    setForm({ type: al.type, level: al.level, title: al.title, description: al.description, country: al.country, affected_regions: al.affected_regions || [], valid_from: (al.valid_from || "").replace("Z", "").slice(0, 16), valid_until: (al.valid_until || "").replace("Z", "").slice(0, 16), is_active: al.is_active });
    setEditingId(al.id);
    if (al.country !== "AES") setActiveTab(al.country);
  }
  function resetForm() { setForm({ ...DEFAULT_FORM }); setEditingId(null); }

  async function handleSave() {
    if (!form.title.trim() || !form.description.trim()) { alert("Titre et message obligatoires"); return; }
    try { if (editingId) await updateAlert.mutateAsync({ id: editingId, data: form }); else await createAlert.mutateAsync(form); resetForm(); }
    catch (err) { alert("Erreur : " + err.message); }
  }
  async function handleDelete(id) { if (!window.confirm("Supprimer cette alerte ?")) return; await deleteAlert.mutateAsync(id); }
  async function handleToggle(al) { await updateAlert.mutateAsync({ id: al.id, data: { is_active: !al.is_active } }); }

  // Export alert as PDF
  const handleExportAlertPDF = async () => {
    try {
      const { default: html2canvas } = await import("html2canvas");
      const { default: jsPDF } = await import("jspdf");
      const el = document.querySelector("[data-testid='alertes-page']");
      if (!el) return;
      const loading = document.createElement("div");
      loading.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(255,255,255,0.9);display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700";
      loading.textContent = "Export PDF alertes...";
      document.body.appendChild(loading);
      await new Promise(r => setTimeout(r, 300));
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: "#faf8f5", windowWidth: 1200 });
      const imgData = canvas.toDataURL("image/jpeg", 0.92);
      const imgW = 210, pageH = 297;
      const imgH = (canvas.height * imgW) / canvas.width;
      const pdf = new jsPDF("p", "mm", "a4");
      let left = imgH, pos = 0;
      pdf.addImage(imgData, "JPEG", 0, pos, imgW, imgH);
      left -= pageH;
      while (left > 0) { pos -= pageH; pdf.addPage(); pdf.addImage(imgData, "JPEG", 0, pos, imgW, imgH); left -= pageH; }
      pdf.save(`alertes_aes_${todayStr()}.pdf`);
      document.body.removeChild(loading);
    } catch (err) { console.error(err); alert("Erreur export PDF"); }
  };

  if (authLoading) return <Layout><div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div></Layout>;
  if (!isPrevisionniste) return <Layout><div className="flex flex-col items-center justify-center py-20 gap-4"><Lock className="w-12 h-12 text-foreground/20" /><p className="text-lg font-bold text-foreground/40">Accès réservé aux prévisionnistes</p></div></Layout>;

  return (
    <Layout>
      <div className="space-y-4 pb-8" data-testid="alertes-page">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <p className="text-xs font-bold text-primary tracking-widest uppercase mb-1">Bulletin météo AES</p>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Alertes & Vigilances</h1>
            <p className="text-sm text-foreground/50 mt-1">Sélectionnez les régions, choisissez le phénomène et le niveau, publiez</p>
          </div>
          <button onClick={handleExportAlertPDF} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold border bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100" data-testid="btn-export-alert-pdf">
            <FileDown className="w-4 h-4" /> Export PDF Alertes
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[{ label: "Actives", value: activeAlerts.length, icon: <Shield className="w-5 h-5 text-green-500" />, color: "text-green-700" },
            { label: "Orange/Rouge", value: activeAlerts.filter(a => ["rouge", "orange"].includes(a.level)).length, icon: <AlertTriangle className="w-5 h-5 text-orange-500" />, color: "text-orange-700" },
            { label: "Total", value: (alerts || []).length, icon: <Info className="w-5 h-5 text-blue-500" />, color: "text-blue-700" },
            { label: "Phenomenes", value: new Set(activeAlerts.map(a => a.type)).size, icon: <Zap className="w-5 h-5 text-purple-500" />, color: "text-purple-700" }
          ].map((s, i) => (
            <div key={i} className="card-elevated px-4 py-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-muted/40 flex items-center justify-center flex-shrink-0">{s.icon}</div>
              <div><p className={`text-2xl font-bold ${s.color}`} style={{ fontFamily: "var(--font-display)" }}>{s.value}</p><p className="text-[10px] text-foreground/40 font-semibold">{s.label}</p></div>
            </div>
          ))}
        </div>

        {/* Symbols Legend */}
        <div className="card-elevated p-4">
          <p className="text-[10px] font-bold text-foreground/40 uppercase mb-2.5">Symboles meteorologiques</p>
          <div className="flex items-center gap-5 flex-wrap">
            {Object.entries(PHENOMENON_TYPES).map(([key, pType]) => {
              const defColor = PHENOMENON_DEFAULT_COLORS[key];
              const svg = getPhenomenonSvg(key, defColor, 30);
              return (
                <div key={key} className="flex items-center gap-2">
                  <span dangerouslySetInnerHTML={{ __html: svg }} />
                  <span className="text-[11px] font-semibold text-foreground/50">{pType.label}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 pt-3 border-t border-border/40">
            <p className="text-[10px] font-bold text-foreground/40 uppercase mb-2">Couleur = niveau d'alerte</p>
            <div className="flex items-center gap-5 flex-wrap">
              {LEVELS.map(l => {
                const exampleSvg = getPhenomenonSvg("orage", l.color, 26);
                return (
                  <div key={l.id} className="flex items-center gap-2">
                    <span dangerouslySetInnerHTML={{ __html: exampleSvg }} />
                    <span className={`w-3.5 h-3.5 rounded-full ${l.fill}`} />
                    <span className="text-[11px] font-bold" style={{ color: l.color }}>{l.short}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Main */}
        <div className="flex gap-4 items-start flex-col lg:flex-row">
          {/* Map */}
          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              {COUNTRY_TABS.map(c => (<button key={c.id} onClick={() => setActiveTab(c.id)} className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${activeTab === c.id ? "bg-primary text-primary-foreground border-primary" : "bg-white border-border text-foreground/50"}`} data-testid={`tab-country-${c.id}`}>{c.id}</button>))}
            </div>
            <div className="rounded-2xl overflow-hidden border-2 border-border bg-[#f5f0e8]" style={{ height: 560 }}>
              <AlertMap key={activeTab} country={activeTab} geojson={geojsonByCountry[activeTab]} selectedRegions={form.affected_regions} onToggleRegion={toggleRegion} allAlerts={activeAlerts} currentLevel={form.level} currentType={form.type} />
            </div>
            <div className="min-h-[28px] flex flex-wrap gap-1 items-center">
              {form.affected_regions.length > 0 ? (<>
                <span className="text-[10px] font-bold text-foreground/40">Zones :</span>
                {form.affected_regions.map(r => {
                  const lvl = getLvl(form.level);
                  return <button key={r} onClick={() => toggleRegion(r)} className={`flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[10px] font-bold border-2 ${lvl.border} ${lvl.bg} ${lvl.text}`}>{r} <X className="w-2.5 h-2.5" /></button>;
                })}
                <button onClick={() => setForm(f => ({ ...f, affected_regions: [] }))} className="text-[10px] text-foreground/30 hover:text-red-400 font-bold">Effacer</button>
              </>) : <p className="text-[10px] text-foreground/30 italic">Cliquez les régions sur la carte</p>}
            </div>
          </div>

          {/* Form + List */}
          <div className="lg:w-[360px] w-full flex-shrink-0 flex flex-col gap-3">
            <div className={`card-elevated p-3 border-2 ${editingId ? "border-amber-300" : "border-transparent"}`}>
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-bold text-sm" style={{ fontFamily: "var(--font-display)" }}>{editingId ? "Modifier" : "Nouvelle alerte"}</h2>
                {editingId && <button onClick={resetForm} className="p-1 rounded-lg hover:bg-muted/60"><X className="w-4 h-4 text-foreground/40" /></button>}
              </div>
              <div className="space-y-2.5">
                {/* Phenomenon with symbols colored by current level */}
                <div>
                  <label className="text-[10px] font-bold text-foreground/40 uppercase block mb-1">Phenomene</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {Object.entries(PHENOMENON_TYPES).map(([key, pType]) => {
                      const isActive = form.type === key;
                      const lvl = getLvl(form.level);
                      const displayColor = isActive ? lvl.color : PHENOMENON_DEFAULT_COLORS[key];
                      const svg = getPhenomenonSvg(key, displayColor, 30);
                      return (
                        <button key={key} onClick={() => setForm(f => ({ ...f, type: key }))}
                          className={`flex flex-col items-center gap-1 py-3 rounded-xl border-2 transition-all ${isActive ? "shadow-md" : "border-border hover:border-primary/30"}`}
                          style={isActive ? { borderColor: lvl.color, backgroundColor: lvl.color + "25", boxShadow: `0 2px 8px ${lvl.color}40` } : {}}
                          data-testid={`type-${key}`}>
                          <span dangerouslySetInnerHTML={{ __html: svg }} />
                          <span className={`text-[8px] font-bold leading-tight ${isActive ? "" : "text-foreground/50"}`} style={isActive ? { color: lvl.color } : {}}>{pType.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Level */}
                <div>
                  <label className="text-[10px] font-bold text-foreground/40 uppercase block mb-1">Niveau</label>
                  <div className="grid grid-cols-4 gap-1">
                    {LEVELS.map(l => (
                      <button key={l.id} onClick={() => setForm(f => ({ ...f, level: l.id }))}
                        className={`flex flex-col items-center gap-1 py-2 rounded-xl border-2 ${form.level === l.id ? `${l.border} ${l.bg}` : "border-border"}`} data-testid={`level-${l.id}`}>
                        <span className={`w-5 h-5 rounded-full ${l.fill}`} />
                        <span className={`text-[9px] font-bold ${form.level === l.id ? l.text : "text-foreground/40"}`}>{l.short}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Country */}
                <div className="flex gap-1 flex-wrap">
                  {COUNTRIES_FORM.map(c => (
                    <button key={c.id} onClick={() => setForm(f => ({ ...f, country: c.id }))}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${form.country === c.id ? "bg-primary border-primary text-white" : "border-border text-foreground/50"}`}>{c.label}</button>
                  ))}
                </div>

                <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Titre *"
                  className="w-full px-3 py-2 rounded-xl border border-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30" data-testid="input-alert-title" />
                <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={3} placeholder="Message *"
                  className="w-full px-3 py-2 rounded-xl border border-border text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" data-testid="textarea-alert-desc" />
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-[9px] font-bold text-foreground/40">Du</label><input type="datetime-local" value={form.valid_from} onChange={e => setForm(f => ({ ...f, valid_from: e.target.value }))} className="w-full px-2 py-1 rounded-xl border border-border text-xs" /></div>
                  <div><label className="text-[9px] font-bold text-foreground/40">Au</label><input type="datetime-local" value={form.valid_until} onChange={e => setForm(f => ({ ...f, valid_until: e.target.value }))} className="w-full px-2 py-1 rounded-xl border border-border text-xs" /></div>
                </div>
                <div className="flex gap-2">
                  {editingId && <button onClick={resetForm} className="px-3 py-2 rounded-xl border border-border text-xs font-bold">Annuler</button>}
                  <button onClick={handleSave} disabled={!form.title || !form.description || isPending}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 disabled:opacity-50 shadow-md" data-testid="button-save-alert">
                    {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    {isPending ? "..." : editingId ? "Mettre à jour" : "Publier"}
                  </button>
                </div>
              </div>
            </div>

            {/* Alert list */}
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
              <div className="space-y-1.5 max-h-[45vh] overflow-y-auto">
                <AnimatePresence>{filtered.map(al => (<AlertCard key={al.id} alert={al} onEdit={() => startEdit(al)} onDelete={() => handleDelete(al.id)} onToggle={() => handleToggle(al)} />))}</AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
