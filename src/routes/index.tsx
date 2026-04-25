import { createFileRoute, Link } from "@tanstack/react-router";
import { AuraBackground } from "@/components/aurea/AuraBackground";
import { GlassCard } from "@/components/aurea/GlassCard";
import { Sparkles, MessageCircle, Wind, BookOpen, Heart, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
    <div className="min-h-dvh relative">
      <AuraBackground />

      <header className="px-6 sm:px-10 pt-8 flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-aura-glow to-aura-accent shadow-glow flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="font-display text-xl font-semibold tracking-tight">Aurea</span>
        </div>
        <Link
          to="/auth"
          className="px-5 py-2 rounded-full glass text-sm font-medium hover:shadow-glow transition-smooth"
        >
          Sign in
        </Link>
      </header>

      <section className="px-6 sm:px-10 pt-16 sm:pt-24 pb-12 max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-8 animate-fade-up">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 glass rounded-full text-xs font-medium text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-aura-sage animate-pulse-glow" />
            Your luminous companion for inner calm
          </div>
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-semibold leading-[1.05] tracking-tight">
            A gentler way to <span className="text-gradient">feel like yourself</span> again.
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl leading-relaxed">
            Aurea is an AI-powered mental health companion. Chat openly, breathe with intention,
            track your moods, and write what your heart needs to say — all in a quiet, private space.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link
              to="/auth"
              className="group inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-br from-aura-primary to-aura-accent text-white font-medium shadow-glow hover:scale-[1.02] transition-smooth"
            >
              Begin your journey
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full glass font-medium hover:shadow-float transition-smooth"
            >
              I already have an account
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-12 gap-4 animate-fade-up delay-200">
          <GlassCard className="col-span-7 row-span-2">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-aura-glow/40 flex items-center justify-center">
                <MessageCircle className="w-5 h-5 text-aura-primary" />
              </div>
              <span className="font-medium">AI Companion</span>
            </div>
            <div className="space-y-3 text-sm">
              <div className="rounded-2xl rounded-tl-sm bg-white/60 p-3 max-w-[85%]">
                I've been overwhelmed lately.
              </div>
              <div className="rounded-2xl rounded-tr-sm bg-gradient-to-br from-aura-primary/15 to-aura-accent/15 p-3 max-w-[90%] ml-auto">
                That sounds heavy. Would you like to talk about what's been weighing on you most?
              </div>
              <div className="flex gap-1 items-center pt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-aura-primary animate-pulse-glow" />
                <span className="w-1.5 h-1.5 rounded-full bg-aura-primary animate-pulse-glow" style={{ animationDelay: "0.15s" }} />
                <span className="w-1.5 h-1.5 rounded-full bg-aura-primary animate-pulse-glow" style={{ animationDelay: "0.3s" }} />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="col-span-5">
            <div className="flex items-center gap-2 mb-3">
              <Heart className="w-4 h-4 text-aura-rose" />
              <span className="text-sm font-medium">Mood</span>
            </div>
            <div className="flex gap-2">
              {["😊","😌","😔","😣","😴"].map((e,i) => (
                <span key={i} className="w-9 h-9 rounded-full glass flex items-center justify-center text-lg">{e}</span>
              ))}
            </div>
          </GlassCard>

          <GlassCard className="col-span-5">
            <div className="flex items-center gap-2 mb-2">
              <Wind className="w-4 h-4 text-aura-primary" />
              <span className="text-sm font-medium">Breathe</span>
            </div>
            <div className="flex justify-center pt-1">
              <div className="relative w-14 h-14">
                <span className="absolute inset-0 rounded-full bg-aura-primary/30 animate-pulse-glow" />
                <span className="absolute inset-2 rounded-full bg-aura-primary/50" />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="col-span-12">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-aura-sage/40 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-aura-primary" />
              </div>
              <div>
                <div className="text-sm font-medium">Today's reflection</div>
                <div className="text-xs text-muted-foreground">A small win, a soft thought, a private page.</div>
              </div>
            </div>
          </GlassCard>
        </div>
      </section>

      <footer className="text-center py-10 text-xs text-muted-foreground">
        Aurea is not a substitute for professional care. If you're in crisis, please reach a local helpline.
      </footer>
    </div>
  );
}
