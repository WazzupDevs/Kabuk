// The gender (rule 12): asked once at sign-up and shown to nobody. It does not decide how a person
// sits at a table (Y-02, AN-01/02/03: everyone sits with the check-in's identity); its only use is
// the anonymous nick's prefix (docs/SPEC_V4.md §4.AD).
export const GENDERS = ['female', 'male', 'unspecified'] as const;
export type Gender = (typeof GENDERS)[number];
