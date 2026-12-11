import { memo, useState } from "react";
import { Avatar } from "@/components/base/avatar/avatar";
import { cx } from "@/utils/cx";

const AVATAR_TINTS = ["blue", "lime", "pink", "neutral"] as const;

/**
 * 50 curated vibrant, poppy backdrop hex colors (without `#`) ordered by
 * golden-angle (~137.5°) jumps across the hue wheel so:
 *  - Every row on a page (up to 50 rows/page) gets a 100% unique poppy color
 *  - No two adjacent rows share the same color or even the same hue family
 *  - Black-ink Notionists portraits remain crisp and readable over every backdrop
 */
const POPPY_AVATAR_BACKGROUNDS = [
  "2dd4bf", // 01 Electric Teal
  "fb7185", // 02 Poppy Coral Rose
  "facc15", // 03 Sunshine Yellow
  "818cf8", // 04 Vivid Periwinkle
  "a3e635", // 05 Zesty Lime
  "f472b6", // 06 Bubblegum Pink
  "38bdf8", // 07 Bright Sky
  "fb923c", // 08 Tangerine Pop
  "34d399", // 09 Mint Emerald
  "c084fc", // 10 Orchid Purple
  "fde047", // 11 Lemon Spark
  "f43f5e", // 12 Watermelon Berry
  "22d3ee", // 13 Aqua Cyan
  "4ade80", // 14 Kelly Green
  "e879f9", // 15 Fuchsia Orchid
  "fbbf24", // 16 Marigold Gold
  "60a5fa", // 17 Cornflower Blue
  "ff7a59", // 18 Persimmon Coral
  "5eead4", // 19 Turquoise Glow
  "a78bfa", // 20 Iris Violet
  "bef264", // 21 Chartreuse Pop
  "ff6b9d", // 22 Flamingo Pink
  "0ea5e9", // 23 Cerulean Spark
  "f59e0b", // 24 Honey Amber
  "10b981", // 25 Jade Pop
  "ec4899", // 26 Hot Magenta
  "67e8f9", // 27 Ice Cyan
  "f97316", // 28 Vivid Mango
  "84cc16", // 29 Acid Lime
  "d946ef", // 30 Electric Berry
  "14b8a6", // 31 Deep Seafoam
  "fda4af", // 32 Guava Rose
  "eab308", // 33 Buttercup Gold
  "6366f1", // 34 Royal Indigo Pop
  "86efac", // 35 Pistachio Mint
  "f87171", // 36 Poppy Salmon
  "7dd3fc", // 37 Glacier Sky
  "fdba74", // 38 Apricot Sun
  "22c55e", // 39 Spring Green
  "d8b4fe", // 40 Lilac Pop
  "fef08a", // 41 Daisy Yellow
  "fb5607", // 42 Flame Orange
  "06b6d4", // 43 Lagoon Cyan
  "f0abfc", // 44 Lavender Pink
  "6ee7b7", // 45 Spearmint
  "ff85a1", // 46 Hibiscus Rose
  "93c5fd", // 47 Azure Pop
  "fcd34d", // 48 Saffron Glow
  "4fa8b2", // 49 Siroi Luminous Teal
  "e11d48", // 50 Raspberry Pop
] as const;

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const CustomerAvatar = memo(function CustomerAvatar({
  name,
  colorIndex,
  className,
}: {
  name?: string | null;
  /** Row slot on the current visible page — guarantees unique, non-adjacent poppy colors on every page. */
  colorIndex?: number;
  className?: string;
}) {
  const trimmed = (name || "").trim();
  const [failedSeed, setFailedSeed] = useState<string | null>(null);

  if (!trimmed) {
    return <Avatar size="sm" color="neutral" initials="—" className={className} />;
  }

  const slot =
    typeof colorIndex === "number" && colorIndex >= 0
      ? colorIndex
      : hashString(trimmed.toLowerCase());

  const color = AVATAR_TINTS[slot % AVATAR_TINTS.length];
  const bgHex = POPPY_AVATAR_BACKGROUNDS[slot % POPPY_AVATAR_BACKGROUNDS.length];
  const initials = getInitials(trimmed);
  const imgFailed = failedSeed === trimmed;

  if (imgFailed) {
    return (
      <Avatar
        size="sm"
        color={color}
        initials={initials}
        className={className}
        title={trimmed}
      />
    );
  }

  const src = `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(trimmed)}&backgroundColor=${bgHex}&radius=50`;

  return (
    <span
      title={trimmed}
      className={cx(
        "inline-flex size-7 shrink-0 select-none items-center justify-center overflow-hidden rounded-full ring-1 ring-border-button-default bg-background-secondary-default shadow-xs",
        className,
      )}
    >
      <img
        src={src}
        alt={trimmed}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSeed(trimmed)}
        className="size-full object-cover"
      />
    </span>
  );
});
