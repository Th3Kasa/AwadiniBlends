"use client";

import { useEffect, useRef } from "react";
import { useCartStore } from "@/store/cart";

function getSessionId(): string {
  if (typeof window === "undefined") return "";
  let sid = sessionStorage.getItem("aw_sid");
  if (!sid) {
    sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.setItem("aw_sid", sid);
  }
  return sid;
}

export function CartSyncer() {
  const items = useCartStore((s) => s.items);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const sessionId = getSessionId();
    if (!sessionId) return;

    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      const payload = items.map((i) => ({
        slug: i.scent.slug,
        name: i.scent.name,
        quantity: i.quantity,
        price: i.scent.price,
      }));

      fetch("/api/cart-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, items: payload }),
      }).catch(() => {});
    }, 3000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [items]);

  return null;
}
