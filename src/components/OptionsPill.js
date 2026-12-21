"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, KeyRound, Lock, Sparkles, X } from "lucide-react";
import { DEFAULT_IMAGE_STYLE, IMAGE_STYLE_OPTIONS } from "@/lib/imageStyles";
import {
  DEFAULT_IMAGE_MODEL,
  IMAGE_MODEL_OPTION_GROUPS,
  IMAGE_MODEL_OPTIONS,
  IMAGE_MODEL_TIER_BADGE_VARIANT,
} from "@/lib/imageModels";
import { MAX_REFERENCE_CHARACTERS } from "@/lib/storyAtlas/constants";
import StitchLinearBadge from "@/components/StitchLinearBadge";
import { isSectionArtMode, ILLUSTRATION_MODES } from "@/lib/illustrationModes";
import {
  getStoredOpenRouterApiKey,
  setStoredOpenRouterApiKey,
} from "@/lib/client/openRouterApiKey";

function MicroLabel({ children }) {
  return (
    <span className="font-display-semibold flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-muted">
      {children}
    </span>
  );
}

function StylePreviewModal({ option, onClose }) {
  const titleId = useId();
  const closeRef = useRef(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 0);

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [onClose]);

  if (!option?.previewImageUrl) return null;

  return createPortal(
    <div
      data-options-portal
      className="fixed inset-0 z-[120] flex items-center justify-center p-5 sm:p-8"
    >
      <button
        type="button"
        className="absolute inset-0 cursor-zoom-out bg-foreground/30 backdrop-blur-[6px]"
        aria-label="Close style preview"
        onClick={onClose}
      />
      <figure
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[min(88vh,36rem)] max-w-[min(92vw,28rem)] flex-col overflow-hidden rounded-xl border border-border/70 bg-surface shadow-[0_28px_64px_-24px_rgba(55,53,47,0.45)]"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="absolute right-2.5 top-2.5 z-10 rounded-full border border-border/80 bg-surface/90 p-1.5 text-muted shadow-sm backdrop-blur-sm transition-colors hover:bg-surface hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/30"
          aria-label="Close style preview"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
        <div className="min-h-0 flex-1 bg-hover-surface/30 p-2 pb-1">
          <img
            src={option.previewImageUrl}
            alt={`${option.label} style reference`}
            className="mx-auto h-full max-h-[min(78vh,32rem)] w-full rounded-lg object-contain"
          />
        </div>
        <figcaption
          id={titleId}
          className="font-display-semibold shrink-0 border-t border-border/80 px-4 py-2.5 text-center text-[13px] tracking-tight text-foreground"
        >
          {option.label}
        </figcaption>
      </figure>
    </div>,
    document.body
  );
}

function StyleGrid({ imageStyle, onImageStyleChange, disabled }) {
  const [previewOption, setPreviewOption] = useState(null);

  return (
    <>
      <div
        className="grid grid-cols-4 gap-2"
        role="radiogroup"
        aria-label="Image style"
      >
        {IMAGE_STYLE_OPTIONS.map((option) => {
          const selected = option.id === imageStyle;
          const hasPreview = Boolean(option.previewImageUrl);

          const selectStyle = () => {
            if (!disabled) onImageStyleChange(option.id);
          };

          const openPreview = () => {
            if (!disabled && hasPreview) {
              onImageStyleChange(option.id);
              setPreviewOption(option);
            }
          };

          return (
            <div
              key={option.id}
              role="radio"
              aria-checked={selected}
              aria-label={option.label}
              className={`group/style flex min-w-0 flex-col items-stretch text-center ${
                disabled ? "opacity-40" : ""
              }`}
            >
              {hasPreview ? (
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`View ${option.label} style sample`}
                  onClick={openPreview}
                  className={`relative block aspect-square w-full cursor-zoom-in overflow-hidden rounded-[7px] border transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/25 disabled:cursor-not-allowed active:scale-[0.97] ${
                    selected
                      ? "border-foreground/40 shadow-[0_6px_18px_-8px_rgba(55,53,47,0.28),inset_0_0_0_1px_rgba(255,255,255,0.55)] ring-1 ring-foreground/10"
                      : "border-border opacity-65 hover:border-foreground/20 hover:opacity-100"
                  }`}
                >
                  <img
                    src={option.previewImageUrl}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/style:scale-[1.04]"
                  />
                  <span
                    className="pointer-events-none absolute inset-0 bg-foreground/0 transition-colors duration-300 group-hover/style:bg-foreground/[0.06]"
                    aria-hidden
                  />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={option.label}
                  onClick={selectStyle}
                  className={`relative block aspect-square w-full overflow-hidden rounded-[7px] border bg-hover-surface transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/25 disabled:cursor-not-allowed active:scale-[0.97] ${
                    selected
                      ? "border-foreground/40 ring-1 ring-foreground/10"
                      : "border-border opacity-65 hover:border-foreground/20 hover:opacity-100"
                  }`}
                />
              )}
              <button
                type="button"
                disabled={disabled}
                onClick={selectStyle}
                className={`mt-1.5 w-full truncate rounded-sm px-0.5 text-[10.5px] tracking-tight transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/25 disabled:cursor-not-allowed ${
                  selected
                    ? "font-display-semibold text-foreground"
                    : "font-display text-muted hover:text-foreground/70"
                }`}
              >
                {option.label}
              </button>
            </div>
          );
        })}
      </div>
      {previewOption ? (
        <StylePreviewModal
          option={previewOption}
          onClose={() => setPreviewOption(null)}
        />
      ) : null}
    </>
  );
}

