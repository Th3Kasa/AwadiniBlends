import { Skeleton } from "@/components/ui/Skeleton";

function HeroSkeleton() {
  return (
    <section className="relative w-full min-h-[88vh] overflow-hidden bg-ivory flex flex-col items-center justify-center text-center px-4 pt-12 pb-[36vh] sm:pb-[40vh]">
      <div className="z-10 flex flex-col items-center max-w-3xl mx-auto w-full">
        {/* Tagline pill */}
        <Skeleton className="h-7 w-44 rounded-full mb-6" />
        {/* Title lines */}
        <Skeleton className="h-12 sm:h-16 w-72 sm:w-96 mb-3" />
        <Skeleton className="h-12 sm:h-16 w-56 sm:w-80 mb-3" />
        <Skeleton className="h-12 sm:h-16 w-64 sm:w-72 mb-6" />
        {/* Description */}
        <Skeleton className="h-4 w-80 mb-2" />
        <Skeleton className="h-4 w-64 mb-8" />
        {/* CTA */}
        <Skeleton className="h-12 w-48 rounded-full mt-8" />
      </div>

      {/* Marquee strip skeleton */}
      <div className="absolute bottom-0 left-0 w-full h-[32vh] sm:h-[38vh] flex items-end pb-4 gap-4 sm:gap-6 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_85%,transparent)]">
        {Array.from({ length: 9 }).map((_, i) => (
          <div
            key={i}
            className="relative aspect-[3/4] h-44 sm:h-60 md:h-72 flex-shrink-0 rounded-2xl overflow-hidden"
            style={{ rotate: `${i % 2 === 0 ? -2 : 5}deg` }}
          >
            <Skeleton className="absolute inset-0 rounded-2xl" />
          </div>
        ))}
      </div>
    </section>
  );
}

function ProductCardSkeleton() {
  return (
    <div className="rounded-xl border border-mahogany/8 overflow-hidden bg-white/70">
      <Skeleton className="aspect-[4/3] sm:aspect-square w-full rounded-none" />
      <div className="p-2.5 sm:p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-12" />
        </div>
        <Skeleton className="hidden sm:block h-3 w-full" />
        <Skeleton className="hidden sm:block h-3 w-3/4" />
      </div>
    </div>
  );
}

function FeaturedCardSkeleton() {
  return (
    <div className="w-full max-w-md mx-auto rounded-xl border border-gold/20 overflow-hidden bg-white/70">
      <Skeleton className="aspect-[4/3] sm:aspect-square w-full rounded-none" />
      <div className="p-4 sm:p-6 space-y-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-10 w-full mt-2 rounded-sm" />
      </div>
    </div>
  );
}

function ProductGridSkeleton() {
  return (
    <section className="pt-8 pb-20 sm:pb-28">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <div className="mb-14 space-y-3">
          <Skeleton className="h-3 w-6" />
          <Skeleton className="h-10 sm:h-14 w-64" />
          <Skeleton className="h-4 w-72" />
        </div>

        {/* Featured card */}
        <div className="flex justify-center mb-10">
          <FeaturedCardSkeleton />
        </div>

        {/* Divider */}
        <div className="flex items-center gap-4 mb-10">
          <div className="flex-1 h-px bg-mahogany/10" />
          <Skeleton className="h-3 w-28" />
          <div className="flex-1 h-px bg-mahogany/10" />
        </div>

        {/* Card grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

function BundleSectionSkeleton() {
  return (
    <section className="py-16 sm:py-20 border-t border-mahogany/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12 space-y-3 flex flex-col items-center">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-9 sm:h-11 w-80" />
          <Skeleton className="h-4 w-72" />
          <Skeleton className="h-4 w-56" />
        </div>

        {/* Bundle cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6 max-w-5xl mx-auto">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-mahogany/15 overflow-hidden bg-white/70">
              <Skeleton className="aspect-[4/3] w-full rounded-none" />
              <div className="p-5 sm:p-6 space-y-3">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-3 w-40" />
                <div className="space-y-2 pt-2">
                  {Array.from({ length: i === 1 ? 5 : i === 2 ? 3 : 2 }).map((_, j) => (
                    <Skeleton key={j} className="h-8 w-full rounded-md" />
                  ))}
                </div>
                <Skeleton className="h-10 w-full rounded-md mt-2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function HomeLoading() {
  return (
    <>
      <HeroSkeleton />
      <ProductGridSkeleton />
      <BundleSectionSkeleton />
    </>
  );
}
