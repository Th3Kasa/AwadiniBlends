"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { getProductImages } from "@/lib/scent-images";
import { BLUR_URL } from "@/lib/blur-placeholder";

interface Props {
  slug: string;
  name: string;
}

export function ProductImageGallery({ slug, name }: Props) {
  const images = getProductImages(slug);

  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState(0);

  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    setIsMobile(window.matchMedia("(max-width: 768px)").matches);
  }, []);

  const dragStartX = useRef<number | null>(null);
  const isDragging = useRef(false);

  const navigate = (next: number) => {
    const clamped = (next + images.length) % images.length;
    setDirection(next > active || (active === images.length - 1 && next === 0) ? 1 : -1);
    setActive(clamped);
  };

  const variants = {
    enter: (dir: number) => ({ x: dir > 0 ? "100%" : "-100%", opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit:  (dir: number) => ({ x: dir > 0 ? "-100%" : "100%", opacity: 0 }),
  };

  // Shared drag handlers (mouse + touch)
  const onDragStart = (clientX: number) => {
    dragStartX.current = clientX;
    isDragging.current = false;
  };

  const onDragMove = (clientX: number) => {
    if (dragStartX.current !== null && Math.abs(clientX - dragStartX.current) > 5) {
      isDragging.current = true;
    }
  };

  const onDragEnd = (clientX: number) => {
    if (dragStartX.current === null) return;
    const delta = clientX - dragStartX.current;
    if (Math.abs(delta) > 40) {
      navigate(delta < 0 ? active + 1 : active - 1);
    }
    dragStartX.current = null;
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Main image */}
      <div
        className="relative aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-[#ede8df] to-[#e0d8cc] ring-1 ring-mahogany/8 cursor-grab active:cursor-grabbing select-none"
        /* Touch */
        onTouchStart={(e) => onDragStart(e.touches[0].clientX)}
        onTouchMove={(e)  => onDragMove(e.touches[0].clientX)}
        onTouchEnd={(e)   => onDragEnd(e.changedTouches[0].clientX)}
        /* Mouse */
        onMouseDown={(e)  => onDragStart(e.clientX)}
        onMouseMove={(e)  => onDragMove(e.clientX)}
        onMouseUp={(e)    => onDragEnd(e.clientX)}
        onMouseLeave={(e) => { if (dragStartX.current !== null) onDragEnd(e.clientX); }}
      >
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={active}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={isMobile
              ? { type: "spring", stiffness: 500, damping: 38, mass: 0.6 }
              : { type: "spring", stiffness: 380, damping: 32, mass: 0.8 }
            }
            className="absolute inset-0 pointer-events-none"
          >
            <Image
              src={images[active]}
              alt={`${name} luxury car fragrance oil by Awadini`}
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
              priority
              placeholder="blur"
              blurDataURL={BLUR_URL}
            />
          </motion.div>
        </AnimatePresence>

        {images.length > 1 && (
          <>
            <button
              onClick={(e) => { if (!isDragging.current) { e.stopPropagation(); navigate(active - 1); } }}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/70 backdrop-blur-sm flex items-center justify-center text-mahogany/60 hover:bg-white/90 transition-all z-10"
              aria-label="Previous image"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path fillRule="evenodd" d="M12.79 5.23a.75.75 0 0 1-.02 1.06L8.832 10l3.938 3.71a.75.75 0 1 1-1.04 1.08l-4.5-4.25a.75.75 0 0 1 0-1.08l4.5-4.25a.75.75 0 0 1 1.06.02Z" clipRule="evenodd" />
              </svg>
            </button>
            <button
              onClick={(e) => { if (!isDragging.current) { e.stopPropagation(); navigate(active + 1); } }}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/70 backdrop-blur-sm flex items-center justify-center text-mahogany/60 hover:bg-white/90 transition-all z-10"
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
                  onClick={() => navigate(i)}
                  className={`w-1.5 h-1.5 rounded-full transition-all duration-200 ${
                    i === active ? "bg-gold w-4" : "bg-white/60"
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
            onClick={() => navigate(i)}
            className={`relative aspect-square rounded-xl overflow-hidden bg-gradient-to-br from-[#ede8df] to-[#e0d8cc] ring-1 transition-all duration-200 ${
              active === i
                ? "ring-gold ring-2"
                : "ring-mahogany/8 hover:ring-mahogany/20"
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
            />
          </button>
        ))}
      </div>
    </div>
  );
}
