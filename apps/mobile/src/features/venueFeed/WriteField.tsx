import { View } from 'react-native';

import { Av, T, useKit } from '@/aura/kit';
import { useOwnPhoto } from '@/features/profile/useOwnPhoto';
import { Tap } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { VENUE_FEED_LOOK } from '@/theme/venueFeed';

// Where a post begins (ifade tuvali, Akış · yazma alanı, C; the owner's pick, 2 Aralık): no box,
// a post's row not yet written: the person's own face where a post's face stands and "Mekanda
// neler oluyor?" where its words do, a hairline under it. A press opens the page to write (it is
// not a text field itself).
export function WriteField({
  testID,
  label,
  placeholder,
  onPress,
}: {
  testID: string;
  label: string;
  placeholder: string;
  onPress: () => void;
}) {
  const { c } = useKit();
  const photo = useOwnPhoto();
  const L = VENUE_FEED_LOOK.field;
  return (
    <Tap
      testID={testID}
      sink={false}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        marginTop: L.top,
        paddingTop: L.padTop,
        paddingBottom: L.padBottom,
        flexDirection: 'row',
        alignItems: 'center',
        gap: L.gap,
        borderBottomWidth: KIT.size.hair,
        borderBottomColor: c.hair,
      }}
    >
      <Av name={photo.name} photoUrl={photo.url} size="list" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="field" color={c.muted}>
          {placeholder}
        </T>
      </View>
    </Tap>
  );
}
