"use client";

import { useEffect, useRef } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Send,
  X,
} from "lucide-react";
import type { FormEvent } from "react";

export const MAX_COMMENT_LENGTH = 500;

export interface CommentFeedback {
  type: "success" | "error";
  message: string;
}

interface CommentModalProps {
  open: boolean;
  onClose: () => void;
  name: string;
  onNameChange: (value: string) => void;
  comment: string;
  onCommentChange: (value: string) => void;
  feedback: CommentFeedback | null;
  isSubmitting: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export default function CommentModal({
  open,
  onClose,
  name,
  onNameChange,
  comment,
  onCommentChange,
  feedback,
  isSubmitting,
  onSubmit,
}: CommentModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => nameInputRef.current?.focus(), 50);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable || focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="comment-modal-title"
      aria-describedby="comment-modal-description"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-sm p-4 animate-in fade-in duration-200"
    >
      <div
        ref={dialogRef}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-[0_24px_70px_-20px_rgba(15,23,42,0.35)] relative overflow-hidden animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="comment-modal-title"
                className="text-base sm:text-lg font-semibold text-slate-900"
              >
                Komentar Pengunjung
              </h3>
              <p
                id="comment-modal-description"
                className="text-xs text-slate-500"
              >
                Pesan Anda akan tampil pada teks berjalan di bawah.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
            title="Tutup Modal"
            aria-label="Tutup modal komentar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="comment-name"
              className="text-sm font-medium text-slate-700 flex items-center justify-between"
            >
              <span>Nama / Alias</span>
              <span className="text-xs text-slate-400">Maks. 60 karakter</span>
            </label>
            <input
              id="comment-name"
              ref={nameInputRef}
              type="text"
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="Nama Anda..."
              maxLength={60}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="comment-content"
              className="text-sm font-medium text-slate-700 flex items-center justify-between"
            >
              <span>Komentar atau Testimoni</span>
              <span className="text-xs text-slate-400">
                {comment.length}/{MAX_COMMENT_LENGTH}
              </span>
            </label>
            <textarea
              id="comment-content"
              rows={3}
              value={comment}
              onChange={(event) => onCommentChange(event.target.value)}
              placeholder="Tuliskan komentar atau testimoni Anda..."
              maxLength={MAX_COMMENT_LENGTH}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all outline-none resize-none"
            />
          </div>

          {feedback && (
            <div
              role="status"
              className={`p-3 rounded-xl text-sm flex items-center gap-2 ${
                feedback.type === "success"
                  ? "bg-emerald-50 border border-emerald-200 text-emerald-700"
                  : "bg-rose-50 border border-rose-200 text-rose-700"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50 transition-all shadow-sm cursor-pointer shrink-0"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengirim...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Kirim</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
