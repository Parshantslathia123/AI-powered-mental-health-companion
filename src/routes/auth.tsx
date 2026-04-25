import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import { AuraBackground } from "@/components/aurea/AuraBackground";
import { GlassCard } from "@/components/aurea/GlassCard";
import { toast } from "sonner";
import { Sparkles, Loader2, AlertTriangle, RefreshCw, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Sign in — Aurea" },
      { name: "description", content: "Sign in or create your Aurea account." },
    ],
  }),
});

function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [errBanner, setErrBanner] = useState<{ kind: "500" | "auth"; msg: string } | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/app" });
  }, [user, loading, navigate]);

  async function attempt() {
    setBusy(true);
    setErrBanner(null);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/app`,
            data: { display_name: name || email.split("@")[0] },
          },
        });
        if (error) {
          const status = (error as unknown as { status?: number }).status;
          if (status && status >= 500) {
            const retry = await supabase.auth.signInWithPassword({ email, password });
            if (retry.error) {
              setErrBanner({
                kind: "500",
                msg: "Our servers hiccupped (HTTP 500). We tried signing you in instead, but it didn't take. Tap retry — your details are safe.",
              });
              return;
            }
            setConfirmed(true);
            toast.success("Welcome to Aurea ✨");
            return;
          }
          throw error;
        }
        if (!data.session) {
          const retry = await supabase.auth.signInWithPassword({ email, password });
          if (retry.error) {
            setErrBanner({ kind: "auth", msg: retry.error.message });
            return;
          }
        }
        setConfirmed(true);
        toast.success("Welcome to Aurea ✨");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          const status = (error as unknown as { status?: number }).status;
          if (status && status >= 500) {
            setErrBanner({
              kind: "500",
              msg: "Our servers hiccupped (HTTP 500). Tap retry in a moment — your details are safe.",
            });
            return;
          }
          throw error;
        }
        setConfirmed(true);
        toast.success("Welcome back");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setErrBanner({ kind: "auth", msg });
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await attempt();
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-4">
      <AuraBackground />
      <div className="w-full max-w-md animate-scale-in">
        <Link to="/" className="flex items-center gap-2 justify-center mb-8">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-aura-glow to-aura-accent shadow-glow flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="font-display text-2xl font-semibold">Aurea</span>
        </Link>

        <GlassCard className="p-8">
          <h1 className="font-display text-3xl font-semibold mb-1 text-center">
            {mode === "signin" ? "Welcome back" : "Begin your journey"}
          </h1>
          <p className="text-sm text-muted-foreground text-center mb-6">
            {mode === "signin" ? "Your quiet space awaits." : "A safe place for your thoughts."}
          </p>

          {confirmed && (
            <div className="mb-4 rounded-2xl bg-aura-sage/15 border border-aura-sage/40 p-3 flex items-start gap-2 animate-fade-up">
              <CheckCircle2 className="w-4 h-4 text-aura-sage shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed">
                You're signed in. Taking you to your space…
              </p>
            </div>
          )}

          {errBanner && (
            <div
              role="alert"
              className={`mb-4 rounded-2xl border p-3 animate-fade-up ${
                errBanner.kind === "500"
                  ? "bg-amber-100/60 border-amber-300/60"
                  : "bg-rose-100/60 border-rose-300/60"
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    errBanner.kind === "500" ? "text-amber-700" : "text-rose-700"
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold mb-0.5">
                    {errBanner.kind === "500" ? "Server hiccup" : "We couldn't sign you in"}
                  </p>
                  <p className="text-xs leading-relaxed text-foreground/80">{errBanner.msg}</p>
                  <button
                    type="button"
                    onClick={attempt}
                    disabled={busy}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-white/80 hover:bg-white shadow-soft disabled:opacity-50 transition-smooth"
                  >
                    {busy ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                    Retry
                  </button>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            {mode === "signup" && (
              <input
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-white/60 border border-border focus:border-aura-primary focus:ring-2 focus:ring-aura-primary/20 outline-none transition-smooth"
              />
            )}
            <input
              type="email"
              required
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-white/60 border border-border focus:border-aura-primary focus:ring-2 focus:ring-aura-primary/20 outline-none transition-smooth"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-white/60 border border-border focus:border-aura-primary focus:ring-2 focus:ring-aura-primary/20 outline-none transition-smooth"
            />

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-br from-aura-primary to-aura-accent text-white font-medium shadow-glow hover:scale-[1.01] disabled:opacity-60 transition-smooth flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "signin" ? "Sign in" : "Create account"}
            </button>
          </form>

          <div className="text-center text-sm text-muted-foreground mt-6">
            {mode === "signin" ? "New here? " : "Already have an account? "}
            <button
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="text-aura-primary font-medium hover:underline"
            >
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}