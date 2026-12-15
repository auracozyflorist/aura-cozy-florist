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
    
    <form onSubmit={handleSubmit}>
      <h2>AURA Loncası Giriş</h2>

      {errorMsg && <p role="alert">{errorMsg}</p>}

      <div>
        <label htmlFor="username">Kullanıcı Adı</label>
        <input
          id="username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />
      </div>

      <div>
        <label htmlFor="password">Şifre</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
      </div>

      <div>
        <label>
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          Beni Hatırla
        </label>
      </div>

      <button type="submit" disabled={loading}>
        {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
      </button>
    </form>
    </div>
  );
  }
