import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../../lib/errors";
import { formatManilaDateTime } from "../../lib/format";
import { queryKeys } from "../../lib/queryKeys";
import { buildPersonPalettes, fallbackPersonPalette } from "../../ui/people";
import { Button } from "../../ui/primitives/Button";
import { ConfirmDialog } from "../../ui/primitives/ConfirmDialog";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";
import { useToast } from "../../ui/primitives/toastContext";
import { deleteComment } from "../expenses/api";
import type { ExpenseComment } from "../expenses/types";
import { CommentComposer } from "./CommentComposer";

type CommentThreadProps = {
  expenseId: string;
  comments: ExpenseComment[];
  viewerId: string;
};

export function CommentThread({ expenseId, comments, viewerId }: CommentThreadProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [target, setTarget] = useState<ExpenseComment | null>(null);

  const palettes = buildPersonPalettes(
    comments.map((comment) => comment.author),
    viewerId
  );

  const mutation = useMutation({
    mutationFn: () => deleteComment(target?.id as string),
    onSuccess: async () => {
      setTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.expense(expenseId) }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["activity"] })
      ]);
      toast("Comment deleted.");
    },
    onError: (error) => {
      setTarget(null);
      toast(errorMessage(error));
    }
  });

  return (
    <>
      {comments.length === 0 ? (
        <p className="history-empty">No comments yet. Start the conversation.</p>
      ) : (
        <ul className="detail-comments" aria-label="Comments">
          {comments.map((comment) => (
            <li className="detail-comment" key={comment.id}>
              <PersonAvatar
                name={comment.author.display_name}
                palette={
                  palettes.get(comment.author.id) ??
                  fallbackPersonPalette(comment.author.id, comment.author.display_name, viewerId)
                }
                size="sm"
              />
              <div className="detail-comment__copy">
                <p className="detail-comment__meta">
                  <strong>{comment.author.display_name}</strong>
                  <span aria-hidden="true"> · </span>
                  <time dateTime={comment.created_at}>
                    {formatManilaDateTime(comment.created_at)}
                  </time>
                </p>
                <p className="detail-comment__body">{comment.body}</p>
                {comment.author.id === viewerId ? (
                  <Button variant="quiet" size="sm" onClick={() => setTarget(comment)}>
                    Delete
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <CommentComposer expenseId={expenseId} />

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => !open && setTarget(null)}
        title="Delete this comment?"
        description={
          target ? `“${target.body.slice(0, 80)}${target.body.length > 80 ? "…" : ""}”` : ""
        }
        confirmLabel="Delete comment"
        onConfirm={() => target && mutation.mutate()}
        isPending={mutation.isPending}
        tone="danger"
        body="The comment disappears from the thread. The activity log still notes that a comment was deleted."
      />
    </>
  );
}
