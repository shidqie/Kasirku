"use client";

import React, {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, X } from "lucide-react";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

const ALIGN_CLASS = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
} as const;

type SortDir = "asc" | "desc";

function isOfType(node: React.ReactNode, types: unknown[]): node is React.ReactElement<any> {
  return isValidElement(node) && types.includes(node.type);
}

/** Ambil teks dari children React (string, angka, elemen, atau array) untuk keperluan sorting. */
function nodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join(" ");
  if (isValidElement(node)) return nodeText((node.props as any).children);
  return "";
}

export function DataTableContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex-1 min-h-0 overflow-auto", className)}>
      {children}
    </div>
  );
}

export interface DataTableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  /** Tampilkan checkbox seleksi baris. Aktif secara default di semua tabel. */
  selectable?: boolean;
  /** Aktifkan sorting lewat header / dropdown. Aktif secara default. */
  sortable?: boolean;
  /** Dipanggil ketika pilihan baris berubah (kunci = React key tiap baris). */
  onSelectionChange?: (keys: string[]) => void;
}

export function DataTable({
  children,
  className,
  selectable = true,
  sortable = true,
  onSelectionChange,
  ...tableProps
}: DataTableProps) {
  const selectId = useId();
  const [sortColumn, setSortColumn] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const childrenArray = Children.toArray(children);
  const headerEl = childrenArray.find((child) =>
    isOfType(child, [DataTableHeader, "thead"])
  );
  const bodyEl = childrenArray.find((child) =>
    isOfType(child, [DataTableBody, "tbody"])
  );
  const otherChildren = childrenArray.filter(
    (child) => child !== headerEl && child !== bodyEl
  );

  const headerRow = headerEl
    ? Children.toArray((headerEl.props as any).children).find((child) =>
        isOfType(child, ["tr", DataTableRow])
      )
    : undefined;

  const headerCells = headerRow
    ? Children.toArray((headerRow.props as any).children).filter((cell) =>
        isOfType(cell, ["th", DataTableHead])
      )
    : [];

  const columnLabels = headerCells.map((cell) =>
    nodeText((cell as React.ReactElement<any>).props.children).trim()
  );

  const bodyChildren = bodyEl
    ? Children.toArray((bodyEl.props as any).children)
    : [];
  const rowKeys = useMemo(
    () =>
      bodyChildren
        .filter((child) => isOfType(child, ["tr", DataTableRow]))
        .map((row, index) => String(row.key ?? index)),
    [bodyChildren]
  );
  const allSelected = rowKeys.length > 0 && rowKeys.every((key) => selected.has(key));

  // Buang pilihan yang barisnya sudah hilang setelah data dimuat ulang.
  const rowKeySignature = rowKeys.join("|");
  useEffect(() => {
    const validKeys = new Set(rowKeySignature ? rowKeySignature.split("|") : []);
    setSelected((prev) => {
      const next = new Set(Array.from(prev).filter((key) => validKeys.has(key)));
      return next.size === prev.size ? prev : next;
    });
  }, [rowKeySignature]);

  const setSelection = (next: Set<string>) => {
    setSelected(next);
    onSelectionChange?.(Array.from(next));
  };

  const toggleAll = () => {
    if (allSelected) setSelection(new Set());
    else setSelection(new Set(rowKeys));
  };

  const toggleOne = (key: string) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelection(next);
  };

  const changeSort = (column: number | null) => {
    if (column === null) {
      setSortColumn(null);
      return;
    }
    if (sortColumn === column) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(column);
      setSortDir("asc");
    }
  };

  const sortedBodyChildren = useMemo(() => {
    if (!sortable || sortColumn === null) return bodyChildren;

    const rows = bodyChildren.filter((child) => isOfType(child, ["tr", DataTableRow]));
    const passthrough = bodyChildren.filter(
      (child) => !isOfType(child, ["tr", DataTableRow])
    );
    const collator = new Intl.Collator("id", { numeric: true, sensitivity: "base" });

    const sorted = [...rows].sort((a, b) => {
      const aText = nodeText(
        Children.toArray((a as React.ReactElement<any>).props.children)[sortColumn]
      );
      const bText = nodeText(
        Children.toArray((b as React.ReactElement<any>).props.children)[sortColumn]
      );
      return collator.compare(aText, bText) * (sortDir === "asc" ? 1 : -1);
    });

    return [...passthrough, ...sorted];
  }, [bodyChildren, sortable, sortColumn, sortDir]);

  const enhancedHeaderEl = headerEl
    ? cloneElement(headerEl as React.ReactElement<any>, {
        key: "header",
        children: [
          headerRow ? (
            cloneElement(headerRow, {
              key: "header-row",
              children: [
                selectable ? (
                  <th key="select-all" className="w-9 pl-0 pr-2">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Pilih semua baris"
                      className="w-3.5 h-3.5 accent-[#0F9D78] cursor-pointer align-middle"
                    />
                  </th>
                ) : null,
                ...headerCells.map((cell, index) =>
                  cloneElement(cell as React.ReactElement<any>, {
                    key: (cell as React.ReactElement<any>).key ?? `h-${index}`,
                    children: (
                      <span className="inline-flex items-center gap-1">
                        {(cell as React.ReactElement<any>).props.children}
                        {sortable && (
                          <button
                            type="button"
                            onClick={() => changeSort(index)}
                            aria-label={`Urutkan berdasarkan ${columnLabels[index] || `kolom ${index + 1}`}`}
                            className="p-0.5 rounded text-slate-300 dark:text-zinc-600 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            {sortColumn === index ? (
                              sortDir === "asc" ? (
                                <ArrowUp className="w-3 h-3" />
                              ) : (
                                <ArrowDown className="w-3 h-3" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3 h-3 opacity-60" />
                            )}
                          </button>
                        )}
                      </span>
                    ),
                  })
                ),
              ],
            })
          ) : null,
        ],
      })
    : null;

  const enhancedBodyEl = bodyEl
    ? cloneElement(bodyEl as React.ReactElement<any>, {
        key: "body",
        children: sortedBodyChildren.map((child, index) => {
          if (isOfType(child, [DataTableEmpty])) {
            return selectable
              ? cloneElement(child, {
                  key: child.key ?? `empty-${index}`,
                  colSpan: ((child.props as any).colSpan ?? 1) + 1,
                })
              : child;
          }

          if (!isOfType(child, ["tr", DataTableRow])) return child;

          const key = String(child.key ?? index);
          const cells = Children.toArray((child.props as any).children);
          return cloneElement(child, {
            key,
            className: cn(
              (child.props as any).className,
              selected.has(key) && "bg-emerald-50/70 dark:bg-emerald-950/30"
            ),
            children: [
              selectable ? (
                <td key="select" className="py-3.5 pl-0 pr-2 align-middle">
                  <input
                    type="checkbox"
                    checked={selected.has(key)}
                    onChange={() => toggleOne(key)}
                    aria-label="Pilih baris ini"
                    className="w-3.5 h-3.5 accent-[#0F9D78] cursor-pointer align-middle"
                    onClick={(event) => event.stopPropagation()}
                  />
                </td>
              ) : null,
              ...cells.map((cell, cellIndex) =>
                isValidElement(cell)
                  ? cloneElement(cell as React.ReactElement<any>, {
                      key: (cell as React.ReactElement<any>).key ?? `c-${cellIndex}`,
                    })
                  : cell
              ),
            ],
          });
        }),
      })
    : null;

  return (
    <div className="flex flex-col min-w-0">
      {(sortable || (selectable && selected.size > 0)) && (
        <div className="flex items-center justify-between gap-3 pb-2 text-[11px] text-slate-500 dark:text-zinc-400">
          {sortable && columnLabels.length > 0 ? (
            <div className="flex items-center gap-2">
              <label htmlFor={selectId}>Urutkan</label>
              <select
                id={selectId}
                value={sortColumn ?? ""}
                onChange={(event) =>
                  changeSort(event.target.value === "" ? null : Number(event.target.value))
                }
                className="h-7 max-w-[180px] rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 text-[11px] text-slate-700 dark:text-zinc-200 focus:outline-none cursor-pointer"
              >
                <option value="">Bawaan</option>
                {columnLabels.map((label, index) => (
                  <option key={index} value={index}>
                    {label || `Kolom ${index + 1}`}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))}
                title={sortDir === "asc" ? "A-Z / terkecil dulu" : "Z-A / terbesar dulu"}
                className="w-7 h-7 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {sortDir === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
              </button>
            </div>
          ) : (
            <span />
          )}

          {selectable && selected.size > 0 && (
            <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
              <span>{selected.size} baris dipilih</span>
              <button
                type="button"
                onClick={() => setSelection(new Set())}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
              >
                <X className="w-3 h-3" />
                Hapus pilihan
              </button>
            </div>
          )}
        </div>
      )}

      <table
        className={cn(
          "w-full text-left text-xs text-slate-600 dark:text-zinc-300 border-collapse",
          className
        )}
        {...tableProps}
      >
        {otherChildren}
        {enhancedHeaderEl}
        {enhancedBodyEl}
      </table>
    </div>
  );
}

