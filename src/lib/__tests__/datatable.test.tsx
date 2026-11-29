import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableEmpty,
  DataTableHead,
  DataTableHeader,
  DataTableRow,
} from "@/components/shared/DataTable";

const h = React.createElement;

describe("DataTable sorting & selection", () => {
  it("menyisipkan checkbox seleksi dan kontrol sorting tanpa merusak tabel", () => {
    const html = renderToStaticMarkup(
      h(
        DataTable,
        null,
        h(
          DataTableHeader,
          null,
          h(
            "tr",
            null,
            h(DataTableHead, null, "Nama"),
            h(DataTableHead, null, "Stok")
          )
        ),
        h(
          DataTableBody,
          null,
          h(DataTableRow, { key: "b" }, h(DataTableCell, null, "B"), h(DataTableCell, null, "2")),
          h(DataTableRow, { key: "a" }, h(DataTableCell, null, "A"), h(DataTableCell, null, "1")),
          h(DataTableEmpty, { colSpan: 2, children: "Kosong" })
        )
      )
    );

    expect(html).toContain("<table");
    expect(html).toContain('aria-label="Pilih semua baris"');
    expect(html).toContain('aria-label="Pilih baris ini"');
    expect(html).toContain("Urutkan");
    expect(html).toContain("Bawaan");
    expect(html).toContain("Kosong");
    expect(html).toContain('colSpan="3"');
  });

  it("bisa dinonaktifkan lewat prop", () => {
    const html = renderToStaticMarkup(
      h(
        DataTable,
        { selectable: false, sortable: false },
        h(
          DataTableHeader,
          null,
          h("tr", null, h(DataTableHead, null, "Nama"))
        ),
        h(DataTableBody, null, h(DataTableRow, { key: "a" }, h(DataTableCell, null, "A")))
      )
    );

    expect(html).not.toContain('aria-label="Pilih semua baris"');
    expect(html).not.toContain("Urutkan");
  });
});
