"use client";

import { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { useCartStore } from "@/store/cart";
import { formatCurrency } from "@/lib/utils";
import scentsData from "@/data/scents.json";
import type { Scent } from "@/types";

const allScents = scentsData as Scent[];
// Only show non-hidden scents in the picker — hidden scents are reserved as surprise gifts
const pickableScents = allScents.filter((s) => !s.hidden);

// Order: Duo | Collection (Most Popular, centre) | Trio
const BUNDLES = [
  {
    id: "duo",
    name: "The Duo",
    subtitle: "Any 2 scents",
    qty: 2,
    unitPrice: 11,
    basePrice: 12,
    badge: undefined as string | undefined,
    highlight: false,
  },
  {
    id: "collection",
    name: "The Collection",
    subtitle: "Any 5 scents",
    qty: 5,
    unitPrice: 9,
    basePrice: 12,
    badge: "Most Popular",
    highlight: true,
  },
  {
    id: "trio",
    name: "The Trio",
    subtitle: "Any 3 scents",
    qty: 3,
    unitPrice: 10,
    basePrice: 12,
    badge: undefined as string | undefined,
    highlight: false,
  },
];

const BUNDLE_PREVIEWS: Record<string, string[]> = {
  duo:        ["/images/scents/Honeysuckle/honeysuckle_1.png", "/images/scents/Oud%20Essence/oud_essence_1.png"],
  collection: ["/images/scents/Rose%20Geranium/rose_geranium_1.png", "/images/scents/Vanilla/vanilla_1.png", "/images/scents/Tea%20Rose/tea_rose_1.png"],
  trio:       ["/images/scents/Strawberry%20Rose/strawberry_rose_1.png", "/images/scents/Forget%20me%20not/forget_me_not_1.png", "/images/scents/Rose%20Geranium/rose_geranium_1.png"],
};

type Slots = Record<string, (string | "")[]>;

function emptySlots(preselectedSlug?: string): Slots {
  return Object.fromEntries(
    BUNDLES.map((b) => {
      const slots = Array<string | "">(b.qty).fill("");
      if (preselectedSlug) slots[0] = preselectedSlug;
      return [b.id, slots];
    })
  );
}

export function BundleSection({ preselectedSlug }: { preselectedSlug?: string } = {}) {
  const [slots, setSlots] = useState<Slots>(() => emptySlots(preselectedSlug));

  const addItem = useCartStore((s) => s.addItem);
  const openCart = useCartStore((s) => s.openCart);

  const setSlot = (bundleId: string, slotIndex: number, value: string) => {
    setSlots((prev) => {
      const next = [...prev[bundleId]];
      next[slotIndex] = value;
      return { ...prev, [bundleId]: next };
    });
  };

  const handleAddBundle = (bundleId: string, qty: number, unitPrice: number) => {
    const selected = slots[bundleId];
    if (selected.some((s) => s === "")) return;
    selected.forEach((slug) => {
      const scent = allScents.find((s) => s.slug === slug)!;
      addItem({ ...scent, price: unitPrice });
    });
    setSlots((prev) => ({
      ...prev,
      [bundleId]: emptySlots(preselectedSlug)[bundleId],
    }));
    openCart();
  };

  return (
    <section id="bundles" className="py-16 sm:py-20 border-t border-mahogany/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <p className="text-gold text-xs tracking-[0.3em] uppercase mb-3">
            Bundle &amp; Save
          </p>
          <h2 className="font-sans font-bold text-2xl sm:text-3xl md:text-4xl text-mahogany tracking-wider uppercase">
            Build Your Scent Collection
          </h2>
          <p className="text-mahogany/70 text-base mt-3 max-w-sm mx-auto leading-7">
            {preselectedSlug
              ? `${allScents.find((s) => s.slug === preselectedSlug)?.name} is already in your bundle — pick the rest below.`
              : "Stock your car, give as a gift, or mix scents across different vehicles. The more you bundle, the more you save."}
          </p>
        </motion.div>

        {/* Bundle Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6 max-w-5xl mx-auto">
          {BUNDLES.map((bundle, i) => {
            const total = bundle.unitPrice * bundle.qty;
            const rrp = bundle.basePrice * bundle.qty;
            const saving = rrp - total;
            const selected = slots[bundle.id];
            const isReady = selected.every((s) => s !== "");
            const filledCount = selected.filter((s) => s !== "").length;
            const remaining = bundle.qty - filledCount;

            return (
              <motion.div
                key={bundle.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: i * 0.1 }}
                className={`relative rounded-xl border flex flex-col overflow-hidden transition-shadow duration-300 ${
                  bundle.highlight
                    ? "border-gold/50 bg-gradient-to-b from-[#fdf6e8] to-[#fdfaf3] shadow-xl shadow-gold/15 sm:scale-[1.02]"
                    : "border-mahogany/15 bg-white/70"
                }`}
              >
                {/* Badge */}
                {bundle.badge && (
                  <div
                    className={`absolute top-0 right-0 text-[10px] tracking-widest uppercase font-medium px-3 py-1 rounded-bl-lg ${
                      bundle.highlight ? "bg-gold text-obsidian" : "bg-mahogany/10 text-mahogany/70"
                    }`}
                  >
                    {bundle.badge}
                  </div>
                )}

                {/* Preview image strip */}
                <div className="px-5 pt-5 pb-2 flex items-center gap-0">
                  {BUNDLE_PREVIEWS[bundle.id].map((src, idx) => (
                    <div
                      key={idx}
                      className="relative w-10 h-10 rounded-full border-2 border-white overflow-hidden shadow-sm flex-shrink-0"
                      style={{ marginLeft: idx === 0 ? 0 : "-10px", zIndex: idx }}
                    >
                      <Image src={src} alt="" fill className="object-cover" sizes="40px" />
                    </div>
                  ))}
                  {bundle.id === "collection" && (
                    <div className="relative w-10 h-10 rounded-full border-2 border-white bg-gold/15 flex items-center justify-center flex-shrink-0 text-[10px] text-gold font-semibold" style={{ marginLeft: "-10px", zIndex: 3 }}>
                      +2
                    </div>
                  )}
                </div>

                <div className="p-5 sm:p-6 flex flex-col flex-1">
                  {/* Price header */}
                  <div className="mb-5 pr-16">
                    <h3 className="font-sans font-bold text-lg text-mahogany mb-1 tracking-wider uppercase">{bundle.name}</h3>
                    <div className="flex items-end gap-2">
                      <span
                        className={`font-sans font-semibold text-2xl leading-none ${
                          bundle.highlight ? "text-gold" : "text-mahogany"
                        }`}
                      >
                        {formatCurrency(total)}
                      </span>
                      <span className="text-mahogany/50 text-sm line-through leading-none mb-0.5">
                        {formatCurrency(rrp)}
                      </span>
                    </div>
                    <p className="text-xs text-gold mt-0.5">
                      Save {formatCurrency(saving)} &middot; {formatCurrency(bundle.unitPrice)} per scent
                    </p>
                  </div>

                  {/* Scent slot selectors */}
                  <div className="flex-1 mb-4 space-y-2">
                    <p
                      className={`text-xs uppercase tracking-wider mb-3 font-medium ${
                        isReady ? "text-gold" : "text-mahogany/70"
                      }`}
                    >
                      {isReady
                        ? "✓ All scents selected"
                        : remaining === bundle.qty
                          ? `Choose ${bundle.qty} scents`
                          : `${remaining} more to go`}
                    </p>

                    {selected.map((value, slotIndex) => {
                      const isLocked = slotIndex === 0 && !!preselectedSlug;

                      return (
                        <div key={slotIndex} className="relative">
                          {isLocked ? (
                            <div className="w-full px-3 py-2 rounded-md border border-gold/50 bg-gold/10 text-gold text-xs flex items-center justify-between">
                              <span>{allScents.find((s) => s.slug === preselectedSlug)?.name}</span>
                              <span className="text-gold/60 text-[10px]">included</span>
                            </div>
                          ) : (
                            <>
                              <select
                                value={value}
                                onChange={(e) => setSlot(bundle.id, slotIndex, e.target.value)}
                                className={`w-full px-3 py-2 rounded-md border text-xs appearance-none cursor-pointer transition-colors duration-150 bg-white pr-7 ${
                                  value
                                    ? "border-gold/40 text-mahogany"
                                    : "border-mahogany/20 text-mahogany/40"
                                } focus:outline-none focus:border-gold/60`}
                              >
                                <option value="">— Pick a scent —</option>
                                {pickableScents.map((scent) => (
                                  <option
                                    key={scent.slug}
                                    value={scent.slug}
                                  >
                                    {scent.name}
                                  </option>
                                ))}
                              </select>
                              <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
                                <svg className="w-3 h-3 text-mahogany/40" fill="none" viewBox="0 0 12 12">
                                  <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* CTA */}
                  <button
                    onClick={() => handleAddBundle(bundle.id, bundle.qty, bundle.unitPrice)}
                    disabled={!isReady}
                    className={`w-full py-3 text-xs tracking-[0.15em] uppercase font-medium rounded-md transition-all duration-300 ${
                      bundle.highlight
                        ? isReady
                          ? "bg-gold text-obsidian hover:bg-[#d4b87d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
                          : "bg-gold/30 text-obsidian/50 cursor-not-allowed"
                        : isReady
                          ? "border border-gold/60 text-gold hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                          : "border border-mahogany/20 text-mahogany/40 cursor-not-allowed"
                    }`}
                  >
                    {isReady
                      ? "Add Bundle to Bag"
                      : `Select ${remaining} more scent${remaining !== 1 ? "s" : ""}`}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
          className="mt-10 text-center space-y-2"
        >
          <p className="inline-flex items-center gap-2 bg-gold/10 border border-gold/25 text-gold text-xs px-4 py-2 rounded-full font-medium">
            🎁 Every bundle ships with a complimentary surprise scent
          </p>
          <p className="text-mahogany/60 text-xs">
            Handcrafted to order &middot; Ships via Australia Post &middot; 1–2 business days dispatch
          </p>
        </motion.div>
      </div>
    </section>
  );
}
