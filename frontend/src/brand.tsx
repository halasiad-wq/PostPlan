export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="logo">
      <svg width="35" height="35" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="12" fill="#5451d6" />
        <path
          d="M12 29V11h10a7 7 0 0 1 0 14h-5v4zm5-9h5a2 2 0 0 0 0-4h-5z"
          fill="white"
        />
        <circle cx="29" cy="29" r="4" fill="#ffaf8e" />
      </svg>
      {!compact && (
        <span>
          Post<span className="logo-light">Plan</span>
          <span className="logo-dot">.</span>
        </span>
      )}
    </span>
  );
}
export const IMAGES = [
  "coffee-cup",
  "cafe-counter",
  "artisan-bread",
  "skincare-products",
  "boutique",
  "flowers",
  "plants",
  "handmade-ceramics",
  "food-bowl",
  "creative-workspace",
];
