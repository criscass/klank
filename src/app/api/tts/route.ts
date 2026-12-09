import { NextResponse } from "next/server";

interface TtsRequest {
  text?: string;
}

interface GoogleTtsResponse {
  audioContent?: string;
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
          "Missing GOOGLE_CLOUD_API_KEY in server environment. Add it to .env.local to enable pronunciation.",
      },
      { status: 500 }
    );
  }

  let body: TtsRequest;
  try {
    body = (await request.json()) as TtsRequest;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const text = body.text?.trim();
  if (!text) {
    return NextResponse.json(
      { error: "Text is required for pronunciation." },
      { status: 400 }
    );
  }

  if (text.length > 1000) {
    return NextResponse.json(
      { error: "Text is too long (maximum 1,000 characters)." },
      { status: 400 }
    );
  }

  const voiceName = process.env.GOOGLE_TTS_VOICE || "nl-NL-Wavenet-D";

  try {
    const response = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: { text },
          voice: {
            languageCode: "nl-NL",
            name: voiceName,
          },
          audioConfig: {
            audioEncoding: "MP3",
            speakingRate: 0.95,
          },
        }),
      }
    );

    const payload = (await response.json()) as GoogleTtsResponse;

    if (!response.ok) {
      const detail =
        payload.error?.message || "Google Text-to-Speech API returned an error.";
      return NextResponse.json({ error: detail }, { status: response.status });
    }

    if (!payload.audioContent) {
      return NextResponse.json(
        { error: "No audio content was returned." },
        { status: 502 }
      );
    }

    const audioBuffer = Buffer.from(payload.audioContent, "base64");

    return new Response(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audioBuffer.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not reach Google Text-to-Speech API." },
      { status: 502 }
    );
  }
}
