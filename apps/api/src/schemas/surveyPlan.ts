import { z } from 'zod';
import { ReadQuality, signature, text } from './fields.js';

/** Survey plan extraction schema. Survey plans are only compared, never analysed alone. */
export const SurveyPlanFieldsSchema = z.object({
  ownerName: text('Name of the person, family or company the land was surveyed for, as written'),
  location: text('Location of the land: street, village, town, local government area, as written'),
  plotSize: text('Area of the land, as written, for example "450.00 sq. metres" or "0.12 hectares"'),
  planNumber: text('Survey plan number, for example "CK/1234/2012"'),
  surveyorName: text('Name of the surveyor who prepared the plan'),
  surveyDate: text('Date the survey or plan was made'),
  beaconNumbers: text('Beacon or pillar numbers, as written'),
  coordinates: text('Coordinates of the corners or a coordinate table, if shown (first line only)'),
  lodgementStamp: text("Any stamp or note showing the plan was lodged or charted with the surveyor-general's office"),
  signatures: z.object({
    surveyor: signature('The surveyor has signed or stamped the plan'),
  }),
});

export const SurveyPlanExtractionSchema = z.object({
  readQuality: ReadQuality,
  looksLikeChosenType: z.boolean(),
  fields: SurveyPlanFieldsSchema,
});

export type SurveyPlanFields = z.infer<typeof SurveyPlanFieldsSchema>;
export type SurveyPlanExtraction = z.infer<typeof SurveyPlanExtractionSchema>;
