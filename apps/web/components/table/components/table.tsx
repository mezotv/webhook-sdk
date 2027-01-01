"use client";

import { cn } from "cn";
import type { ComponentProps } from "react";

import {
  TableBody,
  TableCaption as ShadcnTableCaption,
  TableCell as ShadcnTableCell,
  TableFooter as ShadcnTableFooter,
  TableHead as ShadcnTableHead,
  TableHeader as ShadcnTableHeader,
  TableRow as ShadcnTableRow,
} from "@/components/ui/table";

import {
  TABLE_CARD_CELLS_CLASS,
  TABLE_FRAME_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_INNER_RADIUS_CLASS,
} from "../constants/table";

function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <div className={cn(TABLE_FRAME_CLASS, "relative w-full min-w-0")}>
      <div
        className={cn("relative w-full overflow-x-auto", TABLE_INNER_RADIUS_CLASS)}
        data-slot="table-container"
      >
        <table
          className={cn(
            "w-full caption-bottom border-separate border-spacing-0 text-sm tabular-nums",
            TABLE_CARD_CELLS_CLASS,
            className,
          )}
          data-slot="table"
          {...props}
        />
      </div>
    </div>
  );
}

function TableHeader({ className, ...props }: ComponentProps<typeof ShadcnTableHeader>) {
  return <ShadcnTableHeader className={cn("[&_tr]:border-b-0", className)} {...props} />;
}

function TableFooter({ className, ...props }: ComponentProps<typeof ShadcnTableFooter>) {
  return (
    <ShadcnTableFooter
      className={cn("text-muted-foreground border-t-0 bg-transparent", className)}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: ComponentProps<typeof ShadcnTableRow>) {
  return (
    <ShadcnTableRow
      className={cn(
        "group/row border-b-0 hover:bg-transparent has-aria-expanded:bg-transparent data-[state=selected]:bg-transparent",
        className,
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: ComponentProps<typeof ShadcnTableHead>) {
  return <ShadcnTableHead className={cn(TABLE_HEAD_CLASS, className)} {...props} />;
}

function TableCell({ className, ...props }: ComponentProps<typeof ShadcnTableCell>) {
  return <ShadcnTableCell className={cn("text-foreground h-12 px-4 py-0", className)} {...props} />;
}

function TableCaption({ className, ...props }: ComponentProps<typeof ShadcnTableCaption>) {
  return <ShadcnTableCaption className={cn("mt-0 px-4 py-2.5", className)} {...props} />;
}

export { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow };
