import { useRef, useState } from "react";
import { supabase } from "../supabaseClient";
const DEFAULT_AVATAR_URL = `${import.meta.env.BASE_URL}anonym_photo.jpg`;

export default function ProfileView({
  profile,
  isOwnProfile,
  flowers,
  ownedFlowerIds,
  photos,
  onToggleFlower,
  onProfileUpdated,
  onPhotosChanged,
  onBackToMain,
}) {
  const avatarInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [photoCaption, setPhotoCaption] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordStatus, setPasswordStatus] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  

  if (!profile) {
    return <p>Profil bulunamadı.</p>;
  }

  async function handleAvatarFileChange(e) {
    const file = e.target.files?.[0];
    if (!file || !isOwnProfile) return;

    setUploadingAvatar(true);
    setStatusMessage("");

    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${profile.id}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrlData.publicUrl })
        .eq("id", profile.id);

      if (updateError) throw updateError;

      setStatusMessage("Profil fotoğrafı güncellendi.");
      await onProfileUpdated?.();
    } catch (err) {
      setStatusMessage(err.message || "Profil fotoğrafı yüklenemedi.");
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  }

  async function handleGalleryUpload(e) {
    e.preventDefault();
    const file = galleryInputRef.current?.files?.[0];
    if (!file || !isOwnProfile) return;

    setUploadingPhoto(true);
    setStatusMessage("");

    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${profile.id}/gallery-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("gallery")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("gallery")
        .getPublicUrl(filePath);

      const { error: insertError } = await supabase
        .from("user_photos")
        .insert({
          user_id: profile.id,
          image_url: publicUrlData.publicUrl,
          caption: photoCaption.trim().slice(0, 250) || null,
        });

      if (insertError) throw insertError;

      setPhotoCaption("");
      if (galleryInputRef.current) galleryInputRef.current.value = "";
      setStatusMessage("Fotoğraf profiline eklendi.");
      await onPhotosChanged?.();
    } catch (err) {
      setStatusMessage(err.message || "Fotoğraf yüklenemedi.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleDeletePhoto(photoId) {
    if (!isOwnProfile) return;
    setStatusMessage("");
    const { error } = await supabase
      .from("user_photos")
      .delete()
      .eq("id", photoId)
      .eq("user_id", profile.id);

    if (error) {
      setStatusMessage(error.message || "Fotoğraf silinemedi.");
      return;
    }
    await onPhotosChanged?.();
  }

  async function handlePasswordChange(e) {
    e.preventDefault();
    if (!isOwnProfile) return;
    setPasswordStatus("");

    if (newPassword.length < 6) {
      setPasswordStatus("Yeni şifre en az 6 karakter olmalıdır.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus("Şifreler birbiriyle eşleşmiyor.");
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setPasswordStatus(error.message || "Şifre güncellenemedi.");
      return;
    }

    setNewPassword("");
    setConfirmPassword("");
    setPasswordStatus("Şifreniz başarıyla güncellendi.");
  }

  const ownedFlowers = flowers.filter((f) => ownedFlowerIds.has(f.id));

  return (
    <section>
      <button type="button" onClick={onBackToMain}>
        ← Ana Ekrana Dön
      </button>

      {statusMessage && <p>{statusMessage}</p>}

      <div>
        <button
  type="button"
  className="avatar-upload-btn"
  onClick={() => isOwnProfile && avatarInputRef.current?.click()}
  disabled={!isOwnProfile || uploadingAvatar}
  title={
    isOwnProfile
      ? "Profil fotoğrafını değiştirmek için tıkla"
      : profile.username
  }
  style={{
    background: "none",
    backgroundColor: "transparent",
    border: "none",
    padding: 0,
    cursor: isOwnProfile ? "pointer" : "default",
  }}
>
  <img
    src={profile.avatar_url?.trim() || DEFAULT_AVATAR_URL}
    alt={profile.username}
    width={96}
    height={96}
    onError={(e) => {
      if (!e.currentTarget.src.endsWith("/anonym_photo.jpg")) {
        e.currentTarget.src = DEFAULT_AVATAR_URL;
      }
    }}
    style={{
      width: "96px",
      height: "96px",
      borderRadius: "50%",
      objectFit: "cover",
      background: "none",
      backgroundColor: "transparent",
      display: "block",
    }}
  />
</button>

        {isOwnProfile && (
          <>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarFileChange}
              style={{ display: "none" }}
            />
            <p>
              {uploadingAvatar
                ? "Fotoğraf yükleniyor..."
                : "Değiştirmek için profil fotoğrafına tıkla"}
            </p>
          </>
        )}

        <h2>{profile.username}</h2>
        <span>Rol: {profile.role === "admin" ? "Admin" : "Üye"}</span>
      </div>

      <div>
        <h3>Sahip Olduğu Çiçekler ({ownedFlowers.length})</h3>
        {isOwnProfile ? (
          <div>
            {flowers.map((flower) => {
              const checked = ownedFlowerIds.has(flower.id);
              return (
                <label key={flower.id}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleFlower?.(flower.id, !checked)}
                  />
                  {flower.image_url && (
                    <img
                      src={flower.image_url}
                      alt={flower.name}
                      width={28}
                      height={28}
                    />
                  )}
                  <span>{flower.name}</span>
                </label>
              );
            })}
          </div>
        ) : ownedFlowers.length === 0 ? (
          <p>Henüz eklenmiş çiçeği yok.</p>
        ) : (
          <ul>
            {ownedFlowers.map((flower) => (
              <li key={flower.id}>
                {flower.image_url && (
                  <img
                    src={flower.image_url}
                    alt={flower.name}
                    width={28}
                    height={28}
                  />
                )}
                <span>{flower.name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3>Paylaşılan Fotoğraflar</h3>
        {isOwnProfile && (
          <form onSubmit={handleGalleryUpload}>
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              required
            />
            <input
              type="text"
              placeholder="Açıklama (en fazla 250 karakter)"
              maxLength={250}
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
            />
            <button type="submit" disabled={uploadingPhoto}>
              {uploadingPhoto ? "Paylaşılıyor..." : "Fotoğraf Paylaş"}
            </button>
          </form>
        )}

        {photos.length === 0 ? (
          <p>Henüz fotoğraf paylaşılmamış.</p>
        ) : (
          <div>
            {photos.map((photo) => (
              <article key={photo.id}>
                <img
                  src={photo.image_url}
                  alt={photo.caption || profile.username}
                  width={180}
                />
                {photo.caption && <p>{photo.caption}</p>}
                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(photo.id)}
                  >
                    Sil
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {isOwnProfile && (
        <div>
          <h3>Şifre Değiştir</h3>
          <form onSubmit={handlePasswordChange}>
            <input
              type="password"
              placeholder="Yeni şifre (en az 6 karakter)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Yeni şifre (tekrar)"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <button type="submit">Şifreyi Güncelle</button>
          </form>
          {passwordStatus && <p>{passwordStatus}</p>}
        </div>
      )}
    </section>
  );
}