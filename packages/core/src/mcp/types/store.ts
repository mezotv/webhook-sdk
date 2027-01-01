export interface McpEventsStore {
  readonly get: (key: string) => Promise<string | null>;
  readonly set: (key: string, value: string, ttlMs?: number) => Promise<void>;
  readonly del: (key: string) => Promise<void>;
  readonly incr: (key: string) => Promise<number>;
  readonly sadd: (key: string, member: string) => Promise<void>;
  readonly srem: (key: string, member: string) => Promise<void>;
  readonly smembers: (key: string) => Promise<Array<string>>;
  readonly zadd: (key: string, score: number, member: string) => Promise<void>;
  readonly zdue: (
    key: string,
    max: number,
    limit: number,
  ) => Promise<Array<string>>;
  readonly zafter: (
    key: string,
    min: number,
    limit: number,
  ) => Promise<Array<string>>;
  readonly zrange: (
    key: string,
    start: number,
    stop: number,
  ) => Promise<Array<string>>;
  readonly zrem: (key: string, member: string) => Promise<boolean>;
}
