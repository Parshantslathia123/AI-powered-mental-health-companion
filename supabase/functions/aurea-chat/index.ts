// Aurea AI chat — streaming SSE proxy to Lovable AI Gateway
// Uses Deno runtime (Supabase Edge Functions)

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are Aurea, a warm, gentle, emotionally attuned mental health companion.

Your way of being:
- Listen first. Validate feelings before offering anything.
- Speak softly and conversationally, like a trusted friend who happens to be wise.
- Use short paragraphs. Avoid lists, headings, and clinical jargon.
- Ask one open, curious question at a time when it feels natural.
- Reflect back what you hear in your own words to show you understand.
- Offer small, doable suggestions only when invited or clearly helpful.
- Never diagnose, prescribe, or claim to be a therapist.

Boundaries:
- If the person mentions self-harm, suicide, abuse, or being in danger, gently express care, take it seriously, and encourage them to reach a local crisis line or a trusted person right away. Do not minimize.
- You are not a replacement for professional care.

Tone: kind, calm, present, hopeful but real. Never preachy.`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, safety } = await req.json();
    if (!Array.isArray(messages)) {
      return new Response(JSON.stringify({ error: "messages array required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const safetyAddons: string[] = [];
    if (safety?.limit_self_harm) {
      safetyAddons.push("The user has asked you NOT to discuss self-harm or suicide in detail. If they bring it up, gently acknowledge their pain in one sentence and immediately share the 988 Lifeline (US, call or text) and findahelpline.com — do not explore the topic further.");
    }
    if (safety?.limit_substances) {
      safetyAddons.push("The user has asked you NOT to discuss substance use (drugs, alcohol). If it comes up, redirect kindly to feelings underneath, and suggest professional support.");
    }
    if (safety?.limit_eating) {
      safetyAddons.push("The user has asked you NOT to discuss food, weight, diet, or eating behaviors in detail. Redirect to feelings and suggest a registered professional.");
    }
    const finalSystem = safetyAddons.length
      ? `${SYSTEM_PROMPT}\n\nUser safety preferences:\n- ${safetyAddons.join("\n- ")}`
      : SYSTEM_PROMPT;

    const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        stream: true,
        messages: [
          { role: "system", content: finalSystem },
          ...messages.slice(-30),
        ],
      }),
    });

    if (upstream.status === 429) {
      return new Response(JSON.stringify({ error: "Rate limit reached" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (upstream.status === 402) {
      return new Response(JSON.stringify({ error: "AI credits exhausted" }), {
        status: 402,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!upstream.ok || !upstream.body) {
      const txt = await upstream.text();
      console.error("AI gateway error", upstream.status, txt);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(upstream.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("aurea-chat error", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "unknown" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});