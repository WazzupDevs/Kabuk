import {
  PASTEL_H,
  PASTEL_W,
  type PastelNode,
  pastelNodes,
  type PastelPart,
  pastelStill,
} from './pastelScenes';

// Every empty, error and offline state's scene (assets/empty, made by `pnpm art:empty` from
// scripts/art/empty-scenes.mjs; proje sahibinin seçimi, 14 Aralık: the pastel set, kankis without
// arms). A scene is named for what it draws; EmptyState.tsx says which state shows which.
const ART = {
  mailbox: require('../../assets/empty/mailbox.json'),
  search: require('../../assets/empty/search.json'),
  dm: require('../../assets/empty/dm.json'),
  archive: require('../../assets/empty/archive.json'),
  door: require('../../assets/empty/door.json'),
  bell: require('../../assets/empty/bell.json'),
  calendar: require('../../assets/empty/calendar.json'),
  bench: require('../../assets/empty/bench.json'),
  gate: require('../../assets/empty/gate.json'),
  radio: require('../../assets/empty/radio.json'),
  rack: require('../../assets/empty/rack.json'),
  shelf: require('../../assets/empty/shelf.json'),
  giftbox: require('../../assets/empty/giftbox.json'),
  table: require('../../assets/empty/table.json'),
  counter: require('../../assets/empty/counter.json'),
  alone: require('../../assets/empty/alone.json'),
  board: require('../../assets/empty/board.json'),
  notebook: require('../../assets/empty/notebook.json'),
  hidden: require('../../assets/empty/hidden.json'),
  sign: require('../../assets/empty/sign.json'),
  map: require('../../assets/empty/map.json'),
  games: require('../../assets/empty/games.json'),
  binoc: require('../../assets/empty/binoc.json'),
  stage: require('../../assets/empty/stage.json'),
  cups: require('../../assets/empty/cups.json'),
  lamp: require('../../assets/empty/lamp.json'),
  error: require('../../assets/empty/error.json'),
  offline: require('../../assets/empty/offline.json'),
  pen: require('../../assets/empty/pen.json'),
  locked: require('../../assets/empty/locked.json'),
  postGone: require('../../assets/empty/postGone.json'),
  replies: require('../../assets/empty/replies.json'),
} as Record<string, readonly PastelPart[]>;

export type EmptySceneId =
  | 'mailbox'
  | 'search'
  | 'dm'
  | 'archive'
  | 'door'
  | 'bell'
  | 'calendar'
  | 'bench'
  | 'gate'
  | 'radio'
  | 'rack'
  | 'shelf'
  | 'giftbox'
  | 'table'
  | 'counter'
  | 'alone'
  | 'board'
  | 'notebook'
  | 'hidden'
  | 'sign'
  | 'map'
  | 'games'
  | 'binoc'
  | 'stage'
  | 'cups'
  | 'lamp'
  | 'error'
  | 'offline'
  | 'pen'
  | 'locked'
  | 'postGone'
  | 'replies';
export const EMPTY_SCENE_IDS = Object.keys(ART) as EmptySceneId[];

// A scene inside a card (the venue chat's empty card): the boards' cut-out width.
export const SCENE_IN_CARD = {
  width: 120,
  height: Math.round((120 * PASTEL_H) / PASTEL_W),
} as const;

const nodes = new Map<EmptySceneId, PastelNode[]>();
const stills = new Map<EmptySceneId, string>();

const partsOf = (id: EmptySceneId): readonly PastelPart[] => ART[id] ?? [];

// The scene's pictures and moves, read once.
export function pastelOf(id: EmptySceneId): PastelNode[] {
  let hit = nodes.get(id);
  if (!hit) {
    hit = pastelNodes(partsOf(id), `${id}_`);
    nodes.set(id, hit);
  }
  return hit;
}

// The scene standing still, one picture.
export function pastelStillOf(id: EmptySceneId): string {
  let hit = stills.get(id);
  if (!hit) {
    hit = pastelStill(partsOf(id), `${id}_`);
    stills.set(id, hit);
  }
  return hit;
}
