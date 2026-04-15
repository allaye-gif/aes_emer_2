import { Menu, Pencil, AlertTriangle, LogIn, LogOut, User, FileDown } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";

export function Layout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading, logout, isPrevisionniste } = useAuth();
  const isEdition = location.pathname === "/edition";
  const isAlertes = location.pathname === "/alertes";
  const isAdmin = location.pathname.startsWith("/admin");
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleExportPDF = async () => {
    try {
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");
      const { default: html2canvas } = await import("html2canvas");

      // Show loading
      const loadingDiv = document.createElement("div");
      loadingDiv.id = "pdf-export-loading";
      loadingDiv.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(255,255,255,0.95);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'DM Sans',sans-serif";
      loadingDiv.innerHTML = `<div style="font-size:18px;font-weight:700;color:#333;margin-bottom:12px">Export PDF en cours...</div><div style="font-size:13px;color:#888">Capture haute qualite du bulletin</div>`;
      document.body.appendChild(loadingDiv);
      await new Promise(r => setTimeout(r, 400));

      const pdf = new jsPDF("p", "mm", "a4");
      const pageW = 210, pageH = 297;
      const margin = 12;
      const contentW = pageW - margin * 2;
      let y = margin;
      const today = new Date();
      const dateStr = today.toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

      // ─── Helper: add header/footer to each page ───
      const addHeaderFooter = (pageNum, totalPages) => {
        // Header line
        pdf.setDrawColor(207, 136, 50);
        pdf.setLineWidth(1.2);
        pdf.line(margin, 8, pageW - margin, 8);
        pdf.setFontSize(7);
        pdf.setTextColor(150, 130, 100);
        pdf.text("Bulletin Meteorologique AES - Mali / Burkina Faso / Niger", margin, 6.5);
        pdf.text(dateStr, pageW - margin, 6.5, { align: "right" });

        // Footer
        pdf.setDrawColor(200, 185, 160);
        pdf.setLineWidth(0.5);
        pdf.line(margin, pageH - 10, pageW - margin, pageH - 10);
        pdf.setFontSize(7);
        pdf.setTextColor(150, 140, 120);
        pdf.text("Alliance des Etats du Sahel - Centre Regional de Prevision Meteorologique", margin, pageH - 6.5);
        pdf.text(`Page ${pageNum}/${totalPages}`, pageW - margin, pageH - 6.5, { align: "right" });
      };

      // ─── Cover / Title Section ───
      // Amber banner
      pdf.setFillColor(207, 136, 50);
      pdf.rect(0, 0, pageW, 55, "F");
      pdf.setFillColor(180, 110, 35);
      pdf.rect(0, 50, pageW, 5, "F");

      // Title on banner
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(28);
      pdf.setFont("helvetica", "bold");
      pdf.text("BULLETIN METEOROLOGIQUE", pageW / 2, 22, { align: "center" });
      pdf.setFontSize(18);
      pdf.text("Alliance des Etats du Sahel", pageW / 2, 33, { align: "center" });
      pdf.setFontSize(11);
      pdf.setFont("helvetica", "normal");
      pdf.text("Mali  |  Burkina Faso  |  Niger", pageW / 2, 43, { align: "center" });

      // Date block
      y = 65;
      pdf.setTextColor(80, 65, 45);
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text(`Date : ${dateStr}`, margin, y);
      y += 8;
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(130, 115, 95);
      const timeStr = today.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      pdf.text(`Emis a ${timeStr} UTC - Centre Regional de Prevision Meteorologique AES`, margin, y);
      y += 12;

      // ─── Overview Summary ───
      const overviewEl = document.querySelector("[data-testid='overview-section']");
      if (overviewEl) {
        const summaryEl = document.querySelector("[data-testid='text-overview-summary']");
        if (summaryEl) {
          pdf.setFontSize(13);
          pdf.setFont("helvetica", "bold");
          pdf.setTextColor(60, 50, 35);
          pdf.text("SYNTHESE GENERALE", margin, y);
          y += 3;
          pdf.setDrawColor(207, 136, 50);
          pdf.setLineWidth(0.8);
          pdf.line(margin, y, margin + 50, y);
          y += 7;
          pdf.setFontSize(10);
          pdf.setFont("helvetica", "normal");
          pdf.setTextColor(80, 70, 55);
          const summaryText = summaryEl.textContent || "";
          const lines = pdf.splitTextToSize(summaryText, contentW);
          pdf.text(lines, margin, y);
          y += lines.length * 5 + 8;
        }

        // Overview indicators
        const cards = document.querySelectorAll("[data-testid^='card-indicator-']");
        if (cards.length > 0) {
          const cardW = (contentW - 6) / 4;
          cards.forEach((card, i) => {
            const x = margin + i * (cardW + 2);
            // Card background
            pdf.setFillColor(248, 245, 240);
            pdf.setDrawColor(220, 210, 195);
            pdf.roundedRect(x, y, cardW, 22, 2, 2, "FD");
            // Extract text content
            const label = card.querySelector(".uppercase")?.textContent || "";
            const value = card.querySelector("[style*='font-family']")?.textContent || "";
            pdf.setFontSize(7);
            pdf.setTextColor(140, 125, 105);
            pdf.setFont("helvetica", "bold");
            pdf.text(label.toUpperCase(), x + 3, y + 7);
            pdf.setFontSize(13);
            pdf.setTextColor(60, 50, 35);
            pdf.text(value, x + 3, y + 16);
          });
          y += 30;
        }
      }

      // ─── Map capture ───
      const mapEl = document.querySelector("[data-testid='map-container']");
      if (mapEl && y < pageH - 100) {
        pdf.setFontSize(13);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(60, 50, 35);
        pdf.text("CARTE INTERACTIVE AES", margin, y);
        y += 3;
        pdf.setDrawColor(207, 136, 50);
        pdf.setLineWidth(0.8);
        pdf.line(margin, y, margin + 50, y);
        y += 5;

        try {
          const mapCanvas = await html2canvas(mapEl, {
            scale: 2.5,
            useCORS: true,
            allowTaint: true,
            backgroundColor: "#f5f0e8",
            logging: false,
            windowWidth: 1200,
          });
          const mapImg = mapCanvas.toDataURL("image/jpeg", 0.95);
          const mapImgW = contentW;
          const mapImgH = (mapCanvas.height * mapImgW) / mapCanvas.width;
          const maxMapH = Math.min(mapImgH, pageH - y - 20);

          if (y + maxMapH > pageH - 15) {
            addHeaderFooter(1, "?");
            pdf.addPage();
            y = margin + 12;
          }
          pdf.addImage(mapImg, "JPEG", margin, y, mapImgW, maxMapH);
          y += maxMapH + 8;
        } catch (e) {
          console.warn("Map capture failed:", e);
        }
      }

      // ─── Weather Table ───
      // New page for table
      addHeaderFooter(1, "?");
      pdf.addPage();
      y = margin + 12;

      pdf.setFontSize(13);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(60, 50, 35);
      pdf.text("TABLEAU DES PREVISIONS METEOROLOGIQUES", margin, y);
      y += 3;
      pdf.setDrawColor(207, 136, 50);
      pdf.setLineWidth(0.8);
      pdf.line(margin, y, margin + 70, y);
      y += 7;

      // Get table data from the DOM
      const tableEl = document.querySelector("[data-testid='weather-data-table']");
      if (tableEl) {
        const rows = tableEl.querySelectorAll("tbody tr");
        const tableData = [];
        rows.forEach(row => {
          const cells = row.querySelectorAll("td");
          if (cells.length >= 7) {
            tableData.push([
              cells[0]?.textContent?.trim() || "",
              cells[1]?.textContent?.trim() || "",
              cells[2]?.textContent?.trim() || "",
              cells[3]?.textContent?.trim() || "",
              cells[4]?.textContent?.trim() || "",
              cells[5]?.textContent?.trim() || "",
              cells[6]?.textContent?.trim() || "",
            ]);
          }
        });

        if (tableData.length > 0) {
          autoTable(pdf, {
            startY: y,
            head: [["Region", "Pays", "T. Min", "T. Max", "Vent", "Vitesse", "Nebulosite"]],
            body: tableData,
            margin: { left: margin, right: margin },
            theme: "grid",
            styles: {
              fontSize: 8,
              cellPadding: 2.5,
              font: "helvetica",
              textColor: [80, 70, 55],
              lineColor: [220, 210, 195],
              lineWidth: 0.3,
            },
            headStyles: {
              fillColor: [207, 136, 50],
              textColor: [255, 255, 255],
              fontSize: 8,
              fontStyle: "bold",
              cellPadding: 3,
            },
            alternateRowStyles: {
              fillColor: [250, 248, 244],
            },
            columnStyles: {
              0: { fontStyle: "bold", cellWidth: 32 },
              1: { cellWidth: 28 },
              2: { halign: "center", cellWidth: 18, textColor: [37, 99, 235] },
              3: { halign: "center", cellWidth: 18, textColor: [220, 38, 38] },
              4: { halign: "center", cellWidth: 18 },
              5: { halign: "center", cellWidth: 22 },
              6: { halign: "center", cellWidth: 24 },
            },
          });
        }
      }

      // ─── Alerts section ───
      const alertCards = document.querySelectorAll("[data-testid^='card-alert-'], [data-testid^='card-weather-alert-']");
      if (alertCards.length > 0) {
        const currentPage = pdf.internal.getNumberOfPages();
        const lastY = pdf.lastAutoTable ? pdf.lastAutoTable.finalY + 15 : margin + 12;
        if (lastY > pageH - 60) {
          pdf.addPage();
          y = margin + 12;
        } else {
          y = lastY;
        }

        pdf.setFontSize(13);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(60, 50, 35);
        pdf.text("ALERTES METEOROLOGIQUES", margin, y);
        y += 3;
        pdf.setDrawColor(220, 50, 50);
        pdf.setLineWidth(0.8);
        pdf.line(margin, y, margin + 50, y);
        y += 7;

        alertCards.forEach((card) => {
          if (y > pageH - 35) {
            pdf.addPage();
            y = margin + 12;
          }
          const title = card.querySelector(".font-bold")?.textContent?.trim() || "Alerte";
          const desc = card.querySelectorAll("p");
          let descText = "";
          desc.forEach(p => { if (p.textContent.length > 20) descText = p.textContent.trim(); });

          pdf.setFillColor(255, 248, 240);
          pdf.setDrawColor(220, 160, 80);
          pdf.roundedRect(margin, y, contentW, descText ? 18 : 12, 2, 2, "FD");
          pdf.setFontSize(10);
          pdf.setFont("helvetica", "bold");
          pdf.setTextColor(180, 60, 30);
          pdf.text(title, margin + 4, y + 6);
          if (descText) {
            pdf.setFontSize(8);
            pdf.setFont("helvetica", "normal");
            pdf.setTextColor(100, 85, 65);
            const descLines = pdf.splitTextToSize(descText, contentW - 8);
            pdf.text(descLines[0], margin + 4, y + 13);
          }
          y += descText ? 22 : 16;
        });
      }

      // ─── Synoptic Analysis ───
      const synopticEl = document.querySelector("[data-testid='synoptic-card']");
      if (synopticEl) {
        if (y > pageH - 60) {
          pdf.addPage();
          y = margin + 12;
        }
        y += 5;
        pdf.setFontSize(13);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(60, 50, 35);
        pdf.text("ANALYSE SYNOPTIQUE", margin, y);
        y += 3;
        pdf.setDrawColor(207, 136, 50);
        pdf.setLineWidth(0.8);
        pdf.line(margin, y, margin + 50, y);
        y += 7;

        const paragraphs = synopticEl.querySelectorAll("p");
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(80, 70, 55);
        paragraphs.forEach(p => {
          if (p.textContent.length < 20) return;
          const lines = pdf.splitTextToSize(p.textContent.trim(), contentW);
          if (y + lines.length * 4.5 > pageH - 15) {
            pdf.addPage();
            y = margin + 12;
          }
          pdf.text(lines, margin, y);
          y += lines.length * 4.5 + 4;
        });
      }

      // Add headers/footers to all pages
      const totalPages = pdf.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        addHeaderFooter(i, totalPages);
      }

      pdf.save(`bulletin_meteo_aes_${today.toISOString().split("T")[0]}.pdf`);
      document.body.removeChild(loadingDiv);
    } catch (err) {
      console.error("PDF export error:", err);
      alert("Erreur lors de l'export PDF");
      const ld = document.getElementById("pdf-export-loading");
      if (ld) ld.remove();
    }
  };

  return (
    <div className="min-h-screen flex flex-col" data-testid="app-layout">
      <header className="sticky top-0 z-50 glass border-b border-border/50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <Link to="/">
            <div className="flex items-center gap-3 cursor-pointer" data-testid="link-home">
              <img src="/logo_aes.jpg" alt="Logo AES" className="h-10 w-auto rounded-xl object-contain shadow-sm" />
              <div>
                <h1 className="font-bold text-lg leading-tight tracking-tight text-foreground" style={{ fontFamily: "var(--font-display)" }}>
                  Bulletin Météo <span className="text-gradient">AES</span>
                </h1>
                <p className="text-[11px] text-muted-foreground font-semibold tracking-widest uppercase">
                  Mali &middot; Burkina Faso &middot; Niger
                </p>
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {!isEdition && !isAlertes && !isAdmin && [
              { label: "Synthèse", href: "#overview" },
              { label: "Carte", href: "#cartes" },
              { label: "Données", href: "#donnees" },
            ].map((item) => (
              <a key={item.href} href={item.href}
                className="px-4 py-2 text-sm font-semibold text-foreground/60 hover:text-foreground hover:bg-primary/5 rounded-lg transition-all duration-200"
                data-testid={`nav-${item.label.toLowerCase()}`}>
                {item.label}
              </a>
            ))}

            {/* PDF Export - always visible */}
            <button onClick={handleExportPDF}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold transition-all border bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 ml-1"
              data-testid="btn-export-pdf">
              <FileDown className="w-3.5 h-3.5" />
              PDF
            </button>

            {/* Alertes - visible for prévisionniste only */}
            {isPrevisionniste && (
              <Link to="/alertes">
                <button
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all border ml-1 ${
                    isAlertes ? "bg-orange-500 text-white border-orange-500 shadow-md shadow-orange-200" : "bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100 hover:border-orange-300"
                  }`}
                  data-testid="nav-alertes">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Alertes
                </button>
              </Link>
            )}

            {/* Edition - visible for prévisionniste only */}
            {isPrevisionniste && (
              <Link to={isEdition ? "/" : "/edition"}>
                <button
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all border ml-1 ${
                    isEdition ? "bg-primary text-primary-foreground border-primary shadow-md shadow-primary/20" : "bg-primary/5 text-primary border-primary/20 hover:bg-primary/10 hover:border-primary/40"
                  }`}
                  data-testid="nav-edition">
                  <Pencil className="w-3.5 h-3.5" />
                  {isEdition ? "Tableau de bord" : "Studio d'Édition"}
                </button>
              </Link>
            )}

            {/* Auth */}
            {user && user.role ? (
              <div className="flex items-center gap-2 ml-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-muted/40 border border-border text-xs">
                  <User className="w-3.5 h-3.5 text-foreground/50" />
                  <span className="font-bold text-foreground/70">{user.name || user.email}</span>
                  {isPrevisionniste && <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">PRO</span>}
                </div>
                <button onClick={logout}
                  className="p-2 rounded-xl hover:bg-red-50 text-foreground/40 hover:text-red-500 transition-all"
                  data-testid="btn-logout">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link to="/login">
                <button className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold border ml-2 bg-foreground text-background hover:bg-foreground/90 transition-all"
                  data-testid="btn-login">
                  <LogIn className="w-3.5 h-3.5" />
                  Connexion
                </button>
              </Link>
            )}
          </nav>

          <button className="md:hidden p-2 rounded-lg hover:bg-black/5 text-foreground transition-colors" onClick={() => setMobileOpen(!mobileOpen)} data-testid="button-mobile-menu">
            <Menu className="w-5 h-5" />
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-border bg-white p-4 space-y-2">
            <button onClick={handleExportPDF} className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold hover:bg-muted/40">Exporter PDF</button>
            {isPrevisionniste && <Link to="/alertes" className="block px-3 py-2 rounded-lg text-sm font-semibold hover:bg-muted/40">Alertes</Link>}
            {isPrevisionniste && <Link to="/edition" className="block px-3 py-2 rounded-lg text-sm font-semibold hover:bg-muted/40">Studio d'Édition</Link>}
            {user ? (
              <button onClick={logout} className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-red-600 hover:bg-red-50">Déconnexion</button>
            ) : (
              <Link to="/login" className="block px-3 py-2 rounded-lg text-sm font-bold bg-foreground text-background text-center rounded-xl">Connexion</Link>
            )}
          </div>
        )}
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-20">
        {children}
      </main>

      <footer className="mt-auto border-t border-border bg-white/60 backdrop-filter backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <img src="/logo_aes.jpg" alt="AES" className="h-8 w-auto rounded-lg object-contain" />
            <span className="font-bold text-sm text-foreground" style={{ fontFamily: "var(--font-display)" }}>Météo AES</span>
          </div>
          <p className="text-xs text-muted-foreground text-center max-w-md leading-relaxed">
            Données fournies par les services météorologiques nationaux du Mali, Burkina Faso et Niger.
          </p>
          <p className="text-xs text-foreground/50 font-semibold">Alliance des États du Sahel</p>
        </div>
      </footer>
    </div>
  );
}
