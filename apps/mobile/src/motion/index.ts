// The motion kit (docs/design/iskelet.md → 4.2): screens and features take their motion and their
// presses from here, never from Animated, Reanimated or a bare Pressable (theme/motionGuard.test.ts).
// The kit decides inside which engine plays a motion (loopGuard.test.ts keeps Android's warning).
export { Arrive, ArriveLater } from './Arrive';
export { FloatStage } from './Float';
export { FadeMark, PopScale, SlideLine } from './CatalogMotion';
export { PopIn } from './PopIn';
export { SNAP_STRIP_HEIGHT, SnapStrip, snapStripNameHeight } from './SnapStrip';
export { Turn } from './Turn';
export { Rise, SlideFrom, usePressScale } from './Rise';
export {
  CountSwap,
  ListMove,
  ListMoveArea,
  type ListMoveClose,
  type ListMoveKind,
  type ListMoves,
  useListMoves,
} from './ListMove';
export { Sheet } from './Sheet';
export { closeMenu, Menu, MenuItem, measureMenuAnchor, openMenu, openMenuAt } from './Menu';
export type { MenuAnchor } from './menuPlace';
export { PRESS_DELAY, Tap, usePress } from './Tap';
// The screen's skeleton (iskelet.md → 3.1 to 3.3): Screen holds the scroll (ScrollScreen) and
// draws the top bar; a screen places its sticky field and what fades above it.
export {
  ScrollBody,
  ScrollScreen,
  ScrollViewport,
  useContentHeightFeed,
  useScreenScroll,
  useScrollOffset,
  useScrollPast,
} from './ScrollScreen';
export { StickyFade, StickyField } from './StickyField';
export { StickyGroup } from './StickyGroup';
export { Cover } from './Cover';
export { CollapsingCard, PinLayer, useInStrip } from './CollapsingCard';
export { type Flight, FlyingFace, FlyingName, RiseLayer, ScrollFade } from './ProfileMotion';
export {
  BarArrive,
  BarBack,
  BarBand,
  CoverRound,
  LargeTitle,
  TopBarRow,
  type TopBarKind,
} from './TopBar';
export { TabBar, TabBarMotion, type TabItem, useTabShrink } from './TabBar';
export { Fly, PinHide, PinMorph } from './PinReveal';
export { StripReveal } from './StripReveal';
