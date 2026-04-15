# PRD - Bulletin Meteorologique AES

## Architecture
- **Frontend**: React 19 + TailwindCSS + Leaflet + Framer Motion + React Query + jsPDF + html2canvas
- **Backend**: FastAPI + MongoDB + JWT Auth + bcrypt
- **GeoJSON**: Mali, Burkina Faso, Niger (fichiers locaux)

## What's Been Implemented

### Phase 5 (2026-04-15) - Corrections majeures
- **Edition panneau lateral**: Modal overlay remplace par panneau fixe a droite (380px) - la carte reste visible
- **Alertes multi-composition**: Systeme de peinture multi-phenomene/multi-niveau. Chaque region peut avoir son propre phenomene et niveau. Composition visible sur carte avec symboles individuels colores. Publication groupee (1 alerte par combinaison type+niveau)
- **Symboles meteo professionnels**: 7 types (poussiere, orage, canicule, inondation, vent, brouillard, autre) avec SVG a fond carre, grands (38px sur carte), colores dynamiquement par niveau d'alerte
- **PDF reproduction exacte web**: html2canvas scale 3 pour capture haute qualite identique au web, avec pagination automatique
- **Cartes plus grandes**: Dashboard 700px, Alertes 560px
- **AlertsSection amelioree**: Affiche weather alerts actives + legacy avec symboles SVG colores

### Phase 4 (2026-04-15) - Ameliorations initiales
- Indicateurs overview plus grands (text-2xl/3xl)
- Tendances comparaison plus grandes (text-2xl)
- Stats alertes plus grandes (text-2xl)
- Legende symboles + niveaux d'alerte

## Backlog
### P1
- [ ] Corriger correspondance noms regions GeoJSON (accents/variantes)
- [ ] Mode hors-ligne / cache donnees
- [ ] Historique previsions (graphiques temporels)

### P2
- [ ] Mode sombre
- [ ] Notifications push
- [ ] Multi-langue

## Test Credentials
- Email: previsionniste@aes-meteo.org
- Password: AesMeteo2026!
