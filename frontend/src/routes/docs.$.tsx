import { DocsRoute } from "@/components/docs/docs-route";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/docs/$")({
  component: RouteComponent,
});

function RouteComponent() {
  return <DocsRoute />;
}
