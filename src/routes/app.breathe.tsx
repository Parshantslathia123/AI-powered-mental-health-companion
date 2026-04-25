import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/aurea/GlassCard";
import { Play, Pause, Wind, Flame, History } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/breathe")({
  component: BreathePage,
});

type Pattern = { name: string; desc: string; phases: { label: string; secs: number }[] };

const PATTERNS: Pattern[] = [
  { name: "4-7-8", desc: "Drift to sleep", phases: [
    { label: "Inhale", secs: 4 }, { label: "Hold", secs: 7 }, { label: "Exhale", secs: 8 },
  ]},
  { name: "Box Breath", desc: "Calm focus", phases: [
    { label: "Inhale", secs: 4 }, { label: "Hold", secs: 4 }, { label: "Exhale", secs: 4 }, { label: "Hold", secs: 4 },
  ]},
  { name: "Coherent", desc: "Steady balance", phases: [
    { label: "Inhale", secs: 5 }, { label: "Exhale", secs: 5 },
  ]},
];

type Session = { id: string; pattern: string; duration_seconds: number; cycles: number; created_at: string };

function BreathePage() {
  const { user } = useAuth();
  const [patternIdx, setPatternIdx] = useState(0);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState(0);
  const [tick, setTick] = useState(0);
  const [cycles, setCycles] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [targetMinutes, setTargetMinutes] = useState(3);
  const [history, setHistory] = useState<Session[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef<number | null>(null);

  const pattern = PATTERNS[patternIdx];
  const current = pattern.phases[phase];
  const targetSeconds = targetMinutes * 60;

  async function loadHistory() {
    if (!user) return;
    const { data } = await supabase
      .from("breath_sessions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);
    setHistory((data as Session[]) ?? []);
  }

  useEffect(() => { loadHistory(); /* eslint-disable-next-line */ }, [user]);

  async function persistSession(durationSeconds: number, cycleCount: number) {
    if (!user || durationSeconds < 5) return;
    const { error } = await supabase.from("breath_sessions").insert({
      user_id: user.id,
      pattern: pattern.name,
      duration_seconds: durationSeconds,
      cycles: cycleCount,
    });
    if (!error) {
      toast.success(`Beautiful — ${cycleCount} cycle${cycleCount === 1 ? "" : "s"} complete 🌬️`);
      loadHistory();
    }
  }

  useEffect(() => {
    if (!running) {
      if (timer.current) clearInterval(timer.current);
      return;
    }
    timer.current = setInterval(() => {
      setElapsed((e) => e + 1);
      setTick((t) => {
        if (t + 1 >= current.secs) {
          setPhase((p) => {
            const next = (p + 1) % pattern.phases.length;
            if (next === 0) setCycles((c) => c + 1);
            return next;
          });
          return 0;
        }
        return t + 1;
      });
    }, 1000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [running, current.secs, pattern.phases.length]);

  // Auto-finish when reaching target
  useEffect(() => {
    if (running && elapsed >= targetSeconds) {
      finishSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed, targetSeconds, running]);

  useEffect(() => {
    setPhase(0); setTick(0);
  }, [patternIdx]);

  function start() {
    setRunning(true);
    setPhase(0);
    setTick(0);
    setCycles(0);
    setElapsed(0);
    startedAt.current = Date.now();
  }

  function finishSession() {
    setRunning(false);
    const dur = elapsed;
    persistSession(dur, cycles);
  }

  function pause() {
    setRunning(false);
    if (elapsed > 5) persistSession(elapsed, cycles);
  }

  const scale = current.label === "Inhale" ? 1 : current.label === "Exhale" ? 0.55 : phase > 0 && pattern.phases[phase - 1].label === "Inhale" ? 1 : 0.55;
  const duration = current.secs;

  const todayStreak = useMemo(() => {
    const today = new Date().toDateString();
    return history.filter((s) => new Date(s.created_at).toDateString() === today).length;
  }, [history]);

  const totalToday = useMemo(() => {
    const today = new Date().toDateString();
    return history
      .filter((s) => new Date(s.created_at).toDateString() === today)
      .reduce((sum, s) => sum + s.duration_seconds, 0);
  }, [history]);

  return (
    <div className="space-y-6">
      <header className="animate-fade-up">
        <h1 className="font-display text-4xl font-semibold">Breathe</h1>
        <p className="text-muted-foreground mt-1">Soften your shoulders. Let the breath lead.</p>
      </header>

      <GlassCard className="animate-fade-up delay-100 py-10">
        <div className="flex flex-col items-center gap-6">
          <div className="relative w-72 h-72 flex items-center justify-center">
            {/* Outer aura */}
            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-aura-glow/30 to-aura-accent/30 blur-3xl animate-pulse-glow" />
            {/* Ripple rings */}
            {running && (
              <>
                <div className="absolute inset-4 rounded-full border border-aura-primary/30 animate-pulse-glow" style={{ animationDelay: "0.5s" }} />
                <div className="absolute inset-8 rounded-full border border-aura-accent/30 animate-pulse-glow" style={{ animationDelay: "1s" }} />
              </>
            )}
            {/* Core breathing orb */}
            <div
              className="absolute inset-6 rounded-full bg-gradient-to-br from-aura-primary/60 via-aura-glow/50 to-aura-accent/60 shadow-glow"
              style={{
                transform: `scale(${running ? scale : 0.7})`,
                transition: `transform ${duration}s cubic-bezier(0.45, 0, 0.55, 1)`,
              }}
            />
            <div className="relative text-center">
              <p className="font-display text-3xl font-semibold drop-shadow-sm">
                {running ? current.label : "Ready"}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {running ? `${current.secs - tick}s` : "Press play"}
              </p>
              {running && (
                <p className="text-[11px] text-muted-foreground mt-2 tracking-wide">
                  {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")} · {cycles} cycle{cycles === 1 ? "" : "s"}
                </p>
              )}
            </div>
          </div>

          {/* Duration picker */}
          {!running && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Session:</span>
              {[1, 3, 5, 10].map((m) => (
                <button
                  key={m}
                  onClick={() => setTargetMinutes(m)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-smooth ${
                    targetMinutes === m
                      ? "bg-gradient-to-br from-aura-primary to-aura-accent text-white shadow-glow"
                      : "bg-white/50 hover:bg-white/70"
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => (running ? pause() : start())}
            className="px-8 py-3.5 rounded-full bg-gradient-to-br from-aura-primary to-aura-accent text-white font-medium shadow-glow flex items-center gap-2 hover:scale-[1.02] transition-smooth"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? "Pause" : "Begin"}
          </button>
        </div>
      </GlassCard>

      <div className="grid grid-cols-3 gap-3 animate-fade-up delay-200">
        {PATTERNS.map((p, i) => (
          <button
            key={p.name}
            onClick={() => { setPatternIdx(i); setRunning(false); }}
            className={`p-4 rounded-2xl text-left transition-smooth ${
              i === patternIdx ? "glass shadow-glow ring-1 ring-aura-primary/40" : "glass hover:shadow-soft"
            }`}
          >
            <p className="font-medium text-sm">{p.name}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{p.desc}</p>
          </button>
        ))}
      </div>

      {/* Today summary */}
      <div className="grid grid-cols-2 gap-3 animate-fade-up delay-300">
        <GlassCard className="p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Flame className="w-3.5 h-3.5 text-aura-rose" /> Today's sessions
          </div>
          <p className="font-display text-3xl font-semibold mt-1">{todayStreak}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Wind className="w-3.5 h-3.5 text-aura-primary" /> Minutes today
          </div>
          <p className="font-display text-3xl font-semibold mt-1">{Math.round(totalToday / 60)}</p>
        </GlassCard>
      </div>

      {/* History */}
      <section className="animate-fade-up delay-300">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-2xl font-semibold">Recent breath</h2>
          <Link
            to="/app/breathe/history"
            className="text-xs text-aura-primary font-medium inline-flex items-center gap-1 hover:underline"
          >
            <History className="w-3 h-3" /> Full history
          </Link>
        </div>
        {history.length === 0 ? (
          <GlassCard className="text-center text-muted-foreground py-6 text-sm">
            Your first guided session will appear here.
          </GlassCard>
        ) : (
          <div className="space-y-2">
            {history.slice(0, 8).map((s) => (
              <GlassCard key={s.id} className="p-3.5 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-aura-primary/40 to-aura-accent/40 flex items-center justify-center">
                  <Wind className="w-4 h-4 text-aura-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{s.pattern}</p>
                  <p className="text-xs text-muted-foreground">
                    {Math.floor(s.duration_seconds / 60)}:{String(s.duration_seconds % 60).padStart(2, "0")} · {s.cycles} cycles
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {new Date(s.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                </p>
              </GlassCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}