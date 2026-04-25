import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/aurea/AppShell";
import { Loader2 } from "lucide-react";
import { useLocation } from "@tanstack/react-router";

export const Route = createFileRoute("/app")({
  component: AppLayout,
});

function AppLayout() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  // Redirect to onboarding once after sign-up
  useEffect(() => {
    if (!user) return;
    if (loc.pathname === "/app/onboarding") return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("onboarded")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (data && data.onboarded === false) {
        navigate({ to: "/app/onboarding" });
      }
    })();
    return () => { cancelled = true; };
  }, [user, loc.pathname, navigate]);

  if (loading || !user) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-aura-primary" />
      </div>
    );
  }

  // Onboarding renders without the bottom nav shell
  if (loc.pathname === "/app/onboarding") {
    return <Outlet />;
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}