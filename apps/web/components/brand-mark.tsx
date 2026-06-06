import Image from "next/image";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white shadow-soft ${
        compact ? "h-9 w-9" : "h-10 w-10"
      }`}
      aria-hidden="true"
    >
      <Image
        src="/brand/jobscraper-mark.png"
        alt=""
        width={512}
        height={512}
        className="h-full w-full object-contain p-1"
        priority
      />
    </span>
  );
}
