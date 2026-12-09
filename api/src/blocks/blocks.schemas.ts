import { z } from 'zod';

/** Hours: more than 0, at most 24, at most 2 decimals (the database stores DECIMAL(4,2)). */
export const hoursSchema = z
  .number()
  .positive('hours must be more than 0')
  .max(24, 'hours can be at most 24')
  .refine((h) => Math.abs(h * 100 - Math.round(h * 100)) < 1e-6, 'hours can have at most 2 decimals');

/** The fields a block (or a template block) is made of. */
export const blockFields = {
  /** 0 = Monday ... 6 = Sunday */
  weekday: z.number().int('weekday must be a whole number').min(0).max(6),
  title: z.string().trim().min(1, 'title is required').max(120),
  /** Free text, e.g. "18:30–20:30" or "morning". */
  timeLabel: z.string().trim().max(40),
  note: z.string().trim().max(500).nullable(),
  /** A category key, e.g. "career". */
  categoryKey: z.string().trim().min(1, 'categoryKey is required'),
  hours: hoursSchema,
};

export const createBlockSchema = z.strictObject({
  ...blockFields,
  timeLabel: blockFields.timeLabel.default(''),
  note: blockFields.note.optional(),
});
export type CreateBlock = z.infer<typeof createBlockSchema>;

/** PATCH: any subset of the fields, but at least one. */
export const updateBlockSchema = z
  .strictObject(blockFields)
  .partial()
  .refine((o) => Object.keys(o).length > 0, { message: 'nothing to change' });
export type UpdateBlock = z.infer<typeof updateBlockSchema>;

export const blockIdSchema = z.uuid({ message: 'id must be a block id (UUID)' });
