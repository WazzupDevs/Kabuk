import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useOnboardingStore } from '@/features/onboarding/store';
import { UnderAge } from '@/features/onboarding/UnderAge';

import ConsentsStep from '../../../../app/(auth)/agree';
import PhoneStep from '../../../../app/(auth)/phone';
import WelcomeScreen from '../../../../app/(auth)/welcome';
import BirthStep from '../../../../app/(onboarding)/birth';
import PhotoStep from '../../../../app/(onboarding)/extras';
import GenderStep from '../../../../app/(onboarding)/gender';
import NameStep from '../../../../app/(onboarding)/name';

// The sign-up steps for the visual gate (`ekran/kayit/…`; kayıt tuvali, KayitProto): the routes
// themselves over an own query client that never reaches a server, nothing signed in; the step's
// earlier answers are put in the onboarding store first (the phone step asks for the consents, the
// birth date and the gender for a name).
export type KayitStep =
  'acilis' | 'onay' | 'telefon' | 'ad' | 'dogum' | 'cinsiyet' | 'fotograf' | 'yas-alti';

const SAMPLE = {
  consented: { terms: 'gate', kvkk: 'gate' },
  name: 'Ada',
} as const;

export function KayitFixture({ step }: { step: KayitStep }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false, enabled: false }, mutations: { retry: false } },
      }),
  );
  // The step's earlier answers go in after the first frame (never while React draws), then the step.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    useOnboardingStore.setState({
      consented: step === 'acilis' || step === 'onay' ? null : SAMPLE.consented,
      name: step === 'dogum' || step === 'cinsiyet' ? SAMPLE.name : '',
      underAge: false,
      extrasPending: false,
    });
    // The step mounts only once its answers are in: a one-off switch, not derived state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
  }, [step]);
  if (!ready) return null;
  return <QueryClientProvider client={client}>{screen(step)}</QueryClientProvider>;
}

function screen(step: KayitStep) {
  switch (step) {
    case 'acilis':
      return <WelcomeScreen />;
    case 'onay':
      return <ConsentsStep />;
    case 'telefon':
      return <PhoneStep />;
    case 'ad':
      return <NameStep />;
    case 'dogum':
      return <BirthStep />;
    case 'cinsiyet':
      return <GenderStep />;
    case 'fotograf':
      return <PhotoStep />;
    case 'yas-alti':
      return <UnderAge />;
  }
}
