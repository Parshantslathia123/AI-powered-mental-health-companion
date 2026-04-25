import { Link, useLocation } from "@tanstack/react-router";
import { Heart, MessageCircle, Wind, BookOpen, Home, User } from "lucide-react";
import { AuraBackground } from "./AuraBackground";
import type { ReactNode } from "react";

const tabs = [
  { to: "/app", label: "Home", icon: Home },
  { to: "/app/chat", label: "Chat", icon: MessageCircle },
  { to: "/app/breathe", label: "Breathe", icon: Wind },
  { to: "/app/journal", label: "Journal", icon: BookOpen },
  { to: "/app/mood", label: "Mood", icon: Heart },
  { to: "/app/profile", label: "You", icon: User },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const loc = useLocation();
  return (
    <div className="min-h-dvh">
      <AuraBackground />
      <main key={loc.pathname} className="pb-32 pt-6 px-4 sm:px-6 max-w-3xl mx-auto animate-page-in">
        {children}
      </main>
      <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 glass rounded-full px-2 py-2 flex gap-1 shadow-float z-50">
        {tabs.map((t) => {
          const active = loc.pathname === t.to;
          const Icon = t.icon;
          return (
            <Link
              key={t.to}
              to={t.to}
              className={`flex flex-col items-center justify-center w-16 py-2 rounded-full transition-smooth ${
                active ? "bg-gradient-to-br from-aura-glow/60 to-aura-accent/60 text-foreground shadow-glow" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] mt-0.5 font-medium">{t.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}