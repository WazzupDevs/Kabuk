import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Toast, TOAST_TOP } from '@/components/Toast';
import { useAppToast } from '@/lib/toastStore';

// The app's short notice (lib/toastStore.ts → showToast), the kit's top notice, over the screen.
export function AppToast() {
  const toast = useAppToast();
  const insets = useSafeAreaInsets();
  return (
    <Toast
      message={toast ? { id: toast.id, title: toast.title, tone: toast.tone } : null}
      top={insets.top + TOAST_TOP}
      testID="app-toast"
    />
  );
}
