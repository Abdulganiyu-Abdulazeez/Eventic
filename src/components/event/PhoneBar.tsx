"use client";

import { useEffect, useState } from "react";
import { Gift, Ticket } from "lucide-react";

/** On phones, booking stays one tap away. It steps aside once guests reach the form. */
export function PhoneBar({ template, canBook, booked, onGifts }: { template: string; canBook: boolean; booked: boolean; onGifts?: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const hidden = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) hidden.add(e.target);
        else hidden.delete(e.target);
      }
      setShow(hidden.size === 0);
    });
    document.querySelectorAll("#hero, #rsvp").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [template]);
  const book = canBook && !booked;
  if (!book && !onGifts) return null;
  return (
    <div className="ev-phonebar" data-show={show} inert={!show}>
      {book && (
        <a href="#rsvp" className="ev-btn mk-press">
          <Ticket className="h-5 w-5" />
          Book your seat
        </a>
      )}
      {onGifts && (
        <button type="button" onClick={onGifts} className={`ev-btn mk-press ${book ? "ev-btn-ghost" : ""}`}>
          <Gift className="h-5 w-5" />
          Gifts
        </button>
      )}
    </div>
  );
}
