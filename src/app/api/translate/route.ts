import { NextResponse } from "next/server";
import { DEFAULT_GLOBAL_TRANSLATE_MONTHLY_CAP } from "@/lib/config";
import {
  getNextUtcMonthResetIso,
  getUtcMonthKey,
  isSupabaseServerConfigured,
} from "@/lib/supabase/env";
import {
  createSupabaseAdminClient,
  getAuthenticatedSession,
} from "@/lib/supabase/server";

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

interface ReserveQuotaRow {
  status: "OK" | "INACTIVE" | "USER_QUOTA_EXCEEDED" | "GLOBAL_QUOTA_EXCEEDED";
  user_used: number;
  user_limit: number;
  global_used: number;
  global_cap: number;
}

function getGlobalCap(): number {
  const parsed = Number(process.env.GLOBAL_TRANSLATE_MONTHLY_CAP);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.floor(parsed);
  }
  return DEFAULT_GLOBAL_TRANSLATE_MONTHLY_CAP;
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

  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase is not configured on the server. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY.",
      },
      { status: 500 }
    );
  }

  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json(
      {
        error: "Please sign in to translate phrases.",
        code: "UNAUTHORIZED",
      },
      { status: 401 }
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

  const chars = Array.from(text).length;
  if (chars > 1000) {
    return NextResponse.json(
      { error: "Text is too long (maximum 1,000 characters)." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Server database client could not be initialized." },
      { status: 500 }
    );
  }

  const month = getUtcMonthKey();
  const resetsAt = getNextUtcMonthResetIso();
  const globalCap = getGlobalCap();

  const { data: quotaRows, error: quotaError } = await admin.rpc(
    "reserve_translation_quota",
    {
      p_user_id: session.userId,
      p_month: month,
      p_chars: chars,
      p_global_cap: globalCap,
    }
  );

  if (quotaError || !Array.isArray(quotaRows) || quotaRows.length === 0) {
    return NextResponse.json(
      { error: "Could not verify translation quota. Please try again." },
      { status: 500 }
    );
  }

  const quota = quotaRows[0] as ReserveQuotaRow;

  if (quota.status === "INACTIVE") {
    return NextResponse.json(
      {
        error: "Your account is currently paused. Contact the app owner.",
        code: "INACTIVE",
      },
      { status: 403 }
    );
  }

  if (quota.status === "USER_QUOTA_EXCEEDED") {
    const remaining = Math.max(0, quota.user_limit - quota.user_used);
    return NextResponse.json(
      {
        error: `You've reached your monthly translation limit (${quota.user_used.toLocaleString()} / ${quota.user_limit.toLocaleString()} chars used, ${remaining.toLocaleString()} left). You can still add Dutch sentences directly!`,
        code: "USER_QUOTA_EXCEEDED",
        used: quota.user_used,
        limit: quota.user_limit,
        resetsAt,
      },
      { status: 429 }
    );
  }

  if (quota.status === "GLOBAL_QUOTA_EXCEEDED") {
    return NextResponse.json(
      {
        error:
          "The shared monthly translation allowance has been reached for this month. You can still write Dutch sentences directly until it resets on the 1st.",
        code: "GLOBAL_QUOTA_EXCEEDED",
        used: quota.user_used,
        limit: quota.user_limit,
        resetsAt,
      },
      { status: 429 }
    );
  }

  async function refundQuota() {
    try {
      await admin!.rpc("refund_translation_quota", {
        p_user_id: session!.userId,
        p_month: month,
        p_chars: chars,
      });
    } catch {
      // Best-effort refund
    }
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
      await refundQuota();
      const detail =
        payload.error?.message || "Google Translate API returned an error.";
      return NextResponse.json({ error: detail }, { status: response.status });
    }

    const dutchText = payload.data?.translations?.[0]?.translatedText?.trim();
    if (!dutchText) {
      await refundQuota();
      return NextResponse.json(
        { error: "No translation was returned." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      dutchText,
      usage: {
        month,
        used: quota.user_used,
        limit: quota.user_limit,
        remaining: Math.max(0, quota.user_limit - quota.user_used),
      },
    });
  } catch {
    await refundQuota();
    return NextResponse.json(
      { error: "Could not reach Google Translate API." },
      { status: 502 }
    );
  }
}
