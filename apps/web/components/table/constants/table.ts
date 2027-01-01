export const TABLE_FRAME_CLASS =
  "rounded-xl border border-table-shell-border bg-table-frame p-0.5 [--table-inner-radius:calc(var(--radius-xl)-1px-var(--spacing)*0.5)]";

export const TABLE_HEAD_CLASS =
  "text-muted-foreground h-10 px-4 py-0 text-(length:--text-compact) align-middle font-medium whitespace-nowrap";

export const TABLE_INNER_RADIUS_CLASS = "rounded-(--table-inner-radius)";

/** The lifted white card inside the shell that holds the rows. */
export const TABLE_BODY_CLASS =
  "rounded-t-md rounded-b-(--table-inner-radius) border border-table-card-border bg-table-card shadow-table-card";

/** Without a header, all four corners sit 3px inside the frame (border + padding). */
export const TABLE_HEADERLESS_BODY_CLASS =
  `border border-table-card-border bg-table-card shadow-table-card ${TABLE_INNER_RADIUS_CLASS}`;

/**
 * Dualtone chrome for a single `<table>`: the header sits on the grey shell,
 * the body cells form the lifted white card. `border-separate` is required
 * because row borders and radii only render on cells in that model.
 */
export const TABLE_CARD_CELLS_CLASS = [
  "[&>tbody>tr>td]:bg-table-card [&>tbody>tr>td]:border-table-row-border [&>tbody>tr>td]:border-b [&>tbody>tr>td]:transition-colors",
  "[&>tbody>tr:hover>td]:bg-muted",
  "[&>tbody>tr:first-child>td]:border-t-table-card-border [&>tbody>tr:first-child>td]:border-t",
  "[&>tbody>tr:first-child>td]:shadow-[inset_0_1px_0_hsl(0_0%_100%/0.05)]",
  "[&>tbody>tr:last-child>td]:border-b-table-card-border",
  "[&>tbody>tr>td:first-child]:border-l-table-card-border [&>tbody>tr>td:first-child]:border-l",
  "[&>tbody>tr>td:last-child]:border-r-table-card-border [&>tbody>tr>td:last-child]:border-r",
  "[&>thead>tr>th]:border-transparent [&>thead>tr>th:first-child]:border-l [&>thead>tr>th:last-child]:border-r",
  "[&>thead~tbody>tr:first-child>td:first-child]:rounded-tl-md [&>thead~tbody>tr:first-child>td:last-child]:rounded-tr-md",
  "[&:not(:has(>thead))>tbody>tr:first-child>td:first-child]:rounded-tl-(--table-inner-radius) [&:not(:has(>thead))>tbody>tr:first-child>td:last-child]:rounded-tr-(--table-inner-radius)",
  "[&>tbody>tr:last-child>td:first-child]:rounded-bl-(--table-inner-radius) [&>tbody>tr:last-child>td:last-child]:rounded-br-(--table-inner-radius)",
].join(" ");

/** Page sizes the table footer offers by default. */
export const TABLE_PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50] as const;
