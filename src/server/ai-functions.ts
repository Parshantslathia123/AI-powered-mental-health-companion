import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const BASE_REFLECT = `You are Aurea, a warm, gentle, emotionally attuned mental health companion.
You will be given a journal entry. Respond with ONE short paragraph (3-5 sentences).
Use plain, kind language. No clinical jargon, no lists, no markdown.`;

const TEMPLATES: Record<string, string> = {
  compassion: `Lens: SELF-COMPASSION. Validate the writer's feelings as deeply human. Offer a sentence of self-kindness they could say to themselves. End with one tiny invitation to be gentle with themselves today.`,
  clarity: `Lens: CLARITY. Reflect back the central feeling or theme you hear in their entry, simply and accurately. Offer one soft reframe that gives perspective. End with a curious, open question that invites deeper noticing.`,
  problem_solving: `Lens: PROBLEM-SOLVING. Acknowledge the difficulty briefly. Identify ONE small, concrete next step that's within their power. End by inviting them to choose if and when to take it — never push.`,
  gratitude: `Lens: GRATITUDE. Honor what's hard first. Then gently surface one thing in the entry that hints at meaning, beauty, or care. End by inviting them to name one tiny thing they're grateful for today.`,
  grounding: `Lens: GROUNDING. Acknowledge the intensity of what they wrote. Guide them with one sensory anchor (something they can see, hear, or feel right now). End with a simple breath invitation.`,
};

function buildReflectPrompt(template?: string) {
  const t = template && TEMPLATES[template] ? TEMPLATES[template] : "";
  return `${BASE_REFLECT}\n\n${t}`;
}

const SYSTEM_REFLECT = BASE_REFLECT;

export const reflectOnJournal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { content: string }) => {
    if (!input?.content || typeof input.content !== "string") {
      throw new Error("content required");
    }
    if (input.content.length > 8000) {
      throw new Error("Entry is too long");
    }
    return input;
  })
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_REFLECT },
          { role: "user", content: data.content },
        ],
      }),
    });

    if (resp.status === 429) throw new Error("Rate limit reached, try again shortly");
    if (resp.status === 402) throw new Error("AI credits exhausted");
    if (!resp.ok) {
      const t = await resp.text();
      console.error("AI gateway error", resp.status, t);
      throw new Error("AI request failed");
    }

    const json = await resp.json();
    const text = json.choices?.[0]?.message?.content as string | undefined;
    return text ?? "I'm here with you.";
  });

const SYSTEM_TAGS = `You extract 3 to 6 short emotional/topical tags from a journal entry.
Tags must be lowercase, 1-2 words, evocative but plain (e.g. "anxiety", "work stress", "gratitude", "self-doubt", "rest", "loneliness", "hope").
No hashtags, no punctuation, no duplicates.`;

export const reflectAndTagJournal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { content: string; template?: string; styleNote?: string }) => {
    if (!input?.content || typeof input.content !== "string") {
      throw new Error("content required");
    }
    if (input.content.length > 8000) {
      throw new Error("Entry is too long");
    }
    if (input.styleNote && input.styleNote.length > 1500) {
      throw new Error("Style note is too long");
    }
    return input;
  })
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const overrideBlock = data.styleNote
      ? `\n\nUser-tuned style guidance for this reflection (follow it closely):\n"""${data.styleNote.trim()}"""`
      : "";
    const systemPrompt =
      buildReflectPrompt(data.template) + overrideBlock +
      "\n\nThen also extract tags. " + SYSTEM_TAGS;

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: data.content },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "reflect_and_tag",
              description: "Return a gentle reflection and emotional tags.",
              parameters: {
                type: "object",
                properties: {
                  reflection: { type: "string" },
                  tags: {
                    type: "array",
                    items: { type: "string" },
                    minItems: 3,
                    maxItems: 6,
                  },
                },
                required: ["reflection", "tags"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "reflect_and_tag" } },
      }),
    });

    if (resp.status === 429) throw new Error("Rate limit reached, try again shortly");
    if (resp.status === 402) throw new Error("AI credits exhausted");
    if (!resp.ok) {
      const t = await resp.text();
      console.error("AI gateway error", resp.status, t);
      throw new Error("AI request failed");
    }

    const json = await resp.json();
    const call = json.choices?.[0]?.message?.tool_calls?.[0];
    let reflection = "I'm here with you.";
    let tags: string[] = [];
    if (call?.function?.arguments) {
      try {
        const parsed = JSON.parse(call.function.arguments);
        if (typeof parsed.reflection === "string") reflection = parsed.reflection;
        if (Array.isArray(parsed.tags)) {
          tags = parsed.tags
            .filter((t: unknown): t is string => typeof t === "string")
            .map((t: string) => t.toLowerCase().trim())
            .filter(Boolean)
            .slice(0, 6);
        }
      } catch (e) {
        console.error("Failed to parse tool args", e);
      }
    }
    return { reflection, tags };
  });