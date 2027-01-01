export interface SvixPage<A> {
  readonly data: ReadonlyArray<A>;
  readonly iterator: string | null;
  readonly done: boolean;
}
