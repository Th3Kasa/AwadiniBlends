"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { useCartStore } from "@/store/cart";
import { formatCurrency, getBundleUnitPrice } from "@/lib/utils";
import { getProductImages } from "@/lib/scent-images";
import { BLUR_URL } from "@/lib/blur-placeholder";

// Bundle tier labels shown in the drawer header badge
function getBundleLabel(totalQty: number): { label: string; colour: string } | null {
  if (totalQty >= 5) return { label: "Collection · $9/scent + Free Shipping", colour: "text-gold" };
  if (totalQty >= 3) return { label: "Trio · $10/scent + Free Shipping",       colour: "text-gold" };
  if (totalQty >= 2) return { label: "Duo · $11/scent",                        colour: "text-mahogany/60" };
  return null;
}

export function CartDrawer() {
  const [hydrated, setHydrated] = useState(false);
  const isOpen        = useCartStore((s) => s.isOpen);
  const items         = useCartStore((s) => s.items);
  const closeCart     = useCartStore((s) => s.closeCart);
  const removeItem    = useCartStore((s) => s.removeItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);

  useEffect(() => { setHydrated(true); }, []);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  if (!hydrated) return null;

  const totalQty      = items.reduce((sum, i) => sum + i.quantity, 0);
  const unitPrice     = getBundleUnitPrice(totalQty);
  const isBundleFree  = totalQty >= 3;
  const bundleLabel   = getBundleLabel(totalQty);
  // How many more to reach the next tier
  const toNextFree    = totalQty < 3 ? 3 - totalQty : 0;

  // Subtotal uses the bundle-discounted price, not the base $12
  const subtotal = items.reduce((sum, i) => sum + unitPrice * i.quantity, 0);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={closeCart}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="fixed top-0 right-0 z-50 h-full w-full max-w-md bg-ivory border-l border-mahogany/10 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-mahogany/10">
              <div>
                <h2 className="font-sans font-medium text-xl text-mahogany">Your Bag</h2>
                {bundleLabel && (
                  <p className={`text-xs mt-0.5 font-medium ${bundleLabel.colour}`}>
                    ✦ {bundleLabel.label}
                  </p>
                )}
              </div>
              <button
                onClick={closeCart}
                className="p-2 text-mahogany/70 hover:text-mahogany transition-colors focus-visible:outline-none focus-visible:text-gold"
                aria-label="Close cart"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                  strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Free surprise gift banner — shown when bundle (2+ items) */}
            {totalQty >= 2 && (
              <div className="mx-6 mt-4 px-4 py-3 rounded-md bg-gold/10 border border-gold/30 flex items-center gap-2">
                <span className="text-base flex-shrink-0">🎁</span>
                <p className="text-xs text-mahogany/80">
                  <span className="text-gold font-medium">Free surprise scent included</span> — we&apos;ll add a complimentary fragrance to your order
                </p>
              </div>
            )}

            {/* Upsell nudge — only when 1 item */}
            {items.length > 0 && toNextFree > 0 && (
              <div className="mx-6 mt-4 px-4 py-3 rounded-md bg-gold/8 border border-gold/20 flex items-center gap-2">
                <span className="text-gold text-sm flex-shrink-0">✦</span>
                <p className="text-xs text-mahogany/80">
                  Add <span className="text-gold font-medium">{toNextFree} more {toNextFree === 1 ? "fragrance" : "fragrances"}</span> for{" "}
                  <span className="text-gold font-medium">free shipping + ${totalQty >= 2 ? "10" : "11"} → $10/scent</span>
                </p>
              </div>
            )}

            {/* Items */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                    strokeWidth={1} stroke="currentColor" className="w-16 h-16 text-mahogany/30 mb-4">
                    <path strokeLinecap="round" strokeLinejoin="round"
                      d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
                  </svg>
                  <p className="text-mahogany text-sm mb-2">Your bag is empty</p>
                  <p className="text-mahogany/50 text-sm">Discover our artisanal collection</p>
                </div>
              ) : (
                <ul className="space-y-5">
                  {items.map((item) => {
                    const lineTotal = unitPrice * item.quantity;
                    const wasTotal  = item.scent.price * item.quantity;
                    const saving    = wasTotal - lineTotal;

                    return (
                      <li key={item.scent.slug}
                        className="flex gap-4 pb-5 border-b border-mahogany/10 last:border-0">
                        <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-smoke flex-shrink-0">
                          <Image src={getProductImages(item.scent.slug)[0]} alt={item.scent.name}
                            fill className="object-cover" sizes="80px" placeholder="blur" blurDataURL={BLUR_URL} />
                        </div>

                        <div className="flex-1 min-w-0">
                          <h3 className="font-sans font-medium text-sm text-mahogany truncate">
                            {item.scent.name}
                          </h3>
                          <p className="text-xs text-mahogany/50 mt-0.5">{item.scent.weight}</p>

                          {/* Price — show discounted price and strikethrough if saving */}
                          <div className="flex items-baseline gap-2 mt-1">
                            <span className="text-sm text-gold font-medium">
                              {formatCurrency(lineTotal)}
                            </span>
                            {saving > 0 && (
                              <>
                                <span className="text-xs text-mahogany/35 line-through">
                                  {formatCurrency(wasTotal)}
                                </span>
                                <span className="text-xs text-gold/70">
                                  −{formatCurrency(saving)}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Quantity controls */}
                          <div className="flex items-center gap-3 mt-2">
                            <button
                              onClick={() => updateQuantity(item.scent.slug, item.quantity - 1)}
                              className="w-7 h-7 rounded-sm border border-mahogany/15 text-mahogany/70
                                hover:border-gold hover:text-gold transition-colors flex items-center
                                justify-center text-sm focus-visible:outline-none focus-visible:border-gold"
                              aria-label="Decrease quantity"
                            >
                              &minus;
                            </button>
                            <span className="text-sm text-mahogany w-4 text-center">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.scent.slug, item.quantity + 1)}
                              className="w-7 h-7 rounded-sm border border-mahogany/15 text-mahogany/70
                                hover:border-gold hover:text-gold transition-colors flex items-center
                                justify-center text-sm focus-visible:outline-none focus-visible:border-gold"
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                            <button
                              onClick={() => removeItem(item.scent.slug)}
                              className="ml-auto text-mahogany/40 hover:text-red-400 transition-colors
                                focus-visible:outline-none focus-visible:text-red-400"
                              aria-label="Remove item"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                                strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round"
                                  d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="px-6 py-5 border-t border-mahogany/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-mahogany/70">Subtotal</span>
                  <span className="font-sans font-semibold text-xl text-gold">{formatCurrency(subtotal)}</span>
                </div>

                {/* Shipping line */}
                <div className="flex items-start justify-between text-xs text-mahogany/50">
                  <span>Shipping</span>
                  {isBundleFree
                    ? <span className="text-gold font-medium">Free ✓</span>
                    : <span className="text-right">Calculated at checkout via Australia Post</span>
                  }
                </div>

                {/* Local pickup callout */}
                <div className="rounded-md bg-mahogany/5 border border-mahogany/10 px-3 py-2.5 text-xs text-mahogany/70 leading-relaxed">
                  <span className="font-medium text-mahogany">Prefer local pickup?</span> DM us on{" "}
                  <a href="https://www.instagram.com/awadini.au" target="_blank" rel="noopener noreferrer"
                    className="text-gold hover:underline font-medium">Instagram</a>{" "}
                  or{" "}
                  <a href="https://www.tiktok.com/@awadini.au" target="_blank" rel="noopener noreferrer"
                    className="text-gold hover:underline font-medium">TikTok</a>{" "}
                  to arrange collection.
                </div>

                <Link
                  href="/checkout"
                  onClick={closeCart}
                  className="btn-primary block w-full text-center"
                >
                  Proceed to Checkout
                </Link>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
