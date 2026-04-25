import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import { GlassCard } from "@/components/aurea/GlassCard";
import { toast } from "sonner";
import { Loader2, Trash2, ChevronLeft, ChevronRight, BarChart3, TrendingUp, TrendingDown } from "lucide-react";
import { entryScore } from "./app.analytics";

export const Route = createFileRoute("/app/mood")({
  component: MoodPage,
});

const MOODS = [
  { e: "😊", label: "Happy", color: "from-yellow-200 to-amber-200", score: 5, glow: "oklch(0.88 0.15 95)" },
  { e: "😌", label: "Calm", color: "from-aura-sage/60 to-aura-glow/60", score: 4, glow: "oklch(0.85 0.12 165)" },
  { e: "🥰", label: "Loved", color: "from-pink-200 to-rose-200", score: 5, glow: "oklch(0.85 0.12 15)" },
  { e: "😔", label: "Sad", color: "from-aura-primary/40 to-aura-accent/40", score: 2, glow: "oklch(0.7 0.1 240)" },
  { e: "😣", label: "Stressed", color: "from-orange-200 to-red-200", score: 2, glow: "oklch(0.75 0.18 35)" },
  { e: "😴", label: "Tired", color: "from-indigo-200 to-purple-200", score: 3, glow: "oklch(0.75 0.1 280)" },
  { e: "😡", label: "Angry", color: "from-red-300 to-rose-300", score: 1, glow: "oklch(0.7 0.2 25)" },
  { e: "😶", label: "Numb", color: "from-slate-200 to-slate-300", score: 3, glow: "oklch(0.78 0.02 240)" },
] as const;

type Entry = { id: string; mood: string; intensity: number; note: string | null; created_at: string };

function MoodPage() {
  const { user } = useAuth();
  const [selected, setSelected] = useState<string | null>(null);
  const [intensity, setIntensity] = useState(3);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthOffset, setMonthOffset] = useState(0);

  async function load() {
    if (!user) return;
    const { data } = await supabase
      .from("mood_entries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    setEntries((data as Entry[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function save() {
    if (!user || !selected) return;
    setBusy(true);
    const { error } = await supabase.from("mood_entries").insert({
      user_id: user.id,
      mood: selected,
      intensity,
      note: note || null,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Mood saved 🌿");
    setSelected(null);
    setNote("");
    setIntensity(3);
    load();
  }

  async function remove(id: string) {
    await supabase.from("mood_entries").delete().eq("id", id);
    load();
  }

  // ---- Calendar + trends ----
  const today = new Date();
  const viewMonth = useMemo(() => {
    const d = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    return d;
  }, [monthOffset, today]);

  const monthLabel = viewMonth.toLocaleString(undefined, { month: "long", year: "numeric" });
  const daysInMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate();
  const firstWeekday = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1).getDay();

  const byDay = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const e of entries) {
      const d = new Date(e.created_at);
      if (d.getFullYear() === viewMonth.getFullYear() && d.getMonth() === viewMonth.getMonth()) {
        const key = String(d.getDate());
        const arr = map.get(key) ?? [];
        arr.push(e);
        map.set(key, arr);
      }
    }
    return map;
  }, [entries, viewMonth]);

  // Trend: last 14 days average score
  const trend = useMemo(() => {
    const days: { date: Date; score: number | null }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const dayEntries = entries.filter((e) => {
        const ed = new Date(e.created_at);
        return ed.toDateString() === d.toDateString();
      });
      if (dayEntries.length === 0) {
        days.push({ date: d, score: null });
      } else {
        // Match analytics: clamp 0.5–5 so visualizations align across screens.
        const avg =
          dayEntries.reduce((sum, e) => sum + entryScore(e.mood, e.intensity), 0) /
          dayEntries.length;
        days.push({ date: d, score: avg });
      }
    }
    return days;
  }, [entries]);

  // Last 7 days — calendar grid with trend highlights
  const week = useMemo(() => {
    const days: { date: Date; entries: Entry[]; score: number | null }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const dayEntries = entries.filter(
        (e) => new Date(e.created_at).toDateString() === d.toDateString(),
      );
      let score: number | null = null;
      if (dayEntries.length > 0) {
        score =
          dayEntries.reduce((sum, e) => sum + entryScore(e.mood, e.intensity), 0) /
          dayEntries.length;
      }
      days.push({ date: d, entries: dayEntries, score });
    }
    // Compute biggest up/down deltas day-over-day
    let upIdx = -1, downIdx = -1, upDelta = 0, downDelta = 0;
    for (let i = 1; i < days.length; i++) {
      const cur = days[i].score;
      const prev = days[i - 1].score;
      if (cur == null || prev == null) continue;
      const d = cur - prev;
      if (d > upDelta) { upDelta = d; upIdx = i; }
      if (d < downDelta) { downDelta = d; downIdx = i; }
    }
    return { days, upIdx, downIdx, upDelta, downDelta };
  }, [entries]);

  return (
    <div className="space-y-6">
      <header className="animate-fade-up">
        <h1 className="font-display text-4xl font-semibold">How do you feel?</h1>
        <p className="text-muted-foreground mt-1">There's no wrong answer.</p>
      </header>

      <GlassCard className="animate-fade-up delay-100">
        <div className="grid grid-cols-4 gap-3">
          {MOODS.map((m) => {
            const active = selected === m.label;
            return (
              <button
                key={m.label}
                onClick={() => setSelected(m.label)}
                className={`aspect-square rounded-2xl flex flex-col items-center justify-center transition-smooth ${
                  active
                    ? `bg-gradient-to-br ${m.color} shadow-glow scale-105`
                    : "bg-white/40 hover:bg-white/60"
                }`}
              >
                <span className="text-3xl">{m.e}</span>
                <span className="text-[11px] font-medium mt-1">{m.label}</span>
              </button>
            );
          })}
        </div>

        {selected && (
          <div className="mt-6 space-y-4 animate-fade-up">
            <div>
              <label className="text-sm text-muted-foreground mb-2 block">Intensity: {intensity}</label>
              <input
                type="range"
                min={1}
                max={5}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="w-full accent-aura-primary"
              />
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What's on your mind? (optional)"
              rows={3}
              className="w-full px-4 py-3 rounded-2xl bg-white/60 border border-border focus:border-aura-primary focus:ring-2 focus:ring-aura-primary/20 outline-none resize-none"
            />
            <button
              onClick={save}
              disabled={busy}
              className="w-full py-3 rounded-2xl bg-gradient-to-br from-aura-primary to-aura-accent text-white font-medium shadow-glow disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Save mood
            </button>
          </div>
        )}
      </GlassCard>

      {/* Trend visualization */}
      <GlassCard className="animate-fade-up delay-150">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-semibold">14-day glow</h2>
          <Link
            to="/app/analytics"
            className="text-xs text-aura-primary font-medium inline-flex items-center gap-1 hover:underline"
          >
            <BarChart3 className="w-3 h-3" /> Analytics
          </Link>
        </div>
        <div className="flex items-end gap-1.5 h-32">
          {trend.map((d, i) => {
            // Match analytics: scores are 0.5–5, normalize on /5.
            const height = d.score == null ? 6 : 14 + (d.score / 5) * 100;
            const opacity = d.score == null ? 0.25 : 0.6 + (d.score / 5) * 0.4;
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full rounded-full bg-gradient-to-t from-aura-primary to-aura-glow shadow-glow transition-smooth"
                  style={{
                    height: `${height}px`,
                    opacity,
                    boxShadow: d.score
                      ? `0 0 16px 2px oklch(0.85 0.12 200 / ${opacity * 0.6})`
                      : "none",
                  }}
                  title={d.score ? `${d.date.toLocaleDateString()}: ${d.score.toFixed(1)} / 5` : d.date.toLocaleDateString()}
                />
                <span className="text-[9px] text-muted-foreground">
                  {d.date.getDate()}
                </span>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Last 7 days calendar with trend highlights */}
      <GlassCard className="animate-fade-up delay-150">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-display text-xl font-semibold">This week</h2>
            <p className="text-xs text-muted-foreground">Tap a day to revisit. Glow marks your strongest shifts.</p>
          </div>
          <div className="flex flex-col items-end gap-0.5 text-[10px]">
            {week.upIdx >= 0 && (
              <span className="inline-flex items-center gap-1 text-aura-sage">
                <TrendingUp className="w-3 h-3" /> +{week.upDelta.toFixed(1)} {week.days[week.upIdx].date.toLocaleDateString(undefined, { weekday: "short" })}
              </span>
            )}
            {week.downIdx >= 0 && (
              <span className="inline-flex items-center gap-1 text-aura-rose">
                <TrendingDown className="w-3 h-3" /> {week.downDelta.toFixed(1)} {week.days[week.downIdx].date.toLocaleDateString(undefined, { weekday: "short" })}
              </span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {week.days.map((d, i) => {
            const top = d.entries[0];
            const mood = top ? MOODS.find((x) => x.label === top.mood) : null;
            const isUp = i === week.upIdx;
            const isDown = i === week.downIdx;
            const ring = isUp
              ? "ring-2 ring-aura-sage/70 shadow-[0_0_20px_2px_oklch(0.85_0.12_165/0.5)]"
              : isDown
                ? "ring-2 ring-aura-rose/60 shadow-[0_0_18px_2px_oklch(0.78_0.12_15/0.45)]"
                : "";
            return (
              <button
                key={i}
                onClick={() => {
                  if (d.entries.length === 0) {
                    toast("No entries yet for this day", { description: "Add a check-in above ✨" });
                    return;
                  }
                  // Smooth scroll to first entry of that day
                  const el = document.getElementById(`mood-${d.entries[0].id}`);
                  el?.scrollIntoView({ behavior: "smooth", block: "center" });
                  el?.classList.add("animate-pulse-glow");
                  setTimeout(() => el?.classList.remove("animate-pulse-glow"), 2000);
                }}
                className={`aspect-square rounded-2xl flex flex-col items-center justify-center transition-smooth relative ${
                  mood ? "bg-white/60" : "bg-white/25 hover:bg-white/40"
                } ${ring}`}
                style={mood && !ring ? { boxShadow: `0 0 14px 1px ${mood.glow}45` } : undefined}
                title={mood ? `${mood.label} · ${d.entries.length} entr${d.entries.length === 1 ? "y" : "ies"}` : "No entries"}
              >
                <span className="text-[9px] font-medium text-muted-foreground">
                  {d.date.toLocaleDateString(undefined, { weekday: "narrow" })}
                </span>
                {mood ? (
                  <span className="text-2xl leading-none">{mood.e}</span>
                ) : (
                  <span className="text-muted-foreground/40 text-base">·</span>
                )}
                <span className="text-[9px] text-muted-foreground">{d.date.getDate()}</span>
                {d.entries.length > 1 && (
                  <span className="absolute top-1 right-1 text-[8px] font-semibold bg-aura-primary/15 text-aura-primary rounded-full px-1.5">
                    {d.entries.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* Calendar */}
      <GlassCard className="animate-fade-up delay-200">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={() => setMonthOffset((m) => m - 1)}
            className="p-1.5 rounded-full hover:bg-white/40 transition-smooth"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h2 className="font-display text-lg font-semibold">{monthLabel}</h2>
          <button
            onClick={() => setMonthOffset((m) => Math.min(0, m + 1))}
            disabled={monthOffset >= 0}
            className="p-1.5 rounded-full hover:bg-white/40 transition-smooth disabled:opacity-30"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {["S","M","T","W","T","F","S"].map((d, i) => (
            <div key={i} className="text-[10px] font-medium text-muted-foreground py-1">{d}</div>
          ))}
          {Array.from({ length: firstWeekday }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dayEntries = byDay.get(String(day)) ?? [];
            const top = dayEntries[0];
            const mood = top ? MOODS.find((x) => x.label === top.mood) : null;
            const isToday =
              today.getDate() === day &&
              today.getMonth() === viewMonth.getMonth() &&
              today.getFullYear() === viewMonth.getFullYear();
            return (
              <div
                key={day}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center text-xs relative transition-smooth ${
                  mood ? "bg-white/60 shadow-soft" : "bg-white/20"
                } ${isToday ? "ring-2 ring-aura-primary/60" : ""}`}
                style={mood ? { boxShadow: `0 0 12px 0px ${mood.glow}40` } : undefined}
                title={mood ? `${mood.label}` : ""}
              >
                {mood ? (
                  <span className="text-lg leading-none">{mood.e}</span>
                ) : (
                  <span className="text-muted-foreground/60 text-[10px]">{day}</span>
                )}
                {mood && <span className="text-[8px] text-muted-foreground absolute bottom-0.5">{day}</span>}
              </div>
            );
          })}
        </div>
      </GlassCard>

      <section className="animate-fade-up delay-200">
        <h2 className="font-display text-2xl font-semibold mb-3">Recent</h2>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-aura-primary" /></div>
        ) : entries.length === 0 ? (
          <GlassCard className="text-center text-muted-foreground py-8">No entries yet. Your story starts now.</GlassCard>
        ) : (
          <div className="space-y-2">
            {entries.slice(0, 10).map((e) => {
              const m = MOODS.find((x) => x.label === e.mood);
              return (
                <GlassCard key={e.id} id={`mood-${e.id}`} className="p-4 flex items-center gap-4">
                  <span className="text-2xl">{m?.e ?? "🌿"}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{e.mood}</span>
                      <span className="text-xs text-muted-foreground">· intensity {e.intensity}</span>
                    </div>
                    {e.note && <p className="text-sm text-muted-foreground truncate">{e.note}</p>}
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(e.created_at).toLocaleString()}
                    </p>
                  </div>
                  <button onClick={() => remove(e.id)} className="p-2 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-smooth">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </GlassCard>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}