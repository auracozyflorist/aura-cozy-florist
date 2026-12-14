import { useMemo, useState } from "react";
import { supabase } from "../supabaseClient";

const MAX_CHARS = 250;

export default function BlogFeed({
  posts,
  profiles,
  currentUser,
  onPostsChanged,
}) {
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const profileMap = useMemo(() => {
    const map = new Map();
    for (const p of profiles) {
      map.set(p.id, p);
    }
    return map;
  }, [profiles]);

  async function handleCreatePost(e) {
    e.preventDefault();
    const trimmed = content.trim();
    setErrorMsg("");

    if (!trimmed) {
      setErrorMsg("Yazı alanı boş bırakılamaz.");
      return;
    }
    if (trimmed.length > MAX_CHARS) {
      setErrorMsg(`Yazı en fazla ${MAX_CHARS} karakter olabilir.`);
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from("posts").insert({
        user_id: currentUser.id,
        content: trimmed,
      });
      if (error) throw error;
      setContent("");
      await onPostsChanged?.();
    } catch (err) {
      setErrorMsg(err.message || "Gönderi paylaşılamadı.");
    } finally {
      setSubmitting(false);
    }
  }

  function startEditing(post) {
    setEditingId(post.id);
    setEditingText(post.content);
    setErrorMsg("");
  }

  async function handleSaveEdit(postId) {
    const trimmed = editingText.trim();
    if (!trimmed) {
      setErrorMsg("Düzenlenen yazı boş olamaz.");
      return;
    }
    if (trimmed.length > MAX_CHARS) {
      setErrorMsg(`Yazı en fazla ${MAX_CHARS} karakter olabilir.`);
      return;
    }

    const { error } = await supabase
      .from("posts")
      .update({
        content: trimmed,
        updated_at: new Date().toISOString(),
      })
      .eq("id", postId)
      .eq("user_id", currentUser.id);

    if (error) {
      setErrorMsg(error.message || "Gönderi güncellenemedi.");
      return;
    }

    setEditingId(null);
    setEditingText("");
    await onPostsChanged?.();
  }

  async function handleDeletePost(post) {
    const isOwner = post.user_id === currentUser.id;
    const isAdmin = currentUser.role === "admin";
    if (!isOwner && !isAdmin) return;

    let query = supabase.from("posts").delete().eq("id", post.id);
    if (!isAdmin) {
      query = query.eq("user_id", currentUser.id);
    }

    const { error } = await query;
    if (error) {
      setErrorMsg(error.message || "Gönderi silinemedi.");
      return;
    }
    await onPostsChanged?.();
  }

  return (
    <section>
      <h2>AURA Lonca Duvarı (Blog)</h2>

      <form onSubmit={handleCreatePost}>
        <textarea
          rows={3}
          maxLength={MAX_CHARS}
          placeholder="Lonca ile bir şey paylaş (en fazla 250 karakter)..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        <div>
          <span>
            {content.length} / {MAX_CHARS}
          </span>
          <button type="submit" disabled={submitting}>
            {submitting ? "Paylaşılıyor..." : "Paylaş"}
          </button>
        </div>
      </form>

      {errorMsg && <p role="alert">{errorMsg}</p>}

      <div>
        {posts.length === 0 ? (
          <p>Henüz yazı paylaşılmamış.</p>
        ) : (
          posts.map((post) => {
            const author = profileMap.get(post.user_id);
            const isOwner = post.user_id === currentUser.id;
            const canDelete = isOwner || currentUser.role === "admin";
            const isEditing = editingId === post.id;

            return (
              <article key={post.id}>
                <div>
                  <img
                    src={
                      author?.avatar_url ||
                      "https://placehold.co/32x32?text=AURA"
                    }
                    alt={author?.username || "Üye"}
                    width={32}
                    height={32}
                  />
                  <strong>{author?.username || "Bilinmeyen Üye"}</strong>
                  <small>
                    {new Date(post.created_at).toLocaleString("tr-TR")}
                  </small>
                </div>

                {isEditing ? (
                  <div>
                    <textarea
                      rows={2}
                      maxLength={MAX_CHARS}
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                    />
                    <div>
                      <span>
                        {editingText.length} / {MAX_CHARS}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(post.id)}
                      >
                        Kaydet
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                      >
                        İptal
                      </button>
                    </div>
                  </div>
                ) : (
                  <p>{post.content}</p>
                )}

                <div>
                  {isOwner && !isEditing && (
                    <button type="button" onClick={() => startEditing(post)}>
                      Düzenle
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeletePost(post)}
                    >
                      Sil
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}