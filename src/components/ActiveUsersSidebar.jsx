import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";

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
      <ul>
        {sortedProfiles.map((member) => {
          const isOnline = onlineIds.has(member.id);
          return (
            <li key={member.id}>
              <span
                aria-label={isOnline ? "Çevrimiçi" : "Çevrimdışı"}
                title={isOnline ? "Çevrimiçi" : "Çevrimdışı"}
                style={{
                  display: "inline-block",
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  marginRight: "8px",
                  backgroundColor: isOnline ? "#16a34a" : "#9ca3af",
                }}
              />
              <button type="button" onClick={() => onSelectUser?.(member.id)}>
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