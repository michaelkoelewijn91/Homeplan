import { memo } from "react";
import { Dialog } from "radix-ui";

import { useT } from "~/i18n/context";
import { useSheetSwipe } from "./useSheetSwipe";

const primaryButtonClass =
  "inline-flex h-12 items-center justify-center rounded-full bg-ink px-7 text-[15px] font-semibold text-white transition hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

type BodyProps = {
  open: boolean;
  title: string;
  description?: string;
  children: React.ReactNode;
};

/** Skips updates while closing, so the content stays visible during the exit animation. */
const DetailDialogBody = memo(
  function DetailDialogBody({ title, description, children }: BodyProps) {
    return (
      <>
        <div className="flex flex-col gap-2">
          <Dialog.Title className="font-display text-2xl font-semibold tracking-[-0.02em]">{title}</Dialog.Title>
          <Dialog.Description className={description ? "text-sm leading-relaxed text-muted-strong" : "sr-only"}>
            {description ?? title}
          </Dialog.Description>
        </div>
        {children}
      </>
    );
  },
  (_previous, next) => !next.open,
);

/** Bottom sheet on mobile, centered dialog from `sm` up, for editing one building part or measure. */
export function DetailDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Turns the footer into Annuleren / Wijzig; without it, changes apply directly and the footer is Klaar. */
  onConfirm?: () => void;
  children: React.ReactNode;
}) {
  const { sheetRef, backdropRef } = useSheetSwipe(() => onOpenChange(false));
  const t = useT();

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          ref={backdropRef}
          className="fixed inset-0 z-40 bg-ink/40 motion-safe:max-sm:data-[state=closed]:animate-backdrop-out motion-safe:max-sm:data-[state=open]:animate-backdrop-in"
        />
        <Dialog.Content
          ref={sheetRef}
          aria-describedby={description ? undefined : undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col gap-6 overflow-x-hidden overflow-y-auto overscroll-contain rounded-t-[28px] bg-white py-6 text-ink shadow-xl will-change-transform focus:outline-none motion-safe:max-sm:data-[state=closed]:animate-sheet-out motion-safe:max-sm:data-[state=open]:animate-sheet-in sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(640px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px] sm:py-8 sm:will-change-auto"
        >
          <div aria-hidden className="mx-auto -mt-3 -mb-3 h-1.5 w-10 shrink-0 rounded-full bg-line-strong sm:hidden" />
          {/* Side padding lives here, not on the scrolling sheet: Safari adds the sheet's end padding after
              full-bleed children (-mx-6, like the option carousel), which made the sheet scroll sideways. */}
          <div className="flex min-w-0 flex-col gap-6 px-6 sm:px-8">
            <DetailDialogBody open={open} title={title} description={description}>
              {children}
            </DetailDialogBody>
          </div>
          {onConfirm ? (
            <div className="sticky -bottom-6 -mb-6 flex items-center justify-between gap-3 border-t border-line bg-white px-6 py-4 sm:-bottom-8 sm:-mb-8 sm:px-8">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="inline-flex h-12 items-center justify-center rounded-full border-[1.5px] border-line-strong bg-white px-7 text-[15px] font-semibold text-ink transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  {t.common.cancel}
                </button>
              </Dialog.Close>
              <Dialog.Close asChild>
                <button type="button" onClick={onConfirm} className={primaryButtonClass}>
                  {t.common.confirm}
                </button>
              </Dialog.Close>
            </div>
          ) : (
            <Dialog.Close asChild>
              <button type="button" className={`${primaryButtonClass} mr-6 self-end sm:mr-8`}>
                {t.common.done}
              </button>
            </Dialog.Close>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
