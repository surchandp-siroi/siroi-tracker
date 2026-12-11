import { memo, useState } from "react";
import { getBankLogoPath } from "@/utils/bankMapper";
import { cx } from "@/utils/cx";

export const BankLogoBadge = memo(function BankLogoBadge({
  name,
  className,
}: {
  name?: string | null;
  className?: string;
}) {
  const trimmed = (name || "").trim();
  const [failedPath, setFailedPath] = useState<string | null>(null);

  if (!trimmed) return null;

  const logoPath = getBankLogoPath(trimmed);
  const initial = trimmed.charAt(0).toUpperCase();
  const imgFailed = Boolean(logoPath && failedPath === logoPath);

  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-border-button-default p-0.5",
        className,
      )}
    >
      {logoPath && !imgFailed ? (
        <img
          src={logoPath}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedPath(logoPath)}
          className="size-full object-contain"
        />
      ) : (
        <span className="text-[10px] font-semibold leading-none text-neutral-700">
          {initial}
        </span>
      )}
    </span>
  );
});
