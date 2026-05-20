import { Skeleton } from "@/components/ui/Skeleton";

function ImageGallerySkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {/* Main image */}
      <Skeleton className="aspect-square w-full rounded-2xl" />
      {/* Thumbnails */}
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="aspect-square rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function ProductDetailsSkeleton() {
  return (
    <div className="flex flex-col justify-center space-y-5">
      {/* Back link */}
      <Skeleton className="h-4 w-36" />
      {/* Badge */}
      <Skeleton className="h-5 w-28 rounded-full" />
      {/* Title */}
      <Skeleton className="h-12 sm:h-14 w-3/4" />
      {/* Tagline */}
      <Skeleton className="h-4 w-56" />
      {/* Price */}
      <Skeleton className="h-10 w-24" />
      {/* Stars */}
      <Skeleton className="h-5 w-32" />
      {/* Divider */}
      <div className="w-12 h-0.5 bg-gold/30" />
      {/* Description */}
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
      {/* Scent profile */}
      <div className="space-y-3">
        <Skeleton className="h-3 w-24" />
        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, col) => (
            <div key={col} className="space-y-2">
              <Skeleton className="h-3 w-10" />
              {Array.from({ length: 3 }).map((_, row) => (
                <Skeleton key={row} className="h-7 w-full rounded-full" />
              ))}
            </div>
          ))}
        </div>
      </div>
      {/* Detail pills */}
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-6 w-16 rounded-full" />
        <Skeleton className="h-6 w-36 rounded-full" />
        <Skeleton className="h-6 w-28 rounded-full" />
      </div>
      {/* CTA */}
      <Skeleton className="h-12 w-full rounded-sm" />
      {/* Shipping note */}
      <Skeleton className="h-4 w-72" />
    </div>
  );
}

function ReviewsSkeleton() {
  return (
    <section className="py-16 sm:py-24 border-t border-mahogany/8 bg-[#fdfaf6]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <div className="mb-12 space-y-3">
          <Skeleton className="h-3 w-6" />
          <Skeleton className="h-9 sm:h-11 w-80" />
        </div>

        {/* Rating summary card */}
        <div className="flex flex-col sm:flex-row items-start gap-8 mb-14 p-7 bg-white border border-mahogany/10 rounded-2xl">
          <div className="text-center space-y-2">
            <Skeleton className="h-16 w-20 mx-auto" />
            <Skeleton className="h-4 w-24 mx-auto" />
            <Skeleton className="h-3 w-16 mx-auto" />
          </div>
          <div className="flex-1 w-full space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-3 w-4 flex-shrink-0" />
                <Skeleton className="h-3 w-3 flex-shrink-0" />
                <Skeleton className="flex-1 h-1.5 rounded-full" />
                <Skeleton className="h-3 w-3 flex-shrink-0" />
              </div>
            ))}
          </div>
        </div>

        {/* Review cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-16">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white border border-mahogany/8 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <div className="h-px bg-mahogany/6" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function ProductLoading() {
  return (
    <>
      <section className="py-12 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16">
            <ImageGallerySkeleton />
            <ProductDetailsSkeleton />
          </div>
        </div>
      </section>
      <ReviewsSkeleton />
    </>
  );
}
