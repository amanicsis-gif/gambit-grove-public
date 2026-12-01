import { Routes, Route } from "react-router";
import AppShell from "@/components/layout/AppShell";
import { SettingsProvider } from "@/lib/settings";
import { ProgressProvider } from "@/lib/progress";
import { AuthProvider } from "@/lib/auth";
import PlayerSync from "@/lib/playerSync";
import Home from "@/pages/Home";
import Play from "@/pages/Play";
import Academy from "@/pages/Academy";
import AcademyItem from "@/pages/AcademyItem";
import SettingsPage from "@/pages/Settings";
import Help from "@/pages/Help";
import Privacy from "@/pages/Privacy";
import NotFound from "@/pages/NotFound";
import SignIn from "@/pages/SignIn";
import Profile from "@/pages/Profile";
import PlayerPage from "@/pages/Player";
import Multiplayer from "@/pages/Multiplayer";
import Room from "@/pages/Room";
import Invite from "@/pages/Invite";
import Tournaments from "@/pages/Tournaments";

export default function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
      <ProgressProvider>
        <PlayerSync />
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Home />} />
            <Route path="/play" element={<Play />} />
            <Route path="/academy" element={<Academy />} />
            <Route path="/academy/:itemId" element={<AcademyItem />} />
            <Route path="/multiplayer" element={<Multiplayer />} />
            <Route path="/room/:code" element={<Room />} />
            <Route path="/invite/:code" element={<Invite />} />
            <Route path="/tournaments" element={<Tournaments />} />
            <Route path="/sign-in" element={<SignIn />} />
            <Route path="/sign-up" element={<SignIn initialMode="up" />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/players/:playerId" element={<PlayerPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/help" element={<Help />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </ProgressProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}
