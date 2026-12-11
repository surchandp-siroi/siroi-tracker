"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Popover as AriaPopover } from "react-aria-components";
import { RiCheckLine, RiSearchLine } from "@remixicon/react";
import {
  MENU_ITEM,
  MENU_ITEM_ACTIVE,
  MENU_ITEM_COMPACT,
  MENU_ITEMS_CONTAINER,
  MENU_POPOVER_SURFACE,
} from "@/components/base/dropdown/menu-styles";
import { SearchField } from "@/components/base/search-field/search-field";
import { useDirection } from "@/components/foundations/direction/direction";
import { ChevronDownSmall } from "@/components/foundations/icons/chevrons";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { cx } from "@/utils/cx";
import { useDismissOnOutsidePress } from "@/utils/use-dismiss-on-outside-press";

export interface CustomerSearchOption {
  id: string;
  name: string;
}

export interface CustomerSearchSelectProps {
  id?: string;
  value: string;
  onChange: (name: string) => void;
  options: CustomerSearchOption[];
  disabled?: boolean;
  isInvalid?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  size?: "sm" | "md";
  className?: string;
  triggerClassName?: string;
  ariaLabel?: string;
}

/**
 * Highlights the first case-insensitive match of `query` inside `text`
 * using BoardUI's semantic accent token so dark mode flips automatically.
 */
function HighlightedName({ name, query }: { name: string; query: string }) {
  const q = query.trim();
  if (!q) return <span className="truncate">{name}</span>;

  const idx = name.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <span className="truncate">{name}</span>;

  const before = name.slice(0, idx);
  const match = name.slice(idx, idx + q.length);
  const after = name.slice(idx + q.length);

  return (
    <span className="truncate">
      {before}
      <span className="text-accent-500">{match}</span>
      {after}
    </span>
  );
}

/**
 * BoardUI-aligned searchable customer dropdown.
 *
 * Uses BoardUI's trigger chrome, React Aria's non-modal Popover (`MENU_POPOVER_SURFACE`),
 * BoardUI `SearchField` pinned above the scroll region, and `ScrollFade` over the
 * scrollable customer list. Typing any letter filters and ranks prefix matches first.
 */
