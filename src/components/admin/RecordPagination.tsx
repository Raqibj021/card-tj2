import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

export function useRecordPage<T>(records: T[], resetKey: string, pageSize = 10) {
  const [selection, setSelection] = useState({ key: resetKey, page: 1 });
  if (selection.key !== resetKey) setSelection({ key: resetKey, page: 1 });
  const pages = Math.max(1, Math.ceil(records.length / pageSize));
  const page = Math.min(selection.key === resetKey ? selection.page : 1, pages);
  return {
    items: records.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pages, total: records.length, pageSize,
      onChange: (next: number) => setSelection({ key: resetKey, page: next }) }
  };
}

export default function RecordPagination({ page, pages, total, pageSize, onChange }: {
  page: number; pages: number; total: number; pageSize: number; onChange: (page: number) => void;
}) {
  return <nav className="record-pagination" aria-label="Страницы списка">
    <span>{total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} из ${total}` : "0 записей"}</span>
    <div>
      <button type="button" aria-label="Предыдущая страница" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft size={17} /></button>
      <span aria-live="polite">{page} / {pages}</span>
      <button type="button" aria-label="Следующая страница" disabled={page >= pages} onClick={() => onChange(page + 1)}><ChevronRight size={17} /></button>
    </div>
  </nav>;
}
