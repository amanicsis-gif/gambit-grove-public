import { useState } from "react";
import { Link, NavLink, Outlet, useSearchParams } from "react-router";
import { Menu } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";

const NAV = [
  { to: "/play", label: "Play" },
  { to: "/academy", label: "Academy" },
  { to: "/multiplayer", label: "Multiplayer" },
  { to: "/tournaments", label: "Tournaments" },
  { to: "/settings", label: "Settings" },
  { to: "/help", label: "Help" },
];

function NavItems({ onClick }: { onClick?: () => void }) {
  return (
    <>
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          onClick={onClick}
          data-testid={`nav-${n.label.toLowerCase()}`}
          className={({ isActive }) =>
            cn("rounded-md px-3 py-2 text-sm font-medium transition-[color,background-color] duration-150", isActive ? "bg-white/10 text-amber-300" : "text-slate-300 hover:bg-white/5 hover:text-white")
          }
        >
          {n.label}
        </NavLink>
      ))}
    </>
  );
}

function AccountLinks({ onClick, mobile }: { onClick?: () => void; mobile?: boolean }) {
  const { player, signOut } = useAuth();
  const base = "rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition-[color,background-color] duration-150 hover:bg-white/5 hover:text-white";
  if (!player) {
    return (
      <Link to="/sign-in" onClick={onClick} className={cn(mobile ? base : buttonVariants({ size: "sm", variant: "outline" }), "border-white/20")} data-testid="nav-sign-in">Sign in</Link>
    );
  }
  return (
    <>
      <Link to="/profile" onClick={onClick} className={cn(base, mobile ? "" : "max-w-[10rem] truncate")} data-testid="nav-profile">{player.guest ? "Guest: " : ""}{player.name || "My profile"}</Link>
      <button type="button" onClick={() => { signOut(); onClick?.(); }} className={cn(base, "text-left")} data-testid="nav-sign-out">Sign out</button>
    </>
  );
}

export default function AppShell() {
  const [params] = useSearchParams();
  const embed = params.get("embed") === "1";
  const [open, setOpen] = useState(false);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#090B10] text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.08),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(245,158,11,0.07),transparent_50%)]" />
      {!embed && (
        <header className="sticky top-0 z-40 border-b border-white/5 bg-[#090B10]/75 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-4 px-4 lg:px-6">
            <Link to="/" className="flex items-center gap-2" data-testid="nav-home-logo">
              <span className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-amber-300 to-amber-600 text-xl text-black shadow-[0_0_24px_rgba(245,158,11,0.35)]">♞</span>
              <span className="whitespace-nowrap font-heading text-base font-bold tracking-tight sm:text-lg">Gambit <span className="text-amber-300">Grove</span></span>
            </Link>
            <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Main">
              <NavItems />
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden items-center gap-1 lg:flex"><AccountLinks /></div>
              <Link to="/play" className={cn(buttonVariants({ size: "sm" }), "hidden bg-amber-400 text-black hover:bg-amber-300 xl:inline-flex")} data-testid="nav-play-cta">Play now</Link>
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger className={cn(buttonVariants({ size: "icon", variant: "ghost" }), "lg:hidden")} data-testid="mobile-menu-button" aria-label="Open menu">
                  <Menu className="size-5" />
                </SheetTrigger>
                <SheetContent side="right" className="border-white/10 bg-[#0F1420]">
                  <SheetTitle className="px-4 pt-4 font-heading">Navigate</SheetTitle>
                  <nav className="flex flex-col gap-1 p-4" aria-label="Mobile">
                    <NavItems onClick={() => setOpen(false)} />
                    <AccountLinks mobile onClick={() => setOpen(false)} />
                  </nav>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </header>
      )}
      <main className="relative">
        <Outlet />
      </main>
      {!embed && (
        <footer className="relative mt-16 border-t border-white/5 bg-[#06080C]">
          <div className="mx-auto flex max-w-[1500px] flex-col gap-4 px-6 py-8 text-sm text-slate-400 md:flex-row md:items-center md:justify-between">
            <p>© {new Date().getFullYear()} Gambit Grove — an immersive chess academy.</p>
            <div className="flex gap-4">
              <Link to="/help" className="hover:text-white" data-testid="footer-help">Help</Link>
              <Link to="/tournaments" className="hover:text-white" data-testid="footer-tournaments">Tournaments</Link>
              <Link to="/privacy" className="hover:text-white" data-testid="footer-privacy">Privacy</Link>
              <Link to="/settings" className="hover:text-white" data-testid="footer-settings">Settings</Link>
            </div>
          </div>
        </footer>
      )}
      <Toaster richColors theme="dark" />
    </div>
  );
}
