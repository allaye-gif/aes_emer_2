import { useState, useMemo } from "react";
import { useWeatherForecasts } from "@/hooks/use-weather";
import { motion } from "framer-motion";
import { TrendingDown, TrendingUp, Minus, ChevronDown, ChevronUp } from "lucide-react";

export function ComparisonTrends() {
  const { data: forecasts, isLoading } = useWeatherForecasts();
  const [showAll, setShowAll] = useState(false);

  const withTomorrow = useMemo(() => {
    if (!forecasts) return [];
    return forecasts.filter(f => f.tomorrow_t_max != null);
  }, [forecasts]);

  if (isLoading || !forecasts || withTomorrow.length === 0) return null;

  const displayed = showAll ? withTomorrow : withTomorrow.slice(0, 12);

  return (
    <section className="space-y-6" data-testid="comparison-section">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-primary tracking-widest uppercase mb-1">Évolution</p>
          <h2 className="section-title">Comparaison Aujourd'hui / Demain</h2>
        </div>
        <button onClick={() => setShowAll(!showAll)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border border-border bg-white hover:bg-muted/40 transition-all"
          data-testid="btn-show-all-trends">
          {showAll ? <><ChevronUp className="w-3.5 h-3.5" /> Aperçu</> : <><ChevronDown className="w-3.5 h-3.5" /> Toutes les régions ({withTomorrow.length})</>}
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {displayed.map((f, idx) => {
          const diff = f.tomorrow_t_max - f.t_max;
          const Icon = diff > 0 ? TrendingUp : diff < 0 ? TrendingDown : Minus;
          const color = diff > 0 ? "text-red-500" : diff < 0 ? "text-blue-500" : "text-foreground/40";
          const bg = diff > 0 ? "bg-red-50" : diff < 0 ? "bg-blue-50" : "bg-muted/30";
          return (
            <motion.div key={f.id || idx} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(idx * 0.03, 0.5) }}
              className={`card-elevated p-5 md:p-6 ${bg} border`} data-testid={`trend-${f.regionName}`}>
              <p className="text-sm font-bold text-foreground/50 mb-3">{f.regionName}</p>
              <div className="flex items-center gap-3">
                <span className="text-2xl font-bold text-foreground">{f.t_max}°C</span>
                <Icon className={`w-5 h-5 ${color}`} />
                <span className={`text-2xl font-bold ${color}`}>{f.tomorrow_t_max}°C</span>
              </div>
              <p className={`text-xs font-bold mt-2 ${color}`}>{diff > 0 ? `+${diff}°C` : diff < 0 ? `${diff}°C` : "stable"}</p>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
