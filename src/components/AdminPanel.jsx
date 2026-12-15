import { useRef, useState } from "react";
import { supabase } from "../supabaseClient";

async function extractFunctionError(error, data, fallbackMessage) {
  if (data?.error) return data.error;

  if (error?.context && typeof error.context.json === "function") {
    try {
      const errBody = await error.context.json();
      if (errBody?.error) return errBody.error;
    } catch {
      // JSON parse edilemezse metin veya varsayılan mesaja düş
    }
  }

  if (error?.context && typeof error.context.text === "function") {
    try {
      const errText = await error.context.text();
      if (errText) return errText;
    } catch {
      // Yoksay
    }
  }

  return error?.message || fallbackMessage;
}

export default function AdminPanel({
  currentUser,
  profiles,
  flowers,
  onDataChanged,
  onBackToMain,
}) {
  const flowerFileRef = useRef(null);
  const [flowerName, setFlowerName] = useState("");
  const [addingFlower, setAddingFlower] = useState(false);

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("member");
  const [creatingUser, setCreatingUser] = useState(false);

  const [feedback, setFeedback] = useState("");

  if (currentUser?.role !== "admin") {
    return <p>Bu alana yalnızca admin erişebilir.</p>;
  }

  async function handleAddFlower(e) {
    e.preventDefault();
    const cleanName = flowerName.trim();
    const file = flowerFileRef.current?.files?.[0];
    setFeedback("");

    if (!cleanName || !file) {
      setFeedback("Çiçek adı ve görseli seçmelisiniz.");
      return;
    }

    setAddingFlower(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const safeSlug = cleanName
        .toLowerCase()
        .replace(/[^a-z0-9ğüşöçıİĞÜŞÖÇ]+/gi, "-")
        .replace(/^-|-$/g, "");
      const filePath = `${safeSlug || "flower"}-${Date.now()}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from("flowers")
        .upload(filePath, file);

      if (upErr) throw upErr;

      const { data: urlData } = supabase.storage
        .from("flowers")
        .getPublicUrl(filePath);

      const { error: insErr } = await supabase.from("flowers").insert({
        name: cleanName,
        image_url: urlData.publicUrl,
      });

      if (insErr) throw insErr;

      setFlowerName("");
      if (flowerFileRef.current) flowerFileRef.current.value = "";
      setFeedback(`"${cleanName}" kataloğa eklendi.`);
      await onDataChanged?.();
    } catch (err) {
      setFeedback(err?.message || "Çiçek eklenemedi.");
    } finally {
      setAddingFlower(false);
    }
  }

  async function handleDeleteFlower(flower) {
    setFeedback("");
    const { error } = await supabase.from("flowers").delete().eq("id", flower.id);
    if (error) {
      setFeedback(error.message || "Çiçek silinemedi.");
      return;
    }
    setFeedback(`"${flower.name}" silindi.`);
    await onDataChanged?.();
  }

  async function handleCreateMember(e) {
    e.preventDefault();
    setFeedback("");
    setCreatingUser(true);

    try {
      const { data, error } = await supabase.functions.invoke("admin-users", {
        body: {
          action: "create",
          username: newUsername.trim().toLowerCase(),
          password: newPassword,
          role: newRole,
        },
      });

      if (error || data?.error) {
        const msg = await extractFunctionError(error, data, "Üye oluşturulamadı.");
        throw new Error(msg);
      }

      setNewUsername("");
      setNewPassword("");
      setNewRole("member");
      setFeedback("Yeni hesap oluşturuldu.");
      await onDataChanged?.();
    } catch (err) {
      setFeedback(err?.message || "Üye oluşturulamadı.");
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleDeleteMember(member) {
    if (member.id === currentUser.id) return;
    setFeedback("");

    try {
      const { data, error } = await supabase.functions.invoke("admin-users", {
        body: {
          action: "delete",
          userId: member.id,
        },
      });

      if (error || data?.error) {
        const msg = await extractFunctionError(error, data, "Üye silinemedi.");
        throw new Error(msg);
      }

      setFeedback(`"${member.username}" silindi ve oturumu sonlandırıldı.`);
      await onDataChanged?.();
    } catch (err) {
      setFeedback(err?.message || "Üye silinemedi.");
    }
  }

  return (
    <section>
      <button type="button" onClick={onBackToMain}>
        ← Ana Ekrana Dön
      </button>
      <h2>AURA Admin Paneli</h2>

      {feedback && <p role="status">{feedback}</p>}

      <div>
        <h3>Yeni Çiçek Ekle</h3>
        <form onSubmit={handleAddFlower}>
          <input
            type="text"
            placeholder="Çiçek adı"
            value={flowerName}
            onChange={(e) => setFlowerName(e.target.value)}
            required
          />
          <input ref={flowerFileRef} type="file" accept="image/*" required />
          <button type="submit" disabled={addingFlower}>
            {addingFlower ? "Ekleniyor..." : "Çiçek Ekle"}
          </button>
        </form>

        <ul>
          {flowers.map((flower) => (
            <li key={flower.id}>
              {flower.image_url && (
                <img
                  src={flower.image_url}
                  alt={flower.name}
                  width={32}
                  height={32}
                />
              )}
              <span>{flower.name}</span>
              <button
                type="button"
                onClick={() => handleDeleteFlower(flower)}
              >
                Sil
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3>Lonca Üyesi Ekle</h3>
        <form onSubmit={handleCreateMember}>
          <input
            type="text"
            placeholder="Kullanıcı adı"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Şifre (en az 6 karakter)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <select value={newRole} onChange={(e) => setNewRole(e.target.value)}>
            <option value="member">Üye</option>
            <option value="admin">Admin</option>
          </select>
          <button type="submit" disabled={creatingUser}>
            {creatingUser ? "Oluşturuluyor..." : "Üye Oluştur"}
          </button>
        </form>
      </div>

      <div>
        <h3>Mevcut Üyeler</h3>
        <ul>
          {profiles.map((member) => (
            <li key={member.id}>
              <span>
                {member.username} ({member.role})
              </span>
              {member.id !== currentUser.id && (
                <button
                  type="button"
                  onClick={() => handleDeleteMember(member)}
                >
                  Üyeyi Sil ve At
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}