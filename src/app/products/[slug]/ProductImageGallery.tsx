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
  const images = getProductImages(slug);

  const [active, setActive]   = useState(0);
  const [width, setWidth]     = useState(0);
  const containerRef          = useRef<HTMLDivElement>(null);
  const x                     = useMotionValue(0);
  // Track x at drag-start so we can compute real-time offset
  const dragStartX            = useRef(0);

  useEffect(() => {
    const measure = () => {
      if (containerRef.current) setWidth(containerRef.current.offsetWidth);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const snapTo = (index: number) => {
    const clamped = Math.max(0, Math.min(index, images.length - 1));
    setActive(clamped);
    animate(x, -clamped * width, {
      type: "spring",
      stiffness: 400,
      damping: 40,
      mass: 0.8,
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Main carousel */}
      <div
        ref={containerRef}
        className="relative aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-[#ede8df] to-[#e0d8cc] ring-1 ring-mahogany/8 select-none cursor-grab active:cursor-grabbing"
        /* Prevent native browser image drag */
        onDragStart={(e) => e.preventDefault()}
      >
        {/* Strip of ALL images — drags as one unit */}
        <motion.div
          className="flex h-full touch-pan-y"
          style={{ x, width: width ? `${images.length * width}px` : "100%" }}
          drag="x"
          dragConstraints={{
            left:  width ? -(images.length - 1) * width : 0,
            right: 0,
          }}
          dragElastic={0.08}
          dragMomentum={false}
          onDragStart={() => { dragStartX.current = x.get(); }}
          onDragEnd={() => {
            const delta = x.get() - dragStartX.current;
            if      (delta < -40) snapTo(active + 1);
            else if (delta >  40) snapTo(active - 1);
            else                  snapTo(active);       // snap back if < threshold
          }}
        >
          {images.map((src, i) => (
            <div
              key={src}
              className="relative h-full flex-shrink-0"
              style={{ width: width ? `${width}px` : "100%" }}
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
