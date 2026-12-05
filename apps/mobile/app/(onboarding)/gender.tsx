import type { Gender } from '@shared/gender.ts';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { GenderChoice } from '@/features/account/GenderChoice';
import { SignupStep } from '@/features/onboarding/SignupStep';
import { useOnboardingStore } from '@/features/onboarding/store';
import { InfoRows } from '@/features/onboarding/InfoRows';
import { signupError, useCompleteSignup } from '@/features/onboarding/useCompleteSignup';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';

// The gender (docs/SPEC_V3.md §23.D), shown to nobody and set once (rule 12): sign-up step 6/7,
// which sends the profile.
export default function GenderStep() {
  const name = useOnboardingStore((s) => s.name);
  const extrasPending = useOnboardingStore((s) => s.extrasPending);
  const [gender, setGender] = useState<Gender | null>(null);
  const submit = useCompleteSignup();
  const pending = submit.isPending;

  // The profile went (Android's back from the photo step): the photo step is the only way on. Not
  // while this step sends it: its own success opens the photo step.
  if (extrasPending && submit.isIdle) return <Redirect href="/extras" />;
  if (!name) return <Redirect href="/name" />;

  const error = submit.isError && signupError(submit.error) ? errorMessage(submit.error) : null;

  return (
    <SignupStep
      step="gender"
      scene={gender ? 'genderShut' : 'genderOpen'}
      layout="gender"
      testID="signup-gender-step"
      title={tr.signup.genderLabel}
      onBack={() => router.back()}
      error={error}
      action={{
        testID: 'gender-continue',
        label: tr.signup.continue,
        disabled: gender === null,
        loading: pending,
        onPress: () => {
          if (gender) submit.mutate(gender);
        },
      }}
    >
      <GenderChoice value={gender} onChange={setGender} disabled={pending} />
      <InfoRows
        items={[
          { icon: 'eyeOff', text: tr.signup.genderPrivate },
          { icon: 'lock', text: tr.signup.genderLocked },
        ]}
      />
    </SignupStep>
  );
}
