import { useSeo } from "@/lib/seo";

const SECTIONS: [string, string][] = [
  ["What we collect", "Playing against the computer needs no account. If you create an account, we keep your name, email address, Academy progress, settings, saved games and friends list so they are there next time. Guests play under a name only. Multiplayer rooms and tournaments keep the moves of each game and the names of the players."],
  ["Signing in with a social account", "If you choose Google (or another social sign-in when it is offered), the sign-in itself is handled by Auth0. We keep only a private identifier for your account, your display name and your profile picture. We never see your password and we do not keep your email address from it."],
  ["Coach & voice", "The coach works out its answers right on your device from the position on the board. Spoken replies use your device’s own voice. If you speak to the coach, your browser’s speech recognition listens only while you hold the microphone on; depending on the browser, the audio may be processed by the browser’s maker. We never receive or keep the audio."],
  ["Cookies & storage", "We keep a sign-in key in your browser so you stay signed in. We do not use advertising trackers."],
  ["WordPress embedding", "When Gambit Grove is embedded on a WordPress site (e.g. IONOS Managed WordPress), the host site's own privacy policy also applies to that page."],
  ["Questions", "Contact the site operator if you have any questions about privacy."],
];

export default function Privacy() {
  useSeo("Privacy Policy", "How Gambit Grove handles your games, Academy progress and settings.");
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-heading text-4xl font-bold tracking-tight text-white">Privacy Charter</h1>
      <p className="mt-2 font-mono text-xs text-slate-500">Last updated {new Date().getFullYear()}</p>
      <p className="mt-6 leading-relaxed text-slate-300">Gambit Grove is built to teach chess, not to harvest data. This charter explains what happens with your information.</p>
      <div className="mt-8 space-y-8">
        {SECTIONS.map(([t, b]) => (
          <section key={t} data-testid={`privacy-${t.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
            <h2 className="font-heading text-xl font-semibold text-white">{t}</h2>
            <p className="mt-2 leading-relaxed text-slate-300">{b}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
