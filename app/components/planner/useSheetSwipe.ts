import { useCallback, useEffect, useRef } from "react";

const DRAG_THRESHOLD = 6;
const DISMISS_DISTANCE = 0.3;
const DISMISS_VELOCITY = 0.5;
const SNAP_BACK = "320ms cubic-bezier(0.32, 0.72, 0, 1)";
const NO_DRAG = "input, textarea, select, [data-no-sheet-swipe]";

/** Swipe a mobile bottom sheet down to dismiss it. Attach the refs to the sheet and its backdrop. */
export function useSheetSwipe(onDismiss: () => void) {
  const dismiss = useRef(onDismiss);
  const backdropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dismiss.current = onDismiss;
  });

  const sheetRef = useCallback((sheet: HTMLDivElement | null) => {
    if (!sheet) return;

    let tracking = false;
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let offset = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocity = 0;

    const paint = (y: number, transition: string) => {
      const backdrop = backdropRef.current;
      const opacity = 1 - Math.min(y / sheet.offsetHeight, 1);
      sheet.style.transition = transition && `transform ${transition}`;
      sheet.style.transform = `translateY(${y}px)`;
      sheet.style.setProperty("--sheet-y", `${y}px`);
      if (backdrop) {
        backdrop.style.transition = transition && `opacity ${transition}`;
        backdrop.style.opacity = String(opacity);
        backdrop.style.setProperty("--backdrop-opacity", String(opacity));
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      tracking =
        event.touches.length === 1 &&
        sheet.scrollTop <= 0 &&
        !target?.closest(NO_DRAG) &&
        window.matchMedia("(max-width: 639.98px)").matches;
      dragging = false;
      if (!tracking) return;
      startX = event.touches[0].clientX;
      startY = lastY = event.touches[0].clientY;
      lastTime = event.timeStamp;
      offset = velocity = 0;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!tracking) return;
      if (event.touches.length !== 1) {
        tracking = false;
        if (dragging) settle();
        return;
      }
      const { clientX, clientY } = event.touches[0];
      if (!dragging) {
        const dx = Math.abs(clientX - startX);
        const dy = clientY - startY;
        if (dy < -DRAG_THRESHOLD || dx > DRAG_THRESHOLD) tracking = false;
        if (dy <= DRAG_THRESHOLD || !tracking) return;
        dragging = true;
        startY = lastY = clientY;
        lastTime = event.timeStamp;
        // Drop the finished entrance animation so its fill no longer overrides the inline styles.
        sheet.getAnimations().forEach((animation) => animation.cancel());
        backdropRef.current?.getAnimations().forEach((animation) => animation.cancel());
      }
      event.preventDefault();
      const elapsed = event.timeStamp - lastTime;
      if (elapsed > 0) velocity = (clientY - lastY) / elapsed;
      lastY = clientY;
      lastTime = event.timeStamp;
      offset = Math.max(0, clientY - startY);
      paint(offset, "");
    };

    const settle = () => {
      dragging = false;
      const shouldDismiss = offset > sheet.offsetHeight * DISMISS_DISTANCE || (offset > 0 && velocity > DISMISS_VELOCITY);
      if (shouldDismiss) {
        dismiss.current();
        return;
      }
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      paint(0, reduced ? "" : SNAP_BACK);
    };

    const onTouchEnd = () => {
      tracking = false;
      if (dragging) settle();
    };

    const onTouchCancel = () => {
      tracking = false;
      if (!dragging) return;
      dragging = false;
      paint(0, SNAP_BACK);
    };

    sheet.addEventListener("touchstart", onTouchStart, { passive: true });
    sheet.addEventListener("touchmove", onTouchMove, { passive: false });
    sheet.addEventListener("touchend", onTouchEnd);
    sheet.addEventListener("touchcancel", onTouchCancel);
    return () => {
      sheet.removeEventListener("touchstart", onTouchStart);
      sheet.removeEventListener("touchmove", onTouchMove);
      sheet.removeEventListener("touchend", onTouchEnd);
      sheet.removeEventListener("touchcancel", onTouchCancel);
    };
  }, []);

  return { sheetRef, backdropRef };
}
