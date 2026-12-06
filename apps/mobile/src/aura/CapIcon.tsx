import { type ComponentType, createElement, type ReactElement } from 'react';
import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { __iconData as luArchive } from 'lucide-react-native/icons/archive';
import { __iconData as luArchiveRestore } from 'lucide-react-native/icons/archive-arrow-up';
import { __iconData as luArrowRight } from 'lucide-react-native/icons/arrow-right';
import { __iconData as luBan } from 'lucide-react-native/icons/ban';
import { __iconData as luBell } from 'lucide-react-native/icons/bell';
import { __iconData as luBellOff } from 'lucide-react-native/icons/bell-off';
import { __iconData as luBomb } from 'lucide-react-native/icons/bomb';
import { __iconData as luCake } from 'lucide-react-native/icons/cake';
import { __iconData as luCalendar } from 'lucide-react-native/icons/calendar';
import { __iconData as luCamera } from 'lucide-react-native/icons/camera';
import { __iconData as luCheck } from 'lucide-react-native/icons/check';
import { __iconData as luCheckCheck } from 'lucide-react-native/icons/check-check';
import { __iconData as luChevronDown } from 'lucide-react-native/icons/chevron-down';
import { __iconData as luChevronLeft } from 'lucide-react-native/icons/chevron-left';
import { __iconData as luChevronRight } from 'lucide-react-native/icons/chevron-right';
import { __iconData as luCircleCheck } from 'lucide-react-native/icons/circle-check';
import { __iconData as luCircleUser } from 'lucide-react-native/icons/circle-user';
import { __iconData as luClock } from 'lucide-react-native/icons/clock';
import { __iconData as luCloudOff } from 'lucide-react-native/icons/cloud-off';
import { __iconData as luCoffee } from 'lucide-react-native/icons/coffee';
import { __iconData as luCompass } from 'lucide-react-native/icons/compass';
import { __iconData as luCopy } from 'lucide-react-native/icons/copy';
import { __iconData as luEllipsis } from 'lucide-react-native/icons/ellipsis';
import { __iconData as luEllipsisVertical } from 'lucide-react-native/icons/ellipsis-vertical';
import { __iconData as luEye } from 'lucide-react-native/icons/eye';
import { __iconData as luEyeOff } from 'lucide-react-native/icons/eye-off';
import { __iconData as luFileText } from 'lucide-react-native/icons/file-text';
import { __iconData as luFlag } from 'lucide-react-native/icons/flag';
import { __iconData as luGift } from 'lucide-react-native/icons/gift';
import { __iconData as luHeart } from 'lucide-react-native/icons/heart';
import { __iconData as luImage } from 'lucide-react-native/icons/image';
import { __iconData as luImages } from 'lucide-react-native/icons/images';
import { __iconData as luInfo } from 'lucide-react-native/icons/info';
import { __iconData as luList } from 'lucide-react-native/icons/list';
import { __iconData as luLock } from 'lucide-react-native/icons/lock';
import { __iconData as luLogOut } from 'lucide-react-native/icons/log-out';
import { __iconData as luMap } from 'lucide-react-native/icons/map';
import { __iconData as luMapPin } from 'lucide-react-native/icons/map-pin';
import { __iconData as luMessageCircle } from 'lucide-react-native/icons/message-circle';
import { __iconData as luMessagesSquare } from 'lucide-react-native/icons/messages-square';
import { __iconData as luMinus } from 'lucide-react-native/icons/minus';
import { __iconData as luPalette } from 'lucide-react-native/icons/palette';
import { __iconData as luPencil } from 'lucide-react-native/icons/pencil';
import { __iconData as luPin } from 'lucide-react-native/icons/pin';
import { __iconData as luPinOff } from 'lucide-react-native/icons/pin-off';
import { __iconData as luPlus } from 'lucide-react-native/icons/plus';
import { __iconData as luRefreshCw } from 'lucide-react-native/icons/refresh-cw';
import { __iconData as luReply } from 'lucide-react-native/icons/reply';
import { __iconData as luSearch } from 'lucide-react-native/icons/search';
import { __iconData as luSend } from 'lucide-react-native/icons/send';
import { __iconData as luSettings } from 'lucide-react-native/icons/settings';
import { __iconData as luShieldCheck } from 'lucide-react-native/icons/shield-check';
import { __iconData as luShuffle } from 'lucide-react-native/icons/shuffle';
import { __iconData as luSmartphone } from 'lucide-react-native/icons/smartphone';
import { __iconData as luSparkles } from 'lucide-react-native/icons/sparkles';
import { __iconData as luSquarePen } from 'lucide-react-native/icons/square-pen';
import { __iconData as luStar } from 'lucide-react-native/icons/star';
import { __iconData as luStickyNote } from 'lucide-react-native/icons/sticky-note';
import { __iconData as luTrash2 } from 'lucide-react-native/icons/trash';
import { __iconData as luTriangleAlert } from 'lucide-react-native/icons/triangle-exclamation-point';
import { __iconData as luUser } from 'lucide-react-native/icons/user';
import { __iconData as luUserMinus } from 'lucide-react-native/icons/user-minus';
import { __iconData as luUserPlus } from 'lucide-react-native/icons/user-plus';
import { __iconData as luUserX } from 'lucide-react-native/icons/user-x';
import { __iconData as luUsers } from 'lucide-react-native/icons/users';
import { __iconData as luX } from 'lucide-react-native/icons/x';

