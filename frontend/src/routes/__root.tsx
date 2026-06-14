import { ThemeProvider } from "@/lib/theme";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import { RootProvider } from "fumadocs-ui/provider/tanstack";

const queryClient = new QueryClient();

const RootLayout = () => (
  <ThemeProvider>
    <main className="flex flex-col h-screen">
      <QueryClientProvider client={queryClient}>
        <RootProvider>
          <Outlet />
        </RootProvider>
      </QueryClientProvider>
    </main>
  </ThemeProvider>
);

export const Route = createRootRoute({ component: RootLayout });
