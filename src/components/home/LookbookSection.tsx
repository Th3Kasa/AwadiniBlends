"use client";

import { motion } from "framer-motion";
import { ScrollTiltedGrid } from "@/components/ui/scroll-tilted-grid";

// One image per scent — mixed to create an editorial pair rhythm
const LOOKBOOK_IMAGES = [
  "/images/scents/Oud%20Essence/oud_essence_1.png",
  "/images/scents/Rose%20Geranium/rose_geranium_1.png",
  "/images/scents/Forget%20me%20not/forget_me_not_1.png",
  "/images/scents/Honeysuckle/honeysuckle_1.png",
  "/images/scents/Strawberry%20Rose/strawberry_rose_1.png",
  "/images/scents/Vanilla/vanilla_1.png",
  "/images/scents/Tea%20Rose/tea_rose_1.png",
  "/images/scents/Musk/musk_1.png",
  "/images/scents/Oud%20Essence/oud_essence_2.png",
  "/images/scents/Rose%20Geranium/rose_geranium_2.png",
  "/images/scents/Forget%20me%20not/forget_me_not_2.png",
  "/images/scents/Honeysuckle/honeysuckle_2.png",
];

export function LookbookSection() {
  return (
    <section className="relative bg-ivory overflow-hidden border-t border-mahogany/10">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="text-center pt-20 px-4"
      >
        <p className="text-gold text-xs tracking-[0.3em] uppercase mb-3">The Collection</p>
        <h2 className="font-sans font-bold text-2xl sm:text-3xl md:text-4xl text-mahogany tracking-wider uppercase">
          Scent Lookbook
        </h2>
        <p className="text-mahogany/60 text-base mt-3 max-w-sm mx-auto leading-7">
          Each blend, crafted by hand in Sydney. Scroll to explore.
        </p>
      </motion.div>

      <ScrollTiltedGrid
        images={LOOKBOOK_IMAGES}
        maxWidth="xl"
        gap={8}
        maxTilt={60}
        maxBlur={6}
        rounded="1rem"
      />
    </section>
  );
}