export function DataTableHeader({
  children,
  className,
  sticky = true,
}: React.HTMLAttributes<HTMLTableSectionElement> & { sticky?: boolean }) {
  return (
    <thead
      className={cn(
        sticky && "sticky top-0 z-10 bg-white dark:bg-zinc-900",
        "border-b border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-500 dark:text-zinc-400",
        className
      )}
    >
      {children}
    </thead>
  );
}

export function DataTableHead({
  children,
  className,
  align = "left",
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & {
  align?: "left" | "center" | "right";
}) {
  return (
    <th
      className={cn(
        "py-3 px-4 first:pl-0 last:pr-0 font-medium whitespace-nowrap",
        ALIGN_CLASS[align],
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function DataTableBody({
  children,
  className,
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody
      className={cn(
        "divide-y divide-slate-100 dark:divide-zinc-800 font-sans",
        className
      )}
    >
      {children}
    </tbody>
  );
}

export function DataTableRow({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        "hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors",
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
}

export function DataTableCell({
  children,
  className,
  align = "left",
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & {
  align?: "left" | "center" | "right";
}) {
  return (
    <td
      className={cn(
        "py-3.5 px-4 first:pl-0 last:pr-0",
        ALIGN_CLASS[align],
        className
      )}
      {...props}
    >
      {children}
    </td>
  );
}

export function DataTableEmpty({
  colSpan,
  children,
  className,
}: {
  colSpan: number;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        className={cn(
          "text-center py-10 text-slate-400 dark:text-zinc-500",
          className
        )}
      >
        {children}
      </td>
    </tr>
  );
}
