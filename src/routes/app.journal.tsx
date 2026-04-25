import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/aurea/GlassCard";
import { toast } from "sonner";
import { Loader2, Sparkles, Trash2, Tag, Wand2, Eye, RotateCcw } from "lucide-react";
import { reflectAndTagJournal } from "@/server/ai-functions";

export const Route = createFileRoute("/app/journal")({
  component: JournalPage,
});

const TEMPLATES = [
  {
    id: "compassion",
    label: "Self-compassion",
    emoji: "🤍",
    desc: "Be tender with yourself",
    preview:
      "Aurea will validate what you wrote as deeply human, offer one kind sentence you could say to yourself, and end with a tiny invitation to be gentle today.",
  },
  {
    id: "clarity",
    label: "Clarity",
    emoji: "🔮",
    desc: "See what's really there",
    preview:
      "Aurea will mirror back the central feeling, offer a soft reframe, and end with a curious open question that invites deeper noticing.",
  },
  {
    id: "problem_solving",
    label: "Problem-solving",
    emoji: "🧩",
    desc: "One small next step",
    preview:
      "Aurea will acknowledge the difficulty, name ONE small concrete next step within your power, and let you choose if and when to take it.",
  },
  {
    id: "gratitude",
    label: "Gratitude",
    emoji: "🌿",
    desc: "Honor what's good",
    preview:
      "Aurea will honor what's hard first, then surface one moment of meaning, beauty, or care, and invite you to name one tiny thing you're grateful for today.",
  },
  {
    id: "grounding",
    label: "Grounding",
    emoji: "🪨",
    desc: "Come back to now",
    preview:
      "Aurea will acknowledge the intensity, guide you to one sensory anchor (sight, sound, or feeling), and end with a simple breath invitation.",
  },
] as const;

type TemplateId = typeof TEMPLATES[number]["id"];
const defaultPreview = (id: TemplateId) =>
  TEMPLATES.find((t) => t.id === id)?.preview ?? "";

type Entry = {
  id: string;
  title: string | null;
  content: string;
  ai_reflection: string | null;
  tags: string[] | null;
  created_at: string;
};

