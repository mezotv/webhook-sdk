import { Schema } from "effect";

export const ValueRows = Schema.Array(Schema.Struct({ value: Schema.String }));
export const MemberRows = Schema.Array(
  Schema.Struct({ member: Schema.String }),
);
