"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ImageUp, Images, Loader2, Plus } from "lucide-react";
import { api, errorMessage } from "@/lib/client/api";
import { Modal } from "@/components/ui/Modal";

type MediaItem = {
  id: string;
  url: string;
  thumbUrl: string | null;
  originalName: string;
  kind: string;
  alt: string | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (ids: string[]) => void;
  /** ids ya seleccionadas (para marcarlas) */
  selected?: string[];
  single?: boolean;
  kindFilter?: string;
  triggerLabel?: string;
  /** Si se indica, el selector permite subir archivos y entregar los ids al caller. */
  onUploaded?: (ids: string[]) => void | Promise<void>;
  uploadKind?: string;
  uploadLabel?: string;
};

/** Selector visual de la biblioteca de medios. */
export function MediaPicker({
  open,
  onClose,
  onSelect,
  selected = [],
  single = false,
  kindFilter,
  triggerLabel = "Seleccionar imágenes",
  onUploaded,
  uploadKind,
  uploadLabel = "Subir nuevas",
}: Props) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set(selected));
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setChecked(new Set(selected));
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function load(target: number) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(target), limit: "24" });
      if (kindFilter) params.set("kind", kindFilter);
      const res = await api<{ items: MediaItem[]; total: number }>(
        `/api/admin/media?${params.toString()}`
      );
      setItems(res.items);
      setTotal(res.total);
      setPage(target);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function uploadFiles(files: FileList | File[]) {
    if (files.length === 0) return;
    setUploading(true);
    setError("");
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.append("file", file);
        form.append("kind", uploadKind ?? kindFilter ?? "GENERAL");
        const asset = await api<{ id: string }>("/api/admin/media", {
          method: "POST",
          body: form,
        });
        uploaded.push(asset.id);
      }
      if (onUploaded) await onUploaded(uploaded);
      else await load(1);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  function toggle(id: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else {
        if (single) return new Set([id]);
        next.add(id);
      }
      return next;
    });
  }

  function confirm() {
    onSelect([...checked]);
  }

  const pageSize = 24;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <Modal open={open} onClose={onClose} title="Biblioteca de imágenes" size="lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">
          {checked.size} seleccionada{checked.size === 1 ? "" : "s"}
          {single ? " (elige una)" : ""}
        </p>
        <div className="flex gap-2">
          {onUploaded ? (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink-900/10 px-3 text-sm font-medium text-ink-700 hover:bg-bone-100 disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <ImageUp className="size-4" aria-hidden />
                )}
                {uploading ? "Subiendo…" : uploadLabel}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(e) => e.target.files && uploadFiles(e.target.files)}
              />
            </>
          ) : (
            <a
              href="/admin/media"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink-900/10 px-3 text-sm font-medium text-ink-700 hover:bg-bone-100"
            >
              <Plus className="size-4" aria-hidden /> Subir nuevas
            </a>
          )}
          <button
            type="button"
            onClick={confirm}
            disabled={checked.size === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-pine-950 px-4 text-sm font-medium text-bone-50 hover:bg-pine-800 disabled:opacity-50"
          >
            <Check className="size-4" aria-hidden />
            {triggerLabel}
          </button>
        </div>
      </div>

      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading && items.length === 0 ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="size-6 animate-spin text-pine-700" aria-hidden />
        </div>
      ) : items.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 text-ink-400">
          <Images className="size-8" aria-hidden />
          <p className="text-sm">
            No hay imágenes. {onUploaded ? "Sube algunas aquí." : "Sube algunas desde la biblioteca."}
          </p>
        </div>
      ) : (
        <div className="mt-4 grid max-h-[50vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
          {items.map((img) => {
            const isChecked = checked.has(img.id);
            return (
              <button
                key={img.id}
                type="button"
                onClick={() => toggle(img.id)}
                aria-pressed={isChecked}
                className={`group relative aspect-square overflow-hidden rounded-xl border-2 ${
                  isChecked ? "border-gold-500" : "border-transparent hover:border-pine-300"
                }`}
              >
                <img
                  src={img.thumbUrl ?? img.url}
                  alt={img.alt ?? img.originalName}
                  className="h-full w-full object-cover"
                />
                {isChecked && (
                  <span className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-gold-500 text-white">
                    <Check className="size-4" aria-hidden />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            type="button"
            onClick={() => load(Math.max(1, page - 1))}
            disabled={page <= 1}
            className="font-medium text-pine-800 hover:underline disabled:opacity-50"
          >
            ← Anterior
          </button>
          <span className="text-ink-500">
            Página {page} de {totalPages}
          </span>
          <button
            type="button"
            onClick={() => load(Math.min(totalPages, page + 1))}
            disabled={page >= totalPages}
            className="font-medium text-pine-800 hover:underline disabled:opacity-50"
          >
            Siguiente →
          </button>
        </div>
      )}
    </Modal>
  );
}