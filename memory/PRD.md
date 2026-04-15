# PRD - Bulletin Meteorologique AES

## Architecture
- **Frontend**: React 19 + TailwindCSS + Leaflet + Framer Motion + React Query + jsPDF + jspdf-autotable + html2canvas
- **Backend**: FastAPI + MongoDB + JWT Auth + bcrypt
- **GeoJSON**: Mali, Burkina Faso, Niger (fichiers locaux)

## User Personas
- **Previsionniste**: Acces complet (edition previsions, creation alertes, export PDF)
- **Public**: Lecture seule (dashboard, carte, tableau)

## Core Requirements
- Dashboard meteo pour l'Alliance des Etats du Sahel (Mali, Burkina Faso, Niger)
- Carte interactive avec 45 regions
- Tableau de donnees meteorologiques
- Systeme d'alertes avec symboles meteorologiques reels
- Export PDF professionnel
- Authentification JWT par roles

## What's Been Implemented

### Phase 1-3 (Initial) - Avant modifications
- Dashboard avec synthese, carte, tableau, alertes, analyse synoptique
- Auth JWT, roles previsionniste/public
- Carte interactive Leaflet avec 45 regions
- Edition des previsions + sync Open-Meteo
- Alertes meteo basiques

### Phase 4 (2026-04-15) - Ameliorations demandees
- **Cartes plus grandes**: Indicateurs overview (p6-p7, text-2xl/3xl), tendances comparaison (p5-p6, text-2xl), stats alertes (px-4 py-3.5, text-2xl)
- **Carte interactive agrandie**: 700px de hauteur (620px avant)
- **Carte alertes agrandie**: 560px de hauteur (480px avant)
- **Symboles meteorologiques reels**: 7 types (poussiere, orage, canicule, inondation, vent, brouillard, autre) avec SVG detailles
- **Symboles colores par niveau d'alerte**: Les symboles prennent dynamiquement la couleur du niveau (vert=#22c55e, jaune=#fbbf24, orange=#f97316, rouge=#ef4444)
- **Legende amelioree**: Symboles + exemples colores par niveau d'alerte
- **Export PDF professionnel**: jsPDF avec autoTable, en-tete banniere AES, en-tetes/pieds de page sur chaque page, capture carte HTML2Canvas, tableau structure avec autoTable, alertes, analyse synoptique, pagination propre
- **AlertsSection dashboard**: Affiche alertes weather (actives) + alertes legacy avec symboles SVG colores
- **Formulaire alertes ameliore**: Symboles plus gros (30px), background colore + ombre selon niveau selectionne

## Prioritized Backlog
### P0 - Done
- [x] Export PDF professionnel
- [x] Cartes plus grandes
- [x] Symboles meteo reels avec couleurs d'alerte

### P1
- [ ] Mode offline/cache des donnees
- [ ] Historique des previsions (graphiques temporels)
- [ ] Export PDF depuis la page Alertes (capture complete)

### P2
- [ ] Mode sombre
- [ ] Notifications push alertes
- [ ] Multi-langue (EN/FR)
- [ ] Dashboard mobile optimise

## Next Tasks
- Verifier le rendu PDF sur differents navigateurs
- Ajouter plus de situations synoptiques predefinies
- Ameliorer la resolution des symboles dans le PDF
