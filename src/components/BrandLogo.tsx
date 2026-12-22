import { newYearSeasonActive } from "../lib/startRepository";
interface BrandLogoProps {
  compact?: boolean;
  className?: string;
  light?: boolean;
}

export default function BrandLogo({
  compact = false,
  className = "",
  light = false,
  festive = true
}: BrandLogoProps & { festive?: boolean }) {
  const ny = festive && !compact && newYearSeasonActive();
  const asset = `${import.meta.env.BASE_URL}brand/${compact ? "vizora-mark-clean.webp" : ny ? "vizora-logo-ny.webp" : "vizora-logo-card-transparent.png"}`;
  const lightAsset = `${import.meta.env.BASE_URL}brand/${compact ? "vizora-mark-white.png" : ny ? "vizora-logo-ny-white.webp" : "vizora-logo-white.png"}`;

  return (
    <span className={`vizora-brand ${compact ? "vizora-brand-compact" : ""} ${light ? "vizora-brand-light" : ""}${ny ? " vizora-brand-ny" : ""} ${className}`}>
      <img
        src={asset}
        alt="VIZORA.TJ"
        className={`${compact ? "vizora-brand-mark" : "vizora-brand-full"} vizora-brand-default-image`}
      />
      <img
        src={lightAsset}
        alt=""
        aria-hidden="true"
        className={`${compact ? "vizora-brand-mark" : "vizora-brand-full"} vizora-brand-light-image`}
      />
    </span>
  );
}
