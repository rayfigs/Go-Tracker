import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-provider";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import Home from "@/pages/home";
import Login from "@/pages/login";
import NotFound from "@/pages/not-found";
import { Loader2 } from "lucide-react";

/** Shows a loading spinner while auth state is being determined */
function AuthLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

/**
 * Router that gates access behind authentication when Supabase is configured.
 * In local dev without Supabase env vars, auth is bypassed entirely.
 */
function AuthenticatedRouter() {
  const { loading, isAuthenticated, authEnabled } = useAuth();

  // Still resolving session
  if (loading) return <AuthLoading />;

  // Auth enabled but not signed in → show login
  if (authEnabled && !isAuthenticated) return <Login />;

  // Authenticated (or auth not enabled) → show app
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="dark" storageKey="vsl-ui-theme">
        <TooltipProvider>
          <Toaster />
          <AuthProvider>
            <AuthenticatedRouter />
          </AuthProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
