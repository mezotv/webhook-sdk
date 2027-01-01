export interface Outage {
  readonly label: string;
  readonly seconds: number;
}

export type AttemptResult = "refused" | "delivered" | "unused";

export interface Attempt {
  readonly number: number;
  readonly elapsed: string;
  readonly result: AttemptResult;
}
