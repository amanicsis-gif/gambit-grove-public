import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import { useSeo } from "@/lib/seo";

export default function NotFound() {
  useSeo("Page not found", "This square is empty.", { noindex: true });
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center" data-testid="not-found">
      <div className="font-heading text-8xl font-bold text-amber-300">404</div>
      <p className="mt-4 text-slate-400">This square is empty. The piece you're looking for has moved.</p>
      <Link to="/" className={buttonVariants() + " mt-6"}>Return home</Link>
    </div>
  );
}
