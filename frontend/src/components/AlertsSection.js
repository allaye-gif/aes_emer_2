import { useAlerts, useWeatherAlerts } from "@/hooks/use-weather";
import { AlertTriangle, Info, ShieldAlert } from "lucide-react";
import { motion } from "framer-motion";

// Real meteorological phenomenon SVG symbols that take the alert level color
function PhenomenonIcon({ type, color, size = 32 }) {
  const s = size;
  const icons = {
    poussiere: (
      <svg viewBox="0 0 48 48" width={s} height={s}>
        <circle cx="24" cy="24" r="22" fill={color} opacity="0.15" stroke={color} strokeWidth="2"/>
        <path d="M10 18h28M12 24h24M14 30h20" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 3"/>
        <circle cx="18" cy="15" r="2" fill={color} opacity="0.5"/>
        <circle cx="30" cy="20" r="1.5" fill={color} opacity="0.4"/>
        <circle cx="24" cy="33" r="1.8" fill={color} opacity="0.3"/>
      </svg>
    ),
    orage: (
      <svg viewBox="0 0 48 48" width={s} height={s}>
        <circle cx="24" cy="24" r="22" fill={color} opacity="0.15" stroke={color} strokeWidth="2"/>
        <path d="M20 10c-6 0-10 4-10 9s4 8 8 8h2" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round"/>
        <path d="M16 19c0-5 4-9 10-9 5 0 9 3 9 8 0 1-0.2 2-0.5 3" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round"/>
        <path d="M35 21c2 0.5 3 2.5 3 4.5S36 30 33 30H18" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round"/>
        <path d="M27 28l-5 8h7l-4 7" stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    canicule: (
      <svg viewBox="0 0 48 48" width={s} height={s}>
        <circle cx="24" cy="24" r="22" fill={color} opacity="0.15" stroke={color} strokeWidth="2"/>
        <circle cx="24" cy="24" r="7" fill={color} opacity="0.3" stroke={color} strokeWidth="2.5"/>
        <g stroke={color} strokeWidth="2.5" strokeLinecap="round">
          <line x1="24" y1="5" x2="24" y2="11"/>
          <line x1="24" y1="37" x2="24" y2="43"/>
          <line x1="5" y1="24" x2="11" y2="24"/>
          <line x1="37" y1="24" x2="43" y2="24"/>
          <line x1="10.5" y1="10.5" x2="14.8" y2="14.8"/>
          <line x1="33.2" y1="33.2" x2="37.5" y2="37.5"/>
          <line x1="37.5" y1="10.5" x2="33.2" y2="14.8"/>
          <line x1="14.8" y1="33.2" x2="10.5" y2="37.5"/>
        </g>
      </svg>
    ),
    inondation: (
      <svg viewBox="0 0 48 48" width={s} height={s}>
        <circle cx="24" cy="24" r="22" fill={color} opacity="0.15" stroke={color} strokeWidth="2"/>
        <path d="M8 22c4-4 8 0 12-4s8 0 12-4 8 0 8 0" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        <path d="M8 30c4-4 8 0 12-4s8 0 12-4 8 0 8 0" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        <path d="M8 38c4-4 8 0 12-4s8 0 12-4 8 0 8 0" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.5"/>
        <path d="M22 8l2 6 2-6" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round"/>
        <path d="M14 12l2 5 2-5" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.6"/>
      </svg>
    ),
    vent: (
      <svg viewBox="0 0 48 48" width={s} height={s}>
        <circle cx="24" cy="24" r="22" fill={color} opacity="0.15" stroke={color} strokeWidth="2"/>
        <path d="M8 16h22a4 4 0 10-4-4" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        <path d="M8 24h28a4 4 0 110 8H34" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        <path d="M12 32h16a3 3 0 110 6" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round"/>
      </svg>
    ),
    brouillard: (
      <svg viewBox="0 0 48 48" width={s} height={s}>
        <circle cx="24" cy="24" r="22" fill={color} opacity="0.15" stroke={color} strokeWidth="2"/>
        <path d="M10 16h28" stroke={color} strokeWidth="2.5" strokeLinecap="round" opacity="0.4"/>
        <path d="M8 22h32" stroke={color} strokeWidth="2.5" strokeLinecap="round" opacity="0.6"/>
        <path d="M10 28h28" stroke={color} strokeWidth="2.5" strokeLinecap="round" opacity="0.8"/>
        <path d="M12 34h24" stroke={color} strokeWidth="2.5" strokeLinecap="round"/>
      </svg>
    ),
    autre: (
      <svg viewBox="0 0 48 48" width={s} height={s}>
        <circle cx="24" cy="24" r="22" fill={color} opacity="0.15" stroke={color} strokeWidth="2"/>
        <circle cx="24" cy="36" r="2.5" fill={color}/>
        <path d="M24 10v18" stroke={color} strokeWidth="3.5" strokeLinecap="round"/>
      </svg>
    ),
  };
  return icons[type] || icons.autre;
}

const SEVERITY_LEVEL_MAP = {
  critical: "rouge",
  warning: "orange",
  info: "jaune",
};

const LEVEL_COLORS = {
  vert: "#22c55e",
  jaune: "#f59e0b",
  orange: "#f97316",
  rouge: "#ef4444",
};

export function AlertsSection() {
  const { data: legacyAlerts, isLoading: loadingLegacy } = useAlerts();
  const { data: weatherAlerts, isLoading: loadingWeather } = useWeatherAlerts();

  if (loadingLegacy && loadingWeather) return null;

  const severityConfig = {
    critical: { icon: ShieldAlert, bg: "bg-red-50", border: "border-l-red-600", badge: "bg-red-600 text-white", text: "Critique" },
    warning: { icon: AlertTriangle, bg: "bg-amber-50", border: "border-l-amber-500", badge: "bg-amber-500 text-white", text: "Vigilance" },
    info: { icon: Info, bg: "bg-blue-50", border: "border-l-blue-500", badge: "bg-blue-500 text-white", text: "Info" },
  };

  const levelConfig = {
    rouge: { bg: "bg-red-50", border: "border-l-red-600", badge: "bg-red-600 text-white", text: "Rouge" },
    orange: { bg: "bg-orange-50", border: "border-l-orange-500", badge: "bg-orange-500 text-white", text: "Orange" },
    jaune: { bg: "bg-yellow-50", border: "border-l-yellow-500", badge: "bg-yellow-500 text-white", text: "Jaune" },
    vert: { bg: "bg-green-50", border: "border-l-green-500", badge: "bg-green-500 text-white", text: "Vert" },
  };

  // Combine legacy alerts and active weather alerts
  const activeWeatherAlerts = (weatherAlerts || []).filter(a => a.is_active && new Date(a.valid_until) > new Date());
  const legacyList = (legacyAlerts || []);
  const hasAlerts = legacyList.length > 0 || activeWeatherAlerts.length > 0;
  if (!hasAlerts) return null;

  return (
    <section id="alertes" className="space-y-6" data-testid="alerts-section">
      <div>
        <p className="text-xs font-bold text-red-600 tracking-widest uppercase mb-1">Vigilance</p>
        <h2 className="section-title" data-testid="text-alerts-title">Alertes Meteorologiques</h2>
      </div>

      {/* Active Weather Alerts (enhanced with symbols) */}
      {activeWeatherAlerts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeWeatherAlerts.map((alert, idx) => {
            const config = levelConfig[alert.level] || levelConfig.jaune;
            const alertColor = LEVEL_COLORS[alert.level] || LEVEL_COLORS.jaune;
            return (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.08 }} key={`wa-${alert.id}`}
                className={`card-elevated rounded-xl p-5 md:p-6 border-l-4 ${config.border}`} data-testid={`card-weather-alert-${alert.id}`}>
                <div className="flex gap-4">
                  <div className="flex-shrink-0 mt-0.5">
                    <PhenomenonIcon type={alert.type} color={alertColor} size={40} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <h3 className="font-bold text-base text-foreground">{alert.title}</h3>
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${config.badge}`}>{config.text}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700 animate-pulse">EN COURS</span>
                    </div>
                    <p className="text-sm text-foreground/60 leading-relaxed font-medium mb-3">{alert.description}</p>
                    {alert.affected_regions && alert.affected_regions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {alert.affected_regions.map(region => (
                          <span key={region} className="px-2.5 py-1 bg-white rounded-lg text-[11px] font-bold border border-border shadow-sm text-foreground/70">{region}</span>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] text-foreground/35 mt-2 font-semibold">
                      {alert.country} &middot; Valide du {new Date(alert.valid_from).toLocaleDateString("fr")} au {new Date(alert.valid_until).toLocaleDateString("fr")}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Legacy alerts */}
      {legacyList.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {legacyList.map((alert, idx) => {
            const config = severityConfig[alert.severity] || severityConfig.info;
            const Icon = config.icon;
            const mappedLevel = SEVERITY_LEVEL_MAP[alert.severity] || "jaune";
            const alertColor = LEVEL_COLORS[mappedLevel];
            const phenomenonType = alert.severity === "critical" ? "canicule" : alert.severity === "warning" ? "vent" : "autre";
            return (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.08 + activeWeatherAlerts.length * 0.08 }} key={alert.id}
                className={`card-elevated rounded-xl p-5 md:p-6 border-l-4 ${config.border}`} data-testid={`card-alert-${alert.id}`}>
                <div className="flex gap-4">
                  <div className="flex-shrink-0 mt-0.5">
                    <PhenomenonIcon type={phenomenonType} color={alertColor} size={36} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-bold text-base text-foreground">{alert.title}</h3>
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${config.badge}`}>{config.text}</span>
                    </div>
                    <p className="text-sm text-foreground/60 leading-relaxed font-medium">{alert.description}</p>
                    {alert.affected_regions && alert.affected_regions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {alert.affected_regions.map(region => (
                          <span key={region} className="px-2.5 py-1 bg-white rounded-lg text-[11px] font-bold border border-border shadow-sm text-foreground/70">{region}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
}
