import { motion } from "framer-motion";

export function SynopticAnalysis() {
  return (
    <section className="space-y-6" data-testid="synoptic-section">
      <div>
        <p className="text-xs font-bold text-primary tracking-widest uppercase mb-1">Analyse</p>
        <h2 className="section-title">Analyse Synoptique</h2>
      </div>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className="card-elevated p-8 space-y-4" data-testid="synoptic-card">
        <p className="text-foreground/70 leading-relaxed font-medium text-[15px]">
          La circulation atmosphérique reste dominée par l'harmattan sur la majeure partie de la zone AES. Les masses d'air sèches en provenance du Sahara maintiennent une faible humidité sur les régions nord, tandis que les régions sud présentent une nébulosité plus marquée.
        </p>
        <p className="text-foreground/70 leading-relaxed font-medium text-[15px]">
          Le Front Intertropical (FIT) se situe entre les latitudes 6°N et 8°N, permettant une légère remontée d'humidité dans le sud soudanien. Les températures maximales restent élevées, dépassant 40°C dans les zones sahéliennes et désertiques.
        </p>
        <div className="pt-4 border-t border-border/50">
          <p className="text-xs text-foreground/40 font-semibold">
            Source : Centre Régional de Prévision Météorologique AES
          </p>
        </div>
      </motion.div>
    </section>
  );
}
