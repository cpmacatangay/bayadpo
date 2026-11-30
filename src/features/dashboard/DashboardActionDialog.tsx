import { Dialog, DialogClose, DialogContent } from "../../ui/primitives/Dialog";

type DashboardActionDialogProps = {
  kind: "settle" | null;
  onOpenChange: (open: boolean) => void;
};

const copy = {
  settle: {
    title: "Record a payment",
    description: "Payment recording is coming next. Nothing will be saved yet.",
    body: "BayadPo records payments made outside the app. It never moves money."
  }
} as const;

export function DashboardActionDialog({ kind, onOpenChange }: DashboardActionDialogProps) {
  const content = kind ? copy[kind] : null;

  return (
    <Dialog open={Boolean(kind)} onOpenChange={onOpenChange}>
      {content ? (
        <DialogContent
          title={content.title}
          description={content.description}
          footer={<DialogClose className="button">Back to my tab</DialogClose>}
        >
          <p className="dialog__body-copy">{content.body}</p>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
