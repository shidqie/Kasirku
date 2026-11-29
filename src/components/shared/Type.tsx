"use client";

import type { ElementType, HTMLAttributes, ReactNode } from "react";
import type { TypeRole } from "@/lib/design/typography";

type TypeWeight = "regular" | "medium" | "semibold" | "bold";
type TypeTone =
  | "inherit"
  | "default"
  | "muted"
  | "subtle"
  | "accent"
  | "success"
  | "warning"
  | "danger";

const SIZE_CLASS: Record<TypeRole, string> = {
  micro: "text-micro tracking-[0.01em]",
  caption: "text-caption",
  body: "text-body",
  "body-lg": "text-body-lg",
  title: "text-title tracking-[-0.01em]",
  heading: "text-heading tracking-[-0.02em]",
  display: "text-display tracking-[-0.02em]",
  hero: "text-hero tracking-[-0.03em]",
};

const WEIGHT_CLASS: Record<TypeWeight, string> = {
  regular: "font-normal",
  medium: "font-medium",
  semibold: "font-semibold",
  bold: "font-bold",
};

const TONE_CLASS: Record<TypeTone, string> = {
  inherit: "",
  default: "text-slate-900 dark:text-zinc-100",
  muted: "text-slate-600 dark:text-zinc-300",
  subtle: "text-slate-400 dark:text-zinc-500",
  accent: "text-primary",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  danger: "text-rose-600 dark:text-rose-400",
};

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export interface TypeProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  as?: ElementType;
  size?: TypeRole;
  weight?: TypeWeight;
  tone?: TypeTone;
  /** Angka sejajar (total, harga, stok, tanggal). */
  numeric?: boolean;
  /** Potong satu baris dengan ellipsis. */
  truncate?: boolean;
  /** Seimbangkan baris judul pendek. */
  balance?: boolean;
  className?: string;
  children?: ReactNode;
}

/** Dasar seluruh teks antarmuka. Selalu memakai peran ukuran dari design system. */
export function Text({
  as: Tag = "span",
  size = "body",
  weight = "regular",
  tone = "default",
  numeric = false,
  truncate = false,
  balance = false,
  className,
  children,
  ...rest
}: TypeProps) {
  const Component = Tag as ElementType;
  return (
    <Component
      className={cx(
        SIZE_CLASS[size],
        WEIGHT_CLASS[weight],
        TONE_CLASS[tone],
        numeric && "tabular-nums",
        truncate && "truncate",
        balance && "text-balance",
        className
      )}
      {...rest}
    >
      {children}
    </Component>
  );
}

export interface HeadingProps extends Omit<TypeProps, "as" | "balance"> {
  level?: 1 | 2 | 3 | 4;
}

/** Judul dengan hierarki semantic + wrap seimbang. */
export function Heading({
  level = 2,
  size = "title",
  weight = "bold",
  className,
  children,
  ...rest
}: HeadingProps) {
  const tags = { 1: "h1", 2: "h2", 3: "h3", 4: "h4" } as const;
  return (
    <Text
      as={tags[level]}
      size={size}
      weight={weight}
      balance
      className={className}
      {...rest}
    >
      {children}
    </Text>
  );
}

/** Label field form—satu ukuran dan bobot di semua halaman. */
export function Label({
  className,
  children,
  ...rest
}: Omit<TypeProps, "size" | "weight" | "tone">) {
  return (
    <Text
      as="label"
      size="caption"
      weight="semibold"
      tone="muted"
      className={cx("block mb-1.5", className)}
      {...rest}
    >
      {children}
    </Text>
  );
}

/** Teks pendukung / metadata. */
export function Caption({
  className,
  children,
  ...rest
}: Omit<TypeProps, "size" | "tone">) {
  return (
    <Text size="caption" tone="subtle" className={className} {...rest}>
      {children}
    </Text>
  );
}

/** Angka data: rata, tabular, dan tidak pernah mengecil di mobile. */
export function Metric({
  className,
  children,
  ...rest
}: Omit<TypeProps, "numeric">) {
  return (
    <Text numeric className={className} {...rest}>
      {children}
    </Text>
  );
}
