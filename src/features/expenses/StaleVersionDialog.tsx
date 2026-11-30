import { Button } from "../../ui/primitives/Button";
import { Dialog, DialogContent } from "../../ui/primitives/Dialog";

type StaleVersionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReload: () => void;
  isReloading?: boolean;
};

export function StaleVersionDialog({
  open,
  onOpenChange,
  onReload,
  isReloading = false
}: StaleVersionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="This expense changed"
        description="Someone else saved an edit while you were working. Reload the latest version before saving again."
        footer={
          <>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Keep editing
            </Button>
            <Button onClick={onReload} isLoading={isReloading} loadingLabel="Reloading…">
              Reload latest
            </Button>
          </>
        }
      >
        <p className="dialog__body-copy">
          Reloading replaces your unsaved changes with the version that is already on the record.
        </p>
      </DialogContent>
    </Dialog>
  );
}
