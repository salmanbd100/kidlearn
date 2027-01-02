import { z } from "zod";

/** Narrow enough that a name, an email address or a sentence cannot be stored by way of a link. */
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