function ModelRow({ imageModel, onImageModelChange, disabled }) {
  const selected =
    IMAGE_MODEL_OPTIONS.find((o) => o.id === imageModel) ??
    IMAGE_MODEL_OPTIONS[0];

  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5">
      <span className="font-display-semibold text-sm text-foreground">
        Model
      </span>
      <span className="relative flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 transition-colors duration-200 hover:bg-hover-surface focus-within:bg-hover-surface">
        <img
          src={selected.logoUrl}
          alt=""
          className="h-4 w-4 shrink-0 object-contain"
        />
        <span className="min-w-0 truncate text-[13px] text-foreground">
          {selected.label}
        </span>
        <StitchLinearBadge
          variant={
            IMAGE_MODEL_TIER_BADGE_VARIANT[selected.tier] ?? "cheap"
          }
        >
          {selected.tierLabel}
        </StitchLinearBadge>
        <StitchLinearBadge
          variant="muted"
          className="hidden sm:inline-flex"
          title="Approximate cost per illustration"
        >
          {selected.costLabel}
        </StitchLinearBadge>
        <ChevronDown
          className="pointer-events-none h-3.5 w-3.5 shrink-0 text-muted"
          aria-hidden
        />
        <select
          aria-label="Image model"
          value={imageModel}
          disabled={disabled}
          onChange={(e) => onImageModelChange(e.target.value)}
          className="absolute inset-0 cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
        >
          {IMAGE_MODEL_OPTION_GROUPS.map((group) => (
            <optgroup key={group.tier} label={group.label}>
              {group.options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label} · {option.tierLabel} · {option.costLabel}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </span>
    </div>
  );
}

function ToggleRow({ title, hint, checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors duration-200 hover:bg-hover-surface/60 disabled:cursor-not-allowed disabled:hover:bg-transparent"
    >
      <span className="min-w-0 flex-1">
        <span className="font-display-semibold block text-sm text-foreground">
          {title}
        </span>
        <span className="mt-0.5 block text-[11px] leading-snug text-muted">
          {hint}
        </span>
      </span>
      <span
        className={`relative inline-flex h-[18px] w-[30px] shrink-0 items-center rounded-full transition-colors duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          checked ? "bg-accent" : "bg-border"
        }`}
        aria-hidden
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            checked ? "translate-x-[14px]" : "translate-x-[2px]"
          }`}
        />
      </span>
    </button>
  );
}

function UnlockForm({
  disabled,
  onProUnlock,
  onClearProUnlockError,
  proUnlockError,
}) {
  const [passcode, setPasscode] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onProUnlock?.(passcode);
      }}
      className="space-y-1.5"
    >
      <div className="flex items-center gap-1.5 rounded-md border border-border bg-surface pl-2.5 pr-1 py-1 transition-colors focus-within:border-foreground/25">
        <Lock
          className="h-3.5 w-3.5 shrink-0 text-muted"
          aria-hidden
          strokeWidth={2}
        />
        <input
          type="password"
          value={passcode}
          onChange={(event) => {
            setPasscode(event.target.value);
            onClearProUnlockError?.();
          }}
          placeholder="Enter pro passcode"
          disabled={disabled}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[13px] text-foreground placeholder:text-muted/70 focus:outline-none disabled:opacity-50"
          aria-label="Pro passcode"
        />
        <button
          type="submit"
          disabled={disabled || !passcode.trim()}
          className="shrink-0 rounded-[5px] bg-foreground px-2.5 py-1 text-[11px] font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
        >
          Unlock
        </button>
      </div>
      {proUnlockError ? (
        <p className="px-0.5 text-[11px] text-danger" role="alert">
          {proUnlockError}
        </p>
      ) : null}
    </form>
  );
}

function OpenRouterKeyField({
  disabled,
  onUnlockWithKey,
  onClearKeyUnlock,
}) {
  const [apiKey, setApiKey] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setApiKey(getStoredOpenRouterApiKey());
    setHydrated(true);
  }, []);

  const persist = (value) => {
    setApiKey(value);
    setStoredOpenRouterApiKey(value);
    if (value.trim()) {
      onUnlockWithKey?.();
    } else {
      onClearKeyUnlock?.();
    }
  };

  const hasKey = Boolean(apiKey.trim());

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 rounded-md border border-border bg-surface pl-2.5 pr-1 py-1 transition-colors focus-within:border-foreground/25">
        <KeyRound
          className="h-3.5 w-3.5 shrink-0 text-muted"
          aria-hidden
          strokeWidth={2}
        />
        <input
          type="password"
          value={apiKey}
          onChange={(event) => persist(event.target.value)}
          placeholder={hydrated ? "sk-or-…" : "Loading…"}
          disabled={disabled || !hydrated}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[13px] text-foreground placeholder:text-muted/70 focus:outline-none disabled:opacity-50"
          aria-label="OpenRouter API key"
        />
        {hasKey ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => persist("")}
            className="shrink-0 rounded-[5px] px-2 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-hover-surface hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
          >
            Clear
          </button>
        ) : null}
      </div>
      <p className="px-0.5 text-[11px] leading-snug text-muted">
        Unlocks Pro and bills your OpenRouter account. Stored only in this
        browser.
      </p>
    </div>
  );
}

function ProUnlockRow({
  disabled,
  proUnlocked,
  onProUnlock,
  onProUnlockWithOpenRouterKey,
  onClearOpenRouterKeyUnlock,
  proUnlockError,
  onClearProUnlockError,
}) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();

  // A failed passcode must never be hidden behind a collapsed row.
  const open = expanded || Boolean(proUnlockError);

  return (
    <div
      className="overflow-hidden rounded-md border border-border"
      style={{ background: "var(--pro-gradient-soft)" }}
    >
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left transition-colors duration-200 hover:bg-foreground/[0.03]"
      >
        {proUnlocked ? (
          <Sparkles
            className="h-3.5 w-3.5 shrink-0 text-[var(--pro-blue)]"
            strokeWidth={2}
            aria-hidden
          />
        ) : (
          <Lock
            className="h-3.5 w-3.5 shrink-0 text-muted"
            strokeWidth={2}
            aria-hidden
          />
        )}
        <span className="font-display-semibold flex-1 text-[13px] text-foreground">
          {proUnlocked ? "Pro unlocked" : "Unlock Pro"}
        </span>
        {proUnlocked ? (
          <span className="text-[11px] text-muted">Manage</span>
        ) : null}
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden
        />
      </button>

      {open ? (
        <div id={panelId} className="space-y-3 px-3 pb-3">
          {!proUnlocked ? (
            <>
              <UnlockForm
                disabled={disabled}
                onProUnlock={onProUnlock}
                onClearProUnlockError={onClearProUnlockError}
                proUnlockError={proUnlockError}
              />
              <div className="flex items-center gap-2 px-0.5">
                <span className="h-px flex-1 bg-border" aria-hidden />
                <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted/80">
                  or
                </span>
                <span className="h-px flex-1 bg-border" aria-hidden />
              </div>
            </>
          ) : null}
          <OpenRouterKeyField
            disabled={disabled}
            onUnlockWithKey={onProUnlockWithOpenRouterKey}
            onClearKeyUnlock={onClearOpenRouterKeyUnlock}
          />
        </div>
      ) : null}
    </div>
  );
}

export default function OptionsPill({
  imageStyle = DEFAULT_IMAGE_STYLE,
  onImageStyleChange,
  imageModel = DEFAULT_IMAGE_MODEL,
  onImageModelChange,
  illustrationMode,
  onIllustrationModeChange,
  proUnlocked = false,
  onProUnlock,
  onProUnlockWithOpenRouterKey,
  onClearOpenRouterKeyUnlock,
  proUnlockError,
  onClearProUnlockError,
  fullBookUnlocked = false,
  onFullBookChange,
  storyAtlasEnabled = false,
  onStoryAtlasChange,
  consistentCharacters = false,
  onConsistentCharactersChange,
  disabled = false,
}) {
  const detailsRef = useRef(null);
  const sectionArtEnabled = isSectionArtMode(illustrationMode);
  const activeStyle =
    IMAGE_STYLE_OPTIONS.find((o) => o.id === imageStyle)?.label ??
    IMAGE_STYLE_OPTIONS[0].label;
  const togglesDisabled = disabled || !proUnlocked;

  // Close on Escape or an outside click. Portalled children (the style preview
  // modal) render outside this subtree, so they opt out via data-options-portal.
  useEffect(() => {
    const isOutside = (target) => {
      const details = detailsRef.current;
      if (!details || !(target instanceof Node)) return false;
      if (details.contains(target)) return false;
      return !(
        target instanceof Element && target.closest("[data-options-portal]")
      );
    };

    const close = () => {
      if (detailsRef.current?.open) detailsRef.current.open = false;
    };

    const onPointerDown = (event) => {
      if (isOutside(event.target)) close();
    };

    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (!detailsRef.current?.open) return;
      if (document.querySelector("[data-options-portal]")) return;
      event.preventDefault();
      close();
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const togglePlacement = () => {
    onIllustrationModeChange?.(
      sectionArtEnabled
        ? ILLUSTRATION_MODES.CHAPTER_OPENER
        : ILLUSTRATION_MODES.SECTION_ART
    );
  };

  return (
    <details ref={detailsRef} className="group/options">
      <summary
        className={`options-pill inline-flex list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden ${
          disabled ? "cursor-default opacity-50" : "cursor-pointer"
        }`}
        aria-label="Generation options"
        aria-disabled={disabled || undefined}
        onClick={(event) => {
          if (disabled) event.preventDefault();
        }}
      >
        <span className="font-display-semibold">Options</span>
        <span className="hidden max-w-[8rem] truncate text-[10px] font-normal text-muted sm:inline">
          {activeStyle}
        </span>
        <ChevronDown
          className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-open/options:rotate-180"
          aria-hidden
        />
      </summary>

      <div
        className="options-panel absolute left-0 right-0 top-full z-50 mt-2 w-auto origin-top-right max-h-[80dvh] overflow-y-auto rounded-xl border border-border/80 bg-surface shadow-[0_18px_44px_-18px_rgba(55,53,47,0.22),0_0_0_1px_rgba(55,53,47,0.04)] sm:left-auto sm:w-[min(100vw-2rem,24rem)]"
        role="dialog"
        aria-label="Generation options"
      >
        <div className="space-y-2.5 p-4">
          <MicroLabel>Style</MicroLabel>
          <StyleGrid
            imageStyle={imageStyle}
            onImageStyleChange={onImageStyleChange}
            disabled={disabled}
          />
        </div>

        <div className="space-y-2.5 border-t border-border p-4">
          <MicroLabel>
            Pro
            {!proUnlocked ? (
              <Lock className="h-2.5 w-2.5" strokeWidth={2.25} aria-hidden />
            ) : null}
          </MicroLabel>

          <ProUnlockRow
            disabled={disabled}
            proUnlocked={proUnlocked}
            onProUnlock={onProUnlock}
            onProUnlockWithOpenRouterKey={onProUnlockWithOpenRouterKey}
            onClearOpenRouterKeyUnlock={onClearOpenRouterKeyUnlock}
            proUnlockError={proUnlockError}
            onClearProUnlockError={onClearProUnlockError}
          />

          <div
            className={`divide-y divide-border overflow-hidden rounded-md border border-border bg-surface transition-opacity duration-300 ${
              togglesDisabled ? "opacity-45" : ""
            }`}
          >
            <ModelRow
              imageModel={imageModel}
              onImageModelChange={onImageModelChange}
              disabled={togglesDisabled}
            />
            <ToggleRow
              title="Section art"
              hint="Art after vivid descriptions"
              checked={sectionArtEnabled}
              onChange={togglePlacement}
              disabled={togglesDisabled}
            />
            <ToggleRow
              title="Full book"
              hint="Look for scenes in every chapter"
              checked={fullBookUnlocked}
              onChange={() => onFullBookChange?.(!fullBookUnlocked)}
              disabled={togglesDisabled}
            />
            <ToggleRow
              title="Consistent Characters"
              hint={`Create up to ${MAX_REFERENCE_CHARACTERS} reference images to reuse across scenes`}
              checked={consistentCharacters}
              onChange={() => onConsistentCharactersChange?.(!consistentCharacters)}
              disabled={togglesDisabled}
            />
            <ToggleRow
              title="Story Atlas"
              hint="Recap before chapter one"
              checked={storyAtlasEnabled}
              onChange={() => onStoryAtlasChange?.(!storyAtlasEnabled)}
              disabled={togglesDisabled}
            />
          </div>
        </div>
      </div>
    </details>
  );
}
