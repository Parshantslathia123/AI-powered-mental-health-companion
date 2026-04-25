import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/aurea/GlassCard";
import { Loader2, ArrowLeft, Wind } from "lucide-react";

export const Route = createFileRoute("/app/breathe/history")({
  component: BreatheHistoryPage,
});

type Session = {
  id: string;
  pattern: string;
  duration_seconds: number;
  cycles: number;
  created_at: string;
};

function BreatheHistoryPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<Session[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("breath_sessions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      setSessions((data as Session[]) ?? []);
      setLoading(false);
    })();
  }, [user]);

  const summary = useMemo(() => {
    const totals = new Map<string, { secs: number; count: number; cycles: number }>();
    let totalSecs = 0;
    let totalCycles = 0;
    for (const s of sessions) {
      const cur = totals.get(s.pattern) ?? { secs: 0, count: 0, cycles: 0 };
      cur.secs += s.duration_seconds;
      cur.count += 1;
      cur.cycles += s.cycles;
      totals.set(s.pattern, cur);
      totalSecs += s.duration_seconds;
      totalCycles += s.cycles;
    }
    const today = new Date().toDateString();
    const todayCount = sessions.filter((s) => new Date(s.created_at).toDateString() === today).length;
    return {
      totals: [...totals.entries()].sort((a, b) => b[1].secs - a[1].secs),
      totalSecs,
      totalCycles,
      totalSessions: sessions.length,
      todayCount,
    };
  }, [sessions]);

  // Group sessions by day
  const grouped = useMemo(() => {
    const map = new Map<string, Session[]>();
    for (const s of sessions) {
      const key = new Date(s.created_at).toDateString();
      const arr = map.get(key) ?? [];
      arr.push(s);
      map.set(key, arr);
    }
    return [...map.entries()];
  }, [sessions]);

  const fmtTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  return (
    <div className="space-y-6">
      <header className="animate-fade-up flex items-center gap-3">
        <Link to="/app/breathe" className="p-2 rounded-full glass hover:shadow-glow transition-smooth">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="font-display text-4xl font-semibold">Breath history</h1>
          <p className="text-muted-foreground mt-1">Every breath you've taken with Aurea.</p>
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-aura-primary" /></div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 animate-fade-up delay-100">
            <GlassCard className="p-4">
              <p className="text-xs text-muted-foreground">Total time</p>
              <p className="font-display text-3xl font-semibold mt-1">{Math.round(summary.totalSecs / 60)}<span className="text-base font-medium text-muted-foreground">m</span></p>
            </GlassCard>
            <GlassCard className="p-4">
              <p className="text-xs text-muted-foreground">Sessions</p>
              <p className="font-display text-3xl font-semibold mt-1">{summary.totalSessions}</p>
            </GlassCard>
            <GlassCard className="p-4">
              <p className="text-xs text-muted-foreground">Cycles</p>
              <p className="font-display text-3xl font-semibold mt-1">{summary.totalCycles}</p>
            </GlassCard>
          </div>

          <GlassCard className="animate-fade-up delay-200">
            <h2 className="font-display text-xl font-semibold mb-3">By pattern</h2>
            {summary.totals.length === 0 ? (
              <p className="text-sm text-muted-foreground">No sessions yet — your first breath awaits.</p>
            ) : (
              <div className="space-y-3">
                {summary.totals.map(([pattern, t]) => {
                  const max = summary.totals[0][1].secs;
                  const pct = (t.secs / max) * 100;
                  return (
                    <div key={pattern} className="space-y-1.5">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">{pattern}</span>
                        <span className="text-muted-foreground text-xs">
                          {fmtTime(t.secs)} · {t.count} session{t.count === 1 ? "" : "s"} · {t.cycles} cycles
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-white/40 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-aura-primary to-aura-glow shadow-glow transition-smooth"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>

          <section className="space-y-3 animate-fade-up delay-300">
            <h2 className="font-display text-2xl font-semibold">Timeline</h2>
            {grouped.length === 0 ? (
              <GlassCard className="text-center text-muted-foreground py-8 text-sm">
                No breath sessions saved yet.
              </GlassCard>
            ) : (
              grouped.map(([day, items]) => (
                <div key={day} className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-1">
                    {new Date(day).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                  </p>
                  {items.map((s) => (
                    <GlassCard key={s.id} className="p-3.5 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-aura-primary/40 to-aura-accent/40 flex items-center justify-center">
                        <Wind className="w-4 h-4 text-aura-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{s.pattern}</p>
                        <p className="text-xs text-muted-foreground">
                          {fmtTime(s.duration_seconds)} · {s.cycles} cycle{s.cycles === 1 ? "" : "s"}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(s.created_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                      </p>
                    </GlassCard>
                  ))}
                </div>
              ))
            )}
          </section>
        </>
      )}
    </div>
  );
}