import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/aurea/GlassCard";
import { Loader2, TrendingUp, TrendingDown, Minus, ArrowLeft, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export const Route = createFileRoute("/app/analytics")({
  component: AnalyticsPage,
});

// Shared with /app/mood — keep in sync.
export const MOOD_SCORES: Record<string, number> = {
  Happy: 5, Loved: 5, Calm: 4, Tired: 3, Numb: 3, Sad: 2, Stressed: 2, Angry: 1,
};

// Single source of truth: weighted day score.
// score(entry) = base(mood) * (intensity / 3), clamped to [0.5, 5].
// A day's score is the mean of entry scores for that day.
export function entryScore(mood: string, intensity: number) {
  const base = MOOD_SCORES[mood] ?? 3;
  return Math.max(0.5, Math.min(5, base * (intensity / 3)));
}

type Entry = { id: string; mood: string; intensity: number; created_at: string };

function AnalyticsPage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<7 | 30 | 90>(30);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const since = new Date();
      since.setDate(since.getDate() - 90);
      const { data } = await supabase
        .from("mood_entries")
        .select("id, mood, intensity, created_at")
        .gte("created_at", since.toISOString())
        .order("created_at", { ascending: true });
      setEntries((data as Entry[]) ?? []);
      setLoading(false);
    })();
  }, [user]);

  const stats = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - range);
    const recent = entries.filter((e) => new Date(e.created_at) >= cutoff);
    const scores = recent.map((e) => entryScore(e.mood, e.intensity));
    const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

    // Compare with previous window
    const prevCutoff = new Date();
    prevCutoff.setDate(prevCutoff.getDate() - range * 2);
    const prev = entries.filter((e) => {
      const d = new Date(e.created_at);
      return d >= prevCutoff && d < cutoff;
    });
    const prevScores = prev.map((e) => entryScore(e.mood, e.intensity));
    const prevAvg = prevScores.length ? prevScores.reduce((a, b) => a + b, 0) / prevScores.length : 0;
    const delta = avg - prevAvg;

    // Daily series
    const days: { date: Date; score: number | null; count: number }[] = [];
    for (let i = range - 1; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const dayEntries = recent.filter((e) => new Date(e.created_at).toDateString() === d.toDateString());
      if (dayEntries.length === 0) {
        days.push({ date: d, score: null, count: 0 });
      } else {
        const dayScores = dayEntries.map((e) => entryScore(e.mood, e.intensity));
        days.push({ date: d, score: dayScores.reduce((a, b) => a + b, 0) / dayScores.length, count: dayEntries.length });
      }
    }

    // Mood frequency
    const freq = new Map<string, number>();
    for (const e of recent) freq.set(e.mood, (freq.get(e.mood) ?? 0) + 1);
    const sortedFreq = [...freq.entries()].sort((a, b) => b[1] - a[1]);

    return { avg, prevAvg, delta, count: recent.length, prevCount: prev.length, days, sortedFreq };
  }, [entries, range]);

  // Comparison across all three windows for the panel
  const comparison = useMemo(() => {
    const windows: Array<7 | 30 | 90> = [7, 30, 90];
    return windows.map((w) => {
      const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - w);
      const prevCutoff = new Date(); prevCutoff.setDate(prevCutoff.getDate() - w * 2);
      const cur = entries.filter((e) => new Date(e.created_at) >= cutoff);
      const prev = entries.filter((e) => {
        const d = new Date(e.created_at);
        return d >= prevCutoff && d < cutoff;
      });
      const mean = (arr: Entry[]) => {
        if (!arr.length) return 0;
        return arr.reduce((s, e) => s + entryScore(e.mood, e.intensity), 0) / arr.length;
      };
      const a = mean(cur);
      const p = mean(prev);
      return { window: w, curAvg: a, prevAvg: p, delta: a - p, curCount: cur.length, prevCount: prev.length };
    });
  }, [entries]);

  const trendIcon = stats.delta > 0.3 ? TrendingUp : stats.delta < -0.3 ? TrendingDown : Minus;
  const TrendIcon = trendIcon;
  const trendColor = stats.delta > 0.3 ? "text-aura-sage" : stats.delta < -0.3 ? "text-aura-rose" : "text-muted-foreground";

  return (
    <TooltipProvider delayDuration={150}>
    <div className="space-y-6">
      <header className="animate-fade-up flex items-center gap-3">
        <Link to="/app/mood" className="p-2 rounded-full glass hover:shadow-glow transition-smooth">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="font-display text-4xl font-semibold">Mood analytics</h1>
          <p className="text-muted-foreground mt-1">Patterns in your emotional weather.</p>
        </div>
      </header>

      <div className="flex gap-2 animate-fade-up delay-100">
        {([7, 30, 90] as const).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={`flex-1 py-2.5 rounded-2xl text-sm font-medium transition-smooth ${
              range === r
                ? "bg-gradient-to-br from-aura-primary to-aura-accent text-white shadow-glow"
                : "glass hover:shadow-soft"
            }`}
          >
            Last {r} days
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-aura-primary" /></div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 animate-fade-up delay-200">
            <GlassCard className="p-4">
              <div className="flex items-center gap-1">
                <p className="text-xs text-muted-foreground">Average mood</p>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" className="text-muted-foreground/70 hover:text-aura-primary">
                      <Info className="w-3 h-3" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-[240px] text-left">
                    Mean of <b>base × intensity / 3</b> for every check-in in the last {range} days, clamped to 0.5–5.
                  </TooltipContent>
                </Tooltip>
              </div>
              <p className="font-display text-3xl font-semibold mt-1">{stats.avg ? stats.avg.toFixed(1) : "—"}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">out of 5</p>
            </GlassCard>
            <GlassCard className="p-4">
              <p className="text-xs text-muted-foreground">Check-ins</p>
              <p className="font-display text-3xl font-semibold mt-1">{stats.count}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">in this window</p>
            </GlassCard>
            <GlassCard className="p-4">
              <div className="flex items-center gap-1">
                <p className="text-xs text-muted-foreground">Trend</p>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" className="text-muted-foreground/70 hover:text-aura-primary">
                      <Info className="w-3 h-3" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-[240px] text-left">
                    Δ = avg(last {range}d) − avg(prior {range}d). Prior avg: <b>{stats.prevAvg ? stats.prevAvg.toFixed(2) : "—"}</b> from {stats.prevCount} check-in{stats.prevCount === 1 ? "" : "s"}.
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className={`flex items-center gap-1 mt-1 ${trendColor}`}>
                <TrendIcon className="w-5 h-5" />
                <p className="font-display text-2xl font-semibold">
                  {stats.delta === 0 ? "—" : `${stats.delta > 0 ? "+" : ""}${stats.delta.toFixed(1)}`}
                </p>
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5">vs prev window</p>
            </GlassCard>
          </div>

          {/* 7 / 30 / 90 comparison panel with glowing delta chart */}
          <GlassCard className="animate-fade-up delay-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-xl font-semibold">7 / 30 / 90 comparison</h2>
                <p className="text-xs text-muted-foreground">How each window stacks against the one before it.</p>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="p-1.5 rounded-full glass hover:shadow-glow text-muted-foreground hover:text-aura-primary">
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-[260px] text-left">
                  For each window <i>w</i>, we compute <b>avg(last w days)</b> and <b>avg(the w days before that)</b>. Δ is their difference. Glow intensity scales with |Δ|.
                </TooltipContent>
              </Tooltip>
            </div>

            <div className="space-y-3">
              {comparison.map((c) => {
                const max = 2.5; // a 2.5-pt swing fills the bar
                const mag = Math.min(1, Math.abs(c.delta) / max);
                const positive = c.delta >= 0;
                const half = 50; // bar splits at the middle (zero line)
                const fillPct = mag * half;
                const glow = positive ? "oklch(0.85 0.12 165)" : "oklch(0.78 0.12 15)";
                return (
                  <div key={c.window} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">Last {c.window}d</span>
                        <span className="text-muted-foreground">
                          {c.curAvg ? c.curAvg.toFixed(2) : "—"} <span className="opacity-60">vs</span> {c.prevAvg ? c.prevAvg.toFixed(2) : "—"}
                        </span>
                      </div>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold cursor-help ${
                              c.delta > 0.1 ? "text-aura-sage" : c.delta < -0.1 ? "text-aura-rose" : "text-muted-foreground"
                            }`}
                          >
                            {c.delta > 0.1 ? <TrendingUp className="w-3 h-3" /> : c.delta < -0.1 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                            {c.delta === 0 ? "0.00" : `${c.delta > 0 ? "+" : ""}${c.delta.toFixed(2)}`}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-[280px] text-left">
                          <p className="font-medium mb-1">How this Δ was computed</p>
                          <p className="opacity-90">
                            ({c.curAvg.toFixed(3)}) − ({c.prevAvg.toFixed(3)}) = <b>{c.delta.toFixed(3)}</b>
                          </p>
                          <p className="opacity-70 mt-1">
                            Current window: {c.curCount} check-in{c.curCount === 1 ? "" : "s"} · Prior window: {c.prevCount}.
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </div>

                    {/* Diverging bar with center zero line */}
                    <div className="relative h-3 rounded-full bg-white/40 overflow-hidden">
                      <div className="absolute inset-y-0 left-1/2 w-px bg-foreground/20" />
                      {positive ? (
                        <div
                          className="absolute inset-y-0 left-1/2 rounded-r-full bg-gradient-to-r from-aura-sage/70 to-aura-glow"
                          style={{
                            width: `${fillPct}%`,
                            boxShadow: `0 0 14px 1px ${glow}`,
                            opacity: 0.55 + mag * 0.45,
                          }}
                        />
                      ) : (
                        <div
                          className="absolute inset-y-0 right-1/2 rounded-l-full bg-gradient-to-l from-aura-rose/70 to-aura-accent"
                          style={{
                            width: `${fillPct}%`,
                            boxShadow: `0 0 14px 1px ${glow}`,
                            opacity: 0.55 + mag * 0.45,
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
              <div className="flex justify-between text-[9px] text-muted-foreground pt-1">
                <span>−2.5</span>
                <span>0</span>
                <span>+2.5</span>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="animate-fade-up delay-200">
            <h2 className="font-display text-xl font-semibold mb-1">Daily mood</h2>
            <p className="text-xs text-muted-foreground mb-4">Each glow is a day's average.</p>
            <div className="flex items-end gap-[3px] h-40">
              {stats.days.map((d, i) => {
                const height = d.score == null ? 4 : 10 + (d.score / 5) * 130;
                const opacity = d.score == null ? 0.2 : 0.55 + (d.score / 5) * 0.45;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <div
                      className="w-full rounded-full bg-gradient-to-t from-aura-primary to-aura-glow transition-smooth"
                      style={{
                        height: `${height}px`,
                        opacity,
                        boxShadow: d.score
                          ? `0 0 14px 1px oklch(0.85 0.12 200 / ${opacity * 0.55})`
                          : "none",
                      }}
                      title={d.score ? `${d.date.toLocaleDateString()}: ${d.score.toFixed(1)}` : d.date.toLocaleDateString()}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground mt-2">
              <span>{stats.days[0]?.date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
              <span>Today</span>
            </div>
          </GlassCard>

          <GlassCard className="animate-fade-up delay-300">
            <h2 className="font-display text-xl font-semibold mb-3">Most felt</h2>
            {stats.sortedFreq.length === 0 ? (
              <p className="text-sm text-muted-foreground">No mood data yet for this window.</p>
            ) : (
              <div className="space-y-2.5">
                {stats.sortedFreq.slice(0, 5).map(([mood, count]) => {
                  const max = stats.sortedFreq[0][1];
                  const pct = (count / max) * 100;
                  return (
                    <div key={mood} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium">{mood}</span>
                        <span className="text-muted-foreground">{count}×</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-white/40 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-aura-primary to-aura-accent shadow-glow transition-smooth"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </>
      )}
    </div>
    </TooltipProvider>
  );
}