function JournalPage() {
  const { user, session } = useAuth();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [reflectingId, setReflectingId] = useState<string | null>(null);
  const [template, setTemplate] = useState<TemplateId>("compassion");
  const [pickerOpen, setPickerOpen] = useState<string | null>(null);
  // Editable preview text per entry (so the user can tweak the style before generating)
  const [styleText, setStyleText] = useState<string>(defaultPreview("compassion"));

  async function load() {
    const { data } = await supabase
      .from("journal_entries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30);
    setEntries((data as Entry[]) ?? []);
    setLoading(false);
  }

  useEffect(() => { if (user) load(); }, [user]);

  async function save() {
    if (!user || !content.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("journal_entries").insert({
      user_id: user.id,
      title: title || null,
      content,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Saved to your journal");
    setTitle(""); setContent("");
    load();
  }

  async function reflect(entry: Entry) {
    if (!session) return;
    setReflectingId(entry.id);
    try {
      const result = await reflectAndTagJournal({
        data: {
          content: entry.content,
          template,
          styleNote: styleText.trim() || undefined,
        },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      await supabase
        .from("journal_entries")
        .update({ ai_reflection: result.reflection, tags: result.tags })
        .eq("id", entry.id);
      load();
      setPickerOpen(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to reflect");
    } finally {
      setReflectingId(null);
    }
  }

  async function remove(id: string) {
    await supabase.from("journal_entries").delete().eq("id", id);
    load();
  }

  return (
    <div className="space-y-6">
      <header className="animate-fade-up">
        <h1 className="font-display text-4xl font-semibold">Journal</h1>
        <p className="text-muted-foreground mt-1">A page that listens. Write whatever wants out.</p>
      </header>

      <GlassCard className="animate-fade-up delay-100 space-y-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title (optional)"
          className="w-full px-4 py-3 rounded-2xl bg-white/60 border border-border focus:border-aura-primary focus:ring-2 focus:ring-aura-primary/20 outline-none font-medium"
        />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={6}
          placeholder="Today I..."
          className="w-full px-4 py-3 rounded-2xl bg-white/60 border border-border focus:border-aura-primary focus:ring-2 focus:ring-aura-primary/20 outline-none resize-none leading-relaxed"
        />
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Wand2 className="w-3.5 h-3.5 text-aura-primary" />
            <span className="text-xs font-medium text-aura-primary">Reflection style for this entry</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => { setTemplate(t.id); setStyleText(t.preview); }}
                className={`p-2 rounded-xl text-left transition-smooth ${
                  template === t.id
                    ? "bg-gradient-to-br from-aura-primary/20 to-aura-accent/20 ring-1 ring-aura-primary/40 shadow-glow"
                    : "bg-white/50 hover:bg-white/70"
                }`}
              >
                <p className="text-base leading-none">{t.emoji}</p>
                <p className="text-[11px] font-medium mt-1">{t.label}</p>
                <p className="text-[9px] text-muted-foreground leading-tight">{t.desc}</p>
              </button>
            ))}
          </div>
        </div>
        <button
          onClick={save}
          disabled={busy || !content.trim()}
          className="w-full py-3 rounded-2xl bg-gradient-to-br from-aura-primary to-aura-accent text-white font-medium shadow-glow disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Save entry
        </button>
      </GlassCard>

      <section className="space-y-3 animate-fade-up delay-200">
        <h2 className="font-display text-2xl font-semibold">Past entries</h2>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-aura-primary" /></div>
        ) : entries.length === 0 ? (
          <GlassCard className="text-center text-muted-foreground py-8">Your first entry will live here.</GlassCard>
        ) : (
          entries.map((e) => (
            <GlassCard key={e.id} className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {e.title && <h3 className="font-display text-lg font-semibold">{e.title}</h3>}
                  <p className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()}</p>
                </div>
                <button onClick={() => remove(e.id)} className="p-2 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-smooth">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm whitespace-pre-wrap leading-relaxed">{e.content}</p>
              {e.tags && e.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {e.tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-gradient-to-br from-aura-glow/30 to-aura-accent/30 text-aura-primary border border-aura-primary/20"
                    >
                      <Tag className="w-2.5 h-2.5" />
                      {t}
                    </span>
                  ))}
                </div>
              )}
              {e.ai_reflection ? (
                <div className="rounded-2xl bg-gradient-to-br from-aura-glow/20 to-aura-accent/20 p-4 border border-aura-primary/20">
                  <div className="flex items-center gap-2 mb-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-aura-primary" />
                    <span className="text-xs font-medium text-aura-primary">A gentle reflection</span>
                  </div>
                  <p className="text-sm leading-relaxed">{e.ai_reflection}</p>
                </div>
              ) : pickerOpen === e.id ? (
                <div className="space-y-2 rounded-2xl bg-white/40 p-3 border border-aura-primary/20">
                  <div className="flex items-center gap-2">
                    <Wand2 className="w-3.5 h-3.5 text-aura-primary" />
                    <span className="text-xs font-medium text-aura-primary">Choose a reflection style</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => { setTemplate(t.id); setStyleText(t.preview); }}
                        className={`p-2 rounded-xl text-left transition-smooth ${
                          template === t.id
                            ? "bg-gradient-to-br from-aura-primary/20 to-aura-accent/20 ring-1 ring-aura-primary/40 shadow-glow"
                            : "bg-white/50 hover:bg-white/70"
                        }`}
                      >
                        <p className="text-base leading-none">{t.emoji}</p>
                        <p className="text-[11px] font-medium mt-1">{t.label}</p>
                        <p className="text-[9px] text-muted-foreground leading-tight">{t.desc}</p>
                      </button>
                    ))}
                  </div>
                  <div className="pt-1">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-aura-primary">
                        <Eye className="w-3 h-3" /> Preview & edit the style Aurea will follow
                      </div>
                      <button
                        type="button"
                        onClick={() => setStyleText(defaultPreview(template))}
                        className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-aura-primary"
                      >
                        <RotateCcw className="w-2.5 h-2.5" /> Reset
                      </button>
                    </div>
                    <textarea
                      value={styleText}
                      onChange={(ev) => setStyleText(ev.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 rounded-xl bg-white/70 border border-border focus:border-aura-primary focus:ring-2 focus:ring-aura-primary/20 outline-none text-[11px] leading-relaxed resize-none"
                    />
                    <p className="text-[10px] text-muted-foreground mt-1">
                      You're previewing how Aurea will approach this reflection. Tweak the wording above to nudge the tone before generating.
                    </p>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => reflect(e)}
                      disabled={reflectingId === e.id}
                      className="flex-1 py-2 rounded-xl bg-gradient-to-br from-aura-primary to-aura-accent text-white text-xs font-medium shadow-glow disabled:opacity-60 flex items-center justify-center gap-1.5"
                    >
                      {reflectingId === e.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                      Reflect
                    </button>
                    <button
                      onClick={() => setPickerOpen(null)}
                      className="px-3 py-2 rounded-xl bg-white/50 hover:bg-white/70 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => { setPickerOpen(e.id); setStyleText(defaultPreview(template)); }}
                  className="inline-flex items-center gap-2 text-sm text-aura-primary font-medium hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Ask Aurea for a reflection
                </button>
              )}
            </GlassCard>
          ))
        )}
      </section>
    </div>
  );
}