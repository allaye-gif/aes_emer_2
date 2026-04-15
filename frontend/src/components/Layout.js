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
  const [mobileOpen, setMobileOpen] = useState(false);

  // PDF Export - exact web reproduction via html2canvas
  const handleExportPDF = async () => {
    try {
      const { default: html2canvas } = await import("html2canvas");
      const { default: jsPDF } = await import("jspdf");

      const mainEl = document.querySelector("main");
      if (!mainEl) { alert("Impossible de capturer la page"); return; }

      // Expand table to show all data before capture
      const allBtn = document.querySelector('[data-testid="filter-all"]');
      if (allBtn) allBtn.click();

      const loadingDiv = document.createElement("div");
      loadingDiv.id = "pdf-loading";
      loadingDiv.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(255,255,255,0.95);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'DM Sans',sans-serif";
      loadingDiv.innerHTML = '<div style="font-size:18px;font-weight:700;color:#333;margin-bottom:12px">Export PDF en cours...</div><div style="font-size:13px;color:#888">Capture haute qualite - reproduction exacte du web</div>';
      document.body.appendChild(loadingDiv);
      await new Promise(r => setTimeout(r, 800));

      const canvas = await html2canvas(mainEl, {
        scale: 3,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#faf8f5",
        logging: false,
        windowWidth: 1280,
      });

      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      const imgW = 210, pageH = 297;
      const imgH = (canvas.height * imgW) / canvas.width;
      const pdf = new jsPDF("p", "mm", "a4");

      let heightLeft = imgH;
      let pos = 0;
      pdf.addImage(imgData, "JPEG", 0, pos, imgW, imgH);
      heightLeft -= pageH;

      while (heightLeft > 0) {
        pos -= pageH;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, pos, imgW, imgH);
        heightLeft -= pageH;
      }

      // Restore default table filter
      const defBtn = document.querySelector('[data-testid="filter-default"]');
      if (defBtn) defBtn.click();

      pdf.save(`bulletin_meteo_aes_${new Date().toISOString().split("T")[0]}.pdf`);
      document.body.removeChild(loadingDiv);
    } catch (err) {
      console.error("PDF export error:", err);
      alert("Erreur lors de l'export PDF");
      const ld = document.getElementById("pdf-loading");
      if (ld) ld.remove();
      const defBtn = document.querySelector('[data-testid="filter-default"]');
      if (defBtn) defBtn.click();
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
                  Bulletin Meteo <span className="text-gradient">AES</span>
                </h1>
                <p className="text-[11px] text-muted-foreground font-semibold tracking-widest uppercase">
                  Mali &middot; Burkina Faso &middot; Niger
                </p>
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {!isEdition && !isAlertes && [
              { label: "Synthese", href: "#overview" },
              { label: "Carte", href: "#cartes" },
              { label: "Donnees", href: "#donnees" },
            ].map((item) => (
              <a key={item.href} href={item.href}
                className="px-4 py-2 text-sm font-semibold text-foreground/60 hover:text-foreground hover:bg-primary/5 rounded-lg transition-all duration-200"
                data-testid={`nav-${item.label.toLowerCase()}`}>
                {item.label}
              </a>
            ))}

            <button onClick={handleExportPDF}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold transition-all border bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 ml-1"
              data-testid="btn-export-pdf">
              <FileDown className="w-3.5 h-3.5" /> PDF
            </button>

            {isPrevisionniste && (
              <Link to="/alertes">
                <button className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all border ml-1 ${isAlertes ? "bg-orange-500 text-white border-orange-500 shadow-md shadow-orange-200" : "bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100 hover:border-orange-300"}`}
                  data-testid="nav-alertes">
                  <AlertTriangle className="w-3.5 h-3.5" /> Alertes
                </button>
              </Link>
            )}

            {isPrevisionniste && (
              <Link to={isEdition ? "/" : "/edition"}>
                <button className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all border ml-1 ${isEdition ? "bg-primary text-primary-foreground border-primary shadow-md shadow-primary/20" : "bg-primary/5 text-primary border-primary/20 hover:bg-primary/10 hover:border-primary/40"}`}
                  data-testid="nav-edition">
                  <Pencil className="w-3.5 h-3.5" /> {isEdition ? "Tableau de bord" : "Studio d'Edition"}
                </button>
              </Link>
            )}

            {user && user.role ? (
              <div className="flex items-center gap-2 ml-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-muted/40 border border-border text-xs">
                  <User className="w-3.5 h-3.5 text-foreground/50" />
                  <span className="font-bold text-foreground/70">{user.name || user.email}</span>
                  {isPrevisionniste && <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">PRO</span>}
                </div>
                <button onClick={logout} className="p-2 rounded-xl hover:bg-red-50 text-foreground/40 hover:text-red-500 transition-all" data-testid="btn-logout">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link to="/login">
                <button className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold border ml-2 bg-foreground text-background hover:bg-foreground/90 transition-all" data-testid="btn-login">
                  <LogIn className="w-3.5 h-3.5" /> Connexion
                </button>
              </Link>
            )}
          </nav>

          <button className="md:hidden p-2 rounded-lg hover:bg-black/5 text-foreground transition-colors" onClick={() => setMobileOpen(!mobileOpen)} data-testid="button-mobile-menu">
            <Menu className="w-5 h-5" />
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-border bg-white p-4 space-y-2">
            <button onClick={handleExportPDF} className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold hover:bg-muted/40">Exporter PDF</button>
            {isPrevisionniste && <Link to="/alertes" className="block px-3 py-2 rounded-lg text-sm font-semibold hover:bg-muted/40">Alertes</Link>}
            {isPrevisionniste && <Link to="/edition" className="block px-3 py-2 rounded-lg text-sm font-semibold hover:bg-muted/40">Studio d'Edition</Link>}
            {user ? (
              <button onClick={logout} className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-red-600 hover:bg-red-50">Deconnexion</button>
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
            <span className="font-bold text-sm text-foreground" style={{ fontFamily: "var(--font-display)" }}>Meteo AES</span>
          </div>
          <p className="text-xs text-muted-foreground text-center max-w-md leading-relaxed">
            Donnees fournies par les services meteorologiques nationaux du Mali, Burkina Faso et Niger.
          </p>
          <p className="text-xs text-foreground/50 font-semibold">Alliance des Etats du Sahel</p>
        </div>
      </footer>
    </div>
  );
}
