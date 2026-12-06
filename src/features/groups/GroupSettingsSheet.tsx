import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { errorMessage } from "../../lib/errors";
import { Button } from "../../ui/primitives/Button";
import { ConfirmDialog } from "../../ui/primitives/ConfirmDialog";
import { Checkbox, Select } from "../../ui/primitives/Controls";
import { Field, Input } from "../../ui/primitives/Field";
import { describedBy } from "../../ui/primitives/fieldIds";
import { Sheet } from "../../ui/primitives/Sheet";
import { useToast } from "../../ui/primitives/toastContext";
import { archiveGroup, updateGroup } from "./api";
import { groupTypeLabel } from "./groupStyle";
import type { GroupData, GroupSummary } from "./types";

type GroupSettingsSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: GroupData;
  isOwner: boolean;
};

export function GroupSettingsSheet({ open, onOpenChange, data, isOwner }: GroupSettingsSheetProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [name, setName] = useState(data.group.name);
  const [groupType, setGroupType] = useState<GroupSummary["group_type"]>(data.group.group_type);
  const [simplify, setSimplify] = useState(data.group.simplify_by_default);
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName(data.group.name);
    setGroupType(data.group.group_type);
    setSimplify(data.group.simplify_by_default);
    setNameError(null);
    setError(null);
  }, [data.group, open]);

  const saveMutation = useMutation({
    mutationFn: updateGroup,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["group", data.group.id] })
      ]);
      toast("Group updated.");
      onOpenChange(false);
    },
    onError: (mutationError) => setError(errorMessage(mutationError))
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveGroup(data.group.id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["groups"] })
      ]);
      toast("Group archived.");
      setConfirmArchive(false);
      onOpenChange(false);
      navigate("/", { replace: true });
    },
    onError: (mutationError) => {
      setConfirmArchive(false);
      toast(errorMessage(mutationError));
    }
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNameError(null);
    setError(null);
    if (!name.trim()) {
      setNameError("Give the group a name.");
      requestAnimationFrame(() => nameRef.current?.focus());
      return;
    }
    saveMutation.mutate({
      groupId: data.group.id,
      name: name.trim(),
      groupType,
      simplify
    });
  }

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title="Group settings"
        description={
          isOwner
            ? "Only the owner can change these settings."
            : "These settings belong to the group owner."
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="group-settings-form"
              isLoading={saveMutation.isPending}
              loadingLabel="Saving…"
              disabled={!isOwner}
            >
              Save changes
            </Button>
          </>
        }
      >
        <form id="group-settings-form" className="sheet-form" onSubmit={handleSubmit} noValidate>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <Field label="Group name" htmlFor="settings-group-name" error={nameError}>
            <Input
              ref={nameRef}
              id="settings-group-name"
              name="name"
              required
              value={name}
              maxLength={80}
              disabled={!isOwner}
              onChange={(event) => {
                setName(event.target.value);
                setNameError(null);
              }}
              aria-invalid={Boolean(nameError)}
              aria-describedby={describedBy("settings-group-name", {
                error: Boolean(nameError)
              })}
            />
          </Field>
          <Field label="Kind of group" htmlFor="settings-group-type">
            <Select
              id="settings-group-type"
              name="type"
              value={groupType}
              disabled={!isOwner}
              onChange={(event) => setGroupType(event.target.value as GroupSummary["group_type"])}
            >
              {(Object.keys(groupTypeLabel) as GroupSummary["group_type"][]).map((key) => (
                <option key={key} value={key}>
                  {groupTypeLabel[key]}
                </option>
              ))}
            </Select>
          </Field>
          <Checkbox
            label="Simplify debts by default"
            name="simplify"
            checked={simplify}
            disabled={!isOwner}
            onChange={(event) => setSimplify(event.target.checked)}
          />
          <p className="page-note">
            Archiving hides the group from Home and stops new expenses. Nothing is deleted.
          </p>
          {isOwner ? (
            <div className="sheet-danger">
              <div>
                <p className="sheet-danger__title">Danger zone</p>
                <p className="sheet-danger__copy">
                  Archiving keeps the record but removes the group from active lists.
                </p>
              </div>
              <Button variant="danger" type="button" onClick={() => setConfirmArchive(true)}>
                Archive group
              </Button>
            </div>
          ) : null}
        </form>
      </Sheet>

      <ConfirmDialog
        open={confirmArchive}
        onOpenChange={setConfirmArchive}
        title={`Archive “${data.group.name}”?`}
        description="The group leaves Home and no new expenses can be added. The record stays intact."
        confirmLabel="Archive group"
        onConfirm={() => archiveMutation.mutate()}
        isPending={archiveMutation.isPending}
        tone="danger"
        body="You can still read the old expenses through the activity history."
      />
    </>
  );
}
