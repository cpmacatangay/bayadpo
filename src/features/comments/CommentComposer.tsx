import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../../lib/errors";
import { queryKeys } from "../../lib/queryKeys";
import { Button } from "../../ui/primitives/Button";
import { Textarea } from "../../ui/primitives/Controls";
import { useToast } from "../../ui/primitives/toastContext";
import { addComment } from "../expenses/api";

type CommentComposerProps = {
  expenseId: string;
};

export function CommentComposer({ expenseId }: CommentComposerProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const mutation = useMutation({
    mutationFn: () => addComment(expenseId, body.trim()),
    onSuccess: async () => {
      setBody("");
      setError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.expense(expenseId) }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["activity"] })
      ]);
      toast("Comment added.");
    },
    onError: (mutationError) => setError(errorMessage(mutationError))
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!body.trim()) {
      setError("Write a comment first.");
      requestAnimationFrame(() => bodyRef.current?.focus());
      return;
    }
    if (body.trim().length > 1000) {
      setError("Keep the comment to 1,000 characters or fewer.");
      requestAnimationFrame(() => bodyRef.current?.focus());
      return;
    }
    mutation.mutate();
  }

  return (
    <form className="comment-composer" onSubmit={handleSubmit} noValidate>
      {error ? (
        <p className="field__error" id="comment-body-error" role="alert">
          {error}
        </p>
      ) : null}
      <label className="field__label" htmlFor="comment-body">
        Add a comment
      </label>
      <Textarea
        ref={bodyRef}
        id="comment-body"
        name="comment"
        rows={2}
        maxLength={1000}
        required
        placeholder="Say something useful…"
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
          setError(null);
        }}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "comment-body-error" : undefined}
      />
      <div className="comment-composer__actions">
        <span className="comment-composer__count">{body.length}/1000</span>
        <Button
          type="submit"
          size="sm"
          isLoading={mutation.isPending}
          loadingLabel="Posting…"
          disabled={!body.trim()}
        >
          Post comment
        </Button>
      </div>
    </form>
  );
}
