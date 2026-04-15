import { useState, useMemo } from "react";
import { useWeatherForecasts } from "@/hooks/use-weather";
import { motion } from "framer-motion";
import { Search, ArrowUpDown, Filter } from "lucide-react";

const COUNTRY_COLORS = {
  "Mali": { bg: "bg-green-50", text: "text-green-700", dot: "bg-green-500" },
  "Burkina Faso": { bg: "bg-red-50", text: "text-red-700", dot: "bg-red-500" },
  "Niger": { bg: "bg-orange-50", text: "text-orange-700", dot: "bg-orange-500" },
};

const DEFAULT_PER_COUNTRY = 5;

export function WeatherTable() {
  const { data: forecasts, isLoading } = useWeatherForecasts();
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("regionName");
  const [sortDir, setSortDir] = useState("asc");
  const [filterCountry, setFilterCountry] = useState("default");

  const filtered = useMemo(() => {
    if (!forecasts) return [];
    let data = [...forecasts];

    // Default mode: 5 per country
    if (filterCountry === "default") {
      const byCountry = {};
      data.forEach(f => {
        if (!byCountry[f.country]) byCountry[f.country] = [];
        byCountry[f.country].push(f);
      });
      data = [];
      for (const c of ["Mali", "Burkina Faso", "Niger"]) {
        const arr = byCountry[c] || [];
        arr.sort((a, b) => String(a.regionName).localeCompare(String(b.regionName)));
        data.push(...arr.slice(0, DEFAULT_PER_COUNTRY));
      }
    } else if (filterCountry !== "all") {
      data = data.filter(f => f.country === filterCountry);
    }

    if (search) data = data.filter(f => f.regionName.toLowerCase().includes(search.toLowerCase()));

    data.sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      if (typeof aVal === "number" && typeof bVal === "number") return sortDir === "asc" ? aVal - bVal : bVal - aVal;
      return sortDir === "asc" ? String(aVal).localeCompare(String(bVal)) : String(bVal).localeCompare(String(aVal));
    });
    return data;
  }, [forecasts, search, sortKey, sortDir, filterCountry]);

  const totalCount = forecasts ? forecasts.length : 0;

  function toggleSort(key) {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  }

  if (isLoading) return <div className="h-40 card-elevated animate-pulse" />;

  return (
    <section id="donnees" className="space-y-6" data-testid="weather-table-section">
      <div>
        <p className="text-xs font-bold text-primary tracking-widest uppercase mb-1">Données</p>
        <h2 className="section-title" data-testid="text-table-title">Tableau Météorologique</h2>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground/30" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher une région..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
            data-testid="search-region" />
        </div>
        <div className="flex items-center gap-1.5">
          <Filter className="w-4 h-4 text-foreground/30" />
          {[
            { key: "default", label: `Aperçu (${DEFAULT_PER_COUNTRY}/pays)` },
            { key: "all", label: `Tout (${totalCount})` },
            { key: "Mali", label: "Mali" },
            { key: "Burkina Faso", label: "Burkina Faso" },
            { key: "Niger", label: "Niger" },
          ].map(c => (
            <button key={c.key} onClick={() => setFilterCountry(c.key)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${filterCountry === c.key ? "bg-primary text-primary-foreground border-primary" : "bg-white border-border text-foreground/50 hover:text-foreground"}`}
              data-testid={`filter-${c.key}`}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="weather-data-table">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {[
                  { key: "regionName", label: "Région" }, { key: "country", label: "Pays" },
                  { key: "t_min", label: "T. Min" }, { key: "t_max", label: "T. Max" },
                  { key: "wind_direction", label: "Vent" }, { key: "wind_speed", label: "Vitesse" },
                  { key: "cloud_cover", label: "Nébulosité" },
                ].map(col => (
                  <th key={col.key} onClick={() => toggleSort(col.key)}
                    className="px-4 py-3 text-left text-[10px] font-bold text-foreground/40 uppercase tracking-wider cursor-pointer hover:text-foreground transition-colors">
                    <span className="flex items-center gap-1">{col.label} {sortKey === col.key && <ArrowUpDown className="w-3 h-3" />}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((f, idx) => {
                const cc = COUNTRY_COLORS[f.country] || {};
                return (
                  <motion.tr key={f.id || idx} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.02 }}
                    className="border-b border-border/30 hover:bg-muted/20 transition-colors" data-testid={`row-${f.regionName}`}>
                    <td className="px-4 py-3 font-bold text-sm text-foreground">{f.regionName}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold ${cc.bg} ${cc.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${cc.dot}`} />{f.country}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-sm text-blue-600">{f.t_min}°C</td>
                    <td className="px-4 py-3 font-bold text-sm text-red-600">{f.t_max}°C</td>
                    <td className="px-4 py-3 text-sm font-semibold text-foreground/70">{f.wind_direction}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-foreground/70">{f.wind_speed} km/h</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-slate-400 rounded-full" style={{ width: `${f.cloud_cover}%` }} />
                        </div>
                        <span className="text-xs font-bold text-foreground/60">{f.cloud_cover}%</span>
                      </div>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <div className="p-8 text-center text-foreground/30 text-sm font-semibold">Aucune région trouvée</div>}
      </div>
    </section>
  );
}
