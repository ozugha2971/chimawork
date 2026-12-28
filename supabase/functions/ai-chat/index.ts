import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { message, action, text, language, prompt } = await req.json();

    let response = "";

    if (action === "caption" && text) {
      response = `✨ ${text.length > 80 ? text.slice(0, 80) + "..." : text}\n\n#Bloodline #GoldenVibes #CommunityFirst`;
    } else if (action === "translate" && text && language) {
      const translations: Record<string, string> = {
        Spanish: `[ES] ${text}`,
        French: `[FR] ${text}`,
        German: `[DE] ${text}`,
        Japanese: `[JA] ${text}`,
        Chinese: `[ZH] ${text}`,
        Arabic: `[AR] ${text}`,
        Hindi: `[HI] ${text}`,
        Portuguese: `[PT] ${text}`,
      };
      response = translations[language] ?? `[${language}] ${text}`;
    } else if (action === "avatar_prompt" && prompt) {
      response = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + ", gold and black aesthetic, premium, dramatic lighting")}`;
    } else if (action === "chat") {
      const lower = (message || "").toLowerCase();
      if (lower.includes("hello") || lower.includes("hi")) {
        response = "Hello! Welcome to BLOODLINE. How can I help you today?";
      } else if (lower.includes("points") || lower.includes("blood")) {
        response = "You earn Blood Points by posting, messaging, tipping, and creating voice rooms. Check the Leaderboard to see your rank!";
      } else if (lower.includes("theme") || lower.includes("unlock")) {
        response = "Themes unlock at Blood Point thresholds: Neon at 100, Embossed Gold at 500, Royal Gold at 1000 points.";
      } else {
        response = `I understand you said: "${message}". I'm your BLOODLINE assistant — ask me about points, themes, voice rooms, or the creator economy!`;
      }
    } else {
      response = "I didn't catch that. Try sending a message!";
    }

    return new Response(JSON.stringify({ response, message: response }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
