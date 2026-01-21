import { createRootRoute, Outlet } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient();

const RootLayout = () => (
  <main className="flex flex-col h-screen">
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  </main>
);

export const Route = createRootRoute({ component: RootLayout });
