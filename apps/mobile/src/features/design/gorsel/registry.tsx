import type { ReactNode } from 'react';

import { EMPTY_SCENE_IDS } from '@/theme/pastelArt';

import { PREVIEW_SETS } from '../previews';

import { DmFixture } from './dmFixture';
import { KayitFixture } from './kayitFixture';
import { KalabalikFixture } from './kalabalikFixture';
import { CostFixture } from './stres/CostFixture';
import { StresFixture, type StresWay } from './stres/StresFixture';
import { KesfetFixture } from './kesfetFixture';
import { MasaFixture } from './masaFixture';
import { MekanFixture } from './mekanFixture';
import { VENUE_ID } from './tableSample';
import { VenueBuddyGame } from '@/features/venue/VenueBuddyGame';
import { ArchiveFixture, MesajlarFixture } from './mesajlarFixture';
import { PersonFixture } from './personFixture';
import {
  EditProfileFixture,
  OwnProfileFixture,
  ProfileLoadingFixture,
  SenderProfileFixture,
  SusleFixture,
} from './profilFixture';
import { SceneFixture } from './sceneFixture';
import { SemtEmptyFixture } from './semtEmptyFixture';
import { SemtSheetFixture } from './semtFixture';
import {
  AccountFixture,
  BlockedFixture,
  LegalFixture,
  MutedEmptyFixture,
  NotificationsFixture,
  PrivacyFixture,
  SettingsFixture,
} from './settingsFixture';
import { KauphollFixture } from './kauphollFixture';
import { KankicizFixture } from './kankicizFixture';
import { KrotFixture } from './krotFixture';
import { SignumFixture } from './signumFixture';
import { VampirFixture } from './vampirFixture';

// `full`: the state draws the whole screen itself (a game's stage), one page, no side padding.
// `live`: its motion runs (a measuring state, never photographed).
export type GateEntry = { render: () => ReactNode; full?: boolean; live?: boolean };

