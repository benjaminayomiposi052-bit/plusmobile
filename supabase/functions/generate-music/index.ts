import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("ELEVENLABS_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "ELEVENLABS_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Auth: identify caller using the user JWT
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userErr,
    } = await userClient.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const prompt = String(body?.prompt ?? "").trim();
    let duration = Number(body?.duration_seconds ?? 20);
    if (!prompt || prompt.length < 3 || prompt.length > 500) {
      return new Response(JSON.stringify({ error: "Prompt must be 3-500 characters" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!Number.isFinite(duration)) duration = 20;
    duration = Math.max(10, Math.min(60, Math.round(duration)));

    // Generate music (returns binary mp3)
    const elRes = await fetch("https://api.elevenlabs.io/v1/music", {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt,
        music_length_ms: duration * 1000,
      }),
    });

    if (!elRes.ok) {
      const errText = await elRes.text();
      console.error("ElevenLabs error", elRes.status, errText);
      return new Response(
        JSON.stringify({ error: "Music generation failed", detail: errText.slice(0, 300) }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const audioBuffer = await elRes.arrayBuffer();

    // Upload to storage as service role (path constrained to user's folder)
    const admin = createClient(supabaseUrl, serviceKey);
    const objectPath = `${user.id}/${crypto.randomUUID()}.mp3`;
    const { error: upErr } = await admin.storage.from("post-audio").upload(
      objectPath,
      new Uint8Array(audioBuffer),
      { contentType: "audio/mpeg", upsert: false },
    );
    if (upErr) {
      console.error("Storage upload failed", upErr);
      return new Response(JSON.stringify({ error: "Upload failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Long-lived signed URL (1 year) so the player works even though the bucket is private
    const { data: signed, error: signErr } = await admin.storage
      .from("post-audio")
      .createSignedUrl(objectPath, 60 * 60 * 24 * 365);
    if (signErr || !signed?.signedUrl) {
      return new Response(JSON.stringify({ error: "Could not sign url" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({ audio_url: signed.signedUrl, path: objectPath, prompt, duration_seconds: duration }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("generate-music error", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});