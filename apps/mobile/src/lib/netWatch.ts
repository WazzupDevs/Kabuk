// The phone's own word on its network (NetInfo; the owner's call, 6 Aralık): the band "Bağlantı yok"
// shows the moment the network goes, not after a request fails, and checks the server the moment
// the network is back. A build without NetInfo's native side (an older development build) hears
// nothing and works as before (lib/connection.ts: a failed request marks it offline).
type NetInfo = typeof import('@react-native-community/netinfo');

export function watchNetwork(onChange: (connected: boolean) => void): () => void {
  try {
    // Read here, not at the top: a build without the native side throws as the module loads.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const netinfo = require('@react-native-community/netinfo') as NetInfo;
    return netinfo.default.addEventListener((state) => {
      // null: not known yet.
      if (state.isConnected !== null) onChange(state.isConnected);
    });
  } catch {
    return () => undefined;
  }
}
