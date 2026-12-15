import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";

const DEFAULT_AVATAR_URL = `${import.meta.env.BASE_URL}anonym_photo.jpg`;

export default function ActiveUsersSidebar({
  currentUser,
  profiles,
  onSelectUser,
  onStartPrivateChat,
}) {
  const [onlineIds, setOnlineIds] = useState(new Set());

  useEffect(() => {
    if (!currentUser?.id) return;

    const channel = supabase.channel("aura-online-presence", {
      config: {
        presence: {
          key: currentUser.id,
        },
      },
    });

    const syncPresenceState = () => {
      const state = channel.presenceState();
      const activeSet = new Set(Object.keys(state));
      activeSet.add(currentUser.id);
      setOnlineIds(activeSet);
    };

    channel
      .on("presence", { event: "sync" }, syncPresenceState)
      .on("presence", { event: "join" }, syncPresenceState)
      .on("presence", { event: "leave" }, syncPresenceState)
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            user_id: currentUser.id,
            username: currentUser.username,
            online_at: new Date().toISOString(),
          });
          syncPresenceState();
        }
      });

    return () => {
      channel.untrack();
      supabase.removeChannel(channel);
    };
  }, [currentUser?.id, currentUser?.username]);

  const sortedProfiles = useMemo(() => {
    return [...profiles].sort((a, b) => {
      const aOnline = onlineIds.has(a.id) ? 1 : 0;
      const bOnline = onlineIds.has(b.id) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return a.username.localeCompare(b.username, "tr");
    });
  }, [profiles, onlineIds]);

  return (
    <aside>
      <h3>Lonca Üyeleri</h3>
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {sortedProfiles.map((member) => {
          const isOnline = onlineIds.has(member.id);
          const avatarSrc = member.avatar_url?.trim() || DEFAULT_AVATAR_URL;

          return (
            <li
              key={member.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "8px",
              }}
            >
              <span
                aria-label={isOnline ? "Çevrimiçi" : "Çevrimdışı"}
                title={isOnline ? "Çevrimiçi" : "Çevrimdışı"}
                style={{
                  display: "inline-block",
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  flexShrink: 0,
                  backgroundColor: isOnline ? "#16a34a" : "#9ca3af",
                }}
              />

              <img
                src={avatarSrc}
                alt={member.username}
                width={32}
                height={32}
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith("/anonym_photo.jpg")) {
                    e.currentTarget.src = DEFAULT_AVATAR_URL;
                  }
                }}
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  objectFit: "cover",
                  background: "none",
                  backgroundColor: "transparent",
                  display: "block",
                  flexShrink: 0,
                }}
              />

              <button
                type="button"
                onClick={() => onSelectUser?.(member.id)}
                style={{
                  background: "none",
                  backgroundColor: "transparent",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                }}
              >
                {member.username}
              </button>

              {member.id !== currentUser?.id && (
                <button
                  type="button"
                  onClick={() => onStartPrivateChat?.(member)}
                  title={`${member.username} ile özel mesajlaş`}
                >
                  Mesaj
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}