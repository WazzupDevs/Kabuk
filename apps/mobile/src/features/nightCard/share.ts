import { requireOptionalNativeModule } from 'expo';

// Sharing a picture needs expo-sharing's native side, which builds before Gece Kartı lack: there
// the module is missing and the card is offered without "Paylaş" (an update over the air never
// reaches for it). expo-file-system is read only when sharing is there (the same build).
type SharingModule = {
  shareAsync: (url: string, options: { mimeType?: string; dialogTitle?: string }) => Promise<void>;
};

const sharing = requireOptionalNativeModule<SharingModule>('ExpoSharing');

export const canShareNight = sharing !== null;

// Writes the card's PNG into the cache and opens the system's share sheet (Instagram, TikTok …).
export async function shareNightPng(png: Uint8Array, title: string): Promise<void> {
  if (!sharing) throw new Error('sharing_unavailable');
  const { File, Paths } = await import('expo-file-system');
  const file = new File(Paths.cache, 'skall-gece.png');
  if (file.exists) file.delete();
  file.create();
  file.write(png);
  await sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: title });
}
