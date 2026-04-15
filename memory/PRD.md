# PRD - Bulletin Météorologique AES

## Architecture
- **Frontend**: React 19 + TailwindCSS + Leaflet + Framer Motion + React Query + jsPDF + html2canvas
- **Backend**: FastAPI + MongoDB + JWT Auth + bcrypt
- **GeoJSON**: Mali, Burkina Faso, Niger (fichiers locaux)

## Implemented (Phase 4 - 2026-04-15)
- Carte interactive : noms + températures directement SUR chaque région (45 régions)
- Gradient de couleurs 8 niveaux (vert → jaune → orange → rouge)
- Correction des noms de régions (Timbuktu, Bankui, Koulse, Nakambe, Djoro)
- Carte remplit le cadre (620px, padding minimal)
- PDF export : capture web complète via html2canvas
- Comparaison : bouton "Toutes les régions" pour voir les 45 tendances
- Tableau : Aperçu 5/pays par défaut
- Auth JWT avec rôles (prévisionniste vs public)
- Routes protégées (Edition + Alertes réservées aux prévisionnistes)

## Backlog
### P1
- [ ] Situations synoptiques prédéfinies (Harmattan, Mousson, Canicule)
- [ ] Édition multi-régions simultanée
- [ ] Alertes : symboles météo réels sur carte
- [ ] Alertes : multi-alertes simultanées avec PDF
### P2
- [ ] Mode sombre
- [ ] Notifications push