// Every state the visual gate can open (CLAUDE.md → Görsel kapı; e2e/visual/states.json picks
// which ones it photographs). Keys:
// - `galeri/<set>`: a set of Ayarlar → Tasarım (test) → Bileşen önizleme;
// - `oyun/<game>/<phase>`: a phase of a game with a fixed state: the game's own stage component
//   with a fixture (its state as props, no server, no-op actions), e.g. before the turn, while
//   telling, the vote, the result. A new game adds its phases here in its first PR.
// - `ekran/<screen>`: a screen rebuilt from the skall tuvali, with its sample data.
export const GATE_STATES: Record<string, GateEntry> = {
  ...Object.fromEntries(PREVIEW_SETS.map((s) => [`galeri/${s.key}`, { render: s.render }])),
  // Each empty-state scene alone and moving, to watch its turn (sceneFixture.tsx).
  ...Object.fromEntries(
    EMPTY_SCENE_IDS.map((id) => [
      `parca/bos/${id}`,
      { full: true, live: true, render: () => <SceneFixture id={id} /> },
    ]),
  ),
  // The sign-up steps (kayıt tuvali, KayitProto): the routes themselves, nothing signed in.
  'ekran/kayit/acilis': { full: true, render: () => <KayitFixture step="acilis" /> },
  'ekran/kayit/onay': { full: true, render: () => <KayitFixture step="onay" /> },
  'ekran/kayit/telefon': { full: true, render: () => <KayitFixture step="telefon" /> },
  'ekran/kayit/ad': { full: true, render: () => <KayitFixture step="ad" /> },
  'ekran/kayit/dogum': { full: true, render: () => <KayitFixture step="dogum" /> },
  'ekran/kayit/cinsiyet': { full: true, render: () => <KayitFixture step="cinsiyet" /> },
  'ekran/kayit/fotograf': { full: true, render: () => <KayitFixture step="fotograf" /> },
  'ekran/kayit/yas-alti': { full: true, render: () => <KayitFixture step="yas-alti" /> },
  // The screens rebuilt from the skall tuvali, with its sample data.
  'ekran/dm': { full: true, render: () => <DmFixture /> },
  // DmMesajMenu: the held message carries the viewer's own reaction (its face ringed in the bar).
  'ekran/dm/tepkili': { full: true, render: () => <DmFixture mine /> },
  'ekran/semt/secenekler': { full: true, render: () => <SemtSheetFixture sheet="options" /> },
  'ekran/semt/oturum-kapat': { full: true, render: () => <SemtSheetFixture sheet="end" /> },
  'ekran/semt/bos': { full: true, render: () => <SemtEmptyFixture /> },
  // The Mesajlar family: the routes themselves over the boards' sample (mesajlarFixture.tsx).
  'ekran/mesajlar': { full: true, render: () => <MesajlarFixture /> },
  'ekran/mesajlar/bos': { full: true, render: () => <MesajlarFixture variant="empty" /> },
  'ekran/mesajlar/sabit-dolu': {
    full: true,
    render: () => <MesajlarFixture variant="pinned-full" />,
  },
  'ekran/mesajlar/arsiv-rozet': {
    full: true,
    render: () => <MesajlarFixture variant="archive-unread" />,
  },
  'ekran/profil/baskasi': { full: true, render: () => <PersonFixture /> },
  // The Profil family: the routes themselves over the boards' sample (profilFixture.tsx).
  'ekran/profil/ben': { full: true, render: () => <OwnProfileFixture /> },
  // Yön D (§4.AH): with a favourite film and song.
  'ekran/profil/ben-sevdikler': { full: true, render: () => <OwnProfileFixture favorites /> },
  'ekran/profil/baskasi-sevdikler': { full: true, render: () => <PersonFixture favorites /> },
  'ekran/profil/susle': { full: true, render: () => <SusleFixture /> },
  'ekran/profil/duzenle': { full: true, render: () => <EditProfileFixture /> },
  'ekran/profil/duzenle-bos': { full: true, render: () => <EditProfileFixture empty /> },
  'ekran/profil/mekan': { full: true, render: () => <SenderProfileFixture /> },
  'ekran/profil/yukleniyor': { full: true, render: () => <ProfileLoadingFixture /> },
  'ekran/arsiv': { full: true, render: () => <ArchiveFixture /> },
  'ekran/arsiv/bos': { full: true, render: () => <ArchiveFixture empty /> },
  // The Ayarlar family: the routes themselves over the boards' sample (settingsFixture.tsx).
  'ekran/ayarlar': { full: true, render: () => <SettingsFixture /> },
  'ekran/ayarlar/hesap': { full: true, render: () => <AccountFixture /> },
  'ekran/ayarlar/engellenenler': { full: true, render: () => <BlockedFixture /> },
  'ekran/ayarlar/sessize-bos': { full: true, render: () => <MutedEmptyFixture /> },
  'ekran/ayarlar/bildirimler': { full: true, render: () => <NotificationsFixture /> },
  'ekran/ayarlar/gizlilik': { full: true, render: () => <PrivacyFixture /> },
  'ekran/ayarlar/yasal': { full: true, render: () => <LegalFixture /> },
  // The Keşfet family: the route's screen over the boards' sample (kesfetFixture.tsx).
  'ekran/kesfet': { full: true, render: () => <KesfetFixture /> },
  'ekran/kesfet/semt-icerde': { full: true, render: () => <KesfetFixture variant="room" /> },
  'ekran/kesfet/harita': { full: true, render: () => <KesfetFixture variant="map" /> },
  'ekran/kesfet/bos': { full: true, render: () => <KesfetFixture variant="empty" /> },
  'ekran/kesfet/ara': { full: true, render: () => <KesfetFixture variant="search" /> },
  'ekran/kesfet/ara-bos': { full: true, render: () => <KesfetFixture variant="search-empty" /> },
  'ekran/kesfet/kaydir': { full: true, render: () => <KesfetFixture variant="scrolled" /> },
  // Mekan and the table: the routes themselves over a Saturday evening's sample (mekanFixture.tsx,
  // masaFixture.tsx); Vampir Köylü's pre-game page and its day vote (vampirFixture.tsx).
  'ekran/mekan': { full: true, render: () => <MekanFixture /> },
  // Saklambaç, the venue buddy's game (deneme özelliği; not photographed by the gate).
  'ekran/mekan/kanki': {
    full: true,
    render: () => <VenueBuddyGame venueId={VENUE_ID} mood="awake" onBack={() => undefined} />,
  },
  // Measuring (docs/decisions/kapsul-hareket-yontemi.md): not photographed by the gate.
  'olcum/kalabalik': { full: true, live: true, render: () => <KalabalikFixture /> },
  'olcum/kalabalik-yuz': {
    full: true,
    live: true,
    render: () => <KalabalikFixture crowd="faces" />,
  },
  'olcum/kalabalik-sade': {
    full: true,
    live: true,
    render: () => <KalabalikFixture crowd="plain" />,
  },
  'olcum/buyuk': { full: true, live: true, render: () => <CostFixture /> },
  // The stress grid (stres/StresFixture.tsx): each way with 1, 10, 25, 50 and 100 capsules.
  ...Object.fromEntries(
    (['svg', 'skia', 'tek', 'yerel'] as const satisfies readonly StresWay[]).flatMap((way) =>
      [1, 10, 25, 50, 100].map((count) => [
        `olcum/stres-${way}-${count}`,
        { full: true, live: true, render: () => <StresFixture way={way} count={count} /> },
      ]),
    ),
  ),
  'ekran/mekan/masali': { full: true, render: () => <MekanFixture withTable /> },
  'ekran/masa': { full: true, render: () => <MasaFixture /> },
  'oyun/vampir/lobi': { full: true, render: () => <VampirFixture phase="lobi" /> },
  'oyun/vampir/oylama': { full: true, render: () => <VampirFixture phase="oylama" /> },
  'oyun/vampir/rol': { full: true, render: () => <VampirFixture phase="rol" /> },
  'oyun/vampir/gece': { full: true, render: () => <VampirFixture phase="gece" /> },
  'oyun/vampir/sabah': { full: true, render: () => <VampirFixture phase="sabah" /> },
  'oyun/vampir/gunduz': { full: true, render: () => <VampirFixture phase="gunduz" /> },
  'oyun/vampir/eleme': { full: true, render: () => <VampirFixture phase="eleme" /> },
  'oyun/vampir/son': { full: true, render: () => <VampirFixture phase="son" /> },
  'oyun/signum/lobi': { full: true, render: () => <SignumFixture phase="lobi" /> },
  'oyun/signum/rol': { full: true, render: () => <SignumFixture phase="rol" /> },
  'oyun/signum/ipucu': { full: true, render: () => <SignumFixture phase="ipucu" /> },
  'oyun/signum/bekle': { full: true, render: () => <SignumFixture phase="bekle" /> },
  'oyun/signum/tahmin': { full: true, render: () => <SignumFixture phase="tahmin" /> },
  'oyun/signum/rakip': { full: true, render: () => <SignumFixture phase="rakip" /> },
  'oyun/signum/kara': { full: true, render: () => <SignumFixture phase="kara" /> },
  'oyun/signum/son': { full: true, render: () => <SignumFixture phase="son" /> },
  'oyun/kankiciz/lobi': { full: true, render: () => <KankicizFixture phase="lobi" /> },
  'oyun/kankiciz/yap': { full: true, render: () => <KankicizFixture phase="yap" /> },
  'oyun/kankiciz/hazir': { full: true, render: () => <KankicizFixture phase="hazir" /> },
  'oyun/kankiciz/anlat': { full: true, render: () => <KankicizFixture phase="anlat" /> },
  'oyun/kankiciz/sonuc': { full: true, render: () => <KankicizFixture phase="sonuc" /> },
  'oyun/kankiciz/kalabalik': { full: true, render: () => <KankicizFixture phase="kalabalik" /> },
  'oyun/kankiciz/son': { full: true, render: () => <KankicizFixture phase="son" /> },
  'oyun/krot/lobi': { full: true, render: () => <KrotFixture phase="lobi" /> },
  'oyun/krot/rol': { full: true, render: () => <KrotFixture phase="rol" /> },
  'oyun/krot/ipucu': { full: true, render: () => <KrotFixture phase="ipucu" /> },
  'oyun/krot/sende': { full: true, render: () => <KrotFixture phase="sende" /> },
  'oyun/krot/oylama': { full: true, render: () => <KrotFixture phase="oylama" /> },
  'oyun/krot/sonuc': { full: true, render: () => <KrotFixture phase="sonuc" /> },
  'oyun/krot/sonsans': { full: true, render: () => <KrotFixture phase="sonsans" /> },
  'oyun/krot/bekle': { full: true, render: () => <KrotFixture phase="bekle" /> },
  'oyun/krot/son': { full: true, render: () => <KrotFixture phase="son" /> },
  'oyun/kaupholl/lobi': { full: true, render: () => <KauphollFixture phase="lobi" /> },
  'oyun/kaupholl/kart': { full: true, render: () => <KauphollFixture phase="kart" /> },
  'oyun/kaupholl/soru': { full: true, render: () => <KauphollFixture phase="soru" /> },
  'oyun/kaupholl/gonderildi': { full: true, render: () => <KauphollFixture phase="gonderildi" /> },
  'oyun/kaupholl/kesin': { full: true, render: () => <KauphollFixture phase="kesin" /> },
  'oyun/kaupholl/tahta': { full: true, render: () => <KauphollFixture phase="tahta" /> },
  'oyun/kaupholl/cevap': { full: true, render: () => <KauphollFixture phase="cevap" /> },
  'oyun/kaupholl/sonu': { full: true, render: () => <KauphollFixture phase="sonu" /> },
  'oyun/kaupholl/son': { full: true, render: () => <KauphollFixture phase="son" /> },
};
