import { useWeatherOverview } from "@/hooks/use-weather";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { MapPin, ThermometerSun, Cloud, Clock } from "lucide-react";
import { motion } from "framer-motion";

export function OverviewSection() {
  const { data: overview, isLoading } = useWeatherOverview();

  if (isLoading) {
    return (
      <div className="space-y-6" data-testid="overview-loading">
        <div className="h-8 w-64 bg-muted rounded-lg animate-pulse" />
        <div className="h-5 w-96 bg-muted rounded animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-32 card-elevated animate-pulse" />)}
        </div>
      </div>
    );
  }

  const d = overview || {
    updateTime: new Date().toISOString(),
    summary: "Temps sec et ensoleillé sur la majeure partie de la zone AES, avec des vents modérés.",
    maxTemp: 42, hottestRegion: "Kayes", cloudiestRegion: "Sikasso",
  };

  const now = new Date(d.updateTime);
  const indicators = [
    { label: "Mise à jour", value: format(now, "HH:mm"), sub: format(now, "d MMM yyyy", { locale: fr }), icon: Clock, accent: "text-blue-700", bg: "bg-blue-100", ring: "ring-blue-200/60" },
    { label: "Temp. Max AES", value: `${d.maxTemp}°C`, sub: d.hottestRegion, icon: ThermometerSun, accent: "text-orange-700", bg: "bg-orange-100", ring: "ring-orange-200/60" },
    { label: "Plus chaude", value: d.hottestRegion, sub: "Vigilance chaleur", icon: MapPin, accent: "text-red-700", bg: "bg-red-100", ring: "ring-red-200/60" },
    { label: "Plus nuageuse", value: d.cloudiestRegion, sub: "Couverture nuageuse", icon: Cloud, accent: "text-slate-700", bg: "bg-slate-100", ring: "ring-slate-200/60" },
  ];

  return (
    <section id="overview" className="space-y-8" data-testid="overview-section">
      <div>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs font-bold text-primary tracking-widest uppercase mb-2">
          Bulletin Météorologique AES &mdash; {format(now, "d MMMM yyyy", { locale: fr })}
        </motion.p>
        <motion.h2 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="section-title" data-testid="text-overview-title">
          Synthèse Générale
        </motion.h2>
        <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-foreground/65 mt-3 max-w-2xl leading-relaxed text-[15px] font-medium" data-testid="text-overview-summary">
          {d.summary}
        </motion.p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        {indicators.map((c, idx) => (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * idx, duration: 0.4 }} key={idx}
            className="card-elevated card-elevated-hover p-6 md:p-7 relative overflow-hidden group" data-testid={`card-indicator-${idx}`}>
            <div className={`inline-flex p-3 rounded-xl ${c.bg} ${c.accent} ring-1 ${c.ring} mb-4`}>
              <c.icon className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-foreground/45 uppercase tracking-wider mb-1">{c.label}</p>
            <p className="text-2xl md:text-3xl font-bold mt-0.5 tracking-tight text-foreground" style={{ fontFamily: "var(--font-display)" }}>{c.value}</p>
            <p className="text-sm text-foreground/50 mt-1 font-medium">{c.sub}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
