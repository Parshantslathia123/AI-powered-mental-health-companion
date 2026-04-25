const PARTICLES = Array.from({ length: 22 }, (_, i) => {
  // Deterministic pseudo-random so SSR and client match
  const seed = i * 97;
  const left = (seed * 13) % 100;
  const top = (seed * 29) % 100;
  const size = 2 + ((seed * 7) % 5);
  const delay = ((seed * 11) % 90) / 10;
  const duration = 12 + ((seed * 17) % 14);
  return { left, top, size, delay, duration, i };
});

export function AuraBackground() {
  return (
    <div className="fixed inset-0 -z-10 aura-bg overflow-hidden pointer-events-none">
      {/* Floating glow orbs */}
      <div className="absolute -top-32 -left-20 w-[480px] h-[480px] rounded-full blur-3xl bg-aura-glow/40 animate-float-slow" />
      <div className="absolute top-1/3 -right-32 w-[420px] h-[420px] rounded-full blur-3xl bg-aura-accent/35 animate-float-slow" style={{ animationDelay: "2s" }} />
      <div className="absolute -bottom-40 left-1/3 w-[520px] h-[520px] rounded-full blur-3xl bg-aura-sage/30 animate-float-slow" style={{ animationDelay: "4s" }} />
      <div className="absolute top-1/2 left-1/2 w-[300px] h-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl bg-aura-rose/20 animate-pulse-glow" />

      {/* Subtle particle field */}
      <div className="absolute inset-0">
        {PARTICLES.map((p) => (
          <span
            key={p.i}
            className="absolute rounded-full bg-white/70 animate-particle"
            style={{
              left: `${p.left}%`,
              top: `${p.top}%`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              boxShadow: "0 0 8px 2px oklch(0.85 0.12 200 / 0.6)",
            }}
          />
        ))}
      </div>
    </div>
  );
}