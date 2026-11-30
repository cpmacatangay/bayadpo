import { Button } from "./Button";
import { Dialog, DialogContent, DialogClose } from "./Dialog";

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  isPending?: boolean;
  tone?: "danger" | "primary";
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  isPending = false,
  tone = "danger"
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={title}
        description={description}
        footer={
          <>
            <DialogClose className="button button--secondary" disabled={isPending}>
              Keep it
            </DialogClose>
            <Button
              variant={tone === "danger" ? "danger" : "primary"}
              onClick={onConfirm}
              isLoading={isPending}
              loadingLabel="Working…"
            >
              {confirmLabel}
            </Button>
          </>
        }
      >
        <p>This cannot be undone.</p>
      </DialogContent>
    </Dialog>
  );
}
