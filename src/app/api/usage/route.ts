import { NextResponse } from "next/server";
import {
  DEFAULT_GLOBAL_TRANSLATE_MONTHLY_CAP,
  DEFAULT_USER_MONTHLY_TRANSLATE_LIMIT,
  GOOGLE_TRANSLATE_FREE_TIER_CHARS,
  GOOGLE_TTS_FREE_TIER_CHARS,
} from "@/lib/config";
import {
  getNextUtcMonthResetIso,
  getUtcMonthKey,
  isSupabaseServerConfigured,
} from "@/lib/supabase/env";
import {
  createSupabaseAdminClient,
  getAuthenticatedSession,
} from "@/lib/supabase/server";
import type { ServerUsageResponse } from "@/lib/types";

function getGlobalCap(): number {
  const parsed = Number(process.env.GLOBAL_TRANSLATE_MONTHLY_CAP);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.floor(parsed);
  }
  return DEFAULT_GLOBAL_TRANSLATE_MONTHLY_CAP;
}

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 500 }
    );
  }

  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json(
      { error: "Not authenticated.", code: "UNAUTHORIZED" },
      { status: 401 }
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

  const [{ data: profileRow }, { data: usageRow }] = await Promise.all([
    admin
      .from("profiles")
      .select("monthly_translate_limit, is_admin, is_active")
      .eq("id", session.userId)
      .maybeSingle(),
    admin
      .from("monthly_usage")
      .select("translate_chars, translate_requests, tts_chars, tts_requests")
      .eq("user_id", session.userId)
      .eq("month", month)
      .maybeSingle(),
  ]);

  const isAdmin = Boolean(profileRow?.is_admin);
  const isActive = profileRow?.is_active ?? true;
  const translateLimit =
    typeof profileRow?.monthly_translate_limit === "number"
      ? profileRow.monthly_translate_limit
      : DEFAULT_USER_MONTHLY_TRANSLATE_LIMIT;

  const payload: ServerUsageResponse = {
    month,
    translateChars: usageRow?.translate_chars ?? 0,
    translateLimit,
    translateRequests: usageRow?.translate_requests ?? 0,
    ttsChars: usageRow?.tts_chars ?? 0,
    ttsRequests: usageRow?.tts_requests ?? 0,
    isAdmin,
    isActive,
    resetsAt,
  };

  if (isAdmin) {
    const { data: allMonthRows } = await admin
      .from("monthly_usage")
      .select("translate_chars, tts_chars")
      .eq("month", month);

    let totalTranslateChars = 0;
    let totalTtsChars = 0;
    let activeUsers = 0;

    for (const row of allMonthRows ?? []) {
      const tChars = row.translate_chars ?? 0;
      const ttsChars = row.tts_chars ?? 0;
      totalTranslateChars += tChars;
      totalTtsChars += ttsChars;
      if (tChars > 0 || ttsChars > 0) {
        activeUsers += 1;
      }
    }

    payload.global = {
      translateChars: totalTranslateChars,
      translateCap: getGlobalCap(),
      freeTierLimit: GOOGLE_TRANSLATE_FREE_TIER_CHARS,
      ttsChars: totalTtsChars,
      ttsFreeTierLimit: GOOGLE_TTS_FREE_TIER_CHARS,
      activeUsers,
    };
  }

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
