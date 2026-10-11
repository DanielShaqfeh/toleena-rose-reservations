import { z } from "zod";

export const parse = <T extends z.ZodType>(schema: T, value: unknown): z.output<T> => schema.parse(value);

export const uuidParam = z.string().uuid();
