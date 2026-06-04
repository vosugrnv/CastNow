import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Body = {
  texts?: string[];
  source?: string;
  target?: string;
};

async function translateOne(text: string, langpair: string): Promise<string> {
  const key = Deno.env.get("GOOGLE_TRANSLATE_API_KEY");
  if (key) {
    const url = new URL("https://translation.googleapis.com/language/translate/v2");
    url.searchParams.set("key", key);
    url.searchParams.set("q", text);
    url.searchParams.set("source", langpair.split("|")[0] ?? "vi");
    url.searchParams.set("target", langpair.split("|")[1] ?? "en");
    url.searchParams.set("format", "text");
    const res = await fetch(url.toString());
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { translations?: { translatedText?: string }[] };
      };
      const tr = json.data?.translations?.[0]?.translatedText;
      if (tr) return tr;
    }
  }

  const mm = new URL("https://api.mymemory.translated.net/get");
  mm.searchParams.set("q", text.slice(0, 500));
  mm.searchParams.set("langpair", langpair);
  const res = await fetch(mm.toString());
  if (!res.ok) return text;
  const json = (await res.json()) as { responseData?: { translatedText?: string } };
  return json.responseData?.translatedText?.trim() || text;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    const body = (await req.json()) as Body;
    const texts = Array.isArray(body.texts) ? body.texts.filter((t) => typeof t === "string" && t.trim()) : [];
    const source = body.source === "en" ? "en" : "vi";
    const target = body.target === "vi" ? "vi" : "en";
    const langpair = `${source}|${target}`;

    const translations: string[] = [];
    for (const text of texts) {
      translations.push(await translateOne(text.trim(), langpair));
    }

    return new Response(JSON.stringify({ translations }), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "translate_failed";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
