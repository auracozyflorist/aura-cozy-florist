import { useState } from "react";
import { supabase, getRememberPreference, setRememberPreference } from "../supabaseClient";


export default function LoginForm({ onLoginSuccess }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(getRememberPreference());
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      const cleanUsername = username.trim().toLowerCase();
      if (!cleanUsername || !password) {
        setErrorMsg("Kullanıcı adı ve şifre zorunludur.");
        setLoading(false);
        return;
      }

      setRememberPreference(rememberMe);

      // Kullanici adina karsilik gelen profil ve e-posta bilgisini bul
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, role, email")
        .ilike("username", cleanUsername)
        .maybeSingle();

      if (profileError || !profile) {
        setErrorMsg("Kullanıcı adı veya şifre hatalı.");
        setLoading(false);
        return;
      }

      const loginEmail = profile.email || `${profile.username}@aura.local`;

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password,
      });

      if (authError) {
        setErrorMsg("Kullanıcı adı veya şifre hatalı.");
        setLoading(false);
        return;
      }

      onLoginSuccess?.(authData.session, profile);
    } catch {
      setErrorMsg("Giriş sırasında beklenmeyen bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        maxWidth: "400px",
        margin: "80px auto",
        background: "#ffffff",
        padding: "32px",
        borderRadius: "20px",
        border: "1px solid #f0dce3",
        boxShadow: "0 12px 30px rgba(217, 107, 138, 0.12)",
      }}
    >
      <h2 style={{ textAlign: "center", marginBottom: "20px" }}>
        AURA Cozy Florist
      </h2>

      <form
        onSubmit={handleSubmit}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <label
            htmlFor="username"
            style={{ fontSize: "0.88rem", fontWeight: 600 }}
          >
            Kullanıcı Adı
          </label>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Kullanıcı adınız"
            required
            style={{ width: "100%" }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <label
            htmlFor="password"
            style={{ fontSize: "0.88rem", fontWeight: 600 }}
          >
            Şifre
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Şifreniz"
            required
            style={{ width: "100%" }}
          />
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "0.86rem",
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          Beni Hatırla
        </label>

        {error && (
          <p style={{ color: "#c55676", fontSize: "0.85rem", margin: 0 }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{ width: "100%", marginTop: "4px", padding: "11px" }}
        >
          {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
        </button>
      </form>
    </div>
  );
}
