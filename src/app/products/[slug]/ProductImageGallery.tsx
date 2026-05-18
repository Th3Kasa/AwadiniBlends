"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, useMotionValue, animate } from "framer-motion";
import { getProductImages } from "@/lib/scent-images";
import { BLUR_URL } from "@/lib/blur-placeholder";

interface Props {
  slug: string;
  name: string;
}

export function ProductImageGallery({ slug, name }: Props) {
  const images      = getProductImages(slug);
  const [active, setActive] = useState(0);
  const containerRef        = useRef<HTMLDivElement>(null);
  const x                   = useMotionValue(0);

  // Keep active in a ref so pointer-event closures always see the latest value
  const activeRef   = useRef(0);
  activeRef.current = active;

  const getW = () => containerRef.current?.offsetWidth ?? 0;

  const snapTo = (index: number) => {
    const i = Math.max(0, Math.min(index, images.length - 1));
    setActive(i);
    animate(x, -i * getW(), { type: "spring", stiffness: 420, damping: 42 });
  };

  // Pointer Events handler — works on mouse AND touch, captures pointer so
  // fast drags that leave the element still track correctly.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let startX    = 0;
    let startY    = 0;
    let startVal  = 0;
    let pointerId = -1;
    let decided   = false; // true once we know horizontal vs vertical
    let dragging  = false;

    function onDown(e: PointerEvent) {
      startX   = e.clientX;
      startY   = e.clientY;
      startVal = x.get();
      pointerId = e.pointerId;
      decided  = false;
      dragging = false;
      el!.setPointerCapture(e.pointerId);
    }

    function onMove(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      // Decide horizontal vs vertical on the first meaningful movement
      if (!decided) {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          // Vertical — release capture and let browser scroll
          el!.releasePointerCapture(e.pointerId);
          decided = true;
          return;
        }
        decided  = true;
        dragging = true;
      }

      if (!dragging) return;
      e.preventDefault();

      const w      = getW();
      const maxLeft = -(images.length - 1) * w;
      // Slight resistance past the edges
      let newX = startVal + dx;
      if (newX > 0)        newX = newX * 0.2;
      if (newX < maxLeft)  newX = maxLeft + (newX - maxLeft) * 0.2;
      x.set(newX);
    }

    function onUp(e: PointerEvent) {
      if (e.pointerId !== pointerId || !dragging) return;
      dragging = false;
      const dx = e.clientX - startX;
      if      (dx < -40) snapTo(activeRef.current + 1);
      else if (dx >  40) snapTo(activeRef.current - 1);
      else               snapTo(activeRef.current);
    }

    function onCancel() {
      dragging = false;
      snapTo(activeRef.current);
    }

    el.addEventListener("pointerdown",   onDown,   { passive: true });
    el.addEventListener("pointermove",   onMove,   { passive: false });
    el.addEventListener("pointerup",     onUp,     { passive: true });
    el.addEventListener("pointercancel", onCancel, { passive: true });

    return () => {
      el.removeEventListener("pointerdown",   onDown);
      el.removeEventListener("pointermove",   onMove);
      el.removeEventListener("pointerup",     onUp);
      el.removeEventListener("pointercancel", onCancel);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images.length]);

  // Re-snap when window resizes so x stays in sync
  useEffect(() => {
    const onResize = () => snapTo(activeRef.current);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {/* Main carousel */}
      <div
        ref={containerRef}
        className="relative aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-[#ede8df] to-[#e0d8cc] ring-1 ring-mahogany/8 select-none cursor-grab active:cursor-grabbing"
      >
        {/* Horizontal strip — x driven by useMotionValue */}
        <motion.div
          className="flex h-full"
          style={{ x, width: `${images.length * 100}%` }}
        >
          {images.map((src, i) => (
            <div
              key={src}
              className="relative h-full"
              style={{ width: `${100 / images.length}%` }}
            >
              <Image
                src={src}
                alt={i === 0 ? `${name} luxury car fragrance oil by Awadini` : `${name} view ${i + 1}`}
                fill
                className="object-cover pointer-events-none"
                sizes="(max-width: 1024px) 100vw, 50vw"
                priority={i === 0}
                placeholder="blur"
                blurDataURL={BLUR_URL}
                draggable={false}
              />
            </div>
          ))}
        </motion.div>

        {/* Arrow buttons */}
        {images.length > 1 && (
          <>
            <button
              onClick={() => snapTo(active - 1)}
              disabled={active === 0}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/70 backdrop-blur-sm flex items-center justify-center text-mahogany/60 hover:bg-white/90 disabled:opacity-30 transition-all z-10"
              aria-label="Previous image"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path fillRule="evenodd" d="M12.79 5.23a.75.75 0 0 1-.02 1.06L8.832 10l3.938 3.71a.75.75 0 1 1-1.04 1.08l-4.5-4.25a.75.75 0 0 1 0-1.08l4.5-4.25a.75.75 0 0 1 1.06.02Z" clipRule="evenodd" />
              </svg>
            </button>
            <button
              onClick={() => snapTo(active + 1)}
              disabled={active === images.length - 1}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/70 backdrop-blur-sm flex items-center justify-center text-mahogany/60 hover:bg-white/90 disabled:opacity-30 transition-all z-10"
              aria-label="Next image"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.168 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z" clipRule="evenodd" />
              </svg>
            </button>

            {/* Dot indicators */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
              {images.map((_, i) => (
                <button
                  key={i}
                  onClick={() => snapTo(i)}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    i === active ? "bg-gold w-4" : "bg-white/60 w-1.5"
                  }`}
                  aria-label={`View image ${i + 1}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Thumbnails */}
      <div className="grid grid-cols-3 gap-3">
        {images.map((src, i) => (
          <button
            key={src}
            onClick={() => snapTo(i)}
            className={`relative aspect-square rounded-xl overflow-hidden bg-gradient-to-br from-[#ede8df] to-[#e0d8cc] ring-1 transition-all duration-200 ${
              active === i ? "ring-gold ring-2" : "ring-mahogany/8 hover:ring-mahogany/20"
            }`}
          >
            <Image
              src={src}
              alt={`${name} view ${i + 1}`}
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 33vw, 17vw"
              placeholder="blur"
              blurDataURL={BLUR_URL}
              draggable={false}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
