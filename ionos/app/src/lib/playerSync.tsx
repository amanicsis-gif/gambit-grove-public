import { useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth";
import { useSettings, DEFAULT_SETTINGS, type Settings } from "@/lib/settings";

/** Keeps the signed-in player's board and coach settings saved to their account. */
export default function PlayerSync() {
  const { player, updatePlayer } = useAuth();
  const { settings, replace } = useSettings();
  const loadedFor = useRef<string | null>(null);
  const lastSaved = useRef("");

  useEffect(() => {
    if (!player) {
      loadedFor.current = null;
      return;
    }
    if (loadedFor.current === player.id) return;
    loadedFor.current = player.id;
    const saved = player.settings as Partial<Settings> | null;
    if (saved && Object.keys(saved).length) {
      lastSaved.current = JSON.stringify(saved);
      replace({ ...DEFAULT_SETTINGS, ...settings, ...saved, guestName: settings.guestName });
    } else {
      lastSaved.current = "";
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player?.id]);

  useEffect(() => {
    if (!player || loadedFor.current !== player.id) return;
    const { guestName: _g, ...rest } = settings;
    const json = JSON.stringify(rest);
    if (json === lastSaved.current) return;
    const t = setTimeout(() => {
      lastSaved.current = json;
      updatePlayer({ settings: rest }).catch(() => undefined);
    }, 900);
    return () => clearTimeout(t);
  }, [settings, player, updatePlayer]);

  return null;
}
