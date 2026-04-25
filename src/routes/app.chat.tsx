import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/aurea/GlassCard";
import { Loader2, Send, Sparkles, Trash2, ShieldAlert, X, Phone, Info } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/chat")({
  component: ChatPage,
});

type Msg = { id?: string; role: "user" | "assistant"; content: string };
type Safety = { limit_self_harm: boolean; limit_substances: boolean; limit_eating: boolean };
const DEFAULT_SAFETY: Safety = { limit_self_harm: false, limit_substances: false, limit_eating: false };

function ChatPage() {
  const { user, session } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [loading, setLoading] = useState(true);
  const [safety, setSafety] = useState<Safety>(DEFAULT_SAFETY);
  const [showCrisis, setShowCrisis] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: msgs }, { data: profile }] = await Promise.all([
        supabase
          .from("chat_messages")
          .select("id, role, content")
          .order("created_at", { ascending: true })
          .limit(100),
        supabase
          .from("profiles")
          .select("chat_preferences")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);
      setMessages(((msgs as Msg[]) ?? []));
      const cp = (profile?.chat_preferences ?? {}) as Partial<Safety>;
      setSafety({ ...DEFAULT_SAFETY, ...cp });
      // Hide disclaimer if user has prior messages
      if (msgs && msgs.length > 0) setShowDisclaimer(false);
      setLoading(false);
    })();
  }, [user]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);

  async function send() {
    if (!input.trim() || !user || !session || streaming) return;
    const userText = input.trim();
    setInput("");
    const newUserMsg: Msg = { role: "user", content: userText };
    setMessages((m) => [...m, newUserMsg]);
    setStreaming(true);

    // Persist user message
    void supabase.from("chat_messages").insert({ user_id: user.id, role: "user", content: userText });

    let assistantSoFar = "";
    const upsertAssistant = (chunk: string) => {
      assistantSoFar += chunk;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant") {
          return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: assistantSoFar } : m));
        }
        return [...prev, { role: "assistant", content: assistantSoFar }];
      });
    };

    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/aurea-chat`;
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
        },
        body: JSON.stringify({
          messages: [...messages, newUserMsg].map((m) => ({ role: m.role, content: m.content })),
        safety,
        }),
      });

      if (resp.status === 429) { toast.error("Rate limit reached. Please pause a moment."); throw new Error("rate"); }
      if (resp.status === 402) { toast.error("AI credits exhausted. Add funds to your Lovable workspace."); throw new Error("credits"); }
      if (!resp.ok || !resp.body) throw new Error("Failed to chat");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let done = false;
      while (!done) {
        const { done: d, value } = await reader.read();
        if (d) break;
        textBuffer += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, idx);
          textBuffer = textBuffer.slice(idx + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;
          const json = line.slice(6).trim();
          if (json === "[DONE]") { done = true; break; }
          try {
            const parsed = JSON.parse(json);
            const c = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (c) upsertAssistant(c);
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }

      // Persist assistant
      if (assistantSoFar) {
        void supabase.from("chat_messages").insert({ user_id: user.id, role: "assistant", content: assistantSoFar });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setStreaming(false);
    }
  }

  async function clearChat() {
    if (!user) return;
    await supabase.from("chat_messages").delete().eq("user_id", user.id);
    setMessages([]);
    toast.success("Conversation cleared");
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-9rem)]">
      <header className="flex items-center justify-between mb-3 animate-fade-up">
        <div className="flex items-center gap-3">
          <div className="relative w-11 h-11">
            <span className="absolute inset-0 rounded-full bg-aura-glow/40 animate-pulse-glow" />
            <span className="absolute inset-1.5 rounded-full bg-gradient-to-br from-aura-primary to-aura-accent shadow-glow flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </span>
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold leading-tight">Aurea</h1>
            <p className="text-xs text-muted-foreground">Always here, always kind</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCrisis(true)}
            className="px-3 py-2 rounded-full glass hover:shadow-glow transition-smooth flex items-center gap-1.5 text-xs font-medium text-aura-rose"
            aria-label="Crisis resources"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Crisis help</span>
          </button>
          {messages.length > 0 && (
            <button onClick={clearChat} className="p-2.5 rounded-full glass hover:shadow-glow transition-smooth" aria-label="Clear">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {showDisclaimer && (
        <div className="mb-3 rounded-2xl glass border border-aura-primary/20 p-3 flex items-start gap-3 animate-fade-in">
          <Info className="w-4 h-4 text-aura-primary mt-0.5 shrink-0" />
          <div className="flex-1 text-xs text-muted-foreground leading-relaxed">
            Aurea is a supportive companion, not a therapist or a substitute for professional care. In an emergency, please use{" "}
            <button onClick={() => setShowCrisis(true)} className="text-aura-rose font-medium hover:underline">
              crisis resources
            </button>
            . You can adjust topics in your{" "}
            <Link to="/app/profile" className="text-aura-primary font-medium hover:underline">profile</Link>.
          </div>
          <button
            onClick={() => setShowDisclaimer(false)}
            className="p-1 rounded-full hover:bg-white/40 transition-smooth"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
        </div>
      )}

      {showCrisis && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-foreground/30 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowCrisis(false)}
        >
          <div
            className="glass rounded-3xl p-6 w-full max-w-md space-y-4 shadow-float animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-aura-rose" />
                  <h2 className="font-display text-2xl font-semibold">You're not alone</h2>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  If you're in danger or considering harm, please reach a real person now.
                </p>
              </div>
              <button
                onClick={() => setShowCrisis(false)}
                className="p-1.5 rounded-full hover:bg-white/40"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              <a
                href="tel:988"
                className="flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-br from-aura-rose/20 to-aura-accent/20 hover:shadow-glow transition-smooth border border-aura-rose/30"
              >
                <Phone className="w-5 h-5 text-aura-rose" />
                <div>
                  <p className="font-medium">988 Lifeline (US)</p>
                  <p className="text-xs text-muted-foreground">Call or text — free, 24/7</p>
                </div>
              </a>
              <a
                href="sms:741741?body=HOME"
                className="flex items-center gap-3 p-4 rounded-2xl bg-white/50 hover:bg-white/70 transition-smooth"
              >
                <Phone className="w-5 h-5 text-aura-primary" />
                <div>
                  <p className="font-medium">Crisis Text Line</p>
                  <p className="text-xs text-muted-foreground">Text HOME to 741741 (US/CA/UK/IE)</p>
                </div>
              </a>
              <a
                href="https://findahelpline.com"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 p-4 rounded-2xl bg-white/50 hover:bg-white/70 transition-smooth"
              >
                <Phone className="w-5 h-5 text-aura-accent" />
                <div>
                  <p className="font-medium">Find a helpline (worldwide)</p>
                  <p className="text-xs text-muted-foreground">findahelpline.com</p>
                </div>
              </a>
            </div>
            <p className="text-[11px] text-muted-foreground text-center">
              You deserve real support. Aurea will be here when you're ready.
            </p>
          </div>
        </div>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 pr-1 pb-2">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-aura-primary" /></div>
        ) : messages.length === 0 ? (
          <GlassCard className="text-center py-10 animate-fade-up">
            <p className="font-display text-xl mb-2">Hello, I'm Aurea ✨</p>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto">
              Tell me how you're really doing. There's no rush, and nothing is too small.
            </p>
          </GlassCard>
        ) : (
          messages.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"} animate-fade-up`}
            >
              <div
                className={`max-w-[85%] px-4 py-3 rounded-3xl text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-gradient-to-br from-aura-primary to-aura-accent text-white rounded-tr-md shadow-glow"
                    : "glass rounded-tl-md"
                }`}
              >
                {m.content}
                {streaming && i === messages.length - 1 && m.role === "assistant" && (
                  <span className="inline-block w-2 h-4 bg-aura-primary/60 ml-1 align-middle animate-pulse-glow" />
                )}
              </div>
            </div>
          ))
        )}
        {streaming && messages[messages.length - 1]?.role === "user" && (
          <div className="flex justify-start animate-fade-in">
            <div className="glass rounded-3xl rounded-tl-md px-4 py-3 flex gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-aura-primary animate-pulse-glow" />
              <span className="w-1.5 h-1.5 rounded-full bg-aura-primary animate-pulse-glow" style={{ animationDelay: "0.15s" }} />
              <span className="w-1.5 h-1.5 rounded-full bg-aura-primary animate-pulse-glow" style={{ animationDelay: "0.3s" }} />
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 glass rounded-full p-1.5 flex items-center gap-2 shadow-soft">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder="Share what's on your mind..."
          disabled={streaming}
          className="flex-1 bg-transparent outline-none px-4 py-2 text-sm"
        />
        <button
          onClick={send}
          disabled={!input.trim() || streaming}
          className="w-10 h-10 rounded-full bg-gradient-to-br from-aura-primary to-aura-accent text-white flex items-center justify-center shadow-glow disabled:opacity-50 hover:scale-105 transition-smooth"
        >
          {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}