import { z } from 'zod';
import { blockFields } from '../blocks/blocks.schemas.js';

/** One block of the normal week, as the web app sends it. Order within a day = array order. */
export const templateBlockInput = z.strictObject({
  ...blockFields,
  timeLabel: blockFields.timeLabel.default(''),
  note: blockFields.note.optional(),
});

/** PUT /template replaces the whole normal week. */
export const putTemplateSchema = z.strictObject({
  blocks: z.array(templateBlockInput).max(150, 'a normal week can have at most 150 blocks'),
});
export type PutTemplate = z.infer<typeof putTemplateSchema>;
