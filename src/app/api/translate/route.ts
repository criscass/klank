import { NextResponse } from "next/server";

interface TranslateRequest {
  text?: string;
  sourceLang?: string;
}

interface GoogleTranslateResponse {
  data?: {
    translations?: Array<{
      translatedText?: string;
    }>;
  };
  error?: {
    message?: string;
  };
}

export async function POST(request: Request) {
  const apiKey = process.env.GOOGLE_CLOUD_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Missing GOOGLE_CLOUD_API_KEY in server environment. Add it to .env.local to enable translations.",
      },
      { status: 500 }
    );
  }

  let body: TranslateRequest;
  try {
    body = (await request.json()) as TranslateRequest;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const text = body.text?.trim();
  const sourceLang = body.sourceLang?.trim() || "en";

  if (!text) {
    return NextResponse.json(
      { error: "Please enter a word or sentence to translate." },
      { status: 400 }
    );
  }

  if (text.length > 1000) {
    return NextResponse.json(
      { error: "Text is too long (maximum 1,000 characters)." },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(
      `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          q: text,
          source: sourceLang,
          target: "nl",
          format: "text",
        }),
      }
    );

    const payload = (await response.json()) as GoogleTranslateResponse;

    if (!response.ok) {
      const detail =
        payload.error?.message || "Google Translate API returned an error.";
      return NextResponse.json({ error: detail }, { status: response.status });
    }

    const dutchText = payload.data?.translations?.[0]?.translatedText?.trim();
    if (!dutchText) {
      return NextResponse.json(
        { error: "No translation was returned." },
        { status: 502 }
      );
    }

    return NextResponse.json({ dutchText });
  } catch {
    return NextResponse.json(
      { error: "Could not reach Google Translate API." },
      { status: 502 }
    );
  }
}
