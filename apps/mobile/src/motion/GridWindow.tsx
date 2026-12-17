import { FlashList, type FlashListRef } from '@shopify/flash-list';
import {
  memo,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, View } from 'react-native';

import {
  type GridRow,
  type GridSection,
  gridLayout,
  offsetOfSection,
  sectionIndexAt,
} from '@/lib/gridWindow';

// The options bound, first to last, as a section's key and the option's index in it.
export type GridVisible = {
  fromKey: string;
  fromIndex: number;
  toKey: string;
  toIndex: number;
};

export type GridWindowHandle = {
  // Scrolls so the section's title row is at the top; false when the key is not a section with
  // options.
  scrollToSection: (key: string, animated?: boolean) => boolean;
};

// The sectioned grid of "Tüm aksesuarlar" (docs/design/iskelet.md → 3.3, 4.2): a title row, then
// rows of `columns` options, section after section, in FlashList (the owner's call, 8 Aralık: ready
// modules, and the list did not scroll smoothly). Its rows are FlashList's cells: a row scrolled
// away is handed to the row coming in, its views kept and only what they show changed. The grid's
// own window before it built every row coming in from nothing as the list scrolled. The rows'
// places are still worked out ahead (lib/gridWindow.ts: every row's height is known), for a chip's
// scroll to its section and for the section at the screen's top.
// The scroll view is a list screen's: no scroll bar and no bounce (`Screen`). The grid brings its
// own scroll, so it is the screen's one scrolling body (`Screen` `list`), not inside another.
// `renderItem` and `renderHeader` are what the rows redraw on: keep their identity while the
// options do not change.
export function GridWindow({
  sections,
  columns,
  rowHeight,
  gap,
  paddingTop = 0,
  paddingBottom = 0,
  paddingHorizontal = 0,
  stickyPad = 0,
  renderItem,
  renderHeader,
  onWindow,
  onSection,
  ref,
  testID,
}: {
  sections: readonly GridSection[];
  columns: number;
  rowHeight: number;
  // The space between rows and between the options of a row.
  gap: number;
  paddingTop?: number;
  paddingBottom?: number;
  paddingHorizontal?: number;
  // The pinned title's height: the section whose top is within it of the screen's top is the one
  // `onSection` names.
  stickyPad?: number;
  renderItem: (sectionKey: string, index: number) => ReactNode;
  renderHeader: (sectionKey: string) => ReactNode;
  // The options on the screen when they change; null when there are none.
  onWindow?: (visible: GridVisible | null) => void;
  // The section at the top, when it changes.
  onSection?: (key: string) => void;
  ref?: Ref<GridWindowHandle>;
  testID?: string;
}) {
  const layout = useMemo(
    () => gridLayout({ sections, columns, rowHeight, gap, paddingTop, paddingBottom }),
    [sections, columns, rowHeight, gap, paddingTop, paddingBottom],
  );
  const list = useRef<FlashListRef<GridRow>>(null);
  // The section last named: a scroll inside the same section says nothing.
  const section = useRef(-1);
  useEffect(() => {
    section.current = -1;
  }, [layout]);

  useImperativeHandle(
    ref,
    () => ({
      scrollToSection: (key, animated = true) => {
        const at = offsetOfSection(layout, key);
        if (at === null) return false;
        list.current?.scrollToOffset({ offset: at, animated });
        return true;
      },
    }),
    [layout],
  );

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const s = sectionIndexAt(layout.sectionOffsets, e.nativeEvent.contentOffset.y, stickyPad);
    if (s === section.current) return;
    section.current = s;
    const key = layout.sectionKeys[s];
    if (key !== undefined) onSection?.(key);
  };

  // What the rows redraw on: a new `renderItem` (another piece ringed) draws the cells again.
  const draw = useMemo(
    () => ({ renderItem, renderHeader, columns: layout.columns, gap }),
    [renderItem, renderHeader, layout.columns, gap],
  );

  return (
    <FlashList
      ref={list}
      testID={testID}
      data={layout.rows}
      extraData={draw}
      keyExtractor={rowKey}
      getItemType={rowKind}
      renderItem={({ item }) => <Row row={item} draw={draw} />}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      bounces={false}
      overScrollMode="never"
      onScroll={onSection ? onScroll : undefined}
      scrollEventThrottle={32}
      onViewableItemsChanged={
        onWindow
          ? ({ viewableItems }) => {
              let first: GridRow | null = null;
              let last: GridRow | null = null;
              for (const v of viewableItems) {
                const row = v.item;
                if (row.kind !== 'items') continue;
                if (!first || row.offset < first.offset) first = row;
                if (!last || row.offset > last.offset) last = row;
              }
              if (!first || !last) return onWindow(null);
              onWindow({
                fromKey: first.key,
                fromIndex: first.first,
                toKey: last.key,
                toIndex: last.first + last.count - 1,
              });
            }
          : undefined
      }
      style={{ flex: 1 }}
      // Each row carries the gap under it (the last one's is taken from the foot's room).
      contentContainerStyle={{
        paddingTop,
        paddingBottom: Math.max(0, paddingBottom - gap),
        paddingHorizontal,
      }}
    />
  );
}

function rowKey(row: GridRow): string {
  return `${row.kind}:${row.section}:${row.first}`;
}
function rowKind(row: GridRow): string {
  return row.kind;
}

type Draw = {
  renderItem: (sectionKey: string, index: number) => ReactNode;
  renderHeader: (sectionKey: string) => ReactNode;
  columns: number;
  gap: number;
};

const Row = memo(function Row({ row, draw }: { row: GridRow; draw: Draw }) {
  if (row.kind === 'header') {
    return (
      <View style={{ height: row.height, marginBottom: draw.gap }}>
        {draw.renderHeader(row.key)}
      </View>
    );
  }
  return (
    <View
      style={{
        height: row.height,
        marginBottom: draw.gap,
        flexDirection: 'row',
        columnGap: draw.gap,
      }}
    >
      {Array.from({ length: draw.columns }, (_, c) => (
        <View key={c} style={{ flex: 1 }}>
          {c < row.count ? draw.renderItem(row.key, row.first + c) : null}
        </View>
      ))}
    </View>
  );
});
