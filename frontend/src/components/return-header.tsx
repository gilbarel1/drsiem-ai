import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export function ReturnLink({ to = "/" }: { to?: string }) {
  return (
    <Link
      to={to}
      className="text-muted-foreground hover:text-foreground group flex items-center gap-2 transition-colors w-fit"
    >
      <ArrowLeft className="size-5 transition-transform group-hover:-translate-x-0.5" />
      <p className="font-semibold">
        Return
      </p>
    </Link>
  );
}
