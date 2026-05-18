"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { getProductImages } from "@/lib/scent-images";
import { BLUR_URL } from "@/lib/blur-placeholder";

interface Props {
  slug: string;
  name: string;
}

export function ProductImageGallery({ slug, name }: Props) {
  const images = getProductImages(slug);
  const [active, setActive] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Mouse drag state
  const isDragging = useRef(false);
  const dragStartX = useRef(0);
  const dragScrollLeft = useRef(0);

  const scrollTo = (index: number) => {
    const el = containerRef.current;
    if (!el) return;
    const i = Math.max(0, Math.min(index, images.length - 1));
    el.scrollTo({ left: i * el.offsetWidth, behavior: "smooth" });
  };

  // IntersectionObserver to track active slide
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const slides = Array.from(container.querySelectorAll<HTMLElement>("[data-slide]"));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = slides.indexOf(entry.target as HTMLElement);
            if (idx !== -1) setActive(idx);
          }
        }
      },
      { root: container, threshold: 0.5 }
    );

    slides.forEach((slide) => observer.observe(slide));
    return () => observer.disconnect();
  }, [images.length]);

  // Desktop mouse drag
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onMouseDown = (e: MouseEvent) => {
      isDragging.current = true;
      dragStartX.current = e.clientX;
      dragScrollLeft.current = el.scrollLeft;
      el.style.cursor = "grabbing";
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      e.preventDefault();
      const dx = e.clientX - dragStartX.current;
      el.scrollLeft = dragScrollLeft.current - dx;
    };

    const onMouseUp = () => {
      isDragging.current = false;
      el.style.cursor = "";
    };

    el.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);

    return () => {
      el.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {/* Main carousel */}
      <div className="relative aspect-square rounded-2xl">
        <div
          ref={containerRef}
          className="relative aspect-square rounded-2xl overflow-x-auto snap-x snap-mandatory bg-gradient-to-br from-[#ede8df] to-[#e0d8cc] ring-1 ring-mahogany/8 select-none cursor-grab active:cursor-grabbing flex [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: "none", touchAction: "pan-x" }}
        >
          {images.map((src, i) => (
            <div
              key={src}
              data-slide
              className="relative w-full h-full flex-shrink-0 snap-start"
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
        </div>

        {/* Arrow buttons */}
        {images.length > 1 && (
          <>
            <button
              onClick={() => scrollTo(active - 1)}
              disabled={active === 0}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/70 backdrop-blur-sm flex items-center justify-center text-mahogany/60 hover:bg-white/90 disabled:opacity-30 transition-all z-10"
              aria-label="Previous image"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path fillRule="evenodd" d="M12.79 5.23a.75.75 0 0 1-.02 1.06L8.832 10l3.938 3.71a.75.75 0 1 1-1.04 1.08l-4.5-4.25a.75.75 0 0 1 0-1.08l4.5-4.25a.75.75 0 0 1 1.06.02Z" clipRule="evenodd" />
              </svg>
            </button>
            <button
              onClick={() => scrollTo(active + 1)}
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
                  onClick={() => scrollTo(i)}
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
            onClick={() => scrollTo(i)}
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
