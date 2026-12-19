/**
 * Crisp outline badge used for Pro and image-model tiers.
 * @param {{ variant: string; children: import("react").ReactNode; className?: string; title?: string }} props
 */
export default function StitchLinearBadge({
  variant,
  children,
  className = "",
  title,
}) {
  return (
    <span
      title={title}
      className={`stitch-linear-badge stitch-linear-badge--${variant} ${className}`.trim()}
    >
      {children}
    </span>
  );
}