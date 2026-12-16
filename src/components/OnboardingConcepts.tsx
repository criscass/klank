"use client";

import { useRef, useState, type ReactNode, type TouchEvent } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CloudOff,
  Copy,
  Infinity as InfinityIcon,
  Languages,
  MoreVertical,
  PauseCircle,
  PenLine,
  PlusSquare,
  Share,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  APP_CONFIG,
  DEFAULT_USER_MONTHLY_TRANSLATE_LIMIT,
} from "@/lib/config";

interface ConceptSlide {
  id: string;
  title: string;
  description: ReactNode;
  graphic: ReactNode;
}

function InstallOnPhoneGraphic() {
  return (
    <div
      aria-hidden="true"
      className="w-full rounded-3xl border border-border bg-surface p-5 shadow-xs space-y-4"
    >
      {/* Mini phone home screen preview */}
      <div className="mx-auto w-44 rounded-2xl border border-border bg-surface-subtle p-3 pb-3.5 shadow-2xs">
        <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-border" />
        <div className="grid grid-cols-3 gap-2.5 place-items-center">
          <div className="h-9 w-9 rounded-xl bg-border/60" />
          <div className="flex flex-col items-center gap-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground shadow-sm ring-2 ring-accent/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-[10px] font-semibold text-foreground leading-none">
              {APP_CONFIG.shortName}
            </span>
          </div>
          <div className="h-9 w-9 rounded-xl bg-border/60" />
        </div>
      </div>

      {/* iOS & Android visual recipes */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-subtle px-3 py-2.5">
          <span className="text-xs font-semibold text-foreground shrink-0">
            iPhone
          </span>
          <div className="flex items-center gap-1 text-[11px] font-medium text-muted">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface px-2 py-1 text-foreground">
              <Share className="h-3 w-3 text-accent shrink-0" />
              <span>Share</span>
            </span>
            <span>→</span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface px-2 py-1 text-foreground">
              <PlusSquare className="h-3 w-3 text-accent shrink-0" />
              <span>Home Screen</span>
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-subtle px-3 py-2.5">
          <span className="text-xs font-semibold text-foreground shrink-0">
            Android
          </span>
          <div className="flex items-center gap-1 text-[11px] font-medium text-muted">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface px-2 py-1 text-foreground">
              <MoreVertical className="h-3 w-3 text-accent shrink-0" />
              <span>Menu</span>
            </span>
            <span>→</span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface px-2 py-1 text-foreground">
              <Smartphone className="h-3 w-3 text-accent shrink-0" />
              <span>Install app</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function LocalDatabaseGraphic() {
  return (
    <div
      aria-hidden="true"
      className="w-full rounded-3xl border border-border bg-surface p-5 shadow-xs space-y-3.5"
    >
      {/* Phone with local phrases vs no cloud */}
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-subtle p-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <Smartphone className="h-5.5 w-5.5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-foreground">
              Saved on this phone
            </p>
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-10 rounded-full bg-accent/70" />
              <span className="h-1.5 w-6 rounded-full bg-border" />
            </div>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-muted">
          <CloudOff className="h-3.5 w-3.5" />
          <span>No cloud</span>
        </span>
      </div>

      {/* Warning visual flow: Clean memory -> Lose phrases */}
      <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3">
        <div className="flex items-center justify-between gap-1.5">
          <div className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-surface px-2.5 py-2 text-xs font-medium text-foreground shadow-2xs">
            <Trash2 className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Clear memory</span>
          </div>

          <ArrowRight className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />

          <div className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-red-500/15 px-2.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Phrases lost</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function MonthlyLimitGraphic() {
  const formattedLimit =
    DEFAULT_USER_MONTHLY_TRANSLATE_LIMIT.toLocaleString("en-US");

  return (
    <div
      aria-hidden="true"
      className="w-full rounded-3xl border border-border bg-surface p-5 shadow-xs space-y-3.5"
    >
      {/* Monthly meter */}
      <div className="rounded-2xl bg-surface-subtle p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Languages className="h-4 w-4 text-accent" />
            <span>In-app translate</span>
          </span>
          <span className="text-xs font-bold tabular-nums text-accent">
            {formattedLimit} / mo
          </span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface">
          <div className="h-full w-full rounded-full bg-accent" />
        </div>

        <div className="flex items-center justify-between text-[11px] text-muted">
          <span>Free monthly limit</span>
          <span className="inline-flex items-center gap-1 font-medium text-foreground">
            <CalendarClock className="h-3 w-3 text-accent" />
            <span>Resets 1st of month</span>
          </span>
        </div>
      </div>

      {/* What happens when full */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
            <Check className="h-4 w-4 stroke-[2.5]" />
            <Volume2 className="h-3.5 w-3.5" />
          </div>
          <p className="text-xs font-semibold text-foreground leading-snug">
            App &amp; audio keep working
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface-subtle p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-muted">
            <PauseCircle className="h-4 w-4 text-accent" />
          </div>
          <p className="text-xs font-semibold text-foreground leading-snug">
            Translate pauses till next month
          </p>
        </div>
      </div>
    </div>
  );
}

function UnlimitedCopyPasteGraphic() {
  return (
    <div
      aria-hidden="true"
      className="w-full rounded-3xl border border-border bg-surface p-5 shadow-xs space-y-2.5"
    >
      {/* External Google Translate box */}
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-subtle px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            Your Google Translate
          </p>
          <p className="text-sm font-semibold text-foreground truncate">
            &ldquo;Dank je wel&rdquo;
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground shadow-2xs">
          <Copy className="h-3.5 w-3.5 text-accent" />
          <span>Copy</span>
        </span>
      </div>

      {/* Paste arrow */}
      <div className="flex items-center justify-center gap-1 text-xs font-semibold text-accent">
        <ArrowDown className="h-4 w-4" />
        <span>Paste</span>
      </div>

      {/* Klank Write in Dutch card */}
      <div className="rounded-2xl border border-accent/35 bg-accent/10 p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs">
            <PenLine className="h-3.5 w-3.5 text-accent" />
            <span>Write in Dutch</span>
          </span>

          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">
            <InfinityIcon className="h-3.5 w-3.5" />
            <span>Unlimited</span>
          </span>
        </div>

        <p className="text-xs font-medium text-foreground pl-0.5">
          0 quota used — add as many phrases as you want
        </p>
      </div>
    </div>
  );
}

const CONCEPT_SLIDES: ConceptSlide[] = [
  {
    id: "install",
    title: "Install it on your phone",
    description: (
      <>
        Open your browser menu and add{" "}
        <span className="font-medium text-foreground">{APP_CONFIG.name}</span>{" "}
        to your home screen to use it like an app.
      </>
    ),
    graphic: <InstallOnPhoneGraphic />,
  },
  {
    id: "local-db",
    title: "Your phrases live on this phone",
    description: (
      <>
        The database is stored on your phone.{" "}
        <span className="font-medium text-foreground">
          If you clean your browser memory, you lose all your phrases.
        </span>
      </>
    ),
    graphic: <LocalDatabaseGraphic />,
  },
  {
    id: "free-tier",
    title: "10,000 translated characters a month",
    description: (
      <>
        In-app translation has a free monthly limit. After{" "}
        <span className="font-medium text-foreground">10,000 characters</span>,
        the app keeps working—no translation until next month.
      </>
    ),
    graphic: <MonthlyLimitGraphic />,
  },
  {
    id: "copy-paste",
    title: "Copy & paste for unlimited phrases",
    description: (
      <>
        Copy from your own Google Translate and paste into{" "}
        <span className="font-medium text-foreground">Write in Dutch</span> to
        save as many words or phrases as you want.
      </>
    ),
    graphic: <UnlimitedCopyPasteGraphic />,
  },
];

interface OnboardingConceptsProps {
  /** Called when pressing Back on the first slide (e.g., return to name/language form) */
  onBackFromFirst?: () => void;
  /** Called when pressing Close (used when viewing from Preferences modal) */
  onClose?: () => void;
  /** Called when pressing the final primary action button */
  onFinish: () => void;
  isFinishing?: boolean;
  finishLabel?: string;
  finishingLabel?: string;
}

export function OnboardingConcepts({
  onBackFromFirst,
  onClose,
  onFinish,
  isFinishing = false,
  finishLabel = "Start learning Dutch",
  finishingLabel = "Setting up...",
}: OnboardingConceptsProps) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const total = CONCEPT_SLIDES.length;
  const slide = CONCEPT_SLIDES[index];
  const isLast = index === total - 1;

  function goBack() {
    if (isFinishing) return;
    if (index > 0) {
      setIndex((prev) => prev - 1);
    } else if (onBackFromFirst) {
      onBackFromFirst();
    }
  }

  function goNext() {
    if (isFinishing) return;
    if (!isLast) {
      setIndex((prev) => prev + 1);
    } else {
      onFinish();
    }
  }

  function handleTouchStart(e: TouchEvent<HTMLDivElement>) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: TouchEvent<HTMLDivElement>) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const deltaX = endX - touchStartX.current;
    touchStartX.current = null;

    if (Math.abs(deltaX) < 48) return;
    if (deltaX < 0 && !isLast) {
      setIndex((prev) => prev + 1);
    } else if (deltaX > 0) {
      if (index > 0) {
        setIndex((prev) => prev - 1);
      } else if (onBackFromFirst) {
        onBackFromFirst();
      }
    }
  }

  const canGoBack = index > 0 || Boolean(onBackFromFirst);

  return (
    <div
      className="flex flex-1 flex-col justify-between gap-6"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="space-y-6">
        {/* Top bar: Back + Progress pills + Close/Counter */}
        <div className="flex items-center justify-between gap-3">
          {canGoBack ? (
            <button
              type="button"
              onClick={goBack}
              disabled={isFinishing}
              aria-label="Previous step"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-foreground transition active:scale-95 disabled:opacity-40"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
          ) : (
            <div className="h-10 w-10 shrink-0" aria-hidden="true" />
          )}

          <div
            className="flex flex-1 items-center justify-center gap-1.5 max-w-44"
            role="tablist"
            aria-label="Onboarding steps"
          >
            {CONCEPT_SLIDES.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Step ${i + 1}: ${item.title}`}
                onClick={() => !isFinishing && setIndex(i)}
                className={`h-1.5 rounded-full transition-all ${
                  i === index
                    ? "flex-[2] bg-accent"
                    : i < index
                      ? "flex-1 bg-accent/45"
                      : "flex-1 bg-border"
                }`}
              />
            ))}
          </div>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-muted hover:text-foreground transition active:scale-95"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          ) : (
            <span className="w-10 shrink-0 text-right text-xs font-medium tabular-nums text-muted">
              {index + 1}/{total}
            </span>
          )}
        </div>

        {/* Visual Graphic + Short Copy */}
        <div className="space-y-5 pt-2">
          {slide.graphic}

          <div className="space-y-2 px-1 text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              {slide.title}
            </h2>
            <p className="text-sm text-muted leading-relaxed max-w-xs mx-auto">
              {slide.description}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Action */}
      <div className="pt-2 pb-2">
        <button
          type="button"
          onClick={goNext}
          disabled={isFinishing}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-4 text-base font-medium text-accent-foreground shadow-sm transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
        >
          <span>
            {isLast
              ? isFinishing
                ? finishingLabel
                : finishLabel
              : "Next"}
          </span>
          {isLast ? (
            <Check className="h-5 w-5 stroke-[2.5]" />
          ) : (
            <ArrowRight className="h-5 w-5" />
          )}
        </button>
      </div>
    </div>
  );
}