export function CustomerSearchSelect({
  id,
  value,
  onChange,
  options,
  disabled = false,
  isInvalid = false,
  placeholder = "Select customer",
  searchPlaceholder = "Search customer...",
  size = "sm",
  className,
  triggerClassName,
  ariaLabel = "Select customer",
}: CustomerSearchSelectProps) {
  const direction = useDirection();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fade = useScrollFade();

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const close = useCallback((returnFocus = false) => {
    setIsOpen(false);
    setQuery("");
    setActiveIndex(-1);
    if (returnFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  useDismissOnOutsidePress(isOpen, () => close(false), [triggerRef, popoverRef]);

  // Include current value even if it isn't in the scoped portal customer list (legacy entries)
  const normalizedOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: CustomerSearchOption[] = [];
    const currentTrimmed = value.trim();

    if (currentTrimmed) {
      const existsInOptions = options.some(
        (opt) => opt.name.trim().toLowerCase() === currentTrimmed.toLowerCase(),
      );
      if (!existsInOptions) {
        seen.add(currentTrimmed.toLowerCase());
        list.push({ id: `__current__${currentTrimmed}`, name: currentTrimmed });
      }
    }

    for (const opt of options) {
      const name = opt.name.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ id: opt.id, name });
    }

    return list;
  }, [options, value]);

  // Prefix-first, then word-boundary, then substring matching — alphabetical within each tier
  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;

    const startsWith: CustomerSearchOption[] = [];
    const wordStartsWith: CustomerSearchOption[] = [];
    const contains: CustomerSearchOption[] = [];

    for (const opt of normalizedOptions) {
      const lower = opt.name.toLowerCase();
      if (lower.startsWith(q)) {
        startsWith.push(opt);
      } else if (lower.split(/\s+/).some((part) => part.startsWith(q))) {
        wordStartsWith.push(opt);
      } else if (lower.includes(q)) {
        contains.push(opt);
      }
    }

    return [...startsWith, ...wordStartsWith, ...contains];
  }, [normalizedOptions, query]);

  // Focus search input and reset scroll fade whenever the popover opens
  useEffect(() => {
    if (!isOpen) return;
    fade.reset();

    const selectedIdx = filteredOptions.findIndex(
      (opt) => opt.name.toLowerCase() === value.trim().toLowerCase(),
    );
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : filteredOptions.length > 0 ? 0 : -1);

    const frame = requestAnimationFrame(() => {
      const input = searchWrapRef.current?.querySelector<HTMLInputElement>("input");
      input?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset active highlight & scroll position when the search query changes
  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(filteredOptions.length > 0 ? 0 : -1);
    if (listRef.current) {
      listRef.current.scrollTop = 0;
    }
    fade.reset();
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  // Center currently selected option on initial open when there is no search query
  useLayoutEffect(() => {
    if (!isOpen || query.trim()) return;
    const list = listRef.current;
    const selected = list?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]');
    if (!list || !selected || list.scrollHeight <= list.clientHeight) return;
    const top = selected.offsetTop - list.offsetTop;
    list.scrollTop = Math.max(0, top - (list.clientHeight - selected.offsetHeight) / 2);
  }, [isOpen, query]);

  // Keep active keyboard-navigated option scrolled into view
  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;
    const list = listRef.current;
    const activeEl = list?.querySelector<HTMLElement>(`[data-option-index="${activeIndex}"]`);
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, isOpen]);

  const handleSelect = (name: string) => {
    onChange(name);
    close(true);
  };

  const handlePopoverKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setActiveIndex((prev) => (prev <= 0 ? filteredOptions.length - 1 : prev - 1));
    } else if (e.key === "Enter") {
      if (activeIndex >= 0 && activeIndex < filteredOptions.length) {
        e.preventDefault();
        handleSelect(filteredOptions[activeIndex].name);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (query) {
        setQuery("");
      } else {
        close(true);
      }
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setIsOpen(true);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Type-to-search straight from the focused trigger button
      e.preventDefault();
      setQuery(e.key);
      setIsOpen(true);
    }
  };

  const hasValue = Boolean(value.trim());

  return (
    <div className={cx("relative w-full", className)}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (disabled) return;
          if (isOpen) {
            close(false);
          } else {
            setIsOpen(true);
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className={cx(
          "flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-2lg",
          "border bg-background-primary-default shadow-xs",
          "transition-[background-color,border-color,box-shadow] duration-150 ease-out",
          "hover:bg-background-primary-hover hover:border-border-button-hover",
          "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
          "disabled:cursor-not-allowed disabled:bg-input-disabled-background disabled:text-text-secondary disabled:shadow-none disabled:hover:bg-input-disabled-background disabled:hover:border-border-button-default",
          isInvalid
            ? "border-border-error-default focus-visible:ring-border-error-default"
            : "border-border-button-default",
          size === "sm"
            ? "h-[34px] px-2.5 text-body-2-medium"
            : "h-9 px-3 text-body-medium",
          hasValue ? "text-text-primary" : "text-text-placeholder",
          triggerClassName,
        )}
      >
        <span className="min-w-0 flex-1 truncate text-start">
          {hasValue ? value : placeholder}
        </span>
        <ChevronDownSmall
          className={cx(
            "shrink-0 text-foreground-icon-secondary transition-transform duration-200 ease-out",
            size === "sm" ? "size-3.5" : "size-4",
            isOpen && "rotate-180",
          )}
        />
      </button>

      <AriaPopover
        ref={popoverRef}
        triggerRef={triggerRef}
        isOpen={isOpen}
        onOpenChange={(next) => {
          if (!next) close(false);
        }}
        isNonModal
        dir={direction}
        placement="bottom start"
        offset={4}
        className={cx(
          MENU_POPOVER_SURFACE,
          "flex w-[max(var(--trigger-width),280px)] flex-col overflow-hidden p-0",
        )}
      >
        <div
          onKeyDown={handlePopoverKeyDown}
          className="flex min-h-0 flex-col"
        >
          {/* Pinned Search Header — outside scroll region per BoardUI ScrollFade rule */}
          <div
            ref={searchWrapRef}
            className="border-b border-separator-border p-2"
          >
            <SearchField
              size="small"
              shape="rounded"
              icon={RiSearchLine}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              value={query}
              onChange={setQuery}
              clearLabel="Clear search"
            />
          </div>

          {/* Scrollable Customer List with BoardUI Progressive Top Blur */}
          <div className="relative flex min-h-0 flex-col">
            <div
              ref={listRef}
              role="listbox"
              aria-label={ariaLabel}
              onScroll={fade.onScroll}
              className={cx(
                MENU_ITEMS_CONTAINER,
                "max-h-[248px] min-h-0 overflow-y-auto overscroll-contain p-1.5 scroll-pt-6",
              )}
            >
              {filteredOptions.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-1 px-3 py-6 text-center">
                  <RiSearchLine className="size-4 text-foreground-icon-tertiary" aria-hidden />
                  <p className="text-body-2-medium text-text-secondary">
                    {query.trim()
                      ? `No customers matching "${query.trim()}"`
                      : "No customers available"}
                  </p>
                </div>
              ) : (
                filteredOptions.map((opt, index) => {
                  const isSelected = opt.name.toLowerCase() === value.trim().toLowerCase();
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-option-index={index}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(e) => {
                        // Prevent input blur before selection fires
                        e.preventDefault();
                      }}
                      onClick={() => handleSelect(opt.name)}
                      className={cx(
                        MENU_ITEM,
                        MENU_ITEM_COMPACT,
                        "text-body-2-medium",
                        (isActive || isSelected) && MENU_ITEM_ACTIVE,
                      )}
                    >
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <HighlightedName name={opt.name} query={query} />
                      </span>
                      {isSelected ? (
                        <RiCheckLine className="size-4 shrink-0 text-accent-500" aria-hidden />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
            <ScrollFade progress={fade.progress} />
          </div>

          {/* Subtle footer showing live count while filtering or total available */}
          {normalizedOptions.length > 0 && (
            <div className="flex items-center justify-between border-t border-separator-border bg-background-secondary-default px-3 py-1.5 text-caption-1-regular text-text-tertiary">
              <span>
                {query.trim()
                  ? `${filteredOptions.length} of ${normalizedOptions.length} matching`
                  : `${normalizedOptions.length} customers`}
              </span>
              {hasValue && !disabled && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect("")}
                  className="cursor-pointer rounded-md px-1.5 py-0.5 text-caption-1-medium text-text-secondary transition-colors hover:bg-background-secondary-hover hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>
      </AriaPopover>
    </div>
  );
}
