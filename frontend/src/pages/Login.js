import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { Loader2, Eye, EyeOff } from "lucide-react";

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, password, name);
      }
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 via-white to-orange-50 px-4" data-testid="login-page">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img src="/logo_aes.jpg" alt="AES" className="h-16 w-auto mx-auto rounded-2xl shadow-md mb-4" />
          <h1 className="text-3xl font-bold text-foreground" style={{ fontFamily: "var(--font-display)" }}>
            Bulletin Météo <span className="text-gradient">AES</span>
          </h1>
          <p className="text-sm text-foreground/50 mt-2">
            {mode === "login" ? "Connectez-vous pour accéder au studio d'édition" : "Créez votre compte"}
          </p>
        </div>

        <div className="card-elevated p-6 space-y-5">
          <div className="flex gap-1 p-1 bg-muted/40 rounded-xl">
            <button onClick={() => { setMode("login"); setError(""); }}
              className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${mode === "login" ? "bg-white shadow-sm text-foreground" : "text-foreground/40"}`}
              data-testid="tab-login">
              Connexion
            </button>
            <button onClick={() => { setMode("register"); setError(""); }}
              className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${mode === "register" ? "bg-white shadow-sm text-foreground" : "text-foreground/40"}`}
              data-testid="tab-register">
              Inscription
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium" data-testid="auth-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="text-[11px] font-bold text-foreground/50 uppercase tracking-wider block mb-1.5">Nom complet</label>
                <input value={name} onChange={e => setName(e.target.value)} required
                  placeholder="Votre nom"
                  className="w-full px-4 py-3 rounded-xl border border-border bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
                  data-testid="input-name" />
              </div>
            )}
            <div>
              <label className="text-[11px] font-bold text-foreground/50 uppercase tracking-wider block mb-1.5">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
                placeholder="votre@email.com"
                className="w-full px-4 py-3 rounded-xl border border-border bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
                data-testid="input-email" />
            </div>
            <div>
              <label className="text-[11px] font-bold text-foreground/50 uppercase tracking-wider block mb-1.5">Mot de passe</label>
              <div className="relative">
                <input type={showPw ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} required minLength={6}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-xl border border-border bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30 pr-10"
                  data-testid="input-password" />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/30 hover:text-foreground/60">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 disabled:opacity-50 shadow-md shadow-primary/20 transition-all flex items-center justify-center gap-2"
              data-testid="login-form-submit-button">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "login" ? "Se connecter" : "Créer mon compte"}
            </button>
          </form>

          <p className="text-center text-xs text-foreground/40">
            {mode === "login" ? "Les comptes publics ont un accès en lecture seule." : "Les nouveaux comptes ont un accès en lecture seule."}
          </p>
        </div>
      </div>
    </div>
  );
}
