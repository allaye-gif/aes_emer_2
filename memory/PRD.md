# PRD - Bulletin Meteorologique AES

## Architecture
- **Frontend**: React 19 + TailwindCSS + Leaflet + Framer Motion + React Query + jsPDF + html2canvas
- **Backend**: FastAPI + MongoDB + JWT Auth + bcrypt
- **GeoJSON**: Mali, Burkina Faso, Niger (fichiers locaux)

## Implemented (Phase 5 - 2026-04-15)

### Core Fixes
- **Region name matching**: Alias system (Timbuktu→Tombouctou, Bankui→Bankoui, Koulse→Kuilse) - all 45 regions now have data
- **Alert publish**: Single combined alert (most severe level, most common type, all regions)
- **Delete button**: Fixed with stopPropagation + visible red styling
- **Edition quick buttons**: T.Max, T.Min, Wind dir, Wind speed, Cloud cover - all params modifiable in batch
- **Edition side panel**: Right panel (380px) replaces overlay modal - map stays visible
- **Multi-paint alerts**: Paint different phenomena/levels on different regions simultaneously
- **Professional weather symbols**: 7 SVG types (38px on map), colored by alert level
- **PDF export**: html2canvas scale 3 - exact web reproduction
- **Larger cards**: Overview, trends, alerts cards all enlarged

## Test Credentials
- Email: previsionniste@aes-meteo.org
- Password: AesMeteo2026!

## Backlog
### P1
- [ ] Improve PDF alert export (capture map with painted regions + description)
- [ ] Mode hors-ligne / cache donnees
### P2
- [ ] Mode sombre
- [ ] Notifications push
- [ ] Multi-langue