import { svgKey } from '@/lib/svgKey';
import { KIT } from '@/theme/auraKit';

// The app's icons outside the tab bar: Lucide's thin line icons (the owner's pick, 6 Aralık, in
// place of the two-tone capsule icons of Aura v65; the package, ISC, is a dependency, its drawings
// are not copied here). The tab bar keeps its own two-shape icons (motion/TabBar.tsx). Each name
// keeps the one the screens already use.
const ICONS = {
  archive: luArchive,
  back: luChevronLeft,
  bell: luBell,
  block: luBan,
  bomb: luBomb,
  cafe: luCoffee,
  cake: luCake,
  calendar: luCalendar,
  camera: luCamera,
  chat: luMessageCircle,
  chatGroup: luMessagesSquare,
  check: luCheck,
  checkCircle: luCircleCheck,
  chevron: luChevronRight,
  clock: luClock,
  close: luX,
  closeSm: luX,
  cloudOff: luCloudOff,
  compass: luCompass,
  compose: luSquarePen,
  copy: luCopy,
  doc: luFileText,
  down: luChevronDown,
  edit: luPencil,
  eye: luEye,
  eyeOff: luEyeOff,
  flag: luFlag,
  forward: luArrowRight,
  gallery: luImages,
  gift: luGift,
  heart: luHeart,
  info: luInfo,
  invite: luUserPlus,
  list: luList,
  lock: luLock,
  logout: luLogOut,
  map: luMap,
  minus: luMinus,
  more: luEllipsis,
  moreV: luEllipsisVertical,
  mute: luBellOff,
  note: luStickyNote,
  palette: luPalette,
  people: luUsers,
  personCircle: luCircleUser,
  personRemove: luUserX,
  phone: luSmartphone,
  photo: luImage,
  pin: luMapPin,
  plus: luPlus,
  pushpin: luPin,
  read: luCheckCheck,
  refresh: luRefreshCw,
  reply: luReply,
  report: luFlag,
  search: luSearch,
  send: luSend,
  settings: luSettings,
  shield: luShieldCheck,
  shuffle: luShuffle,
  sparkles: luSparkles,
  star: luStar,
  trash: luTrash2,
  unarchive: luArchiveRestore,
  unpin: luPinOff,
  user: luUser,
  userMinus: luUserMinus,
  warn: luTriangleAlert,
} as const;

export type CapIconName = keyof typeof ICONS;
// Every name, for the preview's icon sheet (Bileşen önizleme).
export const CAP_ICON_NAMES = Object.keys(ICONS) as CapIconName[];

// Lucide's line, a touch thinner than its own 2 (the owner's pick of the comparison page: 1.75).
const STROKE = 1.75;

const PARTS = {
  circle: Circle,
  ellipse: Ellipse,
  line: Line,
  path: Path,
  polygon: Polygon,
  polyline: Polyline,
  rect: Rect,
} as const;

export function CapIcon({
  name,
  color,
  size = KIT.size.icon,
}: {
  name: CapIconName;
  color: string;
  // The capsule icons' second tone and its opacity: one tone now, kept so no caller changes.
  second?: string;
  soft?: number;
  size?: number;
}) {
  const parts = ICONS[name].node.map(([tag, attrs], i): ReactElement | null => {
    const Part = PARTS[tag as keyof typeof PARTS];
    if (!Part) return null;
    const { key: _key, ...rest } = attrs as Record<string, string | number>;
    return createElement(Part as ComponentType<Record<string, unknown>>, { key: i, ...rest });
  });
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      // One picture for every icon drawn the same (lib/svgKey.ts).
      nativeID={svgKey('lucide', name, color)}
    >
      {parts}
    </Svg>
  );
}
