import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { CodeInput } from '@/components/CodeInput';
import { authErrorMessage, firebaseLoginMessage } from '@/features/auth/authErrors';
import {
  finishFirebaseSignIn,
  firebaseLoginReason,
  sendFirebaseCode,
  sendServerCode,
  useFirebaseVerification,
} from '@/features/auth/firebaseLogin';
import { useSmsCode } from '@/features/auth/smsCode';
import { SignupStep } from '@/features/onboarding/SignupStep';
import { SIGNUP_FONT_SCALE, useSignupLook } from '@/features/onboarding/look';
import { tr } from '@/i18n/tr';
import { supabase } from '@/lib/supabase';
import { clock, SIGNUP, SIGNUP_TYPE } from '@/theme/signup';

// Matches [auth.sms] max_frequency.
const RESEND_SECONDS = 60;
const CODE_LENGTH = 6;

// The code, step 3/7: six digits verify on their own; on success the session store updates and
// the root navigator moves on to the profile steps.
export default function OtpStep() {
  const { phone, via } = useLocalSearchParams<{ phone: string; via?: string }>();
  // The code Firebase sent (phone.tsx); otherwise Supabase's.
  const firebase = via === 'firebase';
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const look = useSignupLook();
  // The code read from its SMS (Android, no permission); a code sent again listens anew.
  const [sends, setSends] = useState(0);
  useSmsCode(CODE_LENGTH, sends, (heard) => onChange(heard));
  // Android read Firebase's SMS itself, or verified the number with no SMS: sign in on its own.
  const autoCode = useFirebaseVerification((s) => (firebase ? s.code : null));
  const instant = useFirebaseVerification((s) => firebase && s.instant);
  const verified = useEffectEvent((heard: string | null) => {
    if (heard === null) void verifyFirebase(null);
    else onChange(heard);
  });
  useEffect(() => {
    if (autoCode) verified(autoCode);
  }, [autoCode]);
  useEffect(() => {
    if (instant) verified(null);
  }, [instant]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  if (!phone) return <Redirect href="/phone" />;

  async function verify(token: string) {
    if (!phone || token.length !== CODE_LENGTH) return;
    if (firebase) {
      await verifyFirebase(token);
      return;
    }
    setError(null);
    setVerifying(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
    setVerifying(false);
    if (verifyError) setError(authErrorMessage(verifyError));
  }

  // On success the session store updates and the root navigator moves on, as with the code above.
  async function verifyFirebase(token: string | null) {
    setError(null);
    setVerifying(true);
    try {
      await finishFirebaseSignIn(token);
    } catch (signInError) {
      setError(firebaseLoginMessage(firebaseLoginReason(signInError)));
    } finally {
      setVerifying(false);
    }
  }

  async function resend() {
    if (!phone) return;
    setError(null);
    setSecondsLeft(RESEND_SECONDS);
    setSends((n) => n + 1);
    if (firebase || via === 'server') {
      await (firebase ? sendFirebaseCode(phone, true) : sendServerCode(phone)).catch(
        (sendError: unknown) => setError(firebaseLoginMessage(firebaseLoginReason(sendError))),
      );
      return;
    }
    const { error: otpError } = await supabase.auth.signInWithOtp({ phone });
    if (otpError) setError(authErrorMessage(otpError));
  }

  function onChange(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH) void verify(digits);
  }

  return (
    <SignupStep
      step="code"
      scene="code"
      layout="code"
      testID="signup-code"
      title={tr.auth.otpTitle}
      body={
        <>
          {tr.auth.otpHint(phone)}{' '}
          <Text
            accessibilityRole="link"
            onPress={() => router.back()}
            style={[
              SIGNUP_TYPE.bodyLink,
              { color: look.ink, textDecorationLine: 'underline', textDecorationColor: look.link },
            ]}
          >
            {tr.auth.changeNumber}
          </Text>
        </>
      }
      onBack={() => router.back()}
      action={{
        label: tr.auth.verify,
        onPress: () => void verify(code),
        disabled: code.length !== CODE_LENGTH,
        loading: verifying,
      }}
    >
      <View style={{ marginTop: SIGNUP.code.top }}>
        <CodeInput
          testID="otp-input"
          length={CODE_LENGTH}
          accessibilityLabel={tr.auth.otpTitle}
          keyboardType="number-pad"
          autoComplete="sms-otp"
          textContentType="oneTimeCode"
          autoFocus
          value={code}
          onChangeText={onChange}
          error={error}
        />
        {/* KayitKod `.rs`: "Yeniden gönder" with the time left; once it is up, the link. */}
        <View style={{ marginTop: SIGNUP.resendTop }}>
          {secondsLeft > 0 ? (
            <Text
              maxFontSizeMultiplier={SIGNUP_FONT_SCALE}
              style={[SIGNUP_TYPE.resend, { color: look.muted }]}
            >
              {tr.auth.resend}{' '}
              <Text style={[SIGNUP_TYPE.resendLink, { color: look.ink, opacity: 0.4 }]}>
                {clock(secondsLeft)}
              </Text>
            </Text>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => void resend()} hitSlop={12}>
              <Text
                maxFontSizeMultiplier={SIGNUP_FONT_SCALE}
                style={[
                  SIGNUP_TYPE.resendLink,
                  {
                    color: look.ink,
                    textDecorationLine: 'underline',
                    textDecorationColor: look.link,
                    alignSelf: 'flex-start',
                  },
                ]}
              >
                {tr.auth.resend}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </SignupStep>
  );
}
