import { z } from "zod";

/** Keeps out email addresses and free text. A one-word name still fits, so whoever writes a link must leave names out (plan §11). */
const CampaignTagSchema = z
  .string()
  .regex(/^[\w.-]{1,64}$/)
  .toLowerCase()
  .nullable()
  .catch(null);

const SignUpCampaignSchema = z
  .object({
    signUpSource: CampaignTagSchema,
    signUpCampaign: CampaignTagSchema,
  })
  .catch({ signUpSource: null, signUpCampaign: null });

export type SignUpCampaign = z.infer<typeof SignUpCampaignSchema>;

/** Never throws: a badly written link must not stop a parent signing in. */
export function toSignUpCampaign(input: unknown): SignUpCampaign {
  return SignUpCampaignSchema.parse(input);
}
