import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";

export default function ChatWidget({
  currentUser,
  profiles,
  messages,
  activeRecipientId,
  openNonce,
  onSelectRecipient,
  onMessagesChanged,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState("general"); // "general" | "private"
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [unreadSenderIds, setUnreadSenderIds] = useState([]);
  const DEFAULT_AVATAR_URL = `${import.meta.env.BASE_URL}default-avatar.png`;

  const otherMembers = useMemo(
    () => profiles.filter((p) => p.id !== currentUser?.id),
    [profiles, currentUser?.id]
  );

  const profileMap = useMemo(() => {
    const map = new Map();
    for (const p of profiles) {
      map.set(p.id, p);
    }
    return map;
  }, [profiles]);

  // Dışarıdan (örneğin sağ listedeki "Mesaj" butonundan) kişi seçilirse özel sohbeti aç
  useEffect(() => {
  if (!activeRecipientId) return;
  setMode("private");
  setIsOpen(true);
  setUnreadSenderIds((prev) =>
    prev.filter((id) => id !== activeRecipientId)
  );
}, [activeRecipientId, openNonce]);

  // Yeni özel mesaj geldiğinde gönderenin görselli balon butonunu ekle
  useEffect(() => {
    if (!currentUser?.id) return;

    const channel = supabase
      .channel("aura-dm-alerts")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `recipient_id=eq.${currentUser.id}`,
        },
        (payload) => {
          const incoming = payload.new;
          if (!incoming?.sender_id || incoming.sender_id === currentUser.id) {
            return;
          }
          const isViewingThisChat =
            isOpen && mode === "private" && activeRecipientId === incoming.sender_id;

          if (!isViewingThisChat) {
            setUnreadSenderIds((prev) =>
              prev.includes(incoming.sender_id)
                ? prev
                : [...prev, incoming.sender_id]
            );
          }
          onMessagesChanged?.();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser?.id, isOpen, mode, activeRecipientId, onMessagesChanged]);

  const visibleMessages = useMemo(() => {
    if (!currentUser?.id) return [];
    if (mode === "general") {
      return messages.filter(
        (m) => m.recipient_id === null || m.recipient_id === "" || !m.recipient_id
      );
    }
    if (!activeRecipientId) return [];
    return messages.filter(
      (m) =>
        (m.sender_id === currentUser.id &&
          m.recipient_id === activeRecipientId) ||
        (m.sender_id === activeRecipientId &&
          m.recipient_id === currentUser.id)
    );
  }, [messages, currentUser?.id, mode, activeRecipientId]);

  function handleOpenSenderChat(senderId) {
    setMode("private");
    setIsOpen(true);
    onSelectRecipient?.(senderId);
    setUnreadSenderIds((prev) => prev.filter((id) => id !== senderId));
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (mode === "private" && !activeRecipientId) return;

    setSending(true);
    try {
      const { error } = await supabase.from("messages").insert({
        sender_id: currentUser.id,
        recipient_id: mode === "general" ? null : activeRecipientId,
        content: trimmed.slice(0, 500),
      });
      if (error) throw error;
      setText("");
      await onMessagesChanged?.();
    } finally {
      setSending(false);
    }
  }

  const unreadSenders = unreadSenderIds
    .map((id) => profileMap.get(id))
    .filter(Boolean);

  return (
    <div
      style={{
        position: "fixed",
        right: "20px",
        bottom: "20px",
        left: "auto",
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: "10px",
      }}
    >
      {isOpen && (
        <div
          style={{
            width: "340px",
            maxHeight: "460px",
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#ffffff",
            border: "1px solid #d1d5db",
            borderRadius: "12px",
            padding: "12px",
            boxShadow: "0 10px 25px rgba(0,0,0,0.15)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div>
              <button
                type="button"
                onClick={() => setMode("general")}
                disabled={mode === "general"}
              >
                Genel Sohbet
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("private");
                  if (!activeRecipientId && otherMembers[0]) {
                    onSelectRecipient?.(otherMembers[0].id);
                  }
                }}
                disabled={mode === "private"}
              >
                Özel Sohbet
              </button>
            </div>
            <button type="button" onClick={() => setIsOpen(false)}>
              ✕
            </button>
          </div>

          {mode === "private" && (
            <div style={{ marginTop: "8px" }}>
              <select
                value={activeRecipientId || ""}
                onChange={(e) => {
                  const chosenId = e.target.value;
                  onSelectRecipient?.(chosenId);
                  setUnreadSenderIds((prev) =>
                    prev.filter((id) => id !== chosenId)
                  );
                }}
              >
                <option value="">Kişi seçin...</option>
                {otherMembers.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.username}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div
            style={{
              flex: 1,
              overflowY: "auto",
              marginTop: "10px",
              marginBottom: "10px",
              minHeight: "180px",
            }}
          >
            {visibleMessages.length === 0 ? (
              <p>Henüz mesaj yok.</p>
            ) : (
              visibleMessages.map((msg) => {
                const sender = profileMap.get(msg.sender_id);
                const isMine = msg.sender_id === currentUser.id;
                return (
                  <div key={msg.id} style={{ marginBottom: "8px" }}>
                    <strong>{isMine ? "Sen" : sender?.username || "Üye"}: </strong>
                    <span>{msg.content}</span>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSendMessage}
            style={{ display: "flex", flexDirection: "row", gap: "8px" }}
          >
            <input
              type="text"
              placeholder="Mesaj yaz..."
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={mode === "private" && !activeRecipientId}
              style={{ flex: 1 }}
            />
            <button
              type="submit"
              disabled={sending || (mode === "private" && !activeRecipientId)}
            >
              Gönder
            </button>
          </form>
        </div>
      )}

      {/* Ana sohbet balonu ve yeni özel mesaj gönderenlerin görselli butonları */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        {unreadSenders.map((sender) => {
  const avatarSrc = sender.avatar_url?.trim() || DEFAULT_AVATAR_URL;
  return (
    <button
      key={sender.id}
      type="button"
      onClick={() => handleOpenSenderChat(sender.id)}
      title={`${sender.username} size özel mesaj gönderdi`}
      aria-label={`${sender.username} özel mesaj balonu`}
      style={{
        width: "46px",
        height: "46px",
        borderRadius: "50%",
        padding: 0,
        overflow: "hidden",
        border: "1px solid #d1d5db",
        backgroundColor: "transparent",
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.14)",
        cursor: "pointer",
        flexShrink: 0,
      }}
    >
      <img
        src={avatarSrc}
        alt={sender.username}
        width={46}
        height={46}
        onError={(e) => {
          if (e.currentTarget.src !== DEFAULT_AVATAR_URL) {
            e.currentTarget.src = DEFAULT_AVATAR_URL;
          }
        }}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          display: "block",
        }}
      />
    </button>
  );
})}

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label="Sohbeti aç veya kapat"
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "50%",
            cursor: "pointer",
            fontWeight: "bold",
            backgroundColor: "#d96b8a",
            color: "#ffffff",
            boxShadow: "0 6px 18px rgba(217, 107, 138, 0.35)",
          }}
        >
          💬
        </button>
      </div>
    </div>
  );
}