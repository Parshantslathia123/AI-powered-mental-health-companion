import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/aurea/GlassCard";
import { MessageCircle, Wind, BookOpen, Heart, ArrowUpRight, LogOut } from "lucide-react";

export const Route = createFileRoute("/app/")({
  component: HomePage,
});

const greetings = (h: number) =>
  h < 5 ? "Resting late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";

function HomePage() {
  const { user, signOut } = useAuth();
  const [name, setName] = useState<string>("");
  const [moodCount, setMoodCount] = useState(0);
  const [journalCount, setJournalCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("user_id", user.id)
        .maybeSingle();
      setName(profile?.display_name || (user.email?.split("@")[0] ?? ""));

      const since = new Date();
      since.setDate(since.getDate() - 7);
      const [{ count: mc }, { count: jc }] = await Promise.all([
        supabase.from("mood_entries").select("*", { count: "exact", head: true }).gte("created_at", since.toISOString()),
        supabase.from("journal_entries").select("*", { count: "exact", head: true }).gte("created_at", since.toISOString()),
      ]);
      setMoodCount(mc ?? 0);
      setJournalCount(jc ?? 0);
    })();
  }, [user]);

  const greeting = greetings(new Date().getHours());

  const tiles = [
    { to: "/app/chat", title: "Talk to Aurea", desc: "An empathetic ear, anytime.", icon: MessageCircle, tint: "from-aura-glow/40 to-aura-primary/30" },
    { to: "/app/mood", title: "How do you feel?", desc: "Log your mood in seconds.", icon: Heart, tint: "from-aura-rose/40 to-aura-accent/30" },
    { to: "/app/breathe", title: "Find calm", desc: "Guided breathing patterns.", icon: Wind, tint: "from-aura-primary/30 to-aura-glow/40" },
    { to: "/app/journal", title: "Reflect", desc: "Write — get a gentle insight.", icon: BookOpen, tint: "from-aura-sage/40 to-aura-accent/30" },
  ] as const;

  return (
    <div className="space-y-8">
      <header className="flex items-start justify-between pt-2 animate-fade-up">
        <div>
          <p className="text-sm text-muted-foreground">{greeting},</p>
          <h1 className="font-display text-4xl font-semibold mt-1">{name || "friend"}.</h1>
        </div>
        <button
          onClick={signOut}
          className="p-2.5 rounded-full glass hover:shadow-glow transition-smooth"
          aria-label="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      <GlassCard className="animate-fade-up delay-100 p-7">
        <div className="flex items-center gap-4">
          <div className="relative w-14 h-14">
            <span className="absolute inset-0 rounded-full bg-aura-glow/40 animate-pulse-glow" />
            <span className="absolute inset-2 rounded-full bg-gradient-to-br from-aura-primary to-aura-accent shadow-glow" />
          </div>
          <div className="flex-1">
            <p className="font-display text-lg leading-snug">
              "Whatever you're feeling today is welcome here."
            </p>
            <p className="text-xs text-muted-foreground mt-1">— a moment of presence</p>
          </div>
        </div>
      </GlassCard>

      <div className="grid grid-cols-2 gap-3 animate-fade-up delay-200">
        <GlassCard className="p-4">
          <p className="text-xs text-muted-foreground">Mood logs · 7d</p>
          <p className="font-display text-3xl font-semibold mt-1">{moodCount}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-muted-foreground">Journal entries · 7d</p>
          <p className="font-display text-3xl font-semibold mt-1">{journalCount}</p>
        </GlassCard>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 animate-fade-up delay-300">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <Link key={t.to} to={t.to} className="group">
              <GlassCard className="h-full p-6 group-hover:scale-[1.015]">
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${t.tint} flex items-center justify-center mb-4 shadow-soft`}>
                  <Icon className="w-6 h-6 text-foreground" />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-xl font-semibold">{t.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{t.desc}</p>
                  </div>
                  <ArrowUpRight className="w-5 h-5 text-muted-foreground group-hover:text-aura-primary group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-all" />
                </div>
              </GlassCard>
            </Link>
          );
        })}
      </div>
    </div>
  );
}