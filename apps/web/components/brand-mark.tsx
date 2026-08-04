import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * The quotation mark, in the palette's one blue.
 *
 * It renders bare rather than inside a white chip. The previous mark carried
 * its own background and needed one; this one is transparent and already tinted
 * with `--primary`, so a chip would only add a light rectangle that looks
 * pasted on against the dark ground.
 *
 * Two files rather than one recolourable SVG: the artwork is raster, and
 * `--primary` differs per theme (223 86% 58% light, 222 96% 68% dark), so a
 * single file would be under-lit in dark mode. Tailwind's `dark:` variant swaps
 * them, which works because `darkMode` is class-based.
 */
export function BrandMark({ compact = false }: { compact?: boolean }) {
  const size = compact ? "h-9 w-9" : "h-10 w-10";

  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", size)}
      aria-hidden="true"
    >
      <Image
        src="/brand/jobscraper-mark-light.png"
        alt=""
        width={512}
        height={512}
        className="h-full w-full object-contain dark:hidden"
        priority
      />
      <Image
        src="/brand/jobscraper-mark-dark.png"
        alt=""
        width={512}
        height={512}
        className="hidden h-full w-full object-contain dark:block"
        priority
      />
    </span>
  );
}
