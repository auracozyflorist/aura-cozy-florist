import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase, getRememberPreference } from "./supabaseClient";
import LoginForm from "./components/LoginForm";
import FlowerTable from "./components/FlowerTable";
import ActiveUsersSidebar from "./components/ActiveUsersSidebar";
import ProfileView from "./components/ProfileView";
import BlogFeed from "./components/BlogFeed";
import ChatWidget from "./components/ChatWidget";
import AdminPanel from "./components/AdminPanel";

export default function App() {
  const [session, setSession] = useState(null);
  const [currentProfile, setCurrentProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [profiles, setProfiles] = useState([]);
  const [flowers, setFlowers] = useState([]);
  const [userFlowers, setUserFlowers] = useState([]);
  const [userPhotos, setUserPhotos] = useState([]);
  const [posts, setPosts] = useState([]);
  const [messages, setMessages] = useState([]);

  const [activeView, setActiveView] = useState("main"); // "main" | "profile" | "admin"
  const [selectedProfileId, setSelectedProfileId] = useState(null);
  const [activeChatRecipientId, setActiveChatRecipientId] = useState(null);
  const [chatOpenNonce, setChatOpenNonce] = useState(0);//UYE LISTESINDE CHAT ACILMASI ICIN COUNTER

  const handleForceKickout = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setCurrentProfile(null);
    setActiveView("main");
  }, []);

  const loadAllAppData = useCallback(async (uid) => {
    if (!uid) return;

    const [
      profilesRes,
      flowersRes,
      userFlowersRes,
      photosRes,
      postsRes,
      messagesRes,
    ] = await Promise.all([
      supabase.from("profiles").select("*").order("username", { ascending: true }),
      supabase.from("flowers").select("*").order("name", { ascending: true }),
      supabase.from("user_flowers").select("*"),
      supabase.from("user_photos").select("*").order("created_at", { ascending: false }),
      supabase.from("posts").select("*").order("created_at", { ascending: false }),
      supabase.from("messages").select("*").order("created_at", { ascending: true }),
    ]);

    if (profilesRes.data) {
      setProfiles(profilesRes.data);
      const me = profilesRes.data.find((p) => p.id === uid);
      if (!me) {
        await handleForceKickout();
        return;
      }
      setCurrentProfile(me);
    }

    if (flowersRes.data) setFlowers(flowersRes.data);
    if (userFlowersRes.data) setUserFlowers(userFlowersRes.data);
    if (photosRes.data) setUserPhotos(photosRes.data);
    if (postsRes.data) setPosts(postsRes.data);
    if (messagesRes.data) setMessages(messagesRes.data);
  }, [handleForceKickout]);

  // "Beni Hatırla" seçilmediyse yeni sekme açılışında sessionStorage temiz olduğu için oturum kalmaz
  useEffect(() => {
    let mounted = true;

    async function initSession() {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;

      const activeSession = data.session;
      if (activeSession?.user) {
        const { data: myProfile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", activeSession.user.id)
          .maybeSingle();

        if (!myProfile) {
          await supabase.auth.signOut();
          setSession(null);
          setCurrentProfile(null);
          setAuthLoading(false);
          return;
        }

        setSession(activeSession);
        setCurrentProfile(myProfile);
        await loadAllAppData(activeSession.user.id);
      }
      setAuthLoading(false);
    }

    initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        await loadAllAppData(nextSession.user.id);
      } else {
        setCurrentProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAllAppData]);

  // Realtime abonelikleri: üye silinirse anında oturum kapat, diğer verileri canlı güncelle
  useEffect(() => {
    if (!session?.user?.id) return;

    const channel = supabase
      .channel("aura-live-sync")
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "profiles" },
        (payload) => {
          if (payload.old?.id === session.user.id) {
            handleForceKickout();
            return;
          }
          loadAllAppData(session.user.id);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        () => loadAllAppData(session.user.id)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "flowers" },
        () => loadAllAppData(session.user.id)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_flowers" },
        () => loadAllAppData(session.user.id)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_photos" },
        () => loadAllAppData(session.user.id)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "posts" },
        () => loadAllAppData(session.user.id)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        () => loadAllAppData(session.user.id)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, handleForceKickout, loadAllAppData]);

  const handleToggleFlower = useCallback(
    async (flowerId, shouldOwn) => {
      if (!currentProfile?.id) return;
      if (shouldOwn) {
        await supabase.from("user_flowers").insert({
          user_id: currentProfile.id,
          flower_id: flowerId,
        });
      } else {
        await supabase
          .from("user_flowers")
          .delete()
          .eq("user_id", currentProfile.id)
          .eq("flower_id", flowerId);
      }
      await loadAllAppData(currentProfile.id);
    },
    [currentProfile?.id, loadAllAppData]
  );

  const handleLogout = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setCurrentProfile(null);
    setActiveView("main");
  }, []);

  const openUserProfile = useCallback((userId) => {
    setSelectedProfileId(userId);
    setActiveView("profile");
  }, []);

  const viewedProfile = useMemo(() => {
    const targetId = selectedProfileId || currentProfile?.id;
    return profiles.find((p) => p.id === targetId) || currentProfile;
  }, [profiles, selectedProfileId, currentProfile]);

  const viewedOwnedFlowerIds = useMemo(() => {
    if (!viewedProfile?.id) return new Set();
    return new Set(
      userFlowers
        .filter((uf) => uf.user_id === viewedProfile.id)
        .map((uf) => uf.flower_id)
    );
  }, [userFlowers, viewedProfile?.id]);

  const viewedPhotos = useMemo(() => {
    if (!viewedProfile?.id) return [];
    return userPhotos.filter((ph) => ph.user_id === viewedProfile.id);
  }, [userPhotos, viewedProfile?.id]);

  if (authLoading) {
    return <p>Yükleniyor...</p>;
  }

  if (!session || !currentProfile) {
    return (
      <LoginForm
        onLoginSuccess={async (nextSession) => {
          if (nextSession?.user) {
            setSession(nextSession);
            await loadAllAppData(nextSession.user.id);
          }
        }}
      />
    );
  }

  return (
    <div>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px" }}>
        <div>
          <strong>AURA Loncası — Cozy Florist</strong>
        </div>
        <nav style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <button type="button" onClick={() => setActiveView("main")}>
            Ana Sayfa
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedProfileId(currentProfile.id);
              setActiveView("profile");
            }}
          >
            Profilim ({currentProfile.username})
          </button>
          {currentProfile.role === "admin" && (
            <button type="button" onClick={() => setActiveView("admin")}>
              Admin Paneli
            </button>
          )}
          <button type="button" onClick={handleLogout}>
            Çıkış Yap
          </button>
        </nav>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: "20px", padding: "12px" }}>
        <main>
          {activeView === "profile" && (
            <ProfileView
              profile={viewedProfile}
              isOwnProfile={viewedProfile?.id === currentProfile.id}
              flowers={flowers}
              ownedFlowerIds={viewedOwnedFlowerIds}
              photos={viewedPhotos}
              onToggleFlower={handleToggleFlower}
              onProfileUpdated={() => loadAllAppData(currentProfile.id)}
              onPhotosChanged={() => loadAllAppData(currentProfile.id)}
              onBackToMain={() => setActiveView("main")}
            />
          )}

          {activeView === "admin" && currentProfile.role === "admin" && (
            <AdminPanel
              currentUser={currentProfile}
              profiles={profiles}
              flowers={flowers}
              onDataChanged={() => loadAllAppData(currentProfile.id)}
              onBackToMain={() => setActiveView("main")}
            />
          )}

          {activeView === "main" && (
            <>
              <FlowerTable
                flowers={flowers}
                userFlowers={userFlowers}
                profiles={profiles}
                onSelectUser={openUserProfile}
              />
              <hr />
              <BlogFeed
                posts={posts}
                profiles={profiles}
                currentUser={currentProfile}
                onPostsChanged={() => loadAllAppData(currentProfile.id)}
              />
            </>
          )}
        </main>

        <ActiveUsersSidebar
        currentUser={currentProfile}
        profiles={profiles}
        onSelectUser={openUserProfile}
        onStartPrivateChat={(member) => {
        const targetId = typeof member === "string" ? member : member?.id;
        if (!targetId) return;
        setActiveChatRecipientId(targetId);
        setChatOpenNonce((n) => n + 1);
  }}
/>
      </div>

      <ChatWidget
      currentUser={currentProfile}
      profiles={profiles}
      messages={messages}
      activeRecipientId={activeChatRecipientId}
      openNonce={chatOpenNonce}
      onSelectRecipient={setActiveChatRecipientId}
      onMessagesChanged={() => loadAllAppData(currentProfile.id)}
/>
    </div>
  );
}