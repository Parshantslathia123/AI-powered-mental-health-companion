import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/aurea/GlassCard";
import { AuraBackground } from "@/components/aurea/AuraBackground";
import { toast } from "sonner";
import { ArrowRight, ArrowLeft, Loader2, Sparkles, Check } from "lucide-react";

export const Route = createFileRoute("/app/onboarding")({
  component: OnboardingPage,
  head: () => ({
    meta: [{ title: "Welcome to Aurea" }],
  }),
});

const GOALS = [
  { id: "calm", label: "Find calm", emoji: "🌊" },
  { id: "sleep", label: "Sleep better", emoji: "🌙" },
  { id: "anxiety", label: "Manage anxiety", emoji: "🌿" },
  { id: "mood", label: "Lift my mood", emoji: "☀️" },
  { id: "focus", label: "Sharpen focus", emoji: "✨" },
  { id: "self", label: "Understand myself", emoji: "🪞" },
  { id: "habits", label: "Build kind habits", emoji: "🌱" },
  { id: "grief", label: "Process big feelings", emoji: "🕊️" },
] as const;

const MOOD_HISTORY = [
  { id: "great", label: "Mostly great", desc: "Feeling steady and well" },
  { id: "okay", label: "Up and down", desc: "Some good days, some hard ones" },
  { id: "low", label: "Often low", desc: "Things have been heavy lately" },
  { id: "stuck", label: "Numb or stuck", desc: "Hard to feel much at all" },
] as const;

const SUPPORT_STYLES = [
  { id: "listener", label: "Just listen", desc: "Hold space, no advice unless I ask" },
  { id: "gentle", label: "Gentle nudges", desc: "Soft suggestions and reframes" },
  { id: "coach", label: "Coach me", desc: "Practical steps and accountability" },
  { id: "playful", label: "Keep it light", desc: "A warm, playful presence" },
] as const;

function OnboardingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [goals, setGoals] = useState<string[]>([]);
  const [moodHistory, setMoodHistory] = useState<string>("");
  const [supportStyle, setSupportStyle] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const totalSteps = 4;

  function toggleGoal(id: string) {
    setGoals((g) => (g.includes(id) ? g.filter((x) => x !== id) : [...g, id]));
  }

  async function finish() {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        onboarded: true,
        goals,
        mood_history: moodHistory,
        support_style: supportStyle,
      })
      .eq("user_id", user.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("You're all set ✨");
    navigate({ to: "/app" });
  }

  const canNext =
    (step === 0) ||
    (step === 1 && goals.length > 0) ||
    (step === 2 && moodHistory) ||
    (step === 3 && supportStyle);

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-10">
      <AuraBackground />
      <div className="w-full max-w-xl animate-scale-in">
        {/* Progress */}
        <div className="flex items-center gap-2 mb-6 px-1">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-smooth ${
                i <= step
                  ? "bg-gradient-to-r from-aura-primary to-aura-accent shadow-glow"
                  : "bg-white/40"
              }`}
            />
          ))}
        </div>

        <GlassCard className="p-8 space-y-6">
          {step === 0 && (
            <div className="space-y-5 animate-fade-up text-center">
              <div className="mx-auto w-16 h-16 relative">
                <span className="absolute inset-0 rounded-full bg-aura-glow/40 animate-pulse-glow" />
                <span className="absolute inset-2 rounded-full bg-gradient-to-br from-aura-primary to-aura-accent shadow-glow flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-white" />
                </span>
              </div>
              <h1 className="font-display text-3xl font-semibold">
                Welcome to <span className="text-gradient">Aurea</span>
              </h1>
              <p className="text-muted-foreground leading-relaxed">
                I'd love to learn a little about you so I can show up the way you need.
                Just a few soft questions — nothing is locked in, you can change anything later.
              </p>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4 animate-fade-up">
              <div>
                <h2 className="font-display text-2xl font-semibold">What brought you here?</h2>
                <p className="text-sm text-muted-foreground mt-1">Pick anything that resonates.</p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {GOALS.map((g) => {
                  const active = goals.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      onClick={() => toggleGoal(g.id)}
                      className={`p-3.5 rounded-2xl text-left flex items-center gap-3 transition-smooth ${
                        active
                          ? "bg-gradient-to-br from-aura-glow/50 to-aura-accent/40 shadow-glow ring-1 ring-aura-primary/40"
                          : "bg-white/50 hover:bg-white/70"
                      }`}
                    >
                      <span className="text-xl">{g.emoji}</span>
                      <span className="text-sm font-medium flex-1">{g.label}</span>
                      {active && <Check className="w-4 h-4 text-aura-primary" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 animate-fade-up">
              <div>
                <h2 className="font-display text-2xl font-semibold">How have you been?</h2>
                <p className="text-sm text-muted-foreground mt-1">A rough sense of the last few weeks.</p>
              </div>
              <div className="space-y-2.5">
                {MOOD_HISTORY.map((m) => {
                  const active = moodHistory === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setMoodHistory(m.id)}
                      className={`w-full p-4 rounded-2xl text-left transition-smooth ${
                        active
                          ? "bg-gradient-to-br from-aura-glow/50 to-aura-accent/40 shadow-glow ring-1 ring-aura-primary/40"
                          : "bg-white/50 hover:bg-white/70"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{m.label}</span>
                        {active && <Check className="w-4 h-4 text-aura-primary" />}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{m.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 animate-fade-up">
              <div>
                <h2 className="font-display text-2xl font-semibold">How can I support you?</h2>
                <p className="text-sm text-muted-foreground mt-1">I'll match your style.</p>
              </div>
              <div className="space-y-2.5">
                {SUPPORT_STYLES.map((s) => {
                  const active = supportStyle === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => setSupportStyle(s.id)}
                      className={`w-full p-4 rounded-2xl text-left transition-smooth ${
                        active
                          ? "bg-gradient-to-br from-aura-glow/50 to-aura-accent/40 shadow-glow ring-1 ring-aura-primary/40"
                          : "bg-white/50 hover:bg-white/70"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{s.label}</span>
                        {active && <Check className="w-4 h-4 text-aura-primary" />}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{s.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Nav */}
          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground disabled:opacity-30 transition-smooth"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            {step < totalSteps - 1 ? (
              <button
                onClick={() => setStep((s) => s + 1)}
                disabled={!canNext}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-br from-aura-primary to-aura-accent text-white font-medium shadow-glow disabled:opacity-50 transition-smooth"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={finish}
                disabled={!canNext || busy}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-br from-aura-primary to-aura-accent text-white font-medium shadow-glow disabled:opacity-50 transition-smooth"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Enter Aurea
              </button>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}