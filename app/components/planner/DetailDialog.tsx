import { memo } from "react";
import { Dialog } from "radix-ui";
import { useSheetSwipe } from "./useSheetSwipe";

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
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const { sheetRef, backdropRef } = useSheetSwipe(() => onOpenChange(false));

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
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col gap-6 overflow-y-auto overscroll-contain rounded-t-[28px] bg-white p-6 text-ink shadow-xl will-change-transform focus:outline-none motion-safe:max-sm:data-[state=closed]:animate-sheet-out motion-safe:max-sm:data-[state=open]:animate-sheet-in sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(640px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px] sm:p-8 sm:will-change-auto"
        >
          <div aria-hidden className="mx-auto -mt-3 -mb-3 h-1.5 w-10 shrink-0 rounded-full bg-line-strong sm:hidden" />
          <DetailDialogBody open={open} title={title} description={description}>
            {children}
          </DetailDialogBody>
          <Dialog.Close asChild>
            <button
              type="button"
              className="inline-flex h-12 items-center justify-center self-end rounded-full bg-ink px-7 text-[15px] font-semibold text-white transition hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Klaar
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
