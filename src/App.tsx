import { useState } from "react";
import { AuthProvider, useAuth } from "./lib/auth";
import { PresenceProvider } from "./lib/usePresence";
import { ThemeProvider } from "./lib/theme";
import Layout, { type PageId } from "./components/Layout";
import Gate from "./pages/Gate";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Messaging from "./pages/Messaging";
import Posts from "./pages/Posts";
import Bloody from "./pages/Bloody";
import Users from "./pages/Users";
import Groups from "./pages/Groups";
import Admin from "./pages/Admin";
import Assistant from "./pages/Assistant";
import Camera from "./pages/Camera";
import Events from "./pages/Events";
import Leaderboard from "./pages/Leaderboard";
import Analytics from "./pages/Analytics";
import VoiceRooms from "./pages/VoiceRooms";
import CreatorEconomy from "./pages/CreatorEconomy";
import Integrations from "./pages/Integrations";
import AIStudio from "./pages/AIStudio";
import Settings from "./pages/Settings";
import { Loader2 } from "lucide-react";

function AppContent() {
  const { session, loading, passwordRecovery } = useAuth();
  const [gateOpen, setGateOpen] = useState(false);
  const [page, setPage] = useState<PageId>("bloody");
  const [mobileMessageDetail, setMobileMessageDetail] = useState(false);

  if (!gateOpen && !passwordRecovery) return <Gate onEnter={() => setGateOpen(true)} />;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-900">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-gold-400 animate-spin mx-auto mb-3" />
          <p className="text-gold-300 text-sm tracking-wide">Loading BLOODLINE...</p>
        </div>
      </div>
    );
  }

  if (!session || passwordRecovery) return <Login />;

  return (
    <ThemeProvider>
      <PresenceProvider>
        <Layout current={page} onNavigate={setPage} hideMobileDock={(page === "messaging" && mobileMessageDetail) || page === "camera"}>
          {page === "dashboard" && <Dashboard />}
          {page === "bloody" && <Bloody onCreate={() => setPage("camera")} />}
          {page === "messaging" && <Messaging onDetailChange={setMobileMessageDetail} />}
          {page === "posts" && <Posts onNavigate={setPage} />}
          {page === "users" && <Users onNavigate={(target) => setPage(target)} />}
          {page === "groups" && <Groups />}
          {page === "admin" && <Admin />}
          {page === "assistant" && <Assistant />}
          {page === "camera" && <Camera onPublished={(destination) => setPage(destination)} onClose={() => setPage("bloody")} />}
          {page === "events" && <Events />}
          {page === "leaderboard" && <Leaderboard />}
          {page === "analytics" && <Analytics />}
          {page === "voicerooms" && <VoiceRooms />}
          {page === "creator" && <CreatorEconomy />}
          {page === "integrations" && <Integrations />}
          {page === "aistudio" && <AIStudio />}
          {page === "settings" && <Settings onNavigate={setPage} />}
        </Layout>
      </PresenceProvider>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
