import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/aurea/GlassCard";
import { toast } from "sonner";
import { Loader2, User as UserIcon, Shield, AlertTriangle, LogOut, Save } from "lucide-react";

export const Route = createFileRoute("/app/profile")({
  component: ProfilePage,
});

type ChatPrefs = {
  limit_self_harm: boolean;
  limit_substances: boolean;
  limit_eating: boolean;
};

const DEFAULT_PREFS: ChatPrefs = {
  limit_self_harm: false,
  limit_substances: false,
  limit_eating: false,
};

function ProfilePage() {
  const { user, signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [supportStyle, setSupportStyle] = useState<string | null>(null);
  const [goals, setGoals] = useState<string[]>([]);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<ChatPrefs>(DEFAULT_PREFS);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name, support_style, goals, created_at, chat_preferences")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) {
        setDisplayName(data.display_name ?? "");
        setSupportStyle(data.support_style);
        setGoals(data.goals ?? []);
        setCreatedAt(data.created_at);
        const cp = (data.chat_preferences ?? {}) as Partial<ChatPrefs>;
        setPrefs({ ...DEFAULT_PREFS, ...cp });
      }
      setLoading(false);
    })();
  }, [user]);

  async function save() {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: displayName || null,
        chat_preferences: prefs,
      })
      .eq("user_id", user.id);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Profile updated 🌿");
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-aura-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="animate-fade-up">
        <h1 className="font-display text-4xl font-semibold">Your space</h1>
        <p className="text-muted-foreground mt-1">Tend to your account and how Aurea cares for you.</p>
      </header>

      {/* Identity */}
      <GlassCard className="animate-fade-up delay-100 space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative w-16 h-16">
            <span className="absolute inset-0 rounded-full bg-aura-glow/40 animate-pulse-glow" />
            <span className="absolute inset-2 rounded-full bg-gradient-to-br from-aura-primary to-aura-accent shadow-glow flex items-center justify-center">
              <UserIcon className="w-6 h-6 text-white" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-display text-xl font-semibold truncate">{displayName || "friend"}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Display name</label>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="What should Aurea call you?"
            className="w-full px-4 py-3 rounded-2xl bg-white/60 border border-border focus:border-aura-primary focus:ring-2 focus:ring-aura-primary/20 outline-none transition-smooth"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-2xl bg-white/40 p-3">
            <p className="text-muted-foreground">Member since</p>
            <p className="font-medium mt-0.5">
              {createdAt ? new Date(createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "—"}
            </p>
          </div>
          <div className="rounded-2xl bg-white/40 p-3">
            <p className="text-muted-foreground">Support style</p>
            <p className="font-medium mt-0.5 capitalize">{supportStyle ?? "—"}</p>
          </div>
        </div>

        {goals.length > 0 && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Your goals</p>
            <div className="flex flex-wrap gap-1.5">
              {goals.map((g) => (
                <span
                  key={g}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-gradient-to-br from-aura-glow/30 to-aura-accent/30 text-aura-primary border border-aura-primary/20"
                >
                  {g}
                </span>
              ))}
            </div>
          </div>
        )}
      </GlassCard>

      {/* Chat safety controls */}
      <GlassCard className="animate-fade-up delay-200 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-aura-primary" />
          <h2 className="font-display text-xl font-semibold">Chat safety</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Tell Aurea which topics to gently steer away from. We'll always offer crisis resources when needed.
        </p>
        <div className="space-y-2">
          {[
            { key: "limit_self_harm" as const, label: "Avoid self-harm topics", desc: "Aurea will redirect to safety resources." },
            { key: "limit_substances" as const, label: "Avoid substance use topics", desc: "Drugs, alcohol, and similar." },
            { key: "limit_eating" as const, label: "Avoid eating & body topics", desc: "Diet, weight, food behaviors." },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-start gap-3 p-3 rounded-2xl bg-white/40 hover:bg-white/60 transition-smooth cursor-pointer"
            >
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))}
                className="mt-1 w-4 h-4 accent-aura-primary"
              />
              <div className="flex-1">
                <p className="text-sm font-medium">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </div>
            </label>
          ))}
        </div>
      </GlassCard>

      {/* Crisis resources */}
      <GlassCard className="animate-fade-up delay-200 border-aura-rose/40 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-aura-rose" />
          <h2 className="font-display text-xl font-semibold">If you need help right now</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Aurea is a companion, not a replacement for professional care. If you're in crisis, please reach out.
        </p>
        <div className="grid sm:grid-cols-2 gap-2 text-sm">
          <a href="tel:988" className="rounded-2xl bg-white/50 p-3 hover:bg-white/70 transition-smooth">
            <p className="font-medium">988 Lifeline (US)</p>
            <p className="text-xs text-muted-foreground">Call or text 988</p>
          </a>
          <a href="https://findahelpline.com" target="_blank" rel="noreferrer" className="rounded-2xl bg-white/50 p-3 hover:bg-white/70 transition-smooth">
            <p className="font-medium">Find a helpline</p>
            <p className="text-xs text-muted-foreground">Worldwide directory</p>
          </a>
        </div>
      </GlassCard>

      <div className="flex gap-3 animate-fade-up delay-300">
        <button
          onClick={save}
          disabled={saving}
          className="flex-1 py-3 rounded-2xl bg-gradient-to-br from-aura-primary to-aura-accent text-white font-medium shadow-glow disabled:opacity-60 flex items-center justify-center gap-2"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save changes
        </button>
        <button
          onClick={signOut}
          className="px-5 py-3 rounded-2xl glass hover:shadow-glow transition-smooth flex items-center gap-2 text-sm font-medium"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </div>
  );
}