import { View } from 'react-native';

import { EmptyScene } from '@/aura/EmptyScene';
import type { EmptySceneId } from '@/theme/pastelArt';
import { PASTEL_H, PASTEL_W } from '@/theme/pastelScenes';

// One empty-state scene alone, at its own size and moving (registry.tsx → parca/bos/<id>): to watch
// a scene's whole turn as the native player draws it.
export function SceneFixture({ id }: { id: EmptySceneId }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <EmptyScene scene={id} width={PASTEL_W} height={PASTEL_H} testID={`bos-sahne-${id}`} />
    </View>
  );
}
