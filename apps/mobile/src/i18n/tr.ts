import type { CalendarDate } from '@shared/age.ts';
import { APP_NAME, GAME_NAMES } from '@shared/brand.ts';
import { headcountLabel } from '@shared/checkin.ts';
import type { InboxStamp } from '@shared/dmInbox.ts';
import type { Reaction } from '@shared/reactions.ts';
import type { HistoryDay, HistoryResult } from '@shared/activities.ts';
import type { EventTime } from '@shared/explore.ts';
import { ENCOUNTER_MIN_MINUTES } from '@shared/friends.ts';
import { TABU } from '@shared/tabu.ts';
import { TABU_GAME } from '@shared/tabuGame.ts';
import { SAHTEKAR_GAME } from '@shared/sahtekarGame.ts';
import { SAHTEKAR } from '@shared/sahtekar.ts';
import { KIBRIT } from '@shared/kibrit.ts';
import { SPRENGJA } from '@shared/sprengja.ts';
import { KAUPHOLL } from '@shared/kaupholl.ts';
import { SIGNUM } from '@shared/signum.ts';
import { formatTrMobile } from '@shared/phone.ts';
import { BIO_MAX } from '@shared/profile.ts';
import { DM_EDIT_MAX, DM_EDIT_WINDOW_MS } from '@shared/dmManage.ts';
import { inflectTr } from '@shared/trText.ts';
import type { VenueKind } from '@shared/venueKind.ts';

// Address (hitap): a person is "sen", a table "siz"; a sentence never mixes the two. What a phone
// chooses for itself (a room's intent and participation, "Arkadaş ekle") is a person's: in Faz 2
// everyone chooses for themselves (canvas: Faz 2 · 22.5 → Metinler).

const MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];
// "12 Eylül'de": the locative suffix follows the month's last vowel and consonant.
const MONTH_SUFFIX = [
  "'ta",
  "'ta",
  "'ta",
  "'da",
  "'ta",
  "'da",
  "'da",
  "'ta",
  "'de",
  "'de",
  "'da",
  "'ta",
];

// A list row's short date (yeni arayüz tuvali Arsiv, MesajlarKaydir `.tm`: "12 Eki", "27 Ağu").
const MONTHS_SHORT = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
];
function dayMonthShort(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()] ?? ''}`;
}

function dayMonth(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()] ?? ''}`;
}

function dayMonthAt(iso: string): string {
  return `${dayMonth(iso)}${MONTH_SUFFIX[new Date(iso).getMonth()] ?? ''}`;
}

// play_history.concept: the last game played in the room, or 'chat' (docs/SPEC_V3.md §5.5).
// The games of today and the ones only old records carry (İbre, Harf, Şarkı, Sohbet kartları).
export type HistoryConcept =
  | 'tabu'
  | 'sohbet'
  | 'sahtekar'
  | 'harf'
  | 'sarki'
  | 'ibre'
  | 'vampir'
  | 'signum'
  | 'sprengja'
  | 'kibrit'
  | 'kaupholl'
  | 'kankiciz'
  | 'chat';
const HISTORY_CONCEPTS: Record<HistoryConcept, string> = {
  ...GAME_NAMES,
  vampir: 'Vampir Köylü',
  signum: 'Signum',
  sprengja: 'Sprengja',
  kibrit: 'Kibrit',
  kaupholl: 'Kaupholl',
  kankiciz: 'Kankimi Çiz',
  chat: 'Sohbet',
};

// A record's concept (play_history.concept): one of the games, otherwise the chat.
export function historyConcept(concept: string): HistoryConcept {
  return concept in HISTORY_CONCEPTS ? (concept as HistoryConcept) : 'chat';
}

// "… oynadığınız" in a friend request: the room's last game, or the chat.
const PLAYED_WITH: Record<HistoryConcept, string> = {
  tabu: `${GAME_NAMES.tabu} oynadığınız`,
  sohbet: 'Sohbet kartlarıyla oynadığınız',
  sahtekar: `${GAME_NAMES.sahtekar} oynadığınız`,
  harf: `${GAME_NAMES.harf} oynadığınız`,
  sarki: `${GAME_NAMES.sarki} oynadığınız`,
  ibre: `${GAME_NAMES.ibre} oynadığınız`,
  vampir: 'Vampir Köylü oynadığınız',
  signum: 'Signum oynadığınız',
  sprengja: 'Sprengja oynadığınız',
  kibrit: 'Kibrit oynadığınız',
  kaupholl: 'Kaupholl oynadığınız',
  kankiciz: 'Kankimi Çiz oynadığınız',
  chat: 'sohbet ettiğiniz',
};

// The voice games' names in "… · yüz yüze".
const VOICE_NAMES = {
  tabu: GAME_NAMES.tabu,
  sahtekar: GAME_NAMES.sahtekar,
  harf: GAME_NAMES.harf,
  sarki: GAME_NAMES.sarki,
  ibre: GAME_NAMES.ibre,
} as const;

const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const WEEKDAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

function clock(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// Turkish suffixes after a seat label ("A2'ye", "A3'te", "A2'yim"), by how its last digit is read
// (bir, iki, üç …). Seats are A1–A4 and B1–B4; the table covers 0–9.
const SEAT_SUFFIX: Record<string, { dative: string; locative: string; copula: string }> = {
  '0': { dative: 'a', locative: 'da', copula: 'um' },
  '1': { dative: 'e', locative: 'de', copula: 'im' },
  '2': { dative: 'ye', locative: 'de', copula: 'yim' },
  '3': { dative: 'e', locative: 'te', copula: 'üm' },
  '4': { dative: 'e', locative: 'te', copula: 'üm' },
  '5': { dative: 'e', locative: 'te', copula: 'im' },
  '6': { dative: 'ya', locative: 'da', copula: 'yım' },
  '7': { dative: 'ye', locative: 'de', copula: 'yim' },
  '8': { dative: 'e', locative: 'de', copula: 'im' },
  '9': { dative: 'a', locative: 'da', copula: 'um' },
};
const seatTo = (seat: string, kind: 'dative' | 'locative' | 'copula') =>
  `${seat}'${SEAT_SUFFIX[seat.slice(-1)]?.[kind] ?? ''}`;

// Sprengja's counts in words: "Sıra sana üç kişi sonra gelir", "herkesin elinde birer kez".
const COUNT_WORDS = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz'];
const EACH_WORDS = [
  '',
  'birer',
  'ikişer',
  'üçer',
  'dörder',
  'beşer',
  'altışar',
  'yedişer',
  'sekizer',
];

// A count with the third person's possessive ("4'ü", "5'i", "12'si"): Kibrit's turnout.
function numberPossessive(n: number): string {
  const ones = ['ı', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'];
  const tens = ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'];
  const v = Math.abs(Math.trunc(n));
  const suffix =
    v % 10 !== 0 ? ones[v % 10] : v === 0 ? ones[0] : (tens[Math.floor(v / 10) % 10] ?? 'ü');
  return `${v}'${v % 100 === 0 && v > 0 ? 'ü' : suffix}`;
}

export const tr = {
  // The launcher's shortcuts (long press on the app icon). Android draws them from res/, so
  // app.config.ts → SHORTCUTS writes them there; shortcuts.test.ts keeps the two equal. The popup
  // shows `long`; a shortcut pinned to the home screen `short`.
  shortcuts: {
    messages: { short: 'Mesajlar', long: 'Mesajlar' },
    explore: { short: 'Keşfet', long: 'Keşfet' },
    capsule: { short: 'Süsle', long: 'Kapsülünü süsle' },
    activities: { short: 'Aktiviteler', long: 'Aktiviteler' },
  },
  // The capsule on the phone's home screen (modules/skall-widget; deneme özelliği `home_widget`).
  // `name` and `about` also stand in the module's res/values (homePoses.test.ts keeps them equal).
  homeWidget: {
    name: 'Kankin',
    about: 'Gündüz uyur, akşam hazırlanır. Ana ekranını gören, anonim kapsülünü tanıyabilir.',
    add: 'Kankini ana ekrana ekle',
    askTitle: 'Kankin ana ekranda yaşasın mı?',
    askNote:
      'Gündüz uyur, akşam hazırlanır. Ana ekranını gören biri, anonim kapsülünün sana ait olduğunu anlayabilir.',
    confirm: 'Ekle',
    // What a screen reader says of the widget.
    poses: {
      sleep: 'Kankin uyuyor',
      wake: 'Kankin yeni uyandı',
      dressing: 'Kankin hazırlanıyor',
      ready: 'Kankin hazır',
    },
  },
  // The phone's notification code draws with these (modules/skall-push; docs/SPEC_V4.md §4.AB):
  // its channels in the phone's settings, the shade's buttons, a post's gathered replies.
  pushNative: {
    channel_messages: 'Mesajlar',
    channel_friends: 'Arkadaşlık',
    channel_table: 'Masa',
    channel_feed: 'Akış',
    channel_district: 'Semt',
    action_reply: 'Yanıtla',
    action_read: 'Okundu',
    action_join: 'Katıl',
    action_decline: 'Reddet',
    action_accept: 'Kabul et',
    action_reject: 'Reddet',
    action_open_table: 'Masayı aç',
    reply_hint: 'Yanıt yaz',
    you: 'Sen',
    feed_replies: 'Gönderine {n} yeni yanıt',
  },
  update: {
    title: 'Güncelleme gerekli',
    body: `${inflectTr(APP_NAME, 'genitive')} bu sürümü artık çalışmıyor. Devam etmek için yeni sürümü yükle, hesabın ve arkadaşların olduğu gibi kalır.`,
    action: 'Güncelle',
    build: (b: string) => `Yüklü sürüm ${b}`,
  },
  errorScreen: {
    title: 'Bir şeyler ters gitti',
    body: 'Bu ekran açılamadı. Tekrar deneyebilir ya da ana ekrana dönebilirsin.',
    retry: 'Tekrar dene',
    home: 'Ana ekrana dön',
  },
  common: {
    continue: 'Devam',
    cancel: 'Vazgeç',
    retry: 'Tekrar dene',
    // The search field's clear button (components/Field.tsx → SearchField).
    clearSearch: 'Temizle',
    loading: 'Yükleniyor…',
    // A pressed button's words while it waits (tuval BekHepsi 3B, "Parıltı ve yazı").
    sending: 'Gönderiliyor',
    genericError: 'Bir şeyler ters gitti. Tekrar dener misin?',
    close: 'Kapat',
    back: 'Geri',
    // How long ago (skall tuvali, Bildirimler): "Şimdi", "5 dk", "2 sa", "Dün", then the date.
    ago: (iso: string, now: number) => {
      const minutes = Math.floor((now - Date.parse(iso)) / 60000);
      if (minutes < 1) return 'Şimdi';
      if (minutes < 60) return `${minutes} dk`;
      if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} sa`;
      if (minutes < 48 * 60) return 'Dün';
      return dayMonth(iso);
    },
    // Between two short facts on one line ("2 kişi · Lobide değil").
    separator: '·',
  },
  auth: {
    phoneTitle: 'Telefon numaran',
    // KayitTelefon: the two lines under the field.
    phoneInfoSms: 'Sana SMS ile 6 haneli bir kod göndereceğiz.',
    phoneInfoPrivate: 'Numaran kimseye görünmez.',
    phonePrefix: '+90',
    phoneCountry: 'TR',
    phonePlaceholder: '5xx xxx xx xx',
    sendCode: 'Kod gönder',
    otpTitle: 'Kodu gir',
    otpHint: (phone: string) => `${formatTrMobile(phone)} numarasına 6 haneli bir kod gönderdik.`,
    verify: 'Doğrula',
    resend: 'Yeniden gönder',
    changeNumber: 'Numarayı değiştir',
    errors: {
      invalidPhone: 'Geçerli bir cep telefonu numarası gir (5xx xxx xx xx).',
      signupNotAllowed: 'Bu numarayla devam edilemiyor.',
      tooManyRequests: 'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.',
      invalidCode: 'Kod hatalı ya da süresi dolmuş.',
    },
  },
  consents: {
    title: 'Başlamadan önce',
    body: 'Devam etmek için ikisini de okuman gerekir.',
    terms: 'Kullanım Koşulları’nı okudum ve kabul ediyorum.',
    // An information notice is read, not approved (KVKK Kurulu, 2026/347): "okudum ve anladım".
    kvkk: 'KVKK Aydınlatma Metni’ni okudum ve anladım.',
    read: 'Oku',
    accept: 'Devam',
    outdated: 'Metinler güncellendi. Devam etmek için yeniden oku.',
  },
  // Sign-up (docs/SPEC_V3.md §3; docs/SPEC_V4.md §4.C, the v45 report §1): the first screen, then
  // seven steps, the consents first (K-19, K-33).
  signup: {
    welcomeTitle: 'Aynı mekanda, aynı masada.',
    // The title in two lines (KayitAcilis `.kh`).
    welcomeHalves: ['Aynı mekanda,', 'aynı masada.'],
    welcomeBody:
      'Girdiğin mekandaki masaları gör, birine katıl ya da kendi masanı kur. Oyunu herkes kendi telefonundan oynar.',
    // K-26: the first screen's button opens "Başlamadan önce".
    start: 'Başla',
    adultsOnly: `${APP_NAME} 18 yaş ve üzeri içindir.`,
    stepLabel: (n: number, total: number) => `Adım ${n}/${total}`,
    nameTitle: 'Adın',
    nameBody:
      'Bu adı arkadaşların görür; profilinle göründüğün masalarda ve mekan sohbetinde orada bulunanlar da görür.',
    nameLabel: 'Görünen ad',
    namePlaceholder: 'Adın',
    nameHint: '2–24 karakter.',
    birthTitle: 'Doğum tarihin',
    // KayitDogum: the lines under the date.
    birthPrivate: 'Doğum tarihin kimseye görünmez.',
    birthPrivateSub: 'Yaşın kimseye görünmez.',
    birthLocked: 'Sonra değiştiremezsin.',
    day: 'Gün',
    month: 'Ay',
    year: 'Yıl',
    // The hints in the three boxes.
    dayHint: 'GG',
    monthHint: 'AA',
    yearHint: 'YYYY',
    birthInvalid: 'Geçerli bir tarih gir.',
    // The confirmation after "Devam" (K-55, K-63; KayitDogumOnay).
    birthConfirmTitle: (d: CalendarDate) =>
      `${d.day} ${MONTHS[d.month - 1] ?? ''} ${d.year} doğru mu?`,
    birthConfirmBody: (age: number) => `${age} yaşındasın. Doğum tarihini sonra değiştiremezsin.`,
    birthConfirm: 'Evet, doğru',
    birthFix: 'Düzelt',
    // The gender (docs/SPEC_V3.md §23.D; canvas: Faz 3 · 23.2): asked at sign-up. Shown to nobody
    // as a field; its only use is the anonymous nick's prefix (rule 12, §4.AD).
    genderLabel: 'Cinsiyetin',
    genders: { female: 'Kadın', male: 'Erkek', unspecified: 'Belirtmek istemiyorum' },
    genderPrivate: 'Kimseye gösterilmez; yalnız anonim adının başı ona göredir.',
    genderLocked: 'Sonradan değiştirilemez.',
    continue: 'Devam',
    photoTitle: 'Profil fotoğrafın',
    photoBody:
      'Profilinle göründüğün yerlerde adınla birlikte görünür. Yüzünün görünmesi gerekmez.',
    // Only for a man and "Belirtmek istemiyorum", who always join with the profile; every account
    // sends the same events from this step (docs/SPEC_V3.md §23.L). KayitFoto: the warning, and the
    // line every account gets.
    photoLater: 'Fotoğrafı sonra Profil’den de ekleyebilirsin.',
    // K-29: the last step's button.
    finish: 'Bitir',
    finishNoPhoto: 'Fotoğrafsız bitir',
  },
  underAge: {
    title: `${APP_NAME} 18 yaş ve üzeri içindir`,
    body: 'Hesabın açılmadı ve bilgilerin saklanmadı.',
  },
  legal: {
    termsTitle: 'Kullanım koşulları',
    kvkkTitle: 'KVKK aydınlatma metni',
    privacyTitle: 'Gizlilik politikası',
    communityTitle: 'Topluluk kuralları',
    // The texts themselves are docs/legal/*.md (legalDocs.generated.ts). Yeni arayüz tuvali
    // (YasalMetin): the draft pill and the note under it until the data controller is named
    // (@shared/legalEntity.ts → legalReady), beside the date the texts take effect.
    draftTag: 'TASLAK',
    draftNotice: 'Veri sorumlusu bilgileri eklenince yürürlüğe girer.',
    effective: (date: string) => `Yürürlük: ${date}`,
  },
  tabs: {
    explore: 'Keşfet',
    activities: 'Aktiviteler',
    venue: 'Mekan',
    messages: 'Mesajlar',
    profile: 'Profil',
    // The shrunk tab bar, read out: a press opens it again.
    openBar: 'Sekmeleri aç',
    // The Mesajlar tab read out with its dot: unread DMs and waiting requests (the bell's).
    messagesWith: (unread: number, requests: number) =>
      [
        'Mesajlar',
        unread > 0 ? `${unread} okunmamış` : null,
        requests > 0 ? `${requests} yeni bildirim` : null,
      ]
        .filter((part) => part !== null)
        .join(', '),
  },
  // Mesajlar (docs/SPEC_V3.md §18.3).
  messages: {
    empty: 'Henüz mesajın yok',
    emptyHint: 'Arkadaş olduğun kişilerle burada yazışırsın.',
    // The "+" and its list of friends (the owner's call, 30 Ekim).
    newMessage: 'Yeni mesaj',
    newMessageSub: (n: number) => `${n} arkadaş`,
    noMessage: 'Henüz mesaj yok',
    // iskelet.md → 5.4: the search over the conversations, by name, on the phone.
    search: 'Sohbet ara',
    searchClose: 'Aramayı kapat',
    noMatch: 'Sohbet bulunamadı',
    noMatchHint: 'Başka bir ad dene.',
    // Over the search's rows (tuval MesajlarAra: "2 SOHBET", upperTr) and its × (MesajlarAra).
    found: (n: number) => `${n} sohbet`,
    // With the dots beside it (v45).
    typing: 'yazıyor',
    stamp: (iso: string, stamp: InboxStamp) =>
      stamp.kind === 'time'
        ? clock(iso)
        : stamp.kind === 'yesterday'
          ? 'Dün'
          : stamp.kind === 'weekday'
            ? (WEEKDAYS_SHORT[stamp.weekday] ?? '')
            : dayMonthShort(iso),
    unread: (n: number) => `${n} okunmamış mesaj`,
    row: (name: string, preview: string, unread: number) =>
      unread > 0 ? `${name}, ${preview}, ${unread} okunmamış` : `${name}, ${preview}`,
    // The two tabs (v45: Sohbet, İstekler (2)).
    tabs: 'Mesajlar ve istekler',
    chats: 'Sohbet',
    requests: (n: number) => (n > 0 ? `İstekler (${n})` : 'İstekler'),
    // The tabs of docs/design/aura → Mesajlar; the count is the badge.
    chatsTab: 'Sohbetler',
    requestsTab: 'İstekler',
    requestKind: 'Arkadaşlık isteği',
    noRequests: 'Bekleyen istek yok',
    noRequestsHint: 'Biri seni arkadaş olarak eklemek isterse burada görürsün.',
    // İstekler's "Masa" section (yeni arayüz tuvali: IsteklerDolu): the join requests to the
    // caller's table and the table invites sent to the caller.
    requestsMasaHead: (n: number) => `Masa · ${n}`,
    requestsMasaWants: 'Katılmak istiyor',
    requestsMasaGroup: (people: number) => `${people} kişi katılmak istiyor`,
    requestsMasaInvited: 'Seni masasına çağırıyor',
    requestsMasaAccept: (name: string) => `${name} katılma isteğini kabul et`,
    requestsMasaDecline: (name: string) => `${name} katılma isteğini reddet`,
    requestsMasaInviteAccept: (name: string) => `${name} davetine katıl`,
    requestsMasaInviteDecline: (name: string) => `${name} davetini reddet`,
    decline: (name: string) => `${name} isteğini reddet`,
    accept: (name: string) => `${name} isteğini kabul et`,
    // DM yönetimi (docs/SPEC_V4.md §4.X; tuval MesajlarUzunBas, MesajlarUzunBasSabit, ArsivUzunBas,
    // MesajlarSabitDolu, MesajlarSohbetSil): a conversation's menu, a long press on its row.
    menu: (name: string) => `${name} sohbeti`,
    pin: 'Sabitle',
    unpin: 'Sabitlemeyi kaldır',
    pinFull: (max: number) => `En fazla ${max} sohbet sabitlenir. Önce birini kaldır.`,
    archive: 'Arşivle',
    unarchive: 'Arşivden çıkar',
    seeProfile: 'Profilini gör',
    block: 'Engelle',
    clear: 'Sohbeti sil',
    clearTitle: 'Sohbet silinsin mi?',
    clearNote: (name: string) =>
      `${name} ile tüm mesajlar senin listenden silinir. Bu geri alınamaz.`,
    // The notice at the foot once a conversation is cleared (tuval MesajlarSilindi `.snk`).
    cleared: 'Sohbet silindi',
    // A pinned row's spoken mark (its pushpin at the right).
    pinnedRow: 'sabitlendi',
    // Arşivlenenler (tuval Arsiv, ArsivBos, MesajlarArsivRozet): a new message keeps them there.
    archived: 'Arşivlenenler',
    archivedRow: (count: number, unread: number) =>
      unread > 0
        ? `Arşivlenenler, ${count} sohbet, ${unread} okunmamış mesaj`
        : `Arşivlenenler, ${count} sohbet`,
    archivedCount: (n: number) => `${n} sohbet`,
    archivedHint: 'Bir sohbeti geri almak için üstüne uzun bas.',
    archivedEmpty: 'Arşivde sohbet yok',
    archivedEmptyHint: 'Bir sohbete uzun basıp Arşivle dediğinde burada durur.',
  },
  // Aktiviteler: the game hub (docs/SPEC_V3.md §18.3). Same games and rules as the room.
  // Aktiviteler (docs/SPEC_V4.md K-15; v44: .acts): today's events and Geçmiş. Each game's rules
  // below are its intro's and, from the table's games (4.3), its page's.
  // Hediye paketleri (docs/SPEC_V4.md §4.U; Aura v134). Pack, tier and accessory names come from
  // the catalog (content/gift-packs.json).
  gifts: {
    title: 'Hediye paketleri',
    eyebrow: 'Hediye paketi',
    ready: (pack: string) => `${pack} paket\nhazır`,
    loginsLeft: (pack: string, left: number) => `${pack} pakete\n${left} giriş kaldı`,
    allOwned: 'Bütün aksesuarlar\nsende',
    cardLabelReady: (pack: string) => `Hediye paketi: ${pack} paket hazır`,
    cardLabelProgress: (pack: string, left: number, logins: number, per: number) =>
      `Hediye paketi: ${pack} pakete ${left} giriş kaldı, ${logins}/${per}`,
    cardLabelAllOwned: 'Hediye paketi: bütün aksesuarlar sende',
    cardError: 'Hediye paketi yüklenemedi.',
    count: (n: number) => `${n}`,
    canOpen: (n: number) => `${n} paket açılabilir`,
    nothingToOpen: 'Açılacak paket yok',
    progress: (logins: number, per: number) => `${logins}/${per}`,
    loginsOf: (logins: number, per: number) => `${logins}/${per} giriş`,
    howToEarn: (per: number) => `Günde 1 giriş sayılır. ${per} girişte 1 paket.`,
    pack: (name: string) => `${name} paket`,
    open: 'Aç',
    // Aktiviteler's card (iskelet.md → 5.3): the clear button to Paketler.
    seePacks: 'Paketlere bak',
    odds: 'Oranlar',
    soon: 'Yakında',
    loadError: 'Paketler yüklenemedi.',
    loadErrorHint: 'Bağlantını kontrol edip tekrar dene.',
    oddsTitle: (name: string) => `${name} paket oranları`,
    oddsLead: 'Her pakette 1 aksesuar çıkar. Çıkma şansı nadirliğe göre:',
    oddsMarks: 'Elmas işaretlerinin sayısı nadirliği gösterir.',
    soonOpening: 'Yakında açılacak',
    soonNote: (pack: string) => `${pack} paketler şimdilik kapalı. Oranlara şimdiden bakabilirsin.`,
    oddsNoRepeat: 'Sahip olduğun aksesuar bir daha çıkmaz.',
    oddsError: 'Oranlar yüklenemedi.',
    ok: 'Tamam',
    // A share of ODDS_TOTAL as a percentage ("%70", "%0,001").
    percent: (parts: number, total: number) =>
      `%${(Math.round((parts / total) * 100 * 1000) / 1000).toString().replace('.', ',')}`,
    close: 'Kapat',
    ripHint: 'Yırtmak için şeridi sağa kaydır',
    ripHintRelease: 'Parmağını kaldırırsan şerit yerine döner.',
    fromPack: (pack: string) => `${pack} paketten çıktı`,
    newAccessory: 'Yeni aksesuar',
    tiltHint: 'Kartı sağa sola sürükleyerek çevirebilirsin.',
    later: 'Sonra',
    wear: 'Aksesuarı tak',
    worn: 'Takıldı',
    next: 'Devam',
    cardAlt: (name: string, tier: string) => `${name}, ${tier} aksesuar kartı`,
    // Set balonu (Profil; §4.U, 8 Kasım).
    setTitle: 'Anonim mesaj balonun',
    setHint: 'Aynı setten 3 Efsanevi parça tak, anonim mesajların setin balonuyla görünsün.',
    setMore: (set: string) => `Üç bölgeye de ${set} parçası tak, ${set} balonu açılsın.`,
    setOn: (set: string) => `Anonim yazınca mesajların ${set} balonuyla görünür.`,
    setMixed: 'Balon için üç parçanın üçü de aynı setten olmalı.',
    setChipNone: (all: number) => `0/${all}`,
    setChipCount: (set: string, n: number, all: number) => `${set} ${n}/${all}`,
    setChipOn: (set: string) => `${set} balonu açık`,
    setChipMixed: 'Üçü aynı setten olmalı',
    setRegion: { bas: 'Baş', yuz: 'Yüz', govde: 'Gövde' },
    setEmpty: 'Boş',
    setSlotLabel: (region: string, piece: string) => `${region}: ${piece}`,
    setSheetNote: 'Yalnızca set parçaları. Seçtiğin parçayı kapsülün giyer.',
    setLocked: (name: string) => `${name}, kilitli`,
  },
  activities: {
    tabs: 'Etkinlikler ve geçmiş',
    // Not the page's own name again (the owner's call, 30 Ekim).
    events: 'Etkinlikler',
    history: 'Geçmiş',
    eventKind: 'Etkinlik',
    eventLabel: (title: string, venue: string, when: string) => `${title}, ${venue}, ${when}`,
    noEvents: 'Bugün etkinlik yok',
    // A set's card under the gift card (the accessory canvas → KartYilbasi).
    setCard: {
      tag: 'Efsanevi set',
      title: 'Yılbaşı seti',
      sub: '7 parça · sohbet balonu',
      balloon: 'Mutlu yıllar!',
      label: 'Efsanevi set: Yılbaşı seti, 7 parça ve sohbet balonu',
    },
    // The set's showcase, opened from its card (the accessory canvas → VitrinYilbasi).
    showcase: {
      sub: '7 parça ve sohbet balonu',
      pieces: 'Parçalar',
      soon: 'Satın alma yakında açılacak',
      buySet: 'Seti al',
      buyOne: 'Tek al',
      nick: 'luna-te89',
      line1: 'Mutlu yıllar!',
      line2: 'Yılbaşı masası bizden!',
      items: {
        set: {
          name: 'Tam set',
          slot: '7 parça + balon',
          note: 'Yedi parça ve sohbet balonu birlikte.',
        },
        balloon: {
          name: 'Sohbet balonu',
          slot: 'Setle gelir',
          note: 'Anonim yazdığın mesajlar bu balonla görünür. Baş, yüz ve gövdede setten birer parça takılıyken açılır.',
        },
        hat: {
          name: 'Yılbaşı şapkası',
          slot: 'Baş',
          note: 'Ponponlu kırmızı şapka; ponponu sallanır.',
        },
        eyes: {
          name: 'Havai fişek gözler',
          slot: 'Göz',
          note: 'Gözlerin yerinde patlayan iki havai fişek.',
        },
        glasses: {
          name: 'Simli yıldız gözlük',
          slot: 'Yüz',
          note: 'Simli, yıldız biçimli sarı gözlük.',
        },
        cheeks: {
          name: 'Kar taneli yanaklar',
          slot: 'Ağız',
          note: 'Pembe yanaklar ve yanlarında kar taneleri.',
        },
        scarf: {
          name: 'Işıklı çam atkısı',
          slot: 'Boyun',
          note: 'Renkli ışıklı çam dalı, ortasında kırmızı top.',
        },
        colour: {
          name: 'Akan şenlik',
          slot: 'Renk',
          note: 'Kırmızı kapsül; üstünde konfeti ve kar taneleri.',
        },
        coat: {
          name: 'Kürklü yılbaşı mantosu',
          slot: 'Dış giyim',
          note: 'Beyaz kürklü, kar taneli kırmızı manto.',
        },
      },
    },
    // AktivitelerHata `.ed`: under "Bir sorun oldu".
    eventsError: 'Etkinlikler yüklenemedi. Birazdan yeniden dene.',
    // Geçmiş's small empty card's title (iskelet.md → 3.4).
    noHistory: 'Henüz geçmiş yok',
    noEventsHint:
      'Mekanların bugünkü etkinlikleri burada görünür; haftanın geri kalanı mekan sayfasında.',
    days: {
      today: 'Bugün',
      yesterday: 'Dün',
      week: 'Bu hafta',
      earlier: 'Daha önce',
    } satisfies Record<HistoryDay, string>,
    // Under the heading the time of day; this week the weekday, before it the date.
    when: (iso: string, day: HistoryDay) =>
      day === 'today' || day === 'yesterday'
        ? clock(iso)
        : day === 'week'
          ? (WEEKDAYS_SHORT[new Date(iso).getDay()] ?? '')
          : dayMonth(iso),
    // A game's sheet, under no day heading: the day as well ("Dün 23:00", "1 Kas 23:00"; 5.5).
    whenFull: (iso: string, day: HistoryDay) =>
      day === 'today' || day === 'yesterday'
        ? `${day === 'today' ? 'Bugün' : 'Dün'} ${clock(iso)}`
        : `${day === 'week' ? (WEEKDAYS_SHORT[new Date(iso).getDay()] ?? '') : dayMonth(iso)} ${clock(iso)}`,
    game: (concept: HistoryConcept) => HISTORY_CONCEPTS[concept],
    // A person, not a table (the people's table, docs/SPEC_V4.md §4.E; the owner's report, 30 Ekim).
    withTable: (alias: string) => `${alias} ile`,
    // One game with several people, one row (the owner's call, 30 Ekim).
    withPeople: (n: number) => `${n} kişiyle`,
    // A game's sheet (iskelet.md → 5.3): the day and time and how many sat there; its people.
    sheetNote: (when: string, people: number) => `${when} · ${people} kişi`,
    atTable: 'Masadakiler',
    // Beside a day's heading: how many games (5.3).
    gameCount: (n: number) => `${n} oyun`,
    results: { won: 'Kazandın', lost: 'Kaybettin', done: 'Bitti' } satisfies Record<
      HistoryResult,
      string
    >,
    rowLabel: (game: string, withWhom: string, when: string, result: string | null) =>
      [game, withWhom, when, result].filter(Boolean).join(', '),
  },
  explore: {
    // "Şu an buradasın" (v44: .vhere): the own check-in, kept on this phone only.
    here: 'Şu an buradasın',
    hereAt: (spot: string) => `${spot} · check-in yaptın`,
    backToVenue: 'Mekana dön',
    views: { list: 'Liste', map: 'Haritada gör' },
    // The search's clear button (KesfetAra).
    // The map's legend (KesfetHarita `.lg`): the pins' colours by how lively.
    legend: { calm: 'Sessiz', lively: 'Masa var', buzzing: 'Kalabalık' },
    // The map's sources (KesfetHarita `.attr`); a touch opens the map's own attribution.
    mapSources: '© OpenStreetMap',
    // The map card's line: the type, the district and how lively.
    mapSub: (kind: string, district: string, bucket: string) => `${kind} · ${district} · ${bucket}`,
    // The bucket of a venue's active tables (K-16, K-41): never a count.
    buckets: { calm: 'Sessiz', lively: 'Birkaç açık masa', buzzing: 'Kalabalık' },
    // Search and kind (v44: .dsearch, .vcats).
    search: 'Mekan ara',
    kinds: { all: 'Tümü', campus: 'Kampüs', cafe: 'Kafe ve mekan' },
    kindsLabel: 'Mekan türü',
    // A venue's type in words (v46's `data-vtype`; lib/venueType.ts).
    typeLabel: { kampus: 'Kampüs', kafe: 'Kafe', cay: 'Çay bahçesi', yemek: 'Restoran' },
    venueSub: (kind: string, district: string) => `${kind} · ${district}`,
    // Skall Üniversitesi's line: it is entered without the position (§4.AA).
    openAnywhere: 'Her yerden girilir',
    // A university with several campuses (docs/SPEC_V4.md §4.Q): a grouping, never a place.
    universitySub: (n: number, districts: string) => `${n} yerleşke · ${districts}`,
    universityLabel: (name: string, n: number) => `${name}, ${n} yerleşke. Yerleşke seç.`,
    campusNote: 'Yerleşkeni seç. Konumun yalnızca girişte, seçtiğin yerleşke için doğrulanır.',
    campusOf: (university: string, district: string) => `${university} · ${district}`,
    // City and district (v44: .vloc; K-38): chosen, never the phone's position (rule 6).
    place: (city: string, district: string | null) => `${city} · ${district ?? 'Tüm semtler'}`,
    // Every city (5 Kasım): the default, "Tümü" lists every venue and university.
    allCities: 'Tüm şehirler',
    allCitiesLabel: 'Şehir ve semt: tüm şehirler',
    placeLabel: (city: string, district: string | null) =>
      `Şehir ve semt: ${city}, ${district ?? 'tüm semtler'}`,
    placeTitle: 'Şehir ve semt',
    placeNote: 'Mekanlar konumuna göre değil, seçtiğin şehir ve semte göre listelenir.',
    city: 'Şehir',
    district: 'Semt',
    allDistricts: 'Tüm semtler',
    showPlace: 'Göster',
    noMatch: 'Mekan bulunamadı',
    noMatchHint: 'Başka bir ad dene.',
    noPlace: 'Bu semtte mekan yok',
    noPlaceHint: 'Başka bir semt ya da şehir seç.',
    // A kind chip that finds nothing here (kabul raporu §9.1).
    noKind: { campus: 'Bu semtte kampüs yok', cafe: 'Bu semtte kafe ve mekan yok' },
    noKindHint: "Tümü'ne dön ya da başka bir semt seç.",
    eventTag: (when: string, title: string) => `${when} · ${title}`,
    eventTime: (when: EventTime): string => {
      switch (when.kind) {
        case 'now':
          return 'Şimdi';
        case 'today':
          return `Bugün ${when.time}`;
        case 'tomorrow':
          return `Yarın ${when.time}`;
        case 'weekday':
          return `${WEEKDAYS[when.weekday] ?? ''} ${when.time}`;
      }
    },
    empty: 'Şu an listede mekan yok.',
    viewSwitch: 'Görünüm',
    mapLabel: 'Mekan haritası. Bir mekana dokununca altta kartı açılır.',
    // Venues at one address, one disc on the map (the owner's report, 30 Ekim).
    stackTitle: (n: number) => `Burada ${n} mekan`,
    goToVenue: 'Mekana git',
    notFound: 'Bu mekan artık listede değil.',
    back: 'Geri dön',
    // Under the venue page's button (tuval MekanDetay).
    checkInHint: 'Konumun yalnızca bir kez doğrulanır, saklanmaz.',
    checkInHere: 'Buraya giriş yap',
    // Keşfet's question (docs/design/aura → Keşfet), by the part of the day (lib/dayPart.ts; the
    // owner's call, 30 Ekim); its last word in green (iskelet.md → 5.1).
    question: {
      morning: 'Bu sabah nerede\n',
      day: 'Bugün nerede\n',
      evening: 'Bu akşam nerede\n',
    },
    questionEnd: 'oturuyorsun?',
    // The tabs under the title (the owner's call, 26 Kasım): the venues and the district chat.
    tabs: 'Mekan ve semt',
    tabVenues: 'Mekan',
    tabDistrict: 'Semt',
    // The line of the day over it, from the phone's clock (lib/dayPart.ts → dayLine; 5.1:
    // "PERŞEMBE AKŞAMI", written in capitals by upperTr).
    dayLine: (weekday: number, part: 'morning' | 'day' | 'evening') =>
      `${WEEKDAYS[weekday] ?? ''} ${{ morning: 'sabahı', day: 'öğleden sonrası', evening: 'akşamı' }[part]}`,
    // The venues' order as a clear button (5.1): events today first (K-42) or by name.
    sortByName: 'Ada göre',
    sortEventsFirst: 'Etkinlik önce',
    sortLabel: (byName: boolean) =>
      byName
        ? 'Ada göre sıralı. Etkinliği olanları öne al.'
        : 'Etkinliği olanlar önce. Ada göre sırala.',
    count: (n: number) => `${n} mekan`,
    emptyTitle: 'Henüz mekan yok',
    // The map's glass column (5.1): the camera back over the venues (never the phone's position,
    // rule 6) and the map's sources.
    recentre: 'Bütün mekanları göster',
    zoomIn: 'Yakınlaştır',
    zoomOut: 'Uzaklaştır',
    mapInfo: 'Harita bilgisi',
    weekNote: 'Bu hafta',
    weekGames: 'Bu hafta en çok oynananlar',
    weekGame: (game: string, plays: number) => `${game} · ${plays} oyun`,
    eventsTitle: 'Etkinlikler',
    noEvents: 'Plan eklenince burada görünür.',
    // The empty week's title (tuval MekanDetay).
    noEventsTitle: 'Bu hafta etkinlik yok',
    // The venue page's line over its name (5.2): the kind, the district and the city.
    venueInfo: (parts: readonly string[]) => parts.join(' · '),
    // The same line drawn as the board draws it (tuval Detay): the kind in its pill, then the
    // district and the city.
    venuePlace: (parts: readonly string[]) => parts.join(', '),
    // Mekan bulunamadı (BosHepsi, 30 Kasım).
    notFoundTitle: 'Mekan bulunamadı',
  },
  friends: {
    // Arkadaşlar, empty (yeni arayüz tuvali, ArkadaslarBos): a title and its sentence.
    emptyTitle: 'Henüz arkadaşın yok',
    emptyHint: "Birlikte oynadığın masaları Bildirimler'de bulabilirsin.",
    // The field over the list (Arkadaslar): narrows the friends by name, on the phone.
    search: 'Arkadaş ara',
    noMatch: 'Arkadaş bulunamadı',
    noMatchHint: 'Başka bir ad dene.',
    message: (name: string) => `${name} ile mesajlaş`,
    // The friend row's button (v45: .fmsg).
    messageShort: 'Mesaj',
    // Arkadaşlar's row button (yeni arayüz tuvali, Arkadaslar).
    messageSend: 'Mesaj gönder',
    // Mesajlar → İstekler's section head (yeni arayüz tuvali, IsteklerDolu): "Arkadaşlık · 3".
    requestsHead: (n: number) => `Arkadaşlık · ${n}`,
    // "Gönderdiğin · 1": the caller's own requests, every one waiting (rule 5), and "Geri çek".
    sentHead: (n: number) => `Gönderdiğin · ${n}`,
    sentKind: 'Kabul etmesi bekleniyor',
    sentRow: (name: string) => `${name}, kabul etmesi bekleniyor`,
    withdraw: 'Geri çek',
    withdrawLabel: (name: string) => `${name} kişisine gönderdiğin isteği geri çek`,
    // On a person's row in Aktiviteler's game sheet once a request went (GecmisMasa).
    requestSent: 'İstek gitti',
    // skall tuvali (AktivitelerGecmisEklendi); approved 27 Ekim.
    addedNote: (name: string) =>
      `${name} bunu görmez. O da seni eklerse arkadaş olursunuz. Yeniden basarsan geri alırsın.`,
    noMessagesYet: 'Henüz mesaj yok. İlk mesajı sen yaz.',
    // Ablative: the locative suffix plus "n" (Eylül'den, Ocak'tan). One line in the row (the
    // owner's report, 30 Ekim: "arkadaşsınız" wrapped it to two); the whole sentence is read out.
    since: (iso: string) => `${dayMonthAt(iso)}n beri`,
    sinceLabel: (iso: string) => `${dayMonthAt(iso)}n beri arkadaşsınız`,
    incoming: (playedAt: string, concept: HistoryConcept, alias: string) =>
      `${dayMonthAt(playedAt)} ${PLAYED_WITH[concept]} ${alias} masası arkadaşın olmak istiyor`,
    accept: 'Kabul et',
    decline: 'Reddet',
    noHistory: `Başka bir masayla en az ${ENCOUNTER_MIN_MINUTES} dakika oynadığınızda burada görünür.`,
    sendRequest: 'İstek gönder',
    addFriend: 'Arkadaş ekle',
    // On a person's row in Aktiviteler's game sheet (iskelet.md → 5.3).
    addShort: 'Ekle',
    actionDone: 'Gönderildi',
    addFriendHint: 'İkiniz de basarsanız arkadaş olursunuz. O basmazsa hiçbir şey olmaz.',
    more: 'Diğer',
    moreTitle: 'Bu kişi',
    report: 'Şikayet et',
    block: 'Engelle',
    alsoReport: 'Şikayet de et',
    alsoReportNote: 'Neden olduğunu sonraki adımda seçersin.',
    blockConfirm: 'Engelle',
    blockHint:
      'Birbirinizi lobide, isteklerde ve arkadaş listesinde bir daha görmezsiniz. Karşı tarafa bildirilmez.',
    removeFriend: 'Arkadaşlıktan çıkar',
    removeConfirm: 'Çıkar',
    removeHint: 'Konuşmanız silinir. Karşı tarafa bildirilmez.',
    friendMenuTitle: 'Arkadaşlık',
  },
  notifications: {
    title: 'Bildirimler',
    withCount: (n: number) => `Bildirimler, ${n} yeni`,
    empty: 'Henüz bildirim yok',
    emptyHint: 'Arkadaşlık istekleri ve arkadaşlarının masa davetleri burada görünür.',
    // skall tuvali (Bildirimler, BildirimlerKabul): the name in bold, then the rest.
    fresh: 'Yeni',
    earlier: 'Önceki',
    join: 'Katıl',
    writeMessage: 'Mesaj yaz',
    // A friend request's button: opens Mesajlar → İstekler (yeni arayüz tuvali, Bildirimler).
    look: 'Bak',
    // The sheet's text button over the new ones (yeni arayüz tuvali, Bildirimler).
    markAllSeen: 'Tümünü okundu say',
    // An invite's second line: the table's name and its phones (never the venue, §4.B-8).
    inviteTable: (name: string, phones: number) => `${name} · ${phones} kişi`,
    // iskelet.md → 5.4: a row's sentence after the name in bold ("Furkan isteğini kabul etti"),
    // its date or state under it.
    line: {
      request: 'sana arkadaşlık isteği gönderdi',
      friends: 'ile arkadaşsınız',
      accepted: 'isteğini kabul etti',
      match: 'ile arkadaş oldunuz',
      invite: 'seni masaya davet etti',
    },
    // An invite's minutes or its state under its sentence.
    short: {
      invite: (clock: string) => `Masa daveti · ${clock}`,
      joined: 'Katıldın',
      declined: 'Reddettin',
      gone: 'Süresi doldu',
    },
  },
  dm: {
    // Yeni arayüz tuvali (DmSohbet `.ph`).
    placeholder: 'Mesaj yaz',
    // Ortak kanki (deneme özelliği `shared_kanki`).
    kanki: {
      open: (kanki: string) => `Ortak kankiniz ${kanki}, kartını aç`,
      openEgg: 'Kankinizin yumurtası, kartını aç',
      stages: { chick: 'Yavru', little: 'Ufaklık', pal: 'Kafadar', legend: 'Efsane' },
      ownFilm: (name: string) => `Filmi sen seçtin, şarkısını ${name}.`,
      friendFilm: (name: string) => `Filmi ${name} seçti, şarkısını sen.`,
      growing: (nights: number, next: number, stage: string) =>
        nights === 0
          ? `Birlikte ${next} akşam oynayınca ${stage} olur.`
          : `Birlikte ${nights} akşam. ${next} olunca ${stage} olur.`,
      grown: (nights: number) => `Birlikte ${nights} akşam.`,
      rule: 'Yalnız ikinizin de profilli oturduğu akşamlar sayılır.',
      eggTitle: 'Kankiniz yumurtada',
      eggFriend: (name: string) => `Sen hazırsın. ${name} filmini ve şarkısını seçince doğacak.`,
      eggOwn: (name: string) => `${name} hazır. Sen de filmini ve şarkını seçince doğacak.`,
      eggBoth: 'İkiniz de en sevdiğiniz filmi ve şarkıyı seçince doğacak.',
      make: 'Kimyanı yarat',
    },
    send: 'Gönder',
    report: 'Konuşmayı şikayet et',
    delivery: {
      sending: 'Gönderiliyor',
      sent: 'Gönderildi',
      delivered: 'İletildi',
      read: 'Okundu',
      failed: 'Gönderilemedi',
    },
    typing: 'yazıyor',
    // Under the name in the DM's top bar (iskelet.md → 5.5).
    typingTitle: 'yazıyor…',
    // Over the first unread message (yeni arayüz tuvali, DmSohbet `.new`): how many came.
    unreadLine: (n: number) => `${n} yeni mesaj`,
    // What a screen reader hears for the "yazıyor" bubble (DmSohbet `.typing`).
    typingNamed: (name: string) => `${name} yazıyor`,
    // Under the name otherwise (yeni arayüz tuvali, DmSohbet): the capsule opens the profile.
    seeProfile: 'Profili gör',
    // No message yet (yeni arayüz tuvali, DmBos).
    emptyTitle: 'Henüz mesaj yok.',
    emptyHint: 'İlk mesajı sen yaz.',
    // docs/SPEC_V4.md §4.X: a message of one's own, edited within 15 minutes.
    edit: 'Düzenle',
    editing: 'Mesajı düzenle',
    cancelEdit: 'Düzenlemeyi iptal et',
    saveEdit: 'Düzenlemeyi kaydet',
    edited: 'düzenlendi',
    // Under the menu of one's own message once its 15 minutes are over (tuval DmMenuSureDoldu).
    // docs/SPEC_V4.md §4.X: deleting one's own message (both members' copies).
    delete: 'Sil',
    deleted: 'Mesaj silindi',
    deleteTitle: 'Mesaj silinsin mi?',
    deleteNote: 'Mesaj ikinizde de silinir.',
    deleteConfirm: 'Sil',
    editWindowNote: `Mesajın ${DM_EDIT_WINDOW_MS / 60_000} dakika içinde düzenlenebilir.`,
  },
  // skall tuvali (KapsulSusle…, KapsulGaleri; docs/SPEC_V4.md §4.D, K-46, K-61).
  capsule: {
    edit: 'Kapsülünü süsle',
    title: 'Kapsülün',
    shuffle: 'Rastgele karıştır',
    tapHead: 'Kafama dokun',
    empty: (slot: string) => `${slot} boş`,
    // iskelet.md → 5.10: the theme packs' thin row over the slots, "Tümü" first.
    allPacks: 'Tümü',
    packs: 'Tema paketleri',
    slots: 'Bölümler',
    slotChanged: (slot: string) => `${slot}, değişti`,
    clearAll: 'Hepsini çıkar',
    save: 'Kaydet',
    savedShort: 'Kaydedildi',
    // SusleKaydedilemedi (79): the failure notice's title.
    saveFailed: 'Kaydedilemedi',
    unsavedTitle: 'Değişiklikler kaydedilmedi',
    unsavedBody: 'Kaydetmeden çıkarsan kapsülün eski hâline döner.',
    saveAndLeave: 'Kaydet ve çık',
    leaveUnsaved: 'Kaydetmeden çık',
    // Yeni arayüz tuvali (KapsulSusle, TumAksesuarlar; 16 Kasım): the six tabs by their board names
    // (the catalog calls Gövde "Boyun"), "Tümüne bak" opening the catalog, the slot's accessory out.
    slotNames: { c: 'Renk', e: 'Göz', h: 'Baş', f: 'Yüz', m: 'Ağız', n: 'Gövde' } as const,
    shuffleShort: 'Rastgele',
    viewAll: 'Tümüne bak',
    removeAccessory: 'Aksesuarı çıkar',
    allTitle: 'Tüm aksesuarlar',
    allCount: (n: number) => `${n} parça`,
    allCategories: 'Kategoriler',
    catLabel: (name: string, n: number) => `${name} ${n}`,
    setsCategory: 'Takımlar',
    setName: (name: string) => `${name} takımı`,
    catalogSearch: 'Ara',
    catalogSearchHint: 'Parça adı ara',
    catalogResults: 'Sonuçlar',
    catalogNoResult: 'Sonuç yok',
    catalogNoResultBody: (query: string) => `“${query}” adında bir parça yok. Başka bir ad dene.`,
    catalogEmpty: 'Henüz takabileceğin bir parça yok.',
    wearSelected: 'Kapsülüne tak',
    wearSet: 'Takımı tak',
    setNote: 'Takımdaki bütün parçalar birlikte takılır.',
    // Süsle's drawer (tuval "Kapsül süsle çekmece", Setler 2; 26 Kasım): the sets' row under the
    // tabs, the sets' own view and taking a set off.
    sets: 'Setler',
    removeSet: 'Takımı çıkar',
    drawerUp: 'Listeyi yukarı aç',
    drawerDown: 'Listeyi aşağı indir',
    setsNoneShort: 'Henüz yok',
    setsNone: 'Henüz bir setin yok. Set parçaları hediye paketlerinden çıkar.',
    // Aksesuar kataloğu boş, kapsülde set yok (BosHepsi, 30 Kasım).
    catalogEmptyTitle: 'Katalog boş',
    setsNoneTitle: 'Set yok',
  },
  profile: {
    marks: {
      title: 'Kanki izlerin',
      note: 'Masada birlikte oynadıkların bıraktı. Yalnız sen görürsün, kim bıraktığı görünmez.',
      item: (word: string, total: number) => `${word} · ${total}`,
    },
    photoOpen: 'Fotoğrafı büyüt',
    // skall tuvali (Profil, ProfilNick*): the photo and the capsule side by side, the nick card.
    ownPhoto: 'Profilin',
    ownPhotoNote: 'Masada görünen',
    ownCapsule: 'Kapsülün',
    ownCapsuleNote: 'Anonimken',
    // docs/design/aura → Profil.
    nickLabel: 'Anonim adın',
    friendsPeople: (n: number) => `${n} kişi`,
    whenProfiled: 'Profilliyken',
    leaveTitle: 'Değişiklikler kaydedilmedi',
    leaveBody: 'Kaydetmeden çıkarsan yaptığın değişiklikler silinir.',
    saveAndLeave: 'Kaydet ve çık',
    leaveConfirm: 'Kaydetmeden çık',
    nickRenew: 'Yenile',
    nickWait: (days: number) => `${days} gün sonra yenileyebilirsin.`,
    // A friend's profile (skall tuvali, ProfilBaskasi): the status beside "Mesaj".
    friendsStatus: 'Arkadaşsınız',
    // Another person's page after "Arkadaşlık isteği gönder" (27 Kasım).
    requestSentStatus: 'İstek gönderildi',
    mutualTitle: (count: number) => `Ortak arkadaşlar · ${count}`,
    mutualOpen: (name: string) => `${name}, profilini aç`,
    // tuval ProfilBaskasi `.mut`: "2 ortak arkadaş" over "Fevve ve Kadir".
    mutualCount: (n: number) => `${n} ortak arkadaş`,
    mutualNames: (names: readonly string[]) =>
      names.length <= 1
        ? (names[0] ?? '')
        : names.length <= 3
          ? `${names.slice(0, -1).join(', ')} ve ${names[names.length - 1]}`
          : `${names.slice(0, 2).join(', ')} ve ${names.length - 2} kişi daha`,
    mutualRow: (n: number, names: string) => `${n} ortak arkadaş: ${names}, listeyi aç`,
    noName: 'Henüz bir adın yok',
    nameWithAge: (name: string, age: number) => `${name}, ${age}`,
    // After the name on a profile's head, in the quiet colour (v45: .page-age).
    ageAfterName: (age: number) => `, ${age}`,
    addName: 'Ad ekle',
    edit: 'Profili düzenle',
    // Profili düzenle (yeni arayüz tuvali, ProfilDuzenle): the note under the locked birth date,
    // its last words the link to the contact address.
    birthDateNote: 'Doğum tarihin değiştirilemez, yaşın kimseye görünmez. Yanlışsa ',
    birthDateContact: 'bizimle iletişime geç',
    birthDateEnd: '.',
    // "2000-03-14" → "14 Mart 2000".
    birthDateLong: (iso: string) => {
      const [y, m, d] = iso.split('-').map(Number);
      return `${d} ${MONTHS[(m ?? 1) - 1] ?? ''} ${y}`;
    },
    friends: 'Arkadaşlar',
    friendsCount: (n: number) => `Arkadaşlar, ${n}`,
    friendsSub: (n: number) => `${n} arkadaş`,
    friendsButton: (n: number) => `Arkadaşlar · ${n}`,
    // "N arkadaş"'s faces past three: the rest as a count in the fourth place (tuval Benim).
    moreFaces: (n: number) => `+${n}`,
    editTitle: 'Profili düzenle',
    nameLabel: 'Görünen ad',
    nameHint: 'Arkadaşların ve profilinle olduğun yerdekiler görür.',
    bioLabel: 'Tanıtım',
    bioHint: (n: number, max: number) => `${n}/${max}`,
    bioTooLong: (max: number) =>
      `Tanıtım en fazla ${max} karakter olabilir; kaydetmek için kısalt.`,
    save: 'Kaydet',
    photo: 'Fotoğraf',
    photoChange: 'Fotoğrafı değiştir',
    photoAdd: 'Fotoğraf ekle',
    photoFromLibrary: 'Galeriden seç',
    photoFromCamera: 'Fotoğraf çek',
    photoRemove: 'Fotoğrafı kaldır',
    photoNeedsName: 'Fotoğraf eklemek için önce bir ad seç.',
    photoHidden:
      'Fotoğrafın şikayetler nedeniyle gizlendi; kimse göremiyor. Yeni bir fotoğraf yükleyebilirsin.',
    photoPermission: 'Fotoğraf seçmek için izin gerekiyor. İzni ayarlardan verebilirsin.',
    photoInvalid: 'Bu fotoğraf kullanılamadı. Başka bir fotoğraf dene.',
    // docs/SPEC_V4.md §4.W: the profile's cover and the anonymous identity's ticket.
    cover: 'Kapak',
    coverChange: 'Kapağı değiştir',
    coverRemove: 'Kapağı kaldır',
    coverNeedsName: 'Kapak eklemek için önce bir ad seç.',
    coverDefault: 'Kapağın yok; profilinde varsayılan sahne görünür.',
    ticketKicker: 'Anonim kimliğin',
    ticketNo: (tail: string) => `No. ${tail}`,
    nickRenewIn: (days: number) => `${days} gün sonra yenileyebilirsin`,
    badges: {
      first_game: 'İlk oyun',
      ten_games: '10 oyun',
      voice_tabu_five_wins: `${GAME_NAMES.tabu} ustası`,
      five_tables: '5 farklı masa',
    },
    // docs/design/iskelet.md → 5.6: the badges in their grouped card.
    badgesTitle: 'Rozetler',
    // docs/SPEC_V4.md §4.AH: the favourite film and song. On the profile two small posters, each
    // with its kind over its name; Profili düzenle's "Sevdiklerin" group; the picking sheet.
    favorites: {
      filmKicker: 'Film',
      songKicker: 'Şarkı',
      filmLabel: (title: string) => `En sevdiği film: ${title}`,
      songLabel: (title: string, artist: string | null) =>
        artist ? `En sevdiği şarkı: ${title}, ${artist}` : `En sevdiği şarkı: ${title}`,
      songOpen: 'Apple Music’te açar',
      group: 'Sevdiklerin',
      filmRow: 'En sevdiğin film',
      songRow: 'En sevdiğin şarkı',
      pickFilm: 'Film seç',
      pickSong: 'Şarkı seç',
      change: 'Değiştir',
      removeFilm: 'Filmi kaldır',
      removeSong: 'Şarkıyı kaldır',
      note: 'Profilinle olduğun yerde görünür; anonimken görünmez.',
      searchFilm: 'Film ara',
      searchSong: 'Şarkı ya da sanatçı ara',
      typeMore: 'Aramak için en az 2 harf yaz.',
      none: 'Sonuç yok. Başka bir ad dene.',
      sourceFilm: 'Film bilgileri ve afişler TMDB’den',
      sourceSong: 'Şarkı bilgileri ve kapaklar Apple Music’ten',
      chosen: 'Seçili',
      sub: (first: string, second: string) => `${first} · ${second}`,
      // The mood (§4.AI): its English one-word name, capitalised as a name.
      moodName: (mood: string) => mood.charAt(0).toLocaleUpperCase('en') + mood.slice(1),
      moodLabel: (mood: string, film: string, song: string) =>
        `Ruh hâli ${mood}: ${film} ve ${song}`,
    },
    // Profili düzenle's birth date field and Kaydet once saved.
    birthDate: 'Doğum tarihi',
    savedShort: 'Kaydedildi',
    fieldCount: (n: number, max: number) => `${n}/${max}`,
    notVisible: 'Bu profil artık görüntülenemiyor.',
    // Another person's profile: the menu at the top right (v45: .pmore).
    more: 'Seçenekler',
    moreTitle: 'Bu profil',
    back: 'Geri dön',
    // Profil görünmüyor (BosHepsi, 30 Kasım).
    notVisibleTitle: 'Profil görünmüyor',
  },
  // Anonymous or with the profile, chosen for each table in the lobby (docs/SPEC_V3.md §5.4).
  participation: {
    previewName: (name: string, age: number | null) => (age === null ? name : `${name}, ${age}`),
  },
  checkin: {
    // A notice, not a consent: the location is needed for the check-in itself (KVKK m. 5/2-c,
    // docs/decisions/yasal-metinler.md). The version shown is recorded (_shared/pure/consent.ts).
    locationBody: 'Mekanda olduğunu doğrulamak için konumun yalnızca bir kez alınır ve saklanmaz.',
    // A venue checked in to without a position (Skall Üniversitesi, docs/SPEC_V4.md §4.AA).
    openSheetTitle: 'Giriş yap',
    openBody: 'Burası herkese açık. Konum istenmez, konumun alınmaz.',
    openEnter: 'Giriş yap',
    openEntering: 'Giriş yapılıyor…',
    // The sheet's title; the venue's name stands under it (tuval MekanKonum).
    sheetTitle: 'Konumunu doğrula',
    // Not `use…`: the compiler takes such a name for a hook passed as a value (A-21).
    shareLocation: 'Konumumu kullan',
    // skall tuvali (KesfetKonumIzin, KesfetMekan); approved 27 Ekim.
    deniedTitle: 'Konum izni kapalı',
    replaces: (venue: string) => `${venue} girişin biter; bulunduğun masadan ayrılırsın.`,
    locating: 'Konum alınıyor…',
    permissionDenied:
      "İzin olmadan mekanda olduğunu doğrulayamıyoruz. Konum iznini Ayarlar'dan açabilirsin.",
    openSettings: 'Ayarları aç',
    locationFailed: 'Konum alınamadı. Açık bir alanda tekrar dene.',
    retry: 'Tekrar dene',
    // Outside the venue's boundary: the title and its words (tuval MekanKonumDisari).
    outsideTitle: (kind: VenueKind) =>
      kind === 'campus' ? 'Kampüsün içinde görünmüyorsun' : 'Mekanın içinde görünmüyorsun',
    outsideNote: (kind: VenueKind) =>
      kind === 'campus' ? 'Kampüse girince tekrar dene.' : 'Mekana girince tekrar dene.',
    // Too far from a venue with no boundary (the same notice).
    tooFarTitle: 'Bu mekana çok uzaktasın',
    tooFarNote: 'Mekandayken tekrar dene.',
    spotTitle: 'Neredesin?',
    spotNext: 'Devam',
    spotHint: 'Aynı noktadaki masalarla oynarsın. Noktanı sonra da değiştirebilirsin.',
    open: 'Masayı aç',
  },
  // The games (docs/SPEC_V3.md §5.1). "Sohbet" alone is the intent label, never a game.
  concepts: GAME_NAMES,
  // The room's optional intent label (§5.2).
  intents: { game: 'Oyun', chat: 'Sohbet' },
  rooms: {
    // Faz 3 (docs/SPEC_V3.md §23.C; canvas: Aşama 2 · Ekranlar → Faz 3 · 23.1 Masa ve lobi): the
    // word "oda" is never shown; the server's rooms stay.
    create: 'Masanı lobiye aç',
    declineMemberNote: 'Reddedersen o yalnızca "Masa şu an müsait değil" görür.',
    mySpot: (name: string) => `Senin noktan · ${name}`,
    noSpot: 'Noktasız',
    // In place of the pending note for a few seconds once the request is accepted.
    newTitle: 'Masanı lobiye aç',
    newHint: 'Mekandaki masalar seni lobide görür ve katılmak isteyebilir.',
    intentLabel: 'Niyetin',
    intentOptional: '· isteğe bağlı',
    intentHint: {
      game: 'Oyun oynamak istiyorsun.',
      chat: 'Sohbet etmek istiyorsun. Oyun yine önerilebilir.',
    },
    // The optional game tag (docs/SPEC_V3.md §23.C): only seen in the lobby.
    gameTagLabel: 'Oyun',
    gameTagHint: 'Yalnızca lobide görünür; oyunu başlatmaz.',
    // The room's eyebrow: the running game, else the chat; voice games say they are played face to
    // face (docs/arsiv/SPEC_V2.md §8.1).
    roomEyebrow: (concept: 'tabu' | 'sohbet' | 'sahtekar' | 'harf' | 'sarki' | 'ibre' | null) =>
      concept === null
        ? 'Masan'
        : concept === 'sohbet'
          ? 'Sohbet kartları'
          : `${VOICE_NAMES[concept]} · yüz yüze`,
    end: 'Masayı bitir',
    accept: 'Kabul et',
    decline: 'Reddet',
    declineNote: 'Reddedersen karşı masa yalnızca "Masa şu an müsait değil" görür.',
    // The profiled requester's card (docs/SPEC_V3.md §23.E) while its profile loads.
    requestProfileLoading: 'Profil yükleniyor',
    // The leader's "Kabul" came too late: the requester's table merged with another meanwhile
    // (room_not_available) or the request ended (docs/SPEC_V3.md §23.C).
    requestGone: 'Bu masa artık müsait değil.',
    // skall tuvali (MasaIstek… panoları).
    wantsToJoin: (who: string) => `${who} katılmak istiyor`,
    withProfile: 'Profiliyle',
    anonymous: 'Anonim',
    memberAsk: 'Bu masadayım diyor',
    askedBy: (who: string) => `isteyen ${who}`,
    askedByAnonymous: 'isteyen anonim',
    memberClaims: (who: string) => `${who} masanda olduğunu söylüyor`,
    memberNote: 'Onaylarsan masana katılır.',
    requestPill: (title: string, seconds: number) => `${title} · ${seconds} sn`,
    requestReopen: 'İsteği aç',
    groupNote: (people: number, total: number) =>
      `${people} kişi · Birlikte ${total} kişi olursunuz`,
    tooMany: 'Birlikte 12 kişiyi geçersiniz. Masada en çok 12 kişi olur.',
    comingTitle: (alias: string, people: number) => `${alias} geliyor, ${people} kişi`,
    comingBody: 'Masanın yanına geliyorlar.',
    secondsLeft: (s: number) => `${s} sn`,
  },
  chat: {
    placeholder: 'Mesaj yaz…',
    send: 'Gönder',
    empty: 'Henüz mesaj yok.',
    // The table chat's capsule and first-message card (MasaSohbet): "Uçan Halı · 12 kişi".
    tableSub: (name: string | undefined, people: number) =>
      name ? `${name} · ${people} kişi` : `${people} kişi`,
    tableEmptyTitle: 'Masada henüz mesaj yok',
    tableEmptyBody: (people: number) => `İlk mesajı sen yaz. Masadaki ${people} kişi görür.`,
    tableEmptyLabel: 'Masa sohbeti çizimi',
    // MasaSohbet: the message bar's hint and the first message's suggestions (a tap sends one).
    tablePlaceholder: 'Masaya yaz…',
    tableSuggest: ['Selam masa! 👋', 'Hangi oyunu açalım?', 'Ben hazırım'],
    suggestLabel: 'Önerilen ilk mesajlar',
    sending: 'Gönderiliyor…',
    notSent: 'Gönderilemedi.',
    retry: 'Tekrar dene',
    discard: 'Sil',
    // Chat screens: a day line over each day's first message, the time under a run (Aşama 4).
    today: 'Bugün',
    yesterday: 'Dün',
    day: (iso: string) => dayMonth(iso),
    time: (iso: string) => {
      const d = new Date(iso);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    },
    // Aşama 8 · Saha: following the newest message, replies and reactions.
    newMessages: (n: number) => (n > 1 ? `Yeni mesaj · ${n}` : 'Yeni mesaj'),
    newMessagesLabel: (n: number) =>
      n > 1 ? `${n} yeni mesaj, en alta in` : 'Yeni mesaj, en alta in',
    // The down arrow with no new message (Telegram Android's chat).
    toLatest: 'En alta in',
    reply: 'Yanıtla',
    copy: 'Kopyala',
    react: 'Tepki ver',
    replyingTo: (name: string) => `Yanıtlanan: ${name}`,
    cancelReply: 'Yanıtı kaldır',
    // A reply whose message was deleted or cannot be seen (docs/SPEC_V3.md §21.1).
    quoteGone: 'Mesaj artık yok',
    goToQuote: 'Yanıtlanan mesaja git',
    // The quoted message is the reader's own.
    you: 'Sen',
    quoteLabel: (name: string, text: string) => `${name} mesajına yanıt: ${text}`,
    reactionChip: (emoji: string, n: number, mine: boolean) =>
      `${emoji} ${n}${mine ? ', senin tepkin' : ''}`,
    reactWith: (face: string) => `${face} ile tepki ver`,
    // The six capsule faces (docs/SPEC_V4.md §4.C; skall tuvali, uretec/veri/emotes.json).
    reactions: {
      begen: 'Beğendim',
      ask: 'Bayıldım',
      kahkaha: 'Kahkaha',
      saskin: 'Şaşırdım',
      tatli: 'Çok tatlı',
      uzgun: 'Üzüldüm',
      kizgin: 'Kızdım',
    } satisfies Record<Reaction, string>,
    report: 'Bildir',
    delete: 'Sil',
    deleted: 'Mesaj silindi.',
    // Over the first message that came while the chat was closed (skall tuvali: `.day.new`).
    // Over the first unread message; the chat opens there (the owner's call, 30 Ekim).
    newLine: 'Okunmamış mesajlar',
    openProfile: (name: string) => `${name}, profili aç`,
  },
  // Zaman kapsülü (docs/SPEC_V4.md §4.AK): nameless capsules left at a venue. Only whole days.
  timeCapsule: {
    title: 'Zaman kapsülü',
    cardWaiting: 'Senden önce biri burada bir kapsül bırakmış.',
    cardEmpty: 'Senden sonra gelenlere bir kapsül bırak.',
    open: 'Aç',
    leave: 'Kapsül bırak',
    kindLabel: 'Kapsülün türü',
    kinds: { confession: 'İtiraf', question: 'Soru', prediction: 'Tahmin' },
    sealedTitle: {
      confession: 'Bir itiraf seni bekliyor',
      question: 'Bir soru seni bekliyor',
      prediction: 'Bir tahmin seni bekliyor',
    },
    day: (days: number) => (days <= 0 ? 'Bugün' : days === 1 ? 'Dün' : `${days} gün önce`),
    daysAgo: (days: number) =>
      days <= 0 ? 'Bugün bırakıldı' : days === 1 ? 'Dün bırakıldı' : `${days} gün önce bırakıldı`,
    breakSeal: 'Mührü kır',
    breaking: 'Açılıyor',
    notNow: 'Şimdi değil',
    gone: 'Bu kapsül artık burada değil.',
    options: 'Kapsül seçenekleri',
    answerOptions: 'Cevap seçenekleri',
    answerPlaceholder: 'Cevabını yaz…',
    sendAnswer: 'Cevabı gönder',
    nameless: 'Adın ve takma adın görünmez.',
    answers: (count: number) => `${count} cevap`,
    freshAnswers: (count: number) => `${count} yeni cevap`,
    ownAnswer: 'Senin cevabın',
    another: 'Başka kapsül aç',
    leaveToo: 'Ben de bırakayım',
    noMore: 'Şimdilik başka kapsül yok.',
    leaveNote: 'Senden sonra gelenler açıp cevap yazsın.',
    textLabel: 'Kapsülün içi',
    count: (length: number, max: number) => `${length}/${max}`,
    placeholders: {
      confession: 'Kimseye söylemediğin bir şey…',
      question: 'Merak ettiğin bir şey…',
      prediction: 'Bunu açan kişi hakkında bir tahmin…',
    },
    leaveInfo: (days: number) =>
      `Adın ve takma adın görünmez. Kapsül, sen mekandan ayrılınca açılmaya başlar ve ${days} gün durur.`,
    seal: 'Mühürle ve bırak',
    left: 'Kapsülün mühürlendi.',
    leaveLimit: (daily: number, live: number) =>
      `Günde en çok ${daily} kapsül bırakabilirsin; aynı anda en çok ${live} kapsülün durur.`,
    mineTitle: 'Kapsüllerin',
    mineEmpty: 'Henüz kapsülün yok',
    mineEmptyNote: 'Bir mekandayken bıraktığın kapsüller ve cevapları burada durur.',
    mineRow: 'Zaman kapsüllerin',
    mineRowNote: (count: number) => `${count} kapsül bıraktın`,
    ownWhere: (venue: string, days: number) =>
      `${venue} · ${days <= 0 ? 'bugün' : days === 1 ? 'dün' : `${days} gün önce`}`,
    stillSealed: 'Mühürlü, sen ayrılınca açılır',
    noAnswers: 'Henüz cevap yok',
    delete: 'Sil',
    deleteTitle: 'Kapsül silinsin mi?',
    deleteBody: 'Kapsül ve cevapları herkes için silinir. Geri alınamaz.',
    deleteAnswerTitle: 'Cevabın silinsin mi?',
    deleteAnswerBody: 'Cevabın herkes için silinir. Geri alınamaz.',
    blockTitle: 'Bu kişi engellensin mi?',
    blockBody:
      'Bu kişinin zaman kapsüllerini ve cevaplarını artık görmezsin. Masa, davet ve arkadaşlık isteğiyle de birbirinize ulaşamazsınız. Var olan arkadaşlığınız ve mesajlarınız sürer.',
    blocked: 'Engellendi.',
  },
  // Mekan akışı (docs/SPEC_V4.md §4.Y; yeni arayüz tuvali: MekanAkis, MekanAkisKaydir, AkisYaz,
  // AkisYazBos).
  venueFeed: {
    viewLabel: 'Mekan görünümü',
    tabTables: 'Masalar',
    tabFeed: 'Akış',
    field: 'Mekanda neler oluyor?',
    // Over the feed once its field has scrolled away (Akış · yazma alanı, 2 Aralık).
    writeShort: 'Yaz',
    // The feed's own limit (VENUE_FEED.maxLength), not the chats' 200.
    tooLong: (max: number) => `Gönderi 1-${max} karakter olmalı.`,
    fieldLabel: 'Akışa profilinle yaz',
    // The time of a post, now ("şimdi"; the rest in its Mid and Long forms).
    ageNow: 'şimdi',
    someone: 'Biri',
    postOptions: 'Gönderi seçenekleri',
    openProfile: (name: string) => `${name} profilini aç`,
    reply: 'Yanıtla',
    replyCount: (n: number) => (n > 0 ? `Yanıtla, ${n} yanıt` : 'Yanıtla'),
    like: 'Beğen',
    unlike: 'Beğenmekten vazgeç',
    likeCount: (n: number) => (n > 0 ? `${n} beğeni` : 'Beğeni yok'),
    delete: 'Sil',
    deleteTitle: 'Gönderi silinsin mi?',
    deleteBody: 'Gönderi herkes için silinir. Yanıtları da silinir.',
    deleteConfirm: 'Sil',
    deleted: 'Gönderi silindi.',
    mute: 'Sessize al',
    mutedToast: (name: string) => `${name} sessize alındı. Mekan sohbetinde de görünmez.`,
    empty: 'Akışta henüz bir şey yok.',
    emptyNote: 'İlk gönderiyi sen yaz. Mekandakiler görür.',
    older: 'Daha eskiler',
    // İfadeler (beğeniye uzun basınca; §4.Y): the bar's order, the server's kinds.
    reactions: {
      like: 'Beğen',
      love: 'Bayıldım',
      haha: 'Kahkaha',
      wow: 'Vay be',
      cute: 'Çok tatlı',
      sad: 'Üzüldüm',
      angry: 'Kızdım',
    },
    reactWith: (name: string) => `${name} ifadesini ver`,
    reactTakeBack: (name: string) => `${name} ifadeni geri al`,
    reactionsLabel: 'İfade seç',
    reactionCount: (n: number) => `${n} ifade`,
    // Alıntı.
    quote: 'Alıntıla',
    quoteCount: (n: number) => (n > 0 ? `Alıntıla, ${n} alıntı` : 'Alıntıla'),
    quoteGone: 'Bu gönderi artık yok.',
    quoteOpen: (name: string) => `${name} gönderisini aç`,
    composeQuoteTitle: 'Alıntıla',
    composeQuotePlaceholder: 'Ne düşünüyorsun?',
    // Gönderinin altındaki son yanıt (6A).
    allReplies: (n: number) => `${n} yanıtın hepsini gör`,
    // Akış okunurken gelen yeni gönderiler.
    newPosts: (n: number) => `${n} yeni gönderi`,
    // Profil → Gönderiler (yalnız kendi profilinde; §4.Y).
    mineTab: 'Gönderiler',
    capsuleTab: 'Kapsülün',
    profileViewLabel: 'Profil görünümü',
    mineEmpty: 'Henüz gönderin yok',
    mineEmptyNote: 'Mekan akışına yazdıkların burada görünür.',
    mineError: 'Gönderilerin yüklenemedi.',
    // Yazma sayfası.
    composeTitle: 'Akışa yaz',
    composeReplyTitle: 'Yanıtla',
    composePlaceholder: 'Mekanda neler oluyor?',
    composeReplyPlaceholder: 'Yanıtını yaz…',
    composeBack: 'Vazgeç',
    composeShare: 'Paylaş',
    composeAs: 'Profilinle paylaşıyorsun',
    composeCount: (n: number, max: number) => `${n} / ${max}`,
    composeCountLabel: (n: number, max: number) => `${n} karakter, en çok ${max}`,
    composeReplyTo: (name: string) => `${name} gönderisine yanıt`,
    // Yanıtlar sayfası.
    repliesTitle: 'Yanıtlar',
    // The page names whose post it is ("Fırat'ın gönderisi").
    repliesTitleOf: (name: string) => `${inflectTr(name, 'genitive')} gönderisi`,
    repliesHead: (n: number) => `${n} yanıt · eskiden yeniye`,
    repliesEmpty: 'Henüz yanıt yok',
    repliesEmptyNote: 'İlk yanıtı sen yaz.',
    repliesGone: 'Bu gönderi artık yok.',
    repliesField: 'Yanıtını yaz…',
    repliesFieldLabel: 'Gönderiye yanıt yaz',
    // Over the field while it is being written in ("Fırat'a yanıt").
    replyingTo: (name: string) => `${inflectTr(name, 'dative')} yanıt`,
    replySend: 'Yanıtı gönder',
    // A reply to a reply (ifade tuvali, Akış · Yanıta yanıt): the button under a reply, the strip
    // over the field (its × lets it go) and over the answering reply's words.
    answer: 'Yanıtla',
    answerTo: (name: string) => `${inflectTr(name, 'dative')} yanıtla`,
    answerCancel: 'Yanıtlamaktan vazgeç',
    answerGone: 'Bu yanıt artık yok.',
    // On one's own post and reply, next to the name.
    mine: 'sen',
    // The time in words (the replies' page).
    ageNowLong: 'şimdi',
    ageMinutesLong: (n: number) => `${n} dakika önce`,
    ageHoursLong: (n: number) => `${n} saat önce`,
    ageDaysLong: (n: number) => `${n} gün önce`,
    // The feed's time in words, without "önce" for room ("22 saat").
    ageMinutesMid: (n: number) => `${n} dakika`,
    ageHoursMid: (n: number) => `${n} saat`,
    ageDaysMid: (n: number) => `${n} gün`,
  },
  // Mekan sohbeti (docs/SPEC_V3.md §7).
  // Sohbet kuralları (the semt and the venue chat's ⋮ menu).
  chatRules: {
    title: 'Sohbet kuralları',
    rules: [
      'Saygılı ol. Hakaret, aşağılama ve nefret söylemi yok.',
      'Kimseyi rahatsız etme. Israr, taciz ve tehdit yok.',
      'Telefon numarası, adres ve sosyal medya hesabı paylaşma; başkasınınkini hiç paylaşma.',
      'Reklam, satış ve toplu mesaj yok.',
      'Rahatsız eden mesaja basılı tut: “Şikayet et” ile bize bildir, “Sessize al” ile o kişinin mesajlarını gizle.',
      'Kurallara uymayan hesap uyarılmadan kapatılabilir.',
    ],
  },
  venueChat: {
    daily: { title: 'Günün sorusu', close: 'Bugünlük kapat' },
    open: 'Mekan sohbeti',
    go: 'Sohbete git',
    empty: 'Henüz mesaj yok. İlk mesajı sen yaz.',
    placeholder: 'Mekana yaz…',
    send: 'Gönder',
    // skall tuvali (Mekan sohbeti panoları, docs/SPEC_V4.md §4.D).
    options: 'Mekan sohbeti seçenekleri',
    emptyTitle: 'Mekandaki herkes okur',
    emptyProfiled: 'Mesajların adınla ve fotoğrafınla görünür. 24 saat sonra silinir.',
    emptyAnonymous: (nick: string) =>
      `Mesajların ${nick} adıyla, kapsül karakterinle görünür. 24 saat sonra silinir.`,
    mutedTitle: 'Sessize aldıkların',
    mutedNone: 'Sessize aldığın kimse yok.',
    // The ⋮ menu's "Sessize aldıkların" with no one in it (SemtSecenek `.rv`).
    mutedNoneShort: 'Kimse yok',
    unmute: 'Sesi aç',
    done: 'Tamam',
    mute: 'Sessize al',
    mutedToast: (name: string) => `${name} sessize alındı. Mesajları sana görünmez.`,
    // "Oyuncu aranıyor" (docs/SPEC_V4.md §4.AG): the unnamed line of a table calling for players,
    // with the lobby's game tag when it has one; it takes the reader to the lobby.
    call: (game: string | null) =>
      game ? `Bir masa ${game} için oyuncu arıyor` : 'Bir masa oyuncu arıyor',
    callGo: 'Lobiye git',
    anonymousPerson: 'Anonim katılıyor',
    profiledPerson: 'Profilli katılıyor',
    anonymousNote: 'Anonim kişinin profili görünmez.',
    seeProfile: 'Profili gör',
    deleted: 'Mesaj silindi.',
    sendRequest: 'Arkadaşlık isteği gönder',
    requestConfirmTitle: 'İstek gönderilsin mi?',
    requestConfirmBody: 'İstek gönderirsen profilin ona görünür: adın ve fotoğrafın.',
    requestConfirm: 'İsteği gönder',
    requestSent: 'İstek gönderildi.',
    blockConfirmTitle: 'Bu kişi engellensin mi?',
    // C+ (docs/decisions/engelleme.md): the identity met here, from the blocker's side only.
    blockConfirmBody:
      'Bu kimlikle yazdıklarını artık görmezsin; birbirinize yeni istek, davet ve masa isteği gitmez. Anonim bir kimliği engellemek var olan arkadaşlığı ve mesajları kapatmaz; profilli kimliği engellemek kapatır. Karşı tarafa bildirilmez. Engeli ayarlardan kaldırabilirsin.',
    noTable: 'Mekan sohbeti yalnızca mekanda masan varken açılır.',
    // A request from the venue chat (§7.5): the sender's name and age.
    incoming: (venue: string, name: string, age: number | null) =>
      `${venue} sohbetinden ${age !== null ? `${name} (${age})` : name} arkadaşın olmak istiyor`,
  },
  // Semte Git and Geçit (docs/SPEC_V4.md §4.V; Aura v146, aktarim-semte-git.md §8.2, §9). The
  // district is the person's own; it goes to nobody else.
  district: {
    eyebrow: 'Semte Git',
    card: {
      // Keşfet's Semt tab (the owner's call, 26 Kasım): its heading over the card, the last words
      // green; the card under it says which chat is open.
      headTitle: 'Evde misin? ',
      headTitleEnd: 'Semtin sohbette.',
      openTitle: (name: string | null) => (name ? `${name} sohbeti açık` : 'Semtinin sohbeti açık'),
      openNote: 'Günün sorusunu bil, içeri gir.',
      // Skall Semti's own card under the district's (the owner's pick, 2 Aralık).
      openNoteAnywhere: 'Konum gerekmez, her yerden girilir.',
      // The district card's pattern when no district is known.
      patternWord: 'Semt',
      go: 'Semte git',
      // An open district (Skall Semti): anyone, anywhere; no position asked.
      // A name ending in a possessive compound ("Skall Semti": Skall'ın semti) takes the n before
      // its case: "Skall Semti'ne git", not "Semti'ye" (the owner's catch, 2 Aralık).
      goOpen: (name: string) =>
        /\ssemti$/u.test(name.toLocaleLowerCase('tr-TR'))
          ? `${name}'ne git`
          : `${inflectTr(name, 'dative')} git`,
      closedTitle: 'Geçit şimdilik kapalı',
      closedNote: 'Biraz sonra yeni bir soru gelir.',
      opensIn: (h: number, m: number) => `Sonraki soruya ${h} sa ${m} dk`,
      inRoom: (name: string) => `${name} sohbetindesin`,
      // The eyebrows on the card's riso scene (Kesfet, KesfetSemtIcerde).
      sceneEyebrow: 'Semt sohbeti',
      roomEyebrow: 'Sohbettesin',
      backToRoom: 'Odaya dön',
      outsideTitle: 'Geçit henüz senin semtinde yok',
      outsideNote:
        "Şimdilik Beylikdüzü, Esenyurt, Avcılar, Serdivan, Adapazarı ve Sapanca'da açık. Skall Semti herkese açık.",
      errorTitle: 'Geçit şu an yüklenemedi',
      errorNote: 'Bağlantını kontrol et.',
      loading: 'Semte Git yükleniyor',
    },
    // The time left of a session: "1 sa 12 dk kaldı", "9 dk kaldı"; in the extra time "Devam?".
    left: (h: number, m: number) => (h > 0 ? `${h} sa ${m} dk kaldı` : `${m} dk kaldı`),
    // The chat's time chip (SemtSohbet `.tmr`): the time in bold, then the word.
    leftAmount: (h: number, m: number) => (h > 0 ? `${h} sa ${m} dk` : `${m} dk`),
    leftWord: 'kaldı',
    leftLabel: (h: number, m: number) =>
      h > 0 ? `${h} saat ${m} dakika kaldı` : `${m} dakika kaldı`,
    continueChip: 'Devam?',
    continueChipLabel: 'Devam etmek istiyor musun? Cevap ver',
    locate: {
      title: 'Semtini öğrenelim',
      body: 'Konumun yalnızca hangi semtte olduğunu bulmak için alınır. Konumun saklanmaz, yalnızca semtin kaydedilir.',
      finding: 'Semtin bulunuyor',
      found: (name: string) => `Semtin: ${name}`,
      choose: 'Semtini seç',
      denied: 'Konum izni kapalı. Semtini bulmak için izin ver.',
      failed: 'Konum alınamadı.',
      openSettings: 'Ayarlara git',
      retry: 'Tekrar dene',
      next: 'Devam',
      // The dev project only (state.pickByHand).
      byHand: 'Test: semti elle seç',
      sceneLabel: 'Üç kanki: biri haritayı açmış, biri konum iğnesi tutuyor, biri onay işareti',
    },
    // Hand-picked districts on the dev project; their names as the content file writes them.
    names: {
      beylikduzu: 'Beylikdüzü',
      esenyurt: 'Esenyurt',
      avcilar: 'Avcılar',
      serdivan: 'Serdivan',
      adapazari: 'Adapazarı',
      sapanca: 'Sapanca',
    },
    gate: {
      title: 'Günün sorusu',
      paper: 'Geçidin sorusu · tek hak',
      options: 'Seçenekler',
      letters: ['A', 'B', 'C', 'D'],
      send: 'Geçide söyle',
      // Over the button (yeni arayüz tuvali GecitSoru `.hint`).
      hint: 'Tek hakkın var, gönderince değiştiremezsin.',
      sendError: 'Bağlantı yok, tekrar dene',
      loadError: 'Soru yüklenemedi.',
      retry: 'Tekrar dene',
      loading: 'Soru yükleniyor',
      sceneLabel:
        'Gece, tuğla duvarda kilitli kemerli kapı, üstünde GEÇİT tabelası, iki yanında kankiler',
    },
    open: {
      title: 'Geçit açıldı!',
      body: (name: string) => `Doğru bildin. ${name} sohbeti seni bekliyor.`,
      // The ticket under it (yeni arayüz tuvali GecitAcik `.tk`).
      ticket: {
        eyebrow: 'Sohbet bileti',
        title: (name: string) => `${name} sohbeti`,
        note: 'Süre, içeri girdiğin an başlar.',
        hours: '2 sa',
      },
      enter: 'İçeri gir',
      sceneLabel: 'Gece, tuğla duvarda açık kemerli kapı, içeriden sarı ışık, kapıda üç kanki',
    },
    closed: {
      title: 'Geçit şimdilik kapalı',
      body: 'Kankin seninle gurur duyuyor.',
      until: 'Sonraki soruya',
      timerLabel: (h: number, m: number, s: number) => `${h} saat ${m} dakika ${s} saniye`,
      sceneLabel: 'Kapıda asma kilit, basamakta oturan üzgün kanki, tepesinde yağmur bulutu',
    },
    outside: {
      title: 'Geçit henüz senin semtinde yok',
      // SemtDisarida: the typographic apostrophe.
      body: 'Şimdilik Beylikdüzü, Esenyurt, Avcılar, Serdivan, Adapazarı ve Sapanca’da açık. Skall Semti herkese açık.',
      sceneLabel: 'Üç kanki: biri haritayı açmış, biri konum iğnesi tutuyor, biri onay işareti',
    },
    ended: {
      title: 'Oturumun kapandı',
      body: 'Bugün tekrar girersen soru sorulmaz.',
      again: 'Yeniden gir',
      sceneLabel: 'Gece, açık Geçit kapısının önünde iki kanki, yanında bekçi kanki',
    },
    // SemtDisarida, SemtKapandi: the typographic apostrophe.
    backToExplore: 'Keşfet’e dön',
    close: 'Kapat',
    room: {
      title: (name: string) => `${name} sohbeti`,
      placeholder: (name: string) => `${inflectTr(name, 'dative')} yaz…`,
      options: 'Semt sohbeti seçenekleri',
      identityLabel: 'Hangi kimlikle yazıyorsun',
      anonymous: 'Anonim',
      profiled: 'Profilim',
      emptyTitle: 'Bugün ilk sen geldin',
      emptyBody: 'Odaya henüz kimse yazmadı. İlk mesajı sen yaz, gelenler görür.',
      // SemtSohbet `.sug`: the first message's suggestions (a tap sends one).
      suggest: (name: string) => [
        `Selam ${name}! 👋`,
        'Bu akşam ne yapıyorsunuz?',
        'Önerin var mı?',
      ],
      emptyLabel: 'Bankta oturan, yazmayı bekleyen kanki',
      friendRequest: 'Arkadaşlık isteği',
      leave: 'Sohbetten çık',
    },
    // Odadakiler (yeni arayüz tuvali: Odadakiler, OdaProfilli, OdaUzun, OdaTek; §4.V). Nothing here
    // names an anonymous row: it is a time and nothing else.
    people: {
      title: 'Odadakiler',
      // The first row of the room's options.
      entry: 'Odadakiler',
      sub: (district: string, count: number) =>
        count <= 1 ? `${district} · sadece sen buradasın` : `${district} · ${count} kişi burada`,
      you: 'Sen',
      // A profiled row's hint for a screen reader.
      openProfile: 'Profilini aç',
      youAnonymous: 'Anonim görünüyorsun',
      youProfiled: 'Profilinle görünüyorsun',
      profiledGroup: (n: number) => `Profiliyle · ${n}`,
      anonymousGroup: (n: number) => `Anonim · ${n}`,
      anonymous: 'Anonim',
      someone: 'Biri',
      nameAge: (name: string, age: number | null) => (age === null ? name : `${name}, ${age}`),
      // "Az önce geldi", "12 dk önce geldi", "1 sa önce geldi"; the time is to the minute, so the
      // first two minutes are "az önce". No time (a changed identity): nothing is written.
      joined: (iso: string, now: number) => {
        const minutes = Math.floor((now - Date.parse(iso)) / 60000);
        if (minutes < 2) return 'Az önce geldi';
        if (minutes < 60) return `${minutes} dk önce geldi`;
        return `${Math.floor(minutes / 60)} sa önce geldi`;
      },
      friend: 'Arkadaşın',
      muted: 'Sessize aldın',
      emptyTitle: 'Odada şimdilik yalnızsın',
      emptyBody: 'Biri gelince burada görünür.',
      list: 'Odadakiler listesi',
    },
    // "Sohbetten çık" in the room's ⋮ menu (SemtSecenek; §4.V).
    end: {
      action: 'Sohbetten çık',
      title: 'Sohbetten çıkılsın mı?',
      body: 'Bugün yeniden girersen soru sorulmaz, yeni 2 saat başlar.',
      yes: 'Sohbetten çık',
    },
    cont: {
      title: 'Sohbete devam edelim mi?',
      body: 'İki saatin doldu. Evet dersen iki saat daha bu odadasın.',
      closesIn: (clock: string) => `Cevap vermezsen ${clock} sonra oturum kapanır.`,
      yes: 'Evet, 2 saat daha',
      no: 'Hayır, çık',
      // The local notification at the session's end (the server sends no push).
      notice: (name: string) =>
        `${name} sohbetinde süren doldu. Devam etmek istiyor musun? 10 dakika içinde cevap vermezsen oturum kapanır.`,
    },
  },
  // In-app moderation (docs/SPEC_V4.md §4.AF): only a moderator's phone shows these.
  moderation: {
    hide: 'Kaldır (moderatör)',
    hideTitle: 'Herkesten kaldırılsın mı?',
    hideBody:
      'Yazarı dışında kimse görmez; ona bir şey gitmez. Bu konudaki açık şikayetler kapanır ve kayda geçer.',
    hideConfirm: 'Kaldır',
    hidden: 'Kaldırıldı.',
    // Şikayet kuyruğu (Atölye moderationQueue, B; the owner's choice, 13 Aralık).
    queueRow: 'Şikayetler',
    queueTitle: 'Şikayetler',
    queueNote: 'Açık şikayetler, en eskisi üstte. Şikayet edenin kim olduğu görünmez.',
    queueEmptyTitle: 'Açık şikayet yok',
    queueEmptyBody: 'Yeni şikayet gelince burada görünür.',
    reportTitle: 'Şikayet',
    reportedMark: 'Şikayet edilen',
    reporterMark: 'Şikayet eden',
    reportedSilent: 'Saklanan mesajların hiçbirini şikayet edilen kişi yazmadı.',
    anonymous: 'Adsız',
    profile: 'Profil',
    photo: 'Saklanan fotoğraf',
    cover: 'Saklanan kapak',
    noEvidence: 'Bu şikayette saklanan metin yok.',
    targets: {
      venue_post: 'Akış gönderisi',
      venue_chat: 'Mekan sohbeti',
      district_chat: 'Semt sohbeti',
      room: 'Masa',
      room_message: 'Masa sohbeti',
      dm: 'Mesaj',
      profile: 'Profil',
      history: 'Oyun geçmişi',
      kibrit_paper: 'Kibrit kâğıdı',
      venue_capsule: 'Zaman kapsülü',
      venue_capsule_answer: 'Zaman kapsülü cevabı',
    } as Record<string, string>,
    targetOther: 'Diğer',
    hideReport: 'Kaldır',
    removePhoto: 'Fotoğrafı kaldır',
    removePhotoTitle: 'Fotoğraf ve kapak kaldırılsın mı?',
    removePhotoBody: 'Kişinin profil fotoğrafı ve kapağı silinir. Şikayet kapanır ve kayda geçer.',
    ban: 'Ban',
    banTitle: 'Hesap kapatılsın mı?',
    banBody:
      'Hesap silinir ve bu numarayla yeniden kayıt olunamaz. Geri alınamaz. Şikayet kapanır ve kayda geçer.',
    dismiss: 'Kapat',
    dismissTitle: 'Şikayet kapatılsın mı?',
    dismissBody: 'Hiçbir şey yapılmadan kapanır ve kayda geçer.',
    done: 'Yapıldı.',
  },
  safety: {
    // EngelleOnay (61): "Ece engellensin mi?"; where the name is not at hand the plain
    // blockConfirmTitle stays.
    blockNamedTitle: (name: string) => `${name} engellensin mi?`,
    report: 'Şikayet et',
    reportTitle: 'Neden şikayet ediyorsun?',
    reasons: {
      harassment: 'Taciz',
      inappropriate: 'Uygunsuz içerik',
      spam: 'Spam',
      other: 'Diğer',
      // Only for a person met in the game flow: a phone at the table and a history row (§23.D).
      wrong_gender: 'Yanlış cinsiyet beyanı',
    },
    reportSent: 'Şikayetin alındı. Teşekkürler.',
    block: 'Engelle',
    blockConfirmTitle: 'Bu kişi engellensin mi?',
    blockConfirm: 'Engelle',
    blockedToast: (name: string) => `${name} engellendi.`,
    blockedEmpty: 'Engellediğin kimse yok.',
    unblock: 'Engeli kaldır',
  },
  games: {
    minPlayers: (n: number) => `En az ${n} kişi`,
    // Every game's pre-game page (GameLobby): how many play under the name, the hint and the
    // watchers' card.
    range: (min: number, max: number) => `${min}–${max} kişi`,
    hintOwner: 'Herkes hazırsa oyunu başlat.',
    hintGuest: 'Oyunu masa sahibi başlatır.',
    players: 'Oyuncular',
    count: (n: number) => `${n} kişi`,
    watchers: 'Gözlemciler',
    watch: 'Gözlemci ol',
    play: 'Oyuna katıl',
    // The page's rules row and the team games' heading and joined team (OyunLobi, TakimLobi).
    how: 'Nasıl oynanır',
    teams: 'Takımlar',
    inTeam: 'Takımdasın',
    endGame: 'Oyunu bitir',
    turn: (n: number, total: number) => `Tur ${n}/${total}`,
    // The turn clock, "0:37".
    clock: (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`,
    clockLabel: (s: number) => `${s} saniye kaldı`,
    // Stage 6 (canvas: Aşama 6 · Oyunlar): full-screen game, turn ready, feedback, end, intro.
    scoreUp: (n: number) => `+${n}`,
    scoreDown: (n: number) => `−${n}`,
    endGameConfirmTitle: 'Oyunu bitirelim mi?',
    endGameConfirmBody:
      'Skor şimdiki hâliyle kaydedilir ve iki masa sohbete döner. Diğer masa da bunu görür.',
    endGameConfirm: 'Bitir',
    keepPlaying: 'Devam et',
    turnDone: (n: number) => `${n}. tur bitti`,
    turnReadyStart: 'Başla',
    turnReadyStartLabel: 'Turu başlat',
    turnReadyYou: 'Sıra tarafında',
    turnReadyHint: "Başla'ya kim basarsa o anlatır; kart yalnızca onun telefonunda açılır.",
    turnReadyWaiting: (alias: string) => `${alias} hazırlanıyor`,
    turnReadyWaitingHint: 'Onlar başlayınca ya da süre dolunca tur başlar.',
    turnReadySeconds: (s: number) => `${s} saniye`,
    statCorrect: 'Doğru',
    statTaboo: 'Yasak',
    statPass: 'Pas',
    timeUp: 'Süre bitti!',
    rematch: 'Rövanş',
    introEyebrow: 'İlk oyun',
    introSkip: 'Geç',
    introTitle: `${GAME_NAMES.tabu} nasıl oynanır?`,
    introStep: (n: number) => `${n}. adım`,
    introSteps: [
      {
        title: 'Anlatan masa',
        body: 'Kartı yalnızca anlatan görür. Kelimeyi yasaklı kelimeleri söylemeden kendi takımına anlatır.',
      },
      {
        title: 'Hakem masa',
        body: 'Karşı masa dinler. Yasaklı kelime geçerse "Yasak!" düğmesine basar.',
      },
      {
        title: 'Düğmeler',
        body: `Bilinince "Doğru" (+1), geçmek için "Pas" (turda ${TABU.maxPasses} hak). Tur ${TABU.turnSeconds} sn sürer.`,
      },
    ],
    introDone: 'Anladım, başlayalım',
    gameBrand: (game: string) => `${APP_NAME} · ${game}`,
    // The riso card games' shared parts (Kinshi, Krot).
    you: 'Sen',
    left: 'Oyundan çıktı',
    chat: 'Sohbet',
  },
  // Sahtekar (docs/SPEC_V3.md §20.2): seats are game labels, never identities.
  sahtekar: {
    seatDone: (seat: string) => `${seat}, baktı`,
    viewedCount: (seen: number, total: number) => `${seen} / ${total} baktı`,
    passTo: (seat: string) => `Telefonu ${seatTo(seat, 'dative')} ver`,
    passHint: 'Başkası ekrana bakmasın.',
    ready: (seat: string) => `Ben ${seatTo(seat, 'copula')}, kartımı göster`,
    hold: 'Basılı tut',
    holdHint: 'Parmağını kaldırınca kart kapanır.',
    holdLabel: (seat: string) => `${seat}, kartını görmek için basılı tut`,
    loading: 'Kart geliyor…',
    category: (c: string) => `Kategori: ${c}`,
    notImposter: 'Sahtekar değilsin',
    youAreImposter: 'Sahtekarsın',
    imposterHint: 'Kelimeyi bilmiyorsun. Dinle, belli etme.',
    seen: 'Gördüm, telefonu ver',
    clueRound: (n: number, total: number) => `İpucu turu ${n} / ${total}`,
    turnOf: (seat: string) => `Sıra ${seatTo(seat, 'locative')}`,
    clueHint: `Tek kelime, ${SAHTEKAR.clueSeconds} sn. Söyleyince bu masa "Söyledi"ye basar.`,
    speaking: (seat: string) => `${seat} söylüyor`,
    said: (seat: string) => `${seat} söyledi`,
    saidButton: 'Söyledi',
    otherSpeaking: 'Sıra diğer masada. Dinleyin.',
    votesCast: (n: number, total: number) => `Oylama · ${n} / ${total} oy`,
    whoIsImposter: (seat: string) => `${seat}, sahtekar kim?`,
    voteHint: 'Gizli oy: kimse göremez. Oy verince telefonu sıradakine ver.',
    selfVote: (seat: string) => `${seat}, kendine oy veremezsin`,
    you: 'sen',
    voteFor: (seat: string) => `${seatTo(seat, 'dative')} oy ver`,
    pickSeat: 'Bir koltuk seç',
    lastChance: (seat: string) => `Son şans · ${seat}`,
    guessTitle: 'Yakalandın. Kelime neydi?',
    guessHint: (c: string) => `Bilirsen sahtekar yine kazanır. Kategori: ${c}`,
    guessSubmit: (w: string) => `${w}, tahminim bu`,
    pickWord: 'Bir kelime seç',
    caught: (seat: string) => `${seat} yakalandı`,
    guessingNow: 'Şimdi kelimeyi tahmin ediyor. Bilirse sahtekar kazanır.',
    imposterWas: 'Sahtekar',
    tablesWon: 'Masalar kazandı!',
    imposterWon: 'Sahtekar kazandı!',
    word: (w: string) => `Kelime: ${w}`,
    wordAndGuess: (w: string, g: string) => `Kelime: ${w} · tahmin: ${g}`,
    votesLabel: 'Oylar',
    voteLine: (voter: string, target: string) => `${voter}, ${seatTo(target, 'dative')} oy verdi`,
  },
  // Vampir Köylü (docs/SPEC_V4.md §4.F "Adım 4.6.6", the owner's file skall-oyun-vampir-koylu).
  vampir: {
    timeLeft: 'kalan süre',
    timeLeftLabel: (clock: string) => `Kalan süre ${clock}`,
    name: 'Vampir Köylü',
    whoPlays: 'Kimler oynuyor',
    rules: ['Gizli roller', 'Gece ve gündüz'],
    players: 'Oyuncular',
    watchers: 'Gözlemciler',
    watchersNote: 'İzler, puan almaz.',
    watch: 'Gözlemci ol',
    play: 'Oyuna katıl',
    count: (n: number) => `${n} kişi`,
    how: 'Herkes gizli bir rol alır: vampir, doktor, gözcü ya da köylü; 6 kişiden itibaren bir de soytarı. Gece herkes telefonundan bir seçim yapar: vampirler birini ısırır, doktor birini korur, gözcü birine bakar. Gündüz tartışıp oyla birini elersiniz. Vampirler biterse köylüler, vampirler köylüler kadar kalırsa vampirler kazanır; soytarı elenirse tek başına o kazanır.',
    hintOwner: 'Herkes hazırsa oyunu başlat.',
    hintGuest: 'Oyunu masa sahibi başlatır.',
    needs: (n: number) => `En az ${n} oyuncu gerekir.`,
    start: 'Oyunu başlat',
    closePage: 'Sayfayı kapat',
    // The game's top line.
    seeRole: 'Rolünü gör',
    night: (n: number) => `Gece ${n}`,
    morningTitle: 'Sabah',
    day: (n: number) => `Gündüz ${n}`,
    voting: 'Oylama',
    over: 'Oyun bitti',
    myRole: 'Rolüm',
    myRoleLabel: 'Rolüne bakmak için basılı tut',
    // The top bar's pill with what follows it ("Gece 2 · Vampir", "Gündüz 2 · Oylama").
    phaseOf: (phase: string, what: string) => `${phase} · ${what}`,
    // Under the card in "Rolüm": the phase going on and its time.
    sheetTime: (going: string, clock: string) => `${going} · kalan süre ${clock}`,
    // Under a card: the person's own choice, the one voted out.
    yourPick: 'Seçimin',
    outTag: 'elendi',
    dead: 'Öldün',
    watching: 'İzliyorsun',
    exit: 'Oyundan çık',
    // The round table's line over the card, and a vampire's mates while it is held.
    cardTitle: 'Kartı basılı tut',
    cardNote: 'Rolünü yalnızca sen gör. Kimse görmesin.',
    mates: (names: readonly string[]) =>
      names.length === 1 ? `Diğer vampir: ${names[0]}` : `Diğer vampirler: ${names.join(', ')}`,
    cardLabel: 'Rolünü görmek için basılı tut',
    roleIs: (name: string) => `Rolün: ${name}`,
    ready: 'Hazırım',
    waitingOthers: 'Diğerleri bekleniyor',
    readyCount: (n: number, of: number) => `Hazır: ${n}/${of}`,
    beginNight: 'Geceyi başlat',
    dealing: 'Roller dağıtılıyor',
    dealingNote: 'Gözlemcisin; rolleri oyun sonunda görürsün.',
    // Roles.
    roles: {
      vampir: {
        name: 'Vampir',
        about: 'Her gece diğer vampirlerle birini ısırırsın. Gündüz köylü gibi davran.',
        ask: 'Bu gece kimi ısırıyorsunuz?',
        askNote: 'Vampirler birlikte seçer. Çoğunluğun seçtiği ısırılır.',
      },
      doktor: {
        name: 'Doktor',
        about: 'Her gece birini korursun. Aynı kişiyi iki gece üst üste koruyamazsın.',
        ask: 'Bu gece kimi koruyorsun?',
        askNote: 'Kendini de koruyabilirsin.',
      },
      gozcu: {
        name: 'Gözcü',
        about: 'Her gece birinin vampir olup olmadığını öğrenirsin.',
        ask: 'Kimin rolüne bakıyorsun?',
        askNote: 'Yalnızca vampir olup olmadığını görürsün.',
      },
      soytari: {
        name: 'Soytarı',
        about:
          'Gündüz oyla elenirsen tek başına kazanırsın. Gece ölürsen kaybedersin. Şüpheli görün ama belli etme.',
        ask: 'Bu gece kimden şüpheleniyorsun?',
        askNote: 'Seçimin kimseye gösterilmez.',
      },
      koylu: {
        name: 'Köylü',
        about: 'Gücün yok ama oyun senin. Gündüz vampirleri bul ve oyla.',
        ask: 'Bu gece kimden şüpheleniyorsun?',
        askNote: 'Seçimin kimseye gösterilmez.',
      },
    },
    teams: { v: 'Vampir takımı', k: 'Köylü takımı', j: 'Tek başına' },
    // Night.
    choose: 'Seç',
    choiceOf: (name: string) => `Seçimin: ${name}`,
    choiceVampir: 'Diğer vampirler de seçiyor.',
    choiceDoktor: 'Bu gece onu koruyorsun.',
    choiceHidden: 'Seçimin kimseye gösterilmez.',
    seerYes: (name: string) => `${name} vampir`,
    seerNo: (name: string) => `${name} vampir değil`,
    seerYesNote: 'Bunu masaya nasıl söyleyeceğini iyi düşün.',
    seerNoNote: 'Gündüz bunu kullanabilirsin.',
    everyoneChooses: 'Herkes seçimini yapıyor.',
    deadTalk: 'Ölüler konuşmaz',
    deadNight: 'Gece sürüyor. Sabahı bekle; bildiklerini masaya söyleme.',
    nightGoesOn: 'Gece sürüyor',
    // Morning.
    morning: 'Sabah oldu',
    youDied: 'Gece öldün',
    died: (name: string) => `Gece ${name} öldü`,
    youDiedNote: 'Artık oy veremezsin. Ölüler konuşmaz.',
    roleHidden: 'Rolü oyun sonunda açılır.',
    nobodyDied: 'Bu gece kimse ölmedi',
    nobodyDiedNote: 'Doktor birini kurtarmış olabilir.',
    dayStarts: 'Gündüz başlıyor',
    result: 'Sonuç',
    // Day.
    whoIs: 'Vampir kim?',
    talk: 'Tartışın. Süre bitince oylama açılır.',
    toVote: 'Oylamaya geç',
    voteOpensNote: 'Süre bitince ya da masa sahibi başlatınca oylama açılır.',
    deadWatch: 'Ölüler konuşmaz. Tartışmayı izle.',
    watchTalk: 'Tartışmayı izliyorsun.',
    // Vote.
    whoOut: 'Kimi eliyorsunuz?',
    voteNote: 'Oylar herkese görünür. En çok oy alan elenir; eşitlikte kimse elenmez.',
    giveVote: 'Oyumu ver',
    yourVote: (name: string) => `Oyun: ${name}`,
    deadNoVote: 'Ölüler oy vermez',
    voteGoesOn: 'Oylama sürüyor',
    everyoneVotes: 'Herkes oyunu veriyor.',
    votes: (n: number) => `${n} oy`,
    // Verdict.
    voteOver: 'Oylama bitti',
    youOut: 'Elendin',
    out: (name: string) => `${name} elendi`,
    tie: 'Oylar eşit',
    tieNote: 'Bugün kimse elenmedi.',
    nightComes: 'Gece geliyor',
    left: 'Oyundan çıktı',
    // The end.
    won: { k: 'Köylüler kazandı', v: 'Vampirler kazandı', j: 'Soytarı kazandı' },
    mine: (role: string, line: string) => `Rolün ${role}. ${line}`,
    lineFooledAll: 'Herkesi kandırdın, kazandın.',
    lineJesterWon: 'Soytarı herkesi kandırdı.',
    lineJesterLost: 'Oyla elenemedin, kaybettin.',
    lineWon: 'Takımın kazandı.',
    lineLost: 'Takımın kaybetti.',
    gone: 'öldü',
    backToTable: 'Masaya dön',
    again: 'Yeniden oyna',
    // Leaving.
    endTitle: 'Oyunu bitir?',
    endBody: 'Oyun herkes için biter, masaya dönülür.',
    endConfirm: 'Oyunu bitir',
    leaveTitle: 'Oyundan çık?',
    leaveBody: 'Masaya dönersin. Oyun diğerleri için sürer.',
    leaveConfirm: 'Oyundan çık',
    watchTitle: 'Masaya dön?',
    watchBody: 'Oyun sürer; masadan yeniden izleyebilirsin.',
    watchConfirm: 'Masaya dön',
    // On the table while a game runs that the person does not see.
    running: 'Vampir Köylü sürüyor',
    runningPage: 'Vampir Köylü açık',
    rejoin: 'İzle',
    rejoinPage: 'Aç',
    you: 'Sen',
  },
  // Kinshi, the tabu layout (Aura v85, "Kinshi (tabu düzeni)"; docs/SPEC_V4.md §4.F "Adım 4.6.1").
  kinshi: {
    name: 'Kinshi',
    rules: [
      `${TABU_GAME.totalTurns} tur`,
      `Turda ${TABU_GAME.turnSeconds} sn`,
      `Turda ${TABU_GAME.maxPasses} pas`,
    ],
    team: { a: 'Mor takım', b: 'Pembe takım' },
    teamShort: { a: 'Mor', b: 'Pembe' },
    count: (n: number) => `${n} kişi`,
    join: 'Katıl',
    watchersNote: 'Kartı görür, oynamaz.',
    unpicked: 'Henüz seçmeyenler',
    unpickedNote: 'Oyun başlarken seçmeyenler gözlemci olur.',
    needs: (n: number) => `Her takımda en az ${n} kişi olmalı.`,
    shuffle: 'Karıştır',
    start: 'Oyunu başlat',
    endGame: 'Oyunu bitir',
    exit: 'Oyundan çık',
    chat: 'Sohbet',
    scoreLabel: (a: number, b: number) => `Mor takım ${a}, Pembe takım ${b}`,
    // The strip beside the time capsule.
    describing: 'Anlatıyorsun',
    guessing: 'Tahmincisin',
    rival: 'Rakipsin',
    watching: 'Gözlemcisin',
    guessesNow: 'tahmin ediyor',
    describes: (alias: string) => `${alias} anlatıyor`,
    describesFor: (alias: string, team: string) => `${alias} anlatıyor, ${team}`,
    // The guesser's panel.
    correctWord: 'doğru',
    sayIt: 'Cevabı yüksek sesle söyle.',
    marks: { correct: 'Doğru', pass: 'Pas', taboo: 'Yasak!' },
    statLabel: (mark: string, n: number) => `${mark} ${n}`,
    passLeft: (n: number) => `· ${n}`,
    passLabel: (n: number) => `Pas, ${n} hak`,
    correct: 'Doğru',
    pass: 'Pas',
    buzz: 'Yasak!',
    // Tur sonu.
    timeUp: 'Süre bitti',
    next: 'Sıradaki: ',
    nextDescribes: (alias: string) => `, ${alias} anlatacak`,
    nextTurn: 'Sonraki tura geç',
    // The describer's turn (KinshiAnlatici): the bar's line, the card's label, a team's score.
    turnLine: (turn: string, team: string) => `${turn} · ${team}`,
    wordKick: 'Kelime',
    teamScore: (team: string, n: number) => `${team} ${n}`,
    // Oyun sonu.
    overTurns: (n: number) => `Oyun bitti · ${n} tur bitti`,
    scoreLine: (a: number, b: number) => `Mor ${a} · Pembe ${b}`,
    highlights: 'Öne çıkanlar',
    awardLine: (label: string, count: string) => `${label} · ${count}`,
    wordsCount: (n: number) => `${n} kelime`,
    tabooCount: (n: number) => `${n} yasak`,
    won: (team: string) => `${team} kazandı`,
    draw: 'Berabere',
    topDescriber: 'En çok bildiren anlatıcı',
    tabooHunter: 'Yasak avcısı',
    backToTable: 'Masaya dön',
    again: 'Yeniden oyna',
    left: 'Oyundan çıktı',
    you: 'Sen',
    // Leaving (as Vampir Köylü's).
    endTitle: 'Oyunu bitir?',
    endBody: 'Oyun herkes için biter, masaya dönülür.',
    leaveTitle: 'Oyundan çık?',
    leaveBody: 'Masaya dönersin. Oyun diğerleri için sürer.',
    watchTitle: 'Masaya dön?',
    watchBody: 'Oyun sürer; masadan yeniden izleyebilirsin.',
    // On the table while a game runs that the person does not see.
    running: 'Kinshi sürüyor',
    runningPage: 'Kinshi açık',
  },
  // Signum (Aura v87, "Signum (kelime ızgarası ve kaptan)"; docs/SPEC_V4.md §4.F "Adım 4.6.7").
  // The canvas's words are the report's proposals (4 Kasım).
  // Uzak Masa (deneme özelliği remote_table, docs/SPEC_V4.md §4.AJ): a table plays Signum against a
  // table of another venue; of it only its name, icon and phone count are shown.
  remote: {
    search: 'Uzak rakip ara',
    searchNote: 'Başka bir mekandaki masayla Signum',
    stop: 'Aramayı bırak',
    end: 'Uzak maçı bitir',
    searching: 'Uzak rakip aranıyor',
    searchingBody: 'Masan lobide açık kalır. Başka bir mekandan bir masa ararsa eşleşirsiniz.',
    matched: 'Uzak rakibin hazır',
    elsewhere: 'Başka bir mekandan',
    phones: (n: number) => `${n} telefon`,
    unnamed: 'Uzak masa',
    teams: 'Her masa bir takım. Masalar arasında yalnızca oyun hamleleri gider.',
    start: "Signum'u başlat",
    waitOwner: 'Masa sahibi oyunu başlatabilir.',
    playing: 'Uzak Signum sürüyor',
    rejoin: 'Oyuna dön',
  },
  signum: {
    name: 'Signum',
    rules: [
      `${SIGNUM.tiles} kelime`,
      `İpucu ${SIGNUM.clueSeconds} sn`,
      `Tahmin ${SIGNUM.guessSeconds} sn`,
    ],
    how: 'Her takımın bir kaptanı var. Kaptanlar hangi kelimenin hangi takımın olduğunu görür. Sırayla tek kelime ve bir sayı söylerler; takım o kadar kartı açmaya çalışır. Kara kartı açan takım kaybeder.',
    team: { a: 'Mor takım', b: 'Pembe takım' },
    teamShort: { a: 'Mor', b: 'Pembe' },
    count: (n: number) => `${n} kişi`,
    join: 'Katıl',
    watchersNote: 'Açılan kartları görür, oynamaz.',
    unpicked: 'Henüz seçmeyenler',
    unpickedNote: 'Oyun başlarken seçmeyenler gözlemci olur.',
    // Captains on the page (docs/SPEC_V4.md: a volunteer, the owner's offer or approval).
    captain: 'Kaptan',
    candidate: 'Aday',
    offered: 'Önerildi',
    chooseCaptains: 'Kaptanları seç',
    captainsNote:
      'Kaptan olmak isteyenleri onayla. Kimse istemiyorsa birine öner ya da rastgele seç; öneriyi kabul eden aday olur.',
    volunteer: 'Kaptan olurum',
    unvolunteer: 'Adaylıktan çekil',
    approve: 'Onayla',
    offer: 'Öner',
    random: 'Rastgele seç',
    becomeCaptain: 'Kaptan ol',
    offerTitle: 'Kaptan olur musun?',
    offerBody: {
      a: 'Mor takımın kaptanı olman önerildi.',
      b: 'Pembe takımın kaptanı olman önerildi.',
    },
    accept: 'Kabul et',
    decline: 'Hayır',
    needs: (n: number) => `Her takımda en az ${n} kişi olmalı.`,
    needsCaptains: 'İki takımın da onaylı kaptanı olmalı.',
    shuffle: 'Karıştır',
    start: 'Oyunu başlat',
    // The role cards.
    seeRole: 'Rolünü gör',
    holdHint: 'Kartı basılı tut, rolünü gör.',
    hold: 'Basılı tut',
    holdLabel: 'Basılı tut, rolünü gör. Rolünü yalnızca sen gör.',
    captainWord: 'Kaptansın',
    guesserKick: 'Rolün',
    guesserWord: 'Tahmincisin',
    guesserTag: (team: string, captain: string) => `${team} · Kaptan: ${captain}`,
    guesserNote: 'Kaptanının ipucuyla takımının kartlarını bul.',
    keyNote: 'Anahtar kartını yalnız kaptanlar görür.',
    keyCard: 'Anahtar kartı',
    keyHold: 'Anahtar kartı, basılı tut',
    ready: 'Hazırım',
    waitingOthers: 'Diğerleri bekleniyor',
    readyCount: (n: number, of: number) => `Hazır: ${n}/${of}`,
    watching: 'Gözlemcisin',
    watchingNote: 'Açılan kartları ve ipuçlarını görürsün.',
    // The score pill.
    scoreLabel: (a: number, b: number) => `Kalan kart: Mor ${a}, Pembe ${b}`,
    // İpucu ver.
    giveClue: 'İpucu ver',
    clueHint: 'Tek kelime ve bir sayı. Kartlardaki kelimeleri söyleme.',
    clueField: 'İpucu',
    countLabel: 'Kaç kart',
    sendClue: 'İpucunu ver',
    kinds: { a: 'Mor', b: 'Pembe', n: 'Nötr', x: 'Kara' },
    legend: (kind: string, n: number) => `${kind} ${n}`,
    // Bekle.
    thinking: (alias: string) => `${alias} ipucu düşünüyor`,
    turnOf: { a: 'Mor takımın sırası', b: 'Pembe takımın sırası' },
    waitHint: 'İpucu gelince kartlara dokunarak takımına göster.',
    // Tahmin.
    guess: 'Tahmin et',
    guessHint: 'Bir karta dokun, takımın görsün.',
    clueBy: (alias: string) => `${alias} · ipucu`,
    guessesLeft: 'Kalan tahmin',
    endTurn: 'Turu bitir',
    open: (word: string) => `${word} kartını aç`,
    pick: 'Bir kart seç',
    correct: 'Doğru, devam',
    openedTag: (word: string, kind: string) => `${word} · ${kind}`,
    guessing: { a: 'Mor takım tahmin ediyor', b: 'Pembe takım tahmin ediyor' },
    rivalHint: 'Sıra onlarda. İzle.',
    tileLabel: (word: string, kind: string) => `${word}, ${kind}`,
    tileKinds: { a: 'Mor', b: 'Pembe', n: 'Nötr', x: 'Kara kart' },
    tilePointed: (word: string) => `${word}, işaretli`,
    // Kara kart açıldı.
    blackOpened: 'Kara kart açıldı',
    blackBy: (team: string, word: string) => `${team} ${word} kartını açtı.`,
    winner: 'Kazanan',
    blackTag: (team: string) => `${team} kara kartı açtı`,
    seeResult: 'Sonucu gör',
    // Oyun sonu.
    over: 'Oyun bitti',
    won: (team: string) => `${team} kazandı`,
    wonCards: (team: string) => `${team} bütün kartlarını açtı.`,
    wonBlack: (team: string) => `${team} kara kartı açtı.`,
    noResult: 'Sonuçsuz bitti',
    captainLeft: {
      a: 'Mor takımın kaptanı oyundan çıktı.',
      b: 'Pembe takımın kaptanı oyundan çıktı.',
    },
    teamEmpty: { a: 'Mor takımda tahminci kalmadı.', b: 'Pembe takımda tahminci kalmadı.' },
    opened: (n: number, of: number) => `${n} / ${of}`,
    openedNote: 'kart açtı',
    openKey: 'Aç',
    backToTable: 'Masaya dön',
    again: 'Yeniden oyna',
    // The frame (as Kinshi's).
    endGame: 'Oyunu bitir',
    exit: 'Oyundan çık',
    chat: 'Sohbet',
    running: 'Signum sürüyor',
    runningPage: 'Signum açık',
    pickedNote: 'Takımın işaretini görüyor. Açmak için bas.',
    correctNote: 'Kalan tahminle bir kart daha açabilirsin.',
    openedLegend: 'Açıldı',
    closedLegend: 'Açılmadı',
  },
  // Krot (Sahtekar at a table of people; docs/SPEC_V4.md §4.F "Adım 4.6.3", Aura v86 "Krot (gizli
  // kart ve şüpheli sırası)"; the words are the old Krot canvas's).
  krot: {
    name: 'Krot',
    rules: (impostors: number) => [
      `${SAHTEKAR_GAME.clueRounds} ipucu turu`,
      `Kişi başı ${SAHTEKAR_GAME.clueSeconds} sn`,
      `Oylama ${SAHTEKAR_GAME.voteSeconds} sn`,
      `${impostors} sahtekar`,
    ],
    watchersNote: 'Kelimeyi ve sahtekarı görür, oy vermez.',
    how: 'Bir kişi gizlice sahtekar seçilir. Herkes kelimeyi görür, sahtekar yalnızca kategoriyi. Sırayla kelimeyle ilgili tek kelime söylersiniz, sonra sahtekarı oylarsınız.',
    twoImpostors: `${SAHTEKAR_GAME.twoImpostorsFrom} ve üstü oyuncuda 2 sahtekar olur; birbirlerini bilmezler.`,
    needs: (n: number) => `En az ${n} oyuncu gerekir.`,
    start: 'Oyunu başlat',
    // The bar.
    phase: {
      role: 'Rolünü gör',
      clue: (n: number, total: number) => `İpucu turu ${n}/${total}`,
      vote: 'Oylama',
      result: 'Sonuç',
      guess: 'Son şans',
    },
    myRole: 'Rolüm, basılı tut',
    exit: 'Oyundan çık',
    endGame: 'Oyunu bitir',
    backToTable: 'Masaya dön',
    again: 'Yeniden oyna',
    // The role card.
    holdNote: 'Kartı basılı tut, rolünü gör. Kimse görmesin.',
    hold: 'Basılı tut',
    holdLabel: 'Basılı tut, rolünü gör. Rolünü yalnızca sen gör.',
    loading: 'Kart geliyor…',
    kickWord: 'Kelimen',
    kickImpostor: 'Rolün',
    kickWatcher: 'Gözlemcisin',
    youAreImpostor: 'Sahtekarsın',
    category: (c: string) => `Kategori: ${c}`,
    wordNote: 'Aranızda kelimeyi bilmeyen biri var.',
    impostorNote: 'Kelimeyi bilmiyorsun. Belli etme.',
    watcherNote: (names: readonly string[]) => `Sahtekar: ${names.join(', ')}. Kimseye söyleme.`,
    readyCount: (n: number, of: number) => `Hazır: ${n}/${of}`,
    ready: 'Hazırım',
    // The clues.
    speaking: (name: string) => `${name} ipucu veriyor`,
    yourTurn: 'Sıra sende',
    listen: 'Dinle. Kelimeyi bilmeyeni yakalamaya çalış.',
    sayOne: 'Kelimeyle ilgili tek kelime söyle. Kelimeyi söyleme.',
    sayShort: 'Tek kelime söyle',
    spoke: 'Söyledi',
    speakingNow: 'Söylüyor',
    upNext: 'Sıradaki',
    waiting: 'Bekliyor',
    next: 'Sıradaki: ',
    said: 'Söyledim',
    // The vote.
    whoIs: 'Aramızdaki kim?',
    secretVote: 'Gizli oy: kimse göremez.',
    categoryLabel: 'Kategori',
    yourWord: 'Kelimen',
    word: 'Kelime',
    votedCount: (n: number, of: number) => `Oy verenler ${n}/${of}`,
    voteFor: (names: readonly string[]) =>
      names.length === 1
        ? `${inflectTr(names[0] ?? '', 'dative')} oy ver`
        : `${names.slice(0, -1).join(', ')} ve ${inflectTr(names.at(-1) ?? '', 'dative')} oy ver`,
    pickSuspects: (n: number) => `${n} şüpheli seç`,
    votedMark: 'Oy verdi',
    selfSeat: 'Sen, kendine oy verilmez',
    // Sonuç and Son şans.
    lastChance: 'Son şans',
    guessingNow: 'Şimdi kelimeyi tahmin ediyor. Bilirse sahtekar kazanır.',
    caught: 'Yakalandı',
    escaped: 'Kaçtı',
    impostor: 'Sahtekar',
    guessTitle: 'Kelimeyi tahmin et',
    guessSend: 'Tahmini gönder',
    // Oyun sonu.
    over: 'Oyun bitti',
    tableWon: 'Masa kazandı',
    impostorWon: 'Sahtekar kazandı',
    impostorLeft: 'Sahtekar oyundan çıktı',
    guessedRight: 'Sahtekar kelimeyi doğru tahmin etti!',
    guessedWrong: 'Sahtekar kelimeyi bilemedi!',
    rightVoters: 'Doğru oy verenler',
    // Leaving (as Kinshi's).
    endTitle: 'Oyunu bitir?',
    endBody: 'Oyun herkes için biter, masaya dönülür.',
    leaveTitle: 'Oyundan çık?',
    leaveBody: 'Masaya dönersin. Oyun diğerleri için sürer.',
    watchTitle: 'Masaya dön?',
    watchBody: 'Oyun sürer; masadan yeniden izleyebilirsin.',
    // On the table while a game runs that the person does not see.
    running: 'Krot sürüyor',
    runningPage: 'Krot açık',
    // The sunset garden (28 Kasım).
    myRoleShort: 'Rolüm',
    gone: 'Çıktı',
    suspect: 'Şüpheli',
    votes: 'Oylar',
    guessingWho: (names: readonly string[]) =>
      names.length > 1
        ? `${names.join(' ve ')} tek bir ortak tahmin yapıyor. Bilirlerse sahtekar kazanır.`
        : 'Şimdi kelimeyi tahmin ediyor. Bilirse sahtekar kazanır.',
    bothCaught: 'İkisi de yakalandı',
    impostorsGuessing: 'Sahtekarlar tahmin ediyor',
    oneGuessing: (name: string) => `${name} tahmin ediyor`,
    guessField: 'Tahminin',
    playToo: 'Oyuncu ol',
    endWord: (word: string) => `Kelime: ${word}`,
    impostors: 'Sahtekarlar',
  },
  // Kibrit (Aura v90, "Kibrit (gizli soru, gizli oy)"; docs/SPEC_V4.md §4.F "Adım 4.6.9", K-86).
  kibrit: {
    name: 'Kibrit',
    rounds: (n: number) => `${n} tur`,
    roundsLabel: (n: number, most: number) =>
      `${n} tur. Değiştirmek için dokun; en çok ${most} tur.`,
    writeChip: `Soru yaz ${KIBRIT.writeSeconds} sn`,
    voteChip: `Oy ${KIBRIT.voteSeconds} sn`,
    watchersNote: 'Soruları ve sonuçları görür, yazmaz ve oy vermez.',
    how: 'Herkes kâğıdına masadakiler için bir soru yazar; adın kâğıtta yazmaz. Kâğıtlar kavanozda karıştırılır, her turda biri çekilir. Herkes soruya en çok uyan kişiye gizli oy verir. Oylar açılınca kimin kaç oy aldığı görünür, kimin kime verdiği görünmez.',
    needs: (n: number) => `En az ${n} oyuncu gerekir.`,
    start: 'Oyunu başlat',
    // The bar.
    phasePapers: 'Kâğıtlar',
    // Soru yaz.
    writeTitle: 'Soruyu yaz',
    writeLine: 'Adın yazmaz · kimse bilmez',
    yourPaper: 'Senin kâğıdın',
    fieldLabel: 'Sorunu yaz',
    letters: (n: number) => `${n}/${KIBRIT.maxLength}`,
    lettersLabel: (n: number) => `${KIBRIT.maxLength} karakterden ${n}`,
    throw: 'Kâğıdı kavanoza at',
    writeHint: 'Cevabı masadaki biri olabilecek bir soru yaz.',
    length: `Soru 1-${KIBRIT.maxLength} karakter olmalı.`,
    // Kâğıtlar kavanozda.
    inJar: 'Kâğıdın kavanozda',
    inJarLine: 'Herkes atınca kâğıtlar karıştırılır',
    papersInJar: 'Kâğıtlar kavanozda',
    jarLabel: 'Kâğıtların atıldığı kavanoz',
    jarCount: (n: number, of: number) => `${n}/${of} kâğıt`,
    wrote: (n: number, of: number) => `${n}/${of} kişi yazdı`,
    nobodyKnows: 'Kimin hangi kâğıdı yazdığı hiçbir yerde görünmez.',
    change: 'Kâğıdı değiştir',
    // Kâğıt çek and the drawn paper.
    shuffled: 'Kâğıtlar karıştırıldı',
    drawYou: (n: number) => `${n} kâğıt · bu turu sen çekiyorsun`,
    drawOther: (n: number, name: string) => `${n} kâğıt · bu turu ${name} çekiyor`,
    deckLabel: 'Katlanmış kâğıtlar, kapalı',
    draw: 'Kâğıt çek',
    drawn: 'Çekilen kâğıt',
    drawnNote: 'Herkes aynı soruyu görür. Kimin yazdığını kimse bilmez.',
    author: 'Yazan: gizli',
    toVote: 'Oylamaya geç',
    report: 'Bildir',
    skip: 'Atla',
    // Gizli oy and Oy verildi.
    voteTitle: 'Gizli oy',
    voteLine: 'Kime verdiğini kimse görmez',
    voteNote: 'Kime verdiğini kimse görmez.',
    give: 'Oyumu ver',
    voteFor: (name: string) => `${name}, oy ver`,
    targetGone: 'Oy verdiğin kişi oyundan çıktı. Yeniden seç.',
    sentTitle: 'Oyun gitti',
    voted: (n: number, of: number) => `${n}/${of} kişi oy verdi`,
    yourVote: 'Senin oyun',
    onlyYou: 'Bunu yalnızca sen görürsün.',
    opensAtEnd: 'Süre bitince oylar açılır.',
    changeVote: 'Oyu değiştir',
    // Oylar açıldı.
    mostVotes: 'En çok oy',
    roundQuestion: (n: number, total: number, q: string) => `Tur ${n}/${total} · ${q}`,
    top: (names: readonly string[], votes: number | null) =>
      votes === null ? names.join(', ') : `${names.join(', ')} · ${votes} oy`,
    noVotes: 'Bu kâğıda oy çıkmadı',
    turnout: (voters: number, players: number) =>
      `${players} kişiden ${numberPossessive(voters)} oy verdi`,
    votesLabel: (n: number) => `${n} oy`,
    hidden: 'Kimin kime oy verdiği gösterilmez.',
    readyCount: (n: number, of: number) => `Hazır: ${n}/${of}`,
    ready: 'Hazırım',
    next: 'Sonraki kâğıt',
    // Oyun sonu.
    over: (n: number) => `Oyun bitti · ${n} kâğıt`,
    night: 'Gecenin kâğıtları',
    pastWho: (names: readonly string[], votes: number | null) =>
      votes === null ? names.join(', ') : `${names.join(', ')} · ${votes}`,
    notEnough: 'Yeterli kâğıt yok',
    notEnoughNote: `Oylama için en az ${KIBRIT.minAuthors} kişinin kâğıt yazması gerekir.`,
    backToTable: 'Masaya dön',
    again: 'Yeniden oyna',
    // Leaving (as Krot's).
    exit: 'Oyundan çık',
    endGame: 'Oyunu bitir',
    endTitle: 'Oyunu bitir?',
    endBody: 'Oyun herkes için biter, masaya dönülür.',
    leaveTitle: 'Oyundan çık?',
    leaveBody: 'Masaya dönersin. Oyun diğerleri için sürer.',
    watchTitle: 'Masaya dön?',
    watchBody: 'Oyun sürer; masadan yeniden izleyebilirsin.',
    // On the table while a game runs that the person does not see.
    running: 'Kibrit sürüyor',
    runningPage: 'Kibrit açık',
  },
  // Sprengja (Aura v99, "Sprengja (elden ele bomba)"; docs/SPEC_V4.md §4.F "Adım 4.6.8", K-85). The
  // screen shows no time at all.
  sprengja: {
    name: 'Sprengja',
    rounds: (n: number) => `${n} tur`,
    hiddenTime: 'Süre gizli',
    clockwise: 'Saat yönünde',
    order: 'Atış sırası',
    orderCount: (players: number, watchers: number) =>
      watchers > 0 ? `${players} kişi · ${watchers} izleyen` : `${players} kişi`,
    shuffle: 'Sırayı karıştır',
    how: 'Ortada bir harf grubu var. Bomba sendeyken bu harfleri bitişik ve aynı sırayla içeren bir kelimeyi sesli söyle, bombayı sıradakine at. Süreyi kimse görmez; bomba kimin elinde patlarsa bir puan kaybeder. En az patlayan kazanır.',
    watchersNote: 'Oyunu izler, atış yapmaz.',
    needs: (n: number) => `En az ${n} oyuncu gerekir.`,
    tooMany: (n: number) => `En çok ${n} kişi oynar; fazlası gözlemci olsun.`,
    start: 'Oyunu başlat',
    // Kelime kuralları (SPEC 4.6.8 word for word): the odd parts of a rule are its bold examples.
    rules: 'Kelime kuralları',
    rulesNote: 'Uygulama kelimeyi duymaz ve denetlemez; kuralları masa uygular.',
    ruleList: [
      [
        'Kelimede harf grubu bitişik ve aynı sırayla geçer: KAR → ',
        'kar',
        'puz, ha',
        'kar',
        'et geçer.',
      ],
      [
        'Tek kelime, sözlükteki yalın biçimiyle; ek getirilmez: kitap',
        'ta',
        ', kalem',
        'le',
        ', kitap',
        'lar',
        ' olmaz. Bitişik yazılan birleşik kelime geçer (kahverengi).',
      ],
      [
        'Fiilde -mak/-mek mastar eki sayılmaz; grup fiil kökünde olmalı: AL → ',
        'al',
        'mak geçer, MA → yaz',
        'ma',
        'k geçmez, ',
        'ma',
        'yalamak geçer.',
      ],
      ['Özel ad geçmez: kişi, yer, marka, takım ve benzeri (Kars, Karaköy olmaz).'],
      ['Aynı kelime oyun boyunca bir kez söylenir. Küfür ve hakaret geçmez.'],
      ['Masa kabul etmezse başka bir kelime söylenir; atılan bomba geri alınmaz.'],
    ] as readonly (readonly string[])[],
    ok: 'Tamam',
    // The bar.
    watching: 'İzliyorsun',
    // The card: closed, waiting, taken over.
    openTitle: 'Harf grubu kartını aç',
    openNote: 'Bu tur sen başlatıyorsun. Kartı aç, herkes harf grubunu görsün.',
    open: 'Kartı aç',
    willOpen: (name: string) => `${name} kartı açacak`,
    willOpenNote: (name: string) =>
      `Bu turu ${name} başlatıyor. Kart açılınca harf grubunu görürsün.`,
    firstWith: (name: string) => `Bomba önce ${inflectTr(name, 'locative')} olacak.`,
    cardClosed: 'Harf grubu kartı, kapalı',
    cardOpen: (group: string) => `Harf grubu kartı: ${group}`,
    kick: 'Harf grubu',
    idleCard: 'Kartın açılması bekleniyor',
    idleFuse: 'Fitilin yakılması bekleniyor',
    idleNote: 'İstersen başlatmayı sen devral. Atış sırası değişmez.',
    takeOver: 'Başlatmayı devral',
    // The letter group open.
    groupTitle: (group: string) => `Harf grubu: ${group}`,
    groupNote: 'Fitili yakınca süre başlar. Süreyi kimse görmez.',
    groupMine: 'Bomba sende. Önce bir kelime düşün.',
    light: 'Fitili yak',
    willLight: (name: string) => `${name} fitili yakacak`,
    willLightNote: (name: string) =>
      `Harf grubu açıldı. Fitil yanınca bomba ${inflectTr(name, 'locative')} olacak.`,
    // The fuse burning.
    withYou: 'Bomba sende',
    withYouNote: (group: string) => `${group} geçen bir kelime söyle, sonra at.`,
    withOther: (name: string) => `Bomba ${inflectTr(name, 'locative')}`,
    comesIn: (k: number) => `Sıra sana ${COUNT_WORDS[k] ?? String(k)} kişi sonra gelir.`,
    skips: (name: string) => `${name} oyundan çıktı; bomba onu atlar.`,
    watcherNote: 'Gözlemcisin; oyunu izliyorsun, atış yapmazsın.',
    whenYours: 'Bomba sana gelince atma düğmesi çıkar.',
    throwTo: (name: string) => `${inflectTr(name, 'dative')} at`,
    group: 'Harf grubu',
    throws: (n: number) => `Atışlar · ${n}`,
    seatOut: (name: string) => `${name}, oyundan çıktı`,
    // The blast and Tur sonu.
    blastLabel: 'Patlama',
    minusOne: '−1 puan',
    blastYou: 'Bomba sende patladı',
    blastLine: (group: string, n: number) => `Harf grubu ${group} · Atışlar · ${n}`,
    roundOver: (round: number, rounds: number, n: number) =>
      `Tur ${round}/${rounds} bitti · Atışlar · ${n}`,
    blastAt: (name: string) => `Bomba ${inflectTr(name, 'locative')} patladı`,
    blastLeft: 'Bomba oyundan çıkanda patladı',
    thisRound: 'Bu tur',
    none: 'Hiç',
    blasts: (n: number) => `${n} patlama`,
    points: (hits: number) => (hits === 0 ? '0' : `−${hits}`),
    out: 'çıktı',
    outHits: (n: number) => (n === 0 ? 'Çıktı · hiç' : `Çıktı · ${n} patlama`),
    readyCount: (n: number, of: number) => `Hazır: ${n}/${of}`,
    ready: 'Hazırım',
    results: 'Sonuçları gör',
    // Oyun durdu.
    haltedTitle: 'Oyun durdu',
    haltedNote: (n: number) =>
      `Oyunda ${n} kişi kaldı. Sprengja en az ${SPRENGJA.minPlayers} kişiyle oynanır.`,
    haltedKeep: 'Skorlar korunur, kazanan seçilmez.',
    // Oyun sonu (the report's "Ortak kazanan metinleri").
    over: (rounds: number) => `Oyun bitti · ${rounds} tur`,
    winner: 'Kazanan',
    winnersTag: 'Kazananlar',
    allEqual: 'Herkes eşit',
    you: 'sen',
    wonYou: 'Kazandın',
    wonOne: (name: string) => `${name} kazandı`,
    wonTwoYou: (name: string) => `${name} ve sen kazandınız`,
    wonTwo: (a: string, b: string) => `${a} ve ${b} kazandı`,
    wonMany: (n: number) => `${n} kişi kazandı`,
    wonAll: 'Herkes kazandı!',
    noteYou: (k: number) =>
      k === 0 ? 'Bomba senin elinde hiç patlamadı.' : `Bomba senin elinde ${k} kez patladı.`,
    noteOne: (name: string, k: number) =>
      k === 0
        ? `Bomba ${inflectTr(name, 'genitive')} elinde hiç patlamadı.`
        : `Bomba ${inflectTr(name, 'genitive')} elinde ${k} kez patladı.`,
    noteTwoYou: (k: number) =>
      k === 0
        ? 'Bomba ikinizin elinde de hiç patlamadı.'
        : `İkiniz de ${k} kez patladınız; ortak kazanan.`,
    noteTwo: (k: number) =>
      k === 0
        ? 'Bomba ikisinin elinde de hiç patlamadı.'
        : `İkisi de ${k} kez patladı; ortak kazanan.`,
    // Three winners by name; from four the first two and how many more.
    noteMany: (names: readonly string[], you: boolean) => {
      const list =
        names.length > 3
          ? `${names[0]}, ${names[1]} ve ${names.length - 2} kişi`
          : `${names.slice(0, -1).join(', ')} ve ${names[names.length - 1]}`;
      return `${list} ${you ? 'eşitsiniz' : 'eşit'}; ortak kazanan.`;
    },
    noteAll: (k: number) =>
      k === 0
        ? 'Bomba kimsenin elinde patlamadı.'
        : `Bomba herkesin elinde ${EACH_WORDS[k] ?? `${k}'er`} kez patladı.`,
    abandonedLine: (round: number, rounds: number) => `Oyun ${round}/${rounds}. turda durdu`,
    abandoned: 'Oyun yarıda kaldı',
    abandonedNote: `Oyunda ${SPRENGJA.minPlayers} kişiden az kaldı; kazanan yok. Skorlar görünür.`,
    backToTable: 'Masaya dön',
    again: 'Yeniden oyna',
    // Leaving (as Kibrit's).
    exit: 'Oyundan çık',
    endGame: 'Oyunu bitir',
    endTitle: 'Oyunu bitir?',
    endBody: 'Oyun herkes için biter, masaya dönülür.',
    leaveTitle: 'Oyundan çık?',
    leaveBody: 'Masaya dönersin. Oyun diğerleri için sürer.',
    watchTitle: 'Masaya dön?',
    watchBody: 'Oyun sürer; masadan yeniden izleyebilirsin.',
    // On the table while a game runs that the person does not see.
    running: 'Sprengja sürüyor',
    runningPage: 'Sprengja açık',
  },
  kaupholl: {
    // Kaupholl (Aura v89 "Kaupholl (en yakına yatır)" and the §6 panels of
    // docs/decisions/kaupholl.md; docs/SPEC_V4.md Adım 4.6.10, K-87).
    name: 'Kaupholl',
    questions: (n: number) => `${n} soru`,
    guessTime: (s: number) => `Tahmin ${s} sn`,
    betTime: (s: number) => `Yatırma ${s} sn`,
    people: (n: number) => `${n} kişi`,
    // The pre-game page's coins chip and the board's own-guess tag (K-94).
    coinsChip: (n: number) => `${n} jeton`,
    mine: 'Senin',
    erase: 'Sil',
    how: `Her soru bir sayı ister. Herkes tahminini gizli yazar, tahminler küçükten büyüğe tahtaya dizilir. Sonra ${KAUPHOLL.coins} jetonunu cevaba en yakın olduğunu düşündüğün tahminlere yatırırsın; dilimdeki her jeton oranı kadar puan getirir. Cevabı geçmeyen en büyük tahmin kazanır. Bütün tahminler cevaptan büyükse 'Hepsinden küçük' kazanır.`,
    watchersNote: 'Oyunu izler, tahmin yazmaz, jeton yatırmaz.',
    needs: (n: number) => `En az ${n} oyuncu gerekir.`,
    tooMany: (n: number) => `En çok ${n} kişi oynar; fazlası gözlemci olsun.`,
    start: 'Oyunu başlat',
    fewQuestions: 'Bu masada az sayıda uygun soru kaldı.',
    // The bar's phase pill and the question strip's eyebrow.
    question: (n: number, total: number) => `Soru ${n}/${total}`,
    // Soru kartı kapalı (KaupholHata, KaupholYukleniyor).
    openTitle: 'Soru kartını aç',
    openNote: 'Herkes aynı soruyu görür, tahminini gizli yazar.',
    open: 'Kartı aç',
    cardClosed: 'Soru kartı, kapalı',
    cardOpen: (question: string, unit: string) => `Soru kartı: ${question} Birim: ${unit}`,
    // KaupholSoruAcildi: the open card, the time begun; the unit chip on the card.
    openedTitle: 'Soru açıldı',
    openedLine: 'Tahmin süresi başladı',
    cardUnit: (unit: string) => `Cevap: ${unit}`,
    watcherNote: 'Gözlemcisin; tahmin yazmaz, jeton yatırmazsın.',
    // Tahmin yaz (KaupholTahminYaz).
    writeTitle: 'Tahminini yaz',
    writeLine: 'Kimse görmez · sayı yaz',
    write: 'Tahmin yaz',
    fieldLabel: 'Tahminin',
    maxDigits: `En çok ${KAUPHOLL.maxDigits} hane`,
    send: 'Tahmini gönder',
    // Gönderildi, kesinleşti (KaupholGonderildi, KaupholKesin, KaupholOtoKesin).
    sentTitle: 'Tahminin gönderildi',
    lockedTitle: 'Tahminin kesinleşti',
    wrote: (written: number, players: number, locked: number) =>
      `${written}/${players} kişi yazdı · ${locked} kesinleştirdi`,
    yourGuess: 'Senin tahminin',
    lockedTag: 'Kesinleşti',
    change: 'Tahmini değiştir',
    lock: 'Kesinleştir',
    chipNone: 'yazmadı',
    chipWritten: 'yazdı',
    chipLocked: 'kesinleştirdi',
    chipLabel: (name: string, state: string) => `${name}, ${state}`,
    toBoard: 'Herkes kesinleştirince tahminler tahtaya dizilir.',
    waiting: 'Herkes bekleniyor',
    // Süre doldu (KaupholSureDoldu).
    timeUp: 'Süre doldu',
    timeUpGuess: 'Süre doldu, kayıtlı tahminin geçerli',
    timeUpNoGuess: 'Süre doldu, tahmin yazmadın',
    timeUpBet: 'Süre doldu, kayıtlı yatırımın geçerli',
    // Tahta (KaupholTahta, KaupholTahtaSiki, KaupholTahta320, KaupholYatirdim).
    betTitle: 'Jetonlarını yatır',
    rule: 'Cevabı geçmeyen en büyük tahmin kazanır',
    smaller: 'Hepsinden küçük',
    smallerNote: 'Tüm tahminler cevaptan büyükse',
    times: (n: number) => `×${n}`,
    twoNames: (a: string, b: string) => `${a}, ${b}`,
    sliceLabel: (guess: string, who: string, odds: number) =>
      who ? `${guess}, ${who}, oran ${odds}` : `${guess}, oran ${odds}`,
    stake: (name: string, n: number) => `${name}, ${n} jeton`,
    stack: (n: number, people: number) => `${n} jeton, ${people} kişi`,
    coinsLeft: (n: number, locked: boolean) =>
      locked ? `${n} jeton kaldı, kilitli` : `${n} jeton kaldı`,
    betDone: 'Yatırdım',
    // Cevap (KaupholCevap, KaupholHepsindenKucuk, KaupholKimseYazmadi).
    answer: 'Cevap',
    won: 'Kazandı',
    noGuesses: 'Kimse tahmin yazmadı',
    readyCount: (ready: number, players: number) => `Hazır: ${ready}/${players}`,
    ready: 'Hazırım',
    // Soru sonu (KaupholSoruSonu).
    roundOver: (n: number, total: number) => `Soru ${n}/${total} bitti`,
    winGuess: (who: string) => `Kazanan tahmin: ${who}`,
    smallerWon: 'Hepsinden küçük kazandı',
    winLine: (guess: string, unit: string, answer: string) => `${guess} ${unit} · cevap ${answer}`,
    smallerLine: (answer: string) => `Bütün tahminler cevaptan büyük · cevap ${answer}`,
    noneLine: (answer: string) => `Cevap ${answer}`,
    bonus: `+${KAUPHOLL.winnerBonus} tahmin`,
    gain: (n: number) => `+${n}`,
    // Oyun sonu (KaupholOyunSonu, KaupholOyunSonuOrtak).
    over: (n: number) => `Oyun bitti · ${n} soru`,
    winner: 'Kazanan',
    winners: 'Kazananlar',
    wonYou: 'Kazandın',
    wonOne: (name: string) => `${name} kazandı`,
    wonTwoYou: (name: string) => `${name} ve sen kazandınız`,
    wonTwo: (a: string, b: string) => `${a} ve ${b} kazandı`,
    wonMany: (n: number) => `${n} kişi kazandı`,
    nobody: 'Kazanan yok',
    pointsLine: (p: number) => `${p} puan`,
    twoLine: (p: number) => `İkisi de ${p} puan; ortak kazanan`,
    twoYouLine: (p: number) => `İkiniz de ${p} puan; ortak kazanan`,
    manyLine: (names: readonly string[], you: boolean) =>
      `${names.slice(0, -1).join(', ')} ve ${names[names.length - 1]} ${you ? 'eşitsiniz' : 'eşit'}; ortak kazanan`,
    you: 'sen',
    backToTable: 'Masaya dön',
    again: 'Yeniden oyna',
    // The connection error (KaupholHata).
    connection: 'Bağlantı kurulamadı',
    // The table's notice of a game left half way (KaupholYarida).
    abandoned: 'Oyun yarıda kaldı',
    // Leaving (as Kibrit's).
    exit: 'Oyundan çık',
    endGame: 'Oyunu bitir',
    endTitle: 'Oyunu bitir?',
    endBody: 'Oyun herkes için biter, masaya dönülür.',
    leaveTitle: 'Oyundan çık?',
    leaveBody: 'Masaya dönersin. Oyun diğerleri için sürer.',
    watchTitle: 'Masaya dön?',
    watchBody: 'Oyun sürer; masadan yeniden izleyebilirsin.',
    // On the table while a game runs that the person does not see.
    running: 'Kaupholl sürüyor',
    runningPage: 'Kaupholl açık',
  },
  kankiciz: {
    // Kankimi Çiz (docs/SPEC_V4.md §4.F "Adım 4.6.11"; the owner's approved draft, 22 Aralık,
    // docs/decisions/kankimi-ciz.md). Deneme özelliği draw_buddy.
    name: 'Kankimi Çiz',
    // The pre-game page.
    rounds: (n: number) => `${n} tur`,
    buildTime: (s: number) => `Tur ${s} sn`,
    parts: (n: number) => `${n} parça`,
    players: 'Oyuncular',
    count: (players: number, rounds: number) => `${players} kişi · ${rounds} tur`,
    watchersNote: 'Gizli kankiyi görür, puan almaz.',
    how: 'Sırayla biriniz gizli bir kanki görür ve sözle anlatır. Parçaların adını söylemek yasak. Ötekiler aynısını yapmaya çalışır. En çok benzeten kazanır.',
    needs: (n: number) => `En az ${n} oyuncu gerekir.`,
    tooMany: (n: number) => `En çok ${n} kişi oynar; fazlası gözlemci olsun.`,
    start: 'Oyunu başlat',
    // The bar's line.
    line: (round: number, total: number, teller: string | null) =>
      `Tur ${round}/${total} · ${teller === null ? 'Sen anlatıyorsun' : `${teller} anlatıyor`}`,
    lineDone: (round: number, total: number) => `Tur ${round}/${total} bitti`,
    lineRound: (round: number, total: number) => `Tur ${round}/${total}`,
    // Building.
    slots: { c: 'Renk', e: 'Göz', h: 'Baş', m: 'Ağız', n: 'Boyun' },
    slotLabel: (name: string, chosen: boolean) => (chosen ? `${name}, seçildi` : name),
    mine: 'Yaptığın kanki',
    done: (n: number, total: number) =>
      n === total ? 'Bitirdim' : `Bitirdim (${n}/${total} parça)`,
    sentTitle: 'Kankin hazır',
    sentNote: 'Ötekiler bitirince gizli kanki açılır.',
    readyCount: (ready: number, all: number) =>
      ready >= all
        ? 'Herkes hazır'
        : ready === 0
          ? 'Henüz kimse hazır değil'
          : `${all} kişiden ${ready}’${['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i'][ready] ?? ''} hazır`,
    personReady: (name: string, ready: boolean) => (ready ? `${name}, hazır` : `${name}, yapıyor`),
    // Telling, and watching the teller.
    secret: 'Gizli kanki',
    tellTitle: 'Bu kankiyi anlat',
    tellNote: 'Telefonunu gösterme. Şu sözler yasak:',
    watchTitle: 'Gizli kankiyi görüyorsun',
    watchNote: 'Kimseye söyleme. Anlatana şu sözler yasak:',
    outTitle: 'Oyundan çıktın',
    outNote: 'Tur bitince gizli kankiyi sen de görürsün.',
    // The round's end.
    secretWas: 'Gizli kanki buydu',
    madeBy: (name: string) => `${name}, yaptığı kanki`,
    exact: 'Birebir!',
    right: (n: number) => (n === 0 ? 'Doğru yok' : `${n} doğru`),
    gain: (n: number) => (n === 0 ? '0' : `+${n}`),
    toldWell: (name: string) => `${name} iyi anlattı.`,
    toldWellYou: 'İyi anlattın.',
    toldNote: 'En iyi yapanın doğrusu kadar puan aldı.',
    toldNoteYou: 'En iyi yapanın doğrusu kadar puan aldın.',
    toldNone: 'Bu tur kimse doğru parça bulamadı.',
    ready: 'Hazırım',
    // The end.
    wonYou: 'Sen kazandın!',
    wonOne: (name: string) => `${name} kazandı!`,
    wonTwo: (a: string, b: string) => `${a} ve ${b} kazandı!`,
    wonTwoYou: (name: string) => `${name} ve sen kazandınız!`,
    wonMany: (n: number) => `${n} kişi birlikte kazandı!`,
    nobody: 'Kazanan yok',
    total: (points: number, fulls: number) =>
      `Toplam ${points} puan${fulls === 0 ? '' : fulls === 1 ? ', bir kez birebir' : `, ${fulls} kez birebir`}`,
    points: (n: number) => `${n} puan`,
    place: (n: number, name: string) => `${n}. ${name}`,
    backToTable: 'Masaya dön',
    again: 'Yeniden oyna',
    // Leaving.
    exit: 'Oyundan çık',
    endGame: 'Oyunu bitir',
    endTitle: 'Oyunu bitir?',
    endBody: 'Oyun herkes için biter, masaya dönülür.',
    leaveTitle: 'Oyundan çık?',
    leaveBody: 'Masaya dönersin. Oyun diğerleri için sürer.',
    watchExitTitle: 'Masaya dön?',
    watchExitBody: 'Oyun sürer; masadan yeniden izleyebilirsin.',
    // On the table while a game runs that the person does not see.
    running: 'Kankimi Çiz sürüyor',
    runningPage: 'Kankimi Çiz açık',
  },
  identity: {
    // Mekan's anonymous switch and its sheets (skall tuvali: MekanAnonimGecis,
    // MekanProfilGecis, …Fotosuz, MekanGecisKullanildi; docs/SPEC_V4.md §4.D).
    switchOn: 'Anonim görünüyorsun',
    switchOff: 'Profilinle görünüyorsun',
    anonTitle: 'Anonim görünsün mü?',
    anonBody: (nick: string) =>
      `Adın ve fotoğrafın görünmez. Mekan sohbetinde ve masada ${nick} adıyla, kapsül karakterinle görünürsün.`,
    anonConfirm: 'Anonim görün',
    profileTitle: 'Profiline geçilsin mi?',
    profileBody:
      'Mekandakiler adını ve fotoğrafını görür. Bunu bir kez yapabilirsin, sonra anonime dönemezsin.',
    profileConfirm: 'Profiline geç',
    photoNeeded: 'Profilinle görünmek için önce fotoğraf eklemelisin.',
    addPhoto: 'Fotoğraf ekle',
    onceTitle: 'Bu girişte tek değişiklik hakkın var.',
    onceBody:
      'Değiştirince bu girişte geri dönemezsin. Yeni mesajların yeni kimlikle görünür, öncekiler eski kimlikte kalır; mekan sohbetini o an izleyen biri iki kimliği eşleştirebilir.',
    onceTable: ' Masadaki kimliğin bu masa bitene kadar değişmez.',
    used: 'Bu girişteki değişiklik hakkını kullandın',
    // Mekan's menu (iskelet.md → 5.11): the one change as a row, its note under it.
    toProfile: 'Profiline geç',
    toProfileNote: 'Şu an anonimsin. Bir kez değiştirebilirsin.',
    toAnonymous: 'Anonime geç',
    toAnonymousNote: 'Şu an profilinle görünüyorsun. Bir kez değiştirebilirsin.',
  },
  // Mekanın kankisi and its game Saklambaç (deneme özelliği `venue_buddy`, docs/SPEC_V4.md §4.AJ).
  venueBuddy: {
    // A venue's name for its buddy comes from its place here: add at the end only by asking, since a
    // longer list renames every venue's buddy.
    names: [
      'Lokum',
      'Çakıl',
      'Kestane',
      'Boncuk',
      'Tarçın',
      'Susam',
      'Fındık',
      'Leblebi',
      'Zıpır',
      'Pofuduk',
      'Karamel',
      'Köpük',
      'Nohut',
      'Simit',
      'Bulut',
      'Kurabiye',
      'Patik',
      'Ponçik',
      'Çıtır',
      'Zeytin',
      'Mırıl',
      'Tombik',
      'Bızdık',
      'Pırpır',
    ],
    status: {
      asleep: (name: string) => `${name} uyukluyor`,
      awake: (name: string) => `${name} uyanık, oyun arıyor`,
      party: (name: string) => `${name} coştu`,
    },
    open: (status: string) => `${status}. Saklambaç oyna`,
    intro: {
      asleep: 'Uyukluyor. Uyandırırsan oynar.',
      awake: 'Masa beklerken saklambaç?',
      party: 'Bugün keyfi yerinde. Saklambaç?',
    },
    wake: 'Uyandır ve oyna',
    play: 'Oyna',
    again: 'Bir daha',
    woken: 'Hı? Geldim!',
    show: 'Beni izle',
    moreCups: 'Bir bardak daha geldi.',
    mixing: 'Karışıyor…',
    where: 'Neredeyim?',
    pick: 'Bir bardağa dokun.',
    cup: (n: number) => `${n}. bardak`,
    found: ['Buldun!', 'Gözünden kaçmıyor', 'Yine buldun', 'Vay canına'],
    notHere: 'Burada yokum',
    wasHere: 'Buradaydım!',
    count: (n: number) => `${n} buldun`,
    score: (n: number) => `${n} kez buldun`,
    newBest: 'En iyi sonucun.',
    best: (n: number) => `En iyin ${n}.`,
    tryAgain: 'Bir daha dene.',
    // The person got a table meanwhile.
    tableReady: 'Masan hazır, geç',
  },
  venue: {
    here: 'Mekandasın',
    // The round button at the top right of Mekan (docs/design/aura → Mekan) and its sheet.
    more: 'Seçenekler',
    people: (n: number) => `${n} kişi`,
    remaining: (h: number, m: number) => (h > 0 ? `${h} sa ${m} dk kaldı` : `${m} dk kaldı`),
    leave: 'Mekandan ayrıl',
    leaveConfirmTitle: 'Mekandan ayrılıyor musun?',
    leaveConfirmBody: 'Geri gelmek için yeniden check-in yaparsın.',
    leaveConfirmBodyTable: (table: string) =>
      `${table} masasından da kalkarsın. Geri gelmek için yeniden check-in yaparsın.`,
    leaveConfirm: 'Mekandan ayrıl',
    changeSpot: 'Değiştir',
    chooseSpot: 'Noktanı seç',
    changeSpotTitle: 'Neredesin?',
    changeSpotHint:
      'Aynı noktadaki masalarla oynarsın. Masan lobideyken, oyundayken ya da bir isteğin beklerken değiştiremezsin.',
    changeSpotSave: 'Bu noktadayım',
    // The card's lobby state (v46: .mine-head small).
    lobbyOff: 'Lobide değil',
    lobbyOpen: 'Lobide açık',
    // No table yet (v46: .nomasa).
    noTable: 'Henüz masan yok',
    // The table card's eyebrow over its name (27 Kasım).
    yourTable: 'Masan',
    noTableHint: 'Masa kur, arkadaşlarını çağır. Ya da açık bir masaya katıl.',
    // The pinned stack's table strip without a table (the owner's design, 24 Kasım).
    noTableStrip: 'Masa kur ya da katıl',
    createTable: 'Masa kur',
    withdraw: 'Lobiden çek',
    // The top row (v45: .top): the own photo opens Profil.
    openProfile: 'Profilini aç',
    chatEmpty: 'İlk mesajı sen yaz…',
    chatActive: 'şu an aktif',
    tableHead: (alias: string, people: number, state: string) =>
      `${alias}, ${headcountLabel(people)} kişi, ${state}, Masanı aç`,
    openLobby: 'Lobiye aç',
    invite: 'Davet et',
    // iskelet.md → 5.11: the card's state at its picture's corner and the sentence under the faces.
    statusFull: 'Dolu',
    // In the lobby and full (MekanMasaDolu).
    statusLobbyFull: 'Lobide · Dolu',
    // The phones at a table out of the 12 (MekanMasa `.cn`, the lobby's rows).
    seatsCount: (n: number, max: number) => `${n}/${max}`,
    seatsAlone: 'Sadece sen varsın',
    seated: (n: number) => `${n} kişi oturuyor`,
    seatsFull: 'Masa dolu. Biri kalkınca yer açılır.',
    // The menu's first row: the check-in's time, its bar filling as it passes.
    stay: 'Mekanda kalma süren',
  },
  // The table screen (v46 "masa"; docs/SPEC_V4.md §4.E, §4.F).
  table: {
    back: 'Mekana dön',
    leave: 'Masadan ayrıl',
    chat: 'Sohbet',
    // Masa sohbeti on its own screen, from the bar's button (the owner's call, 28 Ekim).
    chatTitle: 'Masa sohbeti',
    chatOpen: (unread: number) =>
      unread > 0 ? `Masa sohbeti, ${unread} yeni mesaj` : 'Masa sohbeti',
    status: (people: string, lobby: string) => `${people} · ${lobby}`,
    // A game before its step (4.6): its poster is faded and not pressed.
    soon: 'Yakında',
    // skall tuvali (MasaBitir, MasaKisiSecenekler); approved 27 Ekim.
    blockOwnerNote: 'Masadan çıkarılır. Karşı tarafa bildirilmez.',
    // "Masadan çıkar" (§4.E, K-88): the owner's, without a block.
    remove: 'Masadan çıkar',
    removeNote: 'Masadan çıkarıldığını görür. Bu masa sürdükçe geri gelemez.',
    blockMemberNote: 'Masadan çıkarsın. Karşı tarafa bildirilmez.',
    // The games' cards (the owner's file skall-oyun-kartlari, 27 Ekim; Kibrit K-86): name, line,
    // headcount.
    gameCards: {
      vampir: { name: 'Vampir Köylü', sub: 'Vampirleri bul', people: '5-12' },
      signum: { name: 'Signum', sub: 'Kodu çöz', people: '4+' },
      kinshi: { name: 'Kinshi', sub: 'Yasaklıyı söyleme', people: '4+' },
      krot: { name: 'Krot', sub: 'Aramızdaki kim?', people: '3+' },
      sprengja: { name: 'Sprengja', sub: 'Bombayı çabuk at', people: '3+' },
      kaupholl: { name: 'Kaupholl', sub: 'Geçmeden en yakına yatır', people: '3+' },
      kibrit: { name: 'Kibrit', sub: 'Bu kime uyuyor?', people: '3+' },
      kankiciz: { name: 'Kankimi Çiz', sub: 'Dinle, aynısını yap', people: '3-8' },
    },
    gameCardLabel: (
      name: string,
      sub: string | undefined,
      people: string | undefined,
      tag: string,
      votes?: string,
    ) =>
      [name, sub, people === undefined ? undefined : `${people} kişi`, tag, votes]
        .filter((part) => part !== undefined)
        .join(', '),
    // A playable game's poster (docs/SPEC_V4.md §4.F): the owner opens it, the others vote for it.
    posterOpen: 'Aç',
    posterVote: 'Oyla',
    posterVotes: (n: number, mine: boolean) => (mine ? `Oyun · ${n}` : `${n} oy`),
    posterNeeds: (n: number) => `${n}+ kişi`,
    gameCategories: { teams: 'Takımlı', multi: 'Çok oyunculu' },
    taglines: {} as Record<string, string>,
    soloTitle: 'Masada yalnızca sensin',
    soloBody:
      'Arkadaşlarını davet et ya da masanı lobiye aç. Oyunların çoğu en az 2 kişiyle başlar.',
    endTitle: 'Masayı bitir?',
    endBody: 'Masa herkes için kapanır. Oyun ve sohbet biter.',
    endBodyOrLeave: 'Masa herkes için kapanır. Yalnız sen ayrılırsan masa diğerleriyle sürer.',
    endConfirm: 'Masayı bitir',
    leaveTitle: 'Masadan ayrıl?',
    leaveBody: 'Mekana dönersin. Masa diğerleri için sürer.',
    // Masadakiler (v46 data-msheet).
    people: (n: number) => `Masadakiler · ${headcountLabel(n)} kişi`,
    you: (alias: string) => `${alias} (sen)`,
    ownerTag: 'Masa sahibi',
    peopleTitle: 'Masadakiler',
    youTag: 'Sen',
    viewProfile: 'Profili gör',
    // Masa as the new board draws it (yeni arayüz tuvali, Masa, MasaSecenek, Masadakiler, MasaAt).
    // The bar's line: "7/12 · Lobide açık".
    seats: (phones: number, max: number) => `${phones}/${max}`,
    facesLabel: (n: number) => `Masadakiler, ${headcountLabel(n)} kişi`,
    fullNote: 'Masa dolu. Biri kalkınca yer açılır.',
    games: 'Oyunlar',
    gamesCount: (n: number) => `${n} oyun`,
    menu: 'Masa seçenekleri',
    rename: 'Masanın adını değiştir',
    // "Oyuncu aranıyor" (docs/SPEC_V4.md §4.AG): the owner's ⋮ menu row while the table is in the
    // lobby.
    call: 'Oyuncu ara',
    callNote: 'Mekan sohbetine adsız bir duyuru düşer, 15 dakika durur.',
    callFull: 'Masa dolu.',
    callEnd: 'Oyuncu aramayı bitir',
    // Masadakiler's line under its title: the table, its seats, and "Masa dolu" once full.
    peopleSub: (table: string, seats: string, full: boolean) =>
      [table, seats, full ? 'Masa dolu' : null].filter((part) => part).join(' · '),
    peopleNote: 'Herkes kendi telefonuyla katılır. Masada en çok 12 kişi olur.',
    // "Çıkar" beside a person (the owner's; K-88 without a block) and its dialog. The board's
    // "At / Masadan at" is not used: the words are K-88's "Masadan çıkar".
    kick: 'Çıkar',
    kickLabel: (alias: string) => `${alias} kişisini masadan çıkar`,
    kickTitle: (alias: string) => `${alias} masadan çıkarılsın mı?`,
    kickBody: (table: string) => `${table} masasından çıkarılır ve yeri boşalır.`,
    kickConfirm: 'Masadan çıkar',
  },
  // "Masa kur" (v46 data-kur; docs/SPEC_V4.md §4.E).
  // Test bots (dev project only): the owner seats bots that play by themselves.
  testBots: {
    title: 'Test botları',
    body: 'Tek telefonla denemek için masaya bot oturt. Botlar oyunda kendiliğinden oynar.',
    seated: (n: number) => `Masada ${n} bot var. Oyunda kendiliğinden oynarlar.`,
    addOne: 'Bot ekle',
    addFour: '4 bot ekle',
    remove: 'Botları kaldır',
  },
  createTable: {
    title: 'Masa kur',
    iconLabel: 'Masa simgesi',
    iconChange: 'Simgeyi değiştir',
    iconDone: 'Tamam',
    iconNote: 'Soluk olanlar mekandaki başka bir masada.',
    iconTaken: (name: string) => `${name}, başka bir masada`,
    lobby: 'Lobide görünsün',
    lobbyHint: 'Mekandakiler masanı görür ve katılmak isteyebilir. Sonra da değiştirebilirsin.',
    confirm: 'Masayı kur',
    // Yeni arayüz tuvali (MasaKur 32a, MasaKurLobi 32b, MasaKurGorsel 32c).
    picture: 'Masa görseli',
    seeAll: 'Tümüne bak',
    shuffle: 'Rastgele',
    shuffleLabel: 'Rastgele başka bir görsel',
    pictureCount: (n: number) => `${n} görsel · soluk olanlar mekandaki başka bir masada`,
    taken: 'Başka masada',
    pick: 'Bu görseli seç',
    seatAs: (name: string) => `${name} olarak görünürsün`,
    seatAnonymous: 'Anonim kimliğinle masaya oturursun.',
    seatProfile: 'Profilinle masaya oturursun.',
    intentLabel: 'Niyetin (isteğe bağlı)',
  },
  // Mekan's lobby (v46 "mekan"; docs/SPEC_V4.md §4.E).
  lobby: {
    openTitle: 'Açık masalar',
    runningTitle: 'Süren masalar',
    tables: (n: number) => `${n} masa`,
    loading: 'Açık masalar yükleniyor',
    emptyTitle: 'Açık masa yok',
    emptyBody: 'Masa kurup lobiye açarsan mekandakiler katılmak isteyebilir.',
    join: 'Katıl',
    here: 'Bu masadayım',
    runningNote:
      'Lobide değiller. Oturduğun masa buysa "Bu masadayım"a bas, masa sahibi onaylasın.',
    runningNoteShort: 'Lobide değiller.',
    leaveFirst: 'Başka bir masaya geçmek için önce masandan ayrıl.',
    needsPhoto: 'Masalara katılmak için profil fotoğrafı ekle.',
    bringsTable: (n: number) => `Katılırsan masandaki ${n} kişi de seninle gelir.`,
    // The notice's words and, at its end, the seconds left (the owner's pick B, 5 Aralık).
    waitingTitle: 'Yanıt bekleniyor',
    waitingLeft: (seconds: number) => `${seconds} sn`,
    waiting: (seconds: number) => `Yanıt bekleniyor, ${seconds} saniye`,
    // A refusal and a time-out look the same (rule 5).
    unavailable: 'Masa şu an müsait değil.',
    accepted: (table: string) => `Kabul edildi, ${table} masasının yanına git.`,
  },
  // "Masana davet et" (v46 data-sheet; docs/SPEC_V4.md §4.G): every sent invite looks the same.
  invite: {
    title: 'Masana davet et',
    // The page's line under its title (MasaDavet): the table and its seats.
    sub: (table: string, seats: string) => `${table} · ${seats}`,
    // The note under the bar (MasaDavet): who it reaches, then how long it holds.
    how: 'Davet yalnızca şu an bu mekanda olan arkadaşına ulaşır, kimin burada olduğu görünmez. Davet 2 dakika geçerli.',
    send: 'Davet et',
    sent: 'Gönderildi',
    valid: (seconds: number) =>
      `Geçerli · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
    clock: (seconds: number) =>
      `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
    full: 'Masa dolu. Masada en çok 12 kişi olur.',
    failed: 'Arkadaşların yüklenemedi',
    failedHint: 'Bağlantını kontrol edip yeniden dene.',
    empty: 'Henüz arkadaşın yok',
    emptyHint:
      'Masa bitince oynadığın kişileri arkadaş olarak ekleyebilirsin. Masanı lobiye açarsan mekandakiler katılmak isteyebilir.',
    done: 'Tamam',
  },
  // The table's end (docs/SPEC_V3.md §23.G; canvas: Faz 3 · 23.3 → masa sonu): the other side's
  // phones and each pair's own "Arkadaş ekle".
  // Masa bitti (v46 "masa-bitti"; docs/SPEC_V4.md §4.E, K-56, K-64, K-67, K-68).
  tableEnd: {
    marks: {
      ask: 'Bir iz bırak, kim bıraktığını görmez:',
      given: (word: string) => `İz bıraktın: ${word}`,
      words: { funny: 'Güldürdü', fair: 'Centilmen', master: 'Usta', bluff: 'Blöfçü' },
    },
    title: 'Masa bitti',
    leftTitle: 'Masadan ayrıldın',
    // The owner took the person off (K-88); a block still reads as the table ending (rule 5).
    removedTitle: 'Masadan çıkarıldın',
    subtitle: (table: string, people: number) => `${table} · ${headcountLabel(people)} kişi`,
    addFriend: 'Arkadaş ekle',
    added: 'Eklendi',
    friends: 'Arkadaş oldunuz',
    message: 'Mesaj',
    // Yeni arayüz tuvali (MasaBitti 64, MasaCikarildin 132).
    people: 'Masadakiler · İkiniz de eklerseniz arkadaş olursunuz',
    add: 'Ekle',
    waiting: 'Onun eklemesi bekleniyor',
    friendsNow: 'Arkadaşsınız',
    anonymous: 'Anonim katıldı',
    anonymousNote:
      'Arkadaş olursanız anonim adının sen olduğunu görür. İstersen Profil’den adını yenileyebilirsin.',
    back: 'Mekana dön',
  },
  design: {
    title: 'Tasarım (test)',
    hint: 'Yalnızca test sürümünde görünür.',
    previewTitle: 'Bileşen önizleme',
    previewOpen: 'Bileşen önizlemesini aç',
    workshop: {
      set: 'Atölye',
      status: { draft: 'Taslak', approved: 'Onaylandı', rejected: 'Reddedildi' },
      sideBySide: 'Yan yana',
      empty: 'Atölyede taslak yok.',
      variantA: 'A',
      variantB: 'B',
      variantC: 'C',
      accessoryCard: {
        title: 'Aksesuar kartları (Süsle)',
        note: 'Şeritteki seçenekler hediye kartı olur, nadirliğe göre dört kart: A bugünkü yuvarlaklar, B kartın dairesinde yalnız aksesuar, C hediyedeki gibi kapsülle.',
        noteA: 'A: bugünkü hâl, gri yuvarlak, ad ve yıldızlar altında.',
        noteB: 'B: nadirliğin kartı, dairesinde aksesuar tek başına ve büyük, ad altında.',
        noteC: 'C: hediye paketinden çıkan kartın aynısı, kapsül aksesuarı takmış, ad altında.',
      },
      susleStage: {
        title: 'Süsle sahnesi',
        note: 'Büyük kapsülün arkasındaki zemin: A bugün, B gece sahnesi, C yumuşak ışık.',
        noteA: 'A: bugünkü hâl, sayfanın açık zemini.',
        noteB: 'B: koyu gece kartı, kapsülün arkasında mor ışık, sabit yıldızlar.',
        noteC: 'C: yalnız dairenin çevresinde yumuşak mor ışık.',
        approved: 'Onaylandı (22 Kasım): B, gece kartı.',
      },
      purpleTheme: {
        title: 'Mor gece teması (Süsle)',
        note: 'Düzen aynı, yalnız renkler: A bugünkü hâl, B mor gece teması.',
        noteA: 'A: bugünkü hâl (yeşil vurgu, pembe seçim halkası).',
        noteB:
          'B: mor vurgu, mor degrade düğmeler, lacivert zemin ve mor bulutlar, düz yarı saydam alt panel.',
      },
      moderationQueue: {
        title: 'Şikayet kuyruğu (moderatör)',
        approved: 'Onaylandı (13 Aralık): B, liste ve ayrıntı.',
        note: 'Moderatörün açık şikayetleri: A her şikayet ayrı kartta, eylemler altında; B kısa liste, seçilen şikayet altında açılır.',
        noteA:
          'A: her şikayet bir kart; neden, tür, zaman, kanıt ve küçük eylem düğmeleri aynı kartta.',
        noteB:
          'B: kısa satırlar; basılan şikayet altta açılır, eylemler alt alta, Ban en altta ayrı.',
        screenTitle: 'Şikayetler',
        count: (n: number) => `${n} açık şikayet, en eskisi üstte`,
        hide: 'Kaldır',
        removePhoto: 'Fotoğrafı kaldır',
        ban: 'Ban',
        dismiss: 'Kapat',
        samples: {
          post: {
            reason: 'Taciz',
            kind: 'Akış gönderisi',
            time: '2 sa önce',
            evidence:
              '“Örnek gönderi metni: kanıt burada, yazarın adı ve kimliği olmadan görünür.”',
          },
          chat: {
            reason: 'Spam',
            kind: 'Mekan sohbeti',
            time: '5 sa önce',
            evidence: '“Örnek mesaj: aynı bağlantı üç kez paylaşıldı.”',
          },
          profile: {
            reason: 'Uygunsuz içerik',
            kind: 'Profil fotoğrafı',
            time: 'Dün',
            evidence: 'Şikayet anında saklanan fotoğraf burada görünür.',
          },
        },
      },
      newMessageSheet: {
        title: 'Yeni mesaj sayfası (Mesajlar)',
        note: 'Arkadaş seçme sayfası: A bugünkü hâl, B satırlar doğrudan sayfada, Masana davet et listesi gibi.',
        noteA: 'A: bugünkü hâl, satırlar sayfanın içinde ayrı bir kartta, avatar 48 ve halkalı.',
        noteB:
          'B: kart yok, satırlar doğrudan sayfada; avatar 44, halkasız; başlığın altında arkadaş sayısı.',
        sub: (n: number) => `${n} arkadaş`,
        approved: 'Onaylandı (26 Kasım): B, satırlar doğrudan sayfada.',
      },
      buttonOrder: {
        title: 'Düğme sırası',
        note: 'Aracın çalıştığını gösteren örnek taslak.',
        primary: 'Devam',
        neutral: 'Vazgeç',
      },
    },
    // Çizim ölçümü (lib/drawLab.ts): parts of the screen off one by one, each a few seconds, while
    // the phone's frame bars are recorded.
    drawLab: {
      title: 'Çizim ölçümü',
      open: 'Çizim ölçümünü aç',
      hint: 'Geliştirici seçeneklerinde "HWUI oluşturma profili" çubuk olarak açıkken ekranı kaydet, sonra Başlat.',
      start: 'Başlat',
      close: 'Kapat',
      step: (n: number, total: number, name: string) => `${n}/${total} ${name}`,
      // FrameMeter: the last second's frames on the JS thread and on the screen (the UI thread).
      meterJs: (fps: number, worst: number) => `JS ${fps} kare/sn, en uzun ${worst} ms`,
      meterUi: (fps: number, worst: number) => `Ekran ${fps} kare/sn, en uzun ${worst} ms`,
      steps: {
        all: 'Hepsi açık',
        cam: 'Cam kapalı',
        buzlu: 'Buzlu düğmeler kapalı',
        golge: 'Gölgeler kapalı',
        kart: 'Kart zemini düz',
        four: 'Dördü kapalı',
        hareket: 'Hareket durdu',
        end: 'Hepsi açık',
      },
      // The tab switch's parts, each turned off by hand while tabs are switched (B4).
      switchTitle: 'Geçişte kapat',
      parts: {
        cam: 'Cam',
        buzlu: 'Buzlu',
        golge: 'Gölge',
        kart: 'Kart',
        hareket: 'Hareket',
        bulanma: 'Bulanma',
        gelis: 'Geliş',
        kademe: 'Kademe',
        duvar: 'Duvar kâğıdı',
        bant: 'Duvar bandı',
        ters: 'Ters liste',
        balon: 'Balon şekli',
        karo: 'Karolar SVG',
        kapak: 'Profil kapağı',
        bilet: 'Kapsül bileti',
        biletsvg: 'Bilet kapsülü SVG',
      },
      chatParts: 'Sohbette kapat',
      hold: 'Kapanınca koru',
      // Geçiş ölçümü: the last tab switch's frames on the screen (UI) and on JS, and the last ten.
      switchNone: 'Geçiş ölçümü: bir sekmeye geç',
      switchLast: (thread: string, p95: number, jankPct: number, missed: number) =>
        `${thread} son geçiş: p95 ${p95} ms, takılma %${jankPct}, kaçan ${missed} kare`,
      switchAll: (n: number, p95: number, jankPct: number) =>
        `Son ${n} geçiş (ekran): p95 ${p95} ms, takılma %${jankPct}`,
      threadUi: 'Ekran',
      threadJs: 'JS',
      reset: 'Sıfırla',
      // Skia's smoke test (P5): one small Canvas, loaded only when the panel opens.
      skiaLoading: 'Skia yükleniyor',
      skiaOk: 'Skia çalışıyor',
      skiaFailed: 'Skia yüklenemedi',
      // P6: the capsule drawn with Skia (Süsle's big one, Kapsül ölçümü's grid), and the
      // accessories side by side (left the pictures, right Skia).
      skiaSwitch: 'Skia çizimi',
      // The whole capsule on one Skia canvas (theme/capsuleSkia.ts → capsuleWholeOn).
      wholeSwitch: 'Bütün kapsül Skia',
      // The whole capsule's pictures copied to the GPU ahead (theme/capsuleSkia.ts →
      // textureAheadOn).
      textureSwitch: 'Önceden doku',
      // The whole canvas's P2b ways, each on or off for this phone (lib/drawLab.ts → useLabP2b):
      // a still part's picture cut to its pixels, fewer layers, the fading look's canvas kept.
      trimSwitch: 'Parça kırpma',
      fewSwitch: 'Az katman',
      keepSwitch: 'Kalıcı tuval',
      // The long-press menu's scrim over a blurred still copy (lib/drawLab.ts → scrimGlass).
      scrimGlassSwitch: 'Uzun basma bulanıklığı',
      // Kare sayacı (JankPill): the screen's frames by the system's timing; a tap starts over.
      jankOpen: 'Kare sayacı',
      jankWhoOpen: 'Çizdireni bul',
      // "kaçan": past the screen's own deadline; "ağır": past twice that.
      jankLine: (
        hz: number,
        frames: number,
        missed: number,
        pct: string,
        late: number,
        worst: number,
      ) =>
        `${hz} Hz · ${frames} kare · ${missed} kaçan (%${pct}) · ${late} ağır · en uzun ${worst} ms`,
      jankNone: 'Kare sayacı bu sürümde yok',
      spriteLine: (made: number, again: number, failed: number) =>
        `Kapsül resmi: ${made} yapıldı, ${again} yeniden çizildi, ${failed} yapılamadı`,
      jankReset: 'Kare sayacını sıfırla',
      // The capsule's preparation queue (capsule/useArt.ts → artStats).
      prepStats: (prepared: number, pending: number, failed: number) =>
        `Hazırlanan ${prepared} / bekleyen ${pending} / hata ${failed}`,
      wholeSides: 'Solda bugünkü çizim, sağda bütün kapsül Skia.',
      skiaGallery: 'Skia yan yana',
      skiaSides: 'Solda bugünkü çizim, sağda Skia.',
    },
    previewIncoming: 'Mesaj gelsin',
    // The visual gate's route (CLAUDE.md → Görsel kapı), test builds only.
    gate: {
      unknown: (key: string) => `Görsel kapıda böyle bir durum yok: ${key}`,
      pageCount: (listed: number, needed: number) =>
        `Bu durum ${needed} sayfa, listede ${listed}: e2e/visual/states.json'da sayfa sayısını ${needed} yap.`,
    },
    // Bileşen önizleme → Renkler (step 4.2, K-25): the game colours in the run's scheme.
    tokens: {
      set: 'Renkler',
      grounds: 'Oyun zeminleri',
      buttonsAndThemes: 'Düğmeler ve temalar',
      logo: 'Logo',
      chip: 'Tur 2/4',
      teamPurple: 'Mor takım',
      teamPink: 'Pembe takım',
      sahtekar: 'Sahtekar',
      letters: 'Harf Kapmaca',
      song: 'Şarkıda Geçsin',
      chat: 'Sohbet kartları',
      pass: 'Pas',
      correct: 'Doğru',
      forbidden: 'Yasak!',
      warmUp: 'Isınma',
      campus: 'Kampüs',
      deep: 'Derin',
      either: 'Ya da',
      zones: 'İbre bölgeleri',
      badge: 'Rozet',
      bellBadge: 'Zil rozeti',
      notice: 'Bildirim yazısı (Roboto)',
      noticeSample: 'Kapsülün kaydedildi',
    },
    // Bileşen önizleme → Kaydırma: 20 gölgeli kart, telefonda elle kaydırmak için.
    scroll: {
      set: 'Kaydırma',
      card: (n: number) => `Kart ${n}`,
      body: 'Gölgeli kartlar arasında yukarı aşağı kaydır.',
    },
    // Bileşen önizleme → Eski oyun: today's games' grounds, buttons, themes and parts, outside the
    // visual gate.
    legacy: {
      set: 'Eski oyun',
    },
    // Bileşen önizleme → Eski oyun → the game parts (step 4.2b): the game screens' parts on a ground.
    parts: {
      set: 'Oyun parçaları',
      buttons: 'Oyun düğmeleri',
      main: 'Başlat',
      side: 'Masaya dön',
      grab: 'Kaptım',
      busy: 'Gönderiliyor',
      disabledPass: 'Pas',
      timer: 'Süre çubuğu',
      ring: 'Halka sayaç',
      moments: 'Kısa bildirim, 3-2-1, konfeti',
      showToast: 'Bildirim göster',
      toast: 'Yasak! Kart geçildi',
      countIn: '3-2-1',
      confetti: 'Konfeti',
    },
    // Bileşen önizleme → Kapsül ve ikonlar (step 4.2b): the capsule avatars, the bar icons, the bell
    // and the chat wallpaper.
    identity: {
      set: 'Kapsül ve ikonlar',
      capsules: 'Kapsül avatarlar',
      icons: 'Çubuk ikonlar ve zil',
      wallpaper: 'Sohbet duvar kağıdı',
      // Aktiviteler's event card on each cover (K-44): one running now, one later today.
      covers: 'Etkinlik kapakları',
      sampleCafe: 'Hush Coffee',
      sampleCampus: 'Gelişim Üniversitesi Kamp Kulübü',
      sampleNow: 'Canlı müzik',
      sampleLater: 'Kapsül Anlat gecesi: ikinci çay bizden, kazanan masaya tatlı',
      sampleName: 'luna-ab12',
      sampleTheirs: 'Masa kurduk, gelir misiniz?',
      sampleMine: 'Geliyoruz, iki kişiyiz',
    },
    // Bileşen önizleme → Hareketler (step 4.2c): the game motions, each on a press.
    motion: {
      set: 'Hareketler',
      deck: 'Kart destesi',
      deckHint: 'Karta basılı tutup parmağını gezdir.',
      words: ['Kapsül', 'Masa', 'Lamba'],
      forbidden: ['Kabuk', 'Hap', 'Çubuk'],
      correct: 'Doğru',
      pass: 'Pas',
      forbiddenButton: 'Yasak!',
      role: 'Rol kartı',
      roleBack: 'Basılı tut, rolünü gör',
      roleWord: 'Kütüphane',
      roleCategory: 'Mekan',
      // What a screen reader says while the card is held: the face's words.
      roleFace: (category: string, word: string) => `${category}: ${word}`,
      wheel: 'Harf çarkı',
      spin: 'Çevir',
      vinyl: 'Plak ve ekolayzer',
      cover: 'İbre örtüsü',
      openCover: 'Örtüyü aç',
      closeCover: 'Örtüyü kapat',
    },
    // Ölçüm (docs/SPEC_V4.md §4.M, 4.3): scrolling capsule avatars on the phone.
    measure: {
      set: 'Ölçüm',
      cached: 'Önbellekli',
      parsed: 'Her seferinde ayrıştır',
      stats: (frames: number, stalls: number, worstMs: number, fps: number) =>
        `${frames} kare · ${stalls} takılma · en uzun ${worstMs} ms · ${fps} fps`,
      reset: 'Sıfırla',
      hint: 'Listeyi kaydır. Takılma: 25 ms’den uzun kare. Sayı yalnızca kaydırırken toplanır.',
      chat: 'Mekan sohbeti, 100 mesaj',
      table: 'Masa, 12 kişi',
      name: (i: number) =>
        `${['terra', 'luna', 'sol'][i % 3]}-${String.fromCharCode(97 + (i % 19))}${String.fromCharCode(98 + ((i * 3) % 19))}${String(10 + (i % 90))}`,
      message: (i: number) =>
        i % 3 === 0
          ? 'Masa kurduk, gelir misiniz?'
          : i % 3 === 1
            ? 'Geliyoruz, iki kişiyiz'
            : 'Sıradaki oyun ne olsun?',
      person: 'Masada',
    },
    // Bileşen önizleme → Kapsül ölçümü (capsuleMeasurePreview.tsx).
    capsuleMeasure: {
      set: 'Kapsül ölçümü',
      scenes: {
        bare: 'Büyük, aksesuarsız',
        winter: 'Büyük, kış takımı',
        rainbow: 'Büyük, gökkuşağı atkı',
        grid: 'Izgara, 12 avatar',
        gridOne: 'Izgara, tek Canvas',
      },
      // Izgara, tek Canvas: a layer of the look that one canvas cannot draw (capsuleCanvas.ts).
      gridOneSkipped: 'Bu kapsülün bir katmanı tek Canvas’ta çizilemiyor, avatarlar çizilmedi.',
      hint: 'Sahneyi seç, Ölç’e bas, 30 sn dokunmadan bekle.',
      measure: 'Ölç (30 sn)',
      measuring: (left: number) => `Ölçülüyor, ${left} sn`,
      result: (p50: number, p95: number, jankPct: number, jsP95: number) =>
        `Ekran p50 ${p50} ms · p95 ${p95} ms · takılma %${jankPct} · JS p95 ${jsP95} ms`,
      none: 'Henüz ölçüm yok.',
      label: 'Kapsül',
    },
  },
  // The game screens' parts (src/components/game/).
  gameParts: {
    secondsLeft: (s: number) => `${s} saniye kaldı`,
    go: 'Başla',
  },
  settings: {
    title: 'Ayarlar',
    birthDate: 'Doğum tarihin',
    // "2000-01-15" → "15.01.2000"
    birthDateValue: (iso: string) => iso.split('-').reverse().join('.'),
    // Görünüm (K-54; v46 §5): kept only on the phone.
    appearance: {
      title: 'Görünüm',
      options: { system: 'Sistem', light: 'Açık', dark: 'Koyu' },
      notes: {
        system: 'Telefonunun temasını izler.',
        light: 'Her zaman açık tema.',
        dark: 'Her zaman koyu tema.',
      },
    },
    notifyFriendRequests: 'Arkadaşlık istekleri',
    signOut: 'Çıkış yap',
    signOutConfirmTitle: 'Çıkış yapılsın mı?',
    signOutConfirmBody: 'Tekrar girmek için telefon numaranla doğrulama yaparsın.',
    deleteAccount: 'Hesabımı sil',
    deleteConfirmTitle: 'Hesabın silinsin mi?',
    deleteConfirm: 'Sil',
    privacy: 'Gizlilik politikası',
    kvkk: 'KVKK aydınlatma metni',
    terms: 'Kullanım koşulları',
    community: 'Topluluk kuralları',
    // Ayarlar → Gizlilik: usage statistics (PostHog) can be turned off (KVKK m. 11, itiraz).
    analyticsTitle: 'Kullanım istatistiği',
    analyticsNote: 'Hangi ekranların kullanıldığını sayar; adın, mesajların ve konumun gitmez',
    contact: 'İletişim',
    version: (v: string) => `Sürüm ${v}`,
    osm: 'Mekân verileri © OpenStreetMap katkıda bulunanlar (ODbL).',
    // skall tuvali (ProfilAyarlar, BildirimAyarlari, BildirimIzinKapali, Gizlilik, Hesap, HesapSil,
    // Engellenenler, SessizeAlinanlar).
    participation: {
      title: 'Oyunlara katılım',
      // Yeni arayüz tuvali (Ayarlar): what each check-in starts with; the profiled one's line is
      // the board's anonymous one turned round.
      subAnonymous:
        'Her girişte anonim başlarsın. Girdikten sonra mekân menüsünden bir kez değiştirebilirsin.',
      subProfiled:
        'Her girişte profilinle başlarsın. Girdikten sonra mekân menüsünden bir kez değiştirebilirsin.',
      profile: 'Profilli',
      anonymous: 'Anonim',
      photoNeeded: 'Profilli başlamak için profil fotoğrafı gerekiyor.',
    },
    notificationSettings: 'Bildirim ayarları',
    // Ayarlar's first row (iskelet.md → 5.9); its page keeps "Bildirim ayarları".
    notifications: 'Bildirimler',
    privacyTitle: 'Gizlilik',
    accountTitle: 'Hesap',
    // The test build's rows at Ayarlar's foot (iskelet.md → 5.9).
    testSection: 'Test sürümü',
    features: {
      title: 'Deneme özellikleri',
      note: 'Yalnızca bu telefonda. Kapattığın özellik bu telefonda görünmez.',
      items: {
        home_widget: {
          label: 'Ana ekranda kanki',
          hint: 'Kankin telefonunun ana ekranında yaşar.',
        },
        daily_question: {
          label: 'Günün sorusu',
          hint: 'Mekan sohbetinin üstünde her gün yeni bir soru.',
        },
        venue_week: {
          label: 'Mekanın haftası',
          hint: 'Mekan sayfasında bu hafta en çok oynanan oyunlar.',
        },
        capsule_marks: {
          label: 'Kanki izleri',
          hint: 'Masa sonunda birlikte oynadığına olumlu iz bırak.',
        },
        remote_table: {
          label: 'Uzak Masa',
          hint: 'Masan başka bir mekandaki masayla Signum oynar.',
        },
        draw_buddy: {
          label: 'Kankimi Çiz',
          hint: 'Masada yeni oyun: biri gizli kankiyi anlatır, ötekiler aynısını yapar.',
        },
        shared_kanki: {
          label: 'Ortak kanki',
          hint: 'Arkadaşınla kimyanızdan doğan kanki sohbetinizde yaşar.',
        },
        venue_buddy: {
          label: 'Mekanın kankisi',
          hint: 'Her mekanın kendi kankisi. Dokununca saklambaç oynar.',
        },
        phone_to_phone: {
          label: 'Telefondan telefona',
          hint: 'Yan yana iki telefon tek sahne olur.',
        },
        time_capsule: {
          label: 'Zaman kapsülü',
          hint: 'Mekana isimsiz bir kapsül bırak, sonra gelen cevaplasın.',
        },
      },
    },
    // Telefondan telefona (deneme özelliği phone_to_phone): the two-phone trial's page and stage.
    seam: {
      open: 'Telefondan telefona dene',
      title: 'Telefondan telefona',
      stepsTitle: 'Nasıl denenir',
      steps: [
        'İki telefonda da bu sayfayı aç.',
        'Telefonları kılıfsız, uzun kenarları değecek gibi yan yana koy.',
        'Her telefonda kendi tarafını seç.',
      ],
      sideTitle: 'Bu telefon hangi tarafta?',
      left: 'Solda',
      right: 'Sağda',
      syncing: 'Saat ayarlanıyor…',
      ready: (ms: number) => `Saat ayarlandı. En çok ${ms} ms şaşabilir.`,
      failed: 'Saat ayarlanamadı. Bağlantını kontrol edip tekrar dene.',
      old: 'Sunucu henüz güncellenmedi. Biraz sonra tekrar dene.',
      retry: 'Tekrar dene',
      close: 'Kapat',
      view: 'Görünüm',
      scene: 'Sahne',
      counter: 'Sayaç',
      sceneNote: 'Düğmeleri gizlemek için ekrana dokun.',
      counterNote: 'İki telefonun tek fotoğrafını çek. Sayıların farkı kaymadır.',
      back: 'Geri al',
      forward: 'İleri al',
      nudge: (ms: number) => `${ms > 0 ? '+' : ms < 0 ? '−' : ''}${Math.abs(ms)} ms`,
    },
    // The test build's error log (Sentry, the same filter as a crash: errorReporting.ts).
    sendLog: 'Hata kaydını gönder',
    sendLogDone: 'Hata kaydı gönderildi.',
    sendLogFailed: 'Hata kaydı gönderilemedi. Bağlanınca tekrar dene.',
    // Ayarlar → Hakkında: the attribution TMDB's terms ask for (docs/SPEC_V4.md §4.AH).
    about: 'Hakkında',
    tmdbNotice:
      'Bu uygulama TMDB API’sini kullanır ancak TMDB tarafından onaylanmamıştır veya sertifikalandırılmamıştır.',
    // The test section's read-only line: the update's id (its first 8 characters, "yerleşik" for
    // the binary's own bundle) and the native build number, for the release report.
    buildId: (id: string, build: string | null) =>
      build ? `Sürüm kimliği ${id} · derleme ${build}` : `Sürüm kimliği ${id}`,
    buildIdEmbedded: 'yerleşik',
    phone: {
      title: 'Telefon bildirimleri',
      on: 'Açık. Kapatırsan telefonun ayarlarından yeniden açabilirsin.',
      onTag: 'Açık',
      off: 'Kapalı. Masa davetleri 2 dakika geçerli olduğu için kaçırabilirsin.',
      open: 'Telefon ayarlarını aç',
      // Yeni arayüz tuvali (AyarBildirim, AyarBildirimKapali).
      onNote: 'Kapatırsan telefonunun ayarlarından yeniden açabilirsin.',
      offTitle: 'Bildirimler kapalı',
      offBody:
        'Telefonunda skall bildirimlerine izin vermedin. Arkadaşlık isteklerini ve masa davetlerini kaçırabilirsin.',
      offOpen: 'Ayarları aç',
      offNote: 'İzin verince aşağıdaki seçimlerin geçerli olur.',
    },
    friendsSection: 'Arkadaşlar',
    requestsNote: 'Biri seni arkadaş olarak eklemek istediğinde',
    invitesTitle: 'Masa davetleri',
    invitesNote: 'Davet 2 dakika geçerli, kapatırsan kaçırabilirsin',
    messagesSection: 'Mesajlar',
    dmTitle: 'Birebir mesajlar',
    dmNote: 'Arkadaşlarından gelen mesajlar',
    feedSection: 'Akış',
    feedTitle: 'Yanıt, alıntı ve ifadeler',
    feedNote: 'Gönderine ya da yanıtına gelenler, yalnız mekandayken',
    notifyFootnote:
      'Bildirimlerde mekân adı yazmaz; kilit ekranında kimin yazdığı ve ne yazdığı görünmez. Mekân sohbeti bildirim göndermez.',
    blocked: 'Engellenenler',
    muted: 'Sessize alınanlar',
    nickPrivacy:
      'Anonim adın hesabına sabittir, anonimken ziyaretler arasında aynı adla tanınabilirsin. Adın ve profilin yalnızca profilinle girdiğinde ya da arkadaş olduğunda görünür.',
    phoneLabel: 'Telefon numaran',
    fixedNote:
      "Doğum tarihin ve cinsiyetin uygulamadan değiştirilemez; yaşın kimseye görünmez. Yanlış girdiysen İletişim'den bize yaz.",
    deleteBody:
      'Profilin, arkadaşların, mesajların ve aksesuarların kalıcı olarak silinir. Yedeklerden de 7 gün içinde silinir. Bu geri alınamaz.',
    blockedNote: 'Engellediğin kişi bunu görmez.',
    mutedNote:
      'Sessize aldığın kişi bunu görmez. Sessize alma o kimliğe bağlıdır: anonim adını sessize almak profilli mesajlarını gizlemez.',
    mutedEmpty: 'Sessize aldığın kimse yok.',
    mutedAnonymous: 'Anonim adı',
    mutedProfiled: 'Profilli',
    // Yeni arayüz tuvali (EngellenenlerBos, SessizAlinanlarBos).
    blockedEmptyTitle: 'Engellediğin kimse yok',
    blockedEmptyBody: 'Birini engellediğinde burada görünür, engeli de buradan kaldırırsın.',
    mutedEmptyTitle: 'Sessize aldığın kimse yok',
    mutedEmptyBody: 'Sessize aldığın adlar burada görünür, sesini buradan açarsın.',
    legalSection: 'Yasal',
  },
  // skall tuvali (Haller): no connection, over any screen.
  connection: {
    offlineTitle: 'Bağlantı yok',
    offlineBody: 'Bağlanınca ekran kendiliğinden yenilenir.',
    // The band while it tries again, and when it is back (tuval OrtHepsi 3A, A2).
    retrying: 'Yeniden deneniyor',
    back: 'Bağlandı',
    // An error state or line while offline (audit M15-21): the connection, not "bir şeyler".
    offlineError: 'Bağlantı yok. Bağlanınca tekrar dene.',
    // A page's state with no connection, and any page's that failed (Ortak kurallar C4;
    // AktivitelerBaglantiYok, AktivitelerHata).
    offlinePageBody: 'İnternete bağlanınca bu sayfa kendiliğinden yenilenir.',
    errorTitle: 'Bir sorun oldu',
  },
  errors: {
    bad_request: 'İstek geçersiz.',
    unauthorized: 'Oturumun sona ermiş. Tekrar giriş yap.',
    consent_outdated: 'Metinler güncellendi. Lütfen tekrar onayla.',
    onboarding_required: 'Önce kaydını tamamlaman gerekiyor.',
    profile_required: 'Önce profilini tamamlaman gerekiyor.',
    under_age: `${APP_NAME} 18 yaş ve üzeri içindir.`,
    birth_date_invalid: 'Geçerli bir doğum tarihi gir. Kayıtlı doğum tarihi değiştirilemez.',
    venue_not_found: 'Bu mekan artık listede değil.',
    too_far: 'Bu mekana çok uzaktasın. Mekandayken tekrar dene.',
    location_mocked: 'Konumun sahte bir uygulamadan geliyor. Onu kapatıp tekrar dene.',
    alias_exhausted: 'Şu an bu mekanda masa açılamıyor. Biraz sonra tekrar dene.',
    spot_required: 'Önce nerede olduğunu seç.',
    spot_invalid: 'Bu nokta artık seçilemiyor. Listeden başka bir nokta seç.',
    different_spot: 'Bu masa başka bir noktada. Önce "Bu noktadayım"a dokun.',
    in_room: 'Masan lobideyken, oyundayken ya da bir isteğin beklerken bunu yapamazsın.',
    reroll_limit: 'Bu masada adı değiştirme hakkın bitti.',
    proposal_pending: 'Zaten bekleyen bir öneri var.',
    no_proposal: 'Bu öneri artık geçerli değil.',
    no_active_table: 'Önce mekana giriş yapman gerekiyor.',
    already_in_room: 'Masan zaten lobide ya da oyunda.',
    room_not_available: 'Masa şu an müsait değil.',
    request_pending: 'Yanıt bekleyen bir isteğin var.',
    rate_limited: 'Çok fazla istek gönderdin. Biraz sonra tekrar dene.',
    request_expired: 'Bu isteğin süresi doldu.',
    request_not_found: 'İstek bulunamadı.',
    not_in_room: 'Bu masada değilsin.',
    nothing_to_block: 'Engellemek istediğin kişi masada değil.',
    nothing_to_remove: 'Çıkarmak istediğin kişi masada değil.',
    message_invalid: 'Mesaj 1-200 karakter olmalı.',
    profanity_rejected: 'Mesajın uygun olmayan bir ifade içeriyor.',
    wrong_concept: 'Bu masa başka bir oyun için.',
    two_tables: 'Masana başka bir masa katıldı.',
    not_owner: 'Bunu masanın sahibi yapar.',
    needs_two_tables: 'Bu oyun için ikinci masa gerekiyor.',
    game_in_progress: 'Oyun zaten sürüyor.',
    no_game: 'Şu an oyun yok.',
    not_describer: 'Bu turda anlatan siz değilsiniz.',
    turn_over: 'Tur bitti.',
    turn_not_started: 'Tur henüz başlamadı.',
    not_your_seat: 'Bu sıra masanızın değil.',
    not_player: 'Bu oyunda oynamıyorsun.',
    not_enough_players: 'Bu oyun için yeterli oyuncu yok.',
    too_many_players: 'Bu oyun için oyuncu sayısı fazla.',
    no_objections_left: 'İtiraz hakkınız kalmadı.',
    no_passes_left: 'Pas hakkınız kalmadı.',
    too_soon: 'Biraz bekle.',
    no_cards: 'Kart kalmadı.',
    not_holder: 'Bomba sende değil.',
    not_starter: 'Bu turu başka biri başlatıyor.',
    not_found: 'Bulunamadı.',
    media_unavailable: 'Şu an aranamıyor. Biraz sonra tekrar dene.',
    round_mismatch: 'Sorular yenilendi. Baştan çöz.',
    profile_not_shared: 'Bu profilin paylaşılmasına izin yok.',
    reply_unavailable: 'Yanıtladığın mesaj artık yok.',
    quote_unavailable: 'Alıntıladığın gönderi artık yok.',
    pin_limit: 'En çok 5 sohbet sabitleyebilirsin.',
    thread_archived: 'Arşivdeki sohbet sabitlenemez.',
    edit_expired: `Mesajı yalnızca gönderdikten sonraki ${DM_EDIT_WINDOW_MS / 60_000} dakika içinde düzenleyebilirsin.`,
    edit_limit: `Bir mesaj en çok ${DM_EDIT_MAX} kez düzenlenebilir.`,
    photo_required: 'Profilinle görünmek için önce profil fotoğrafı ekle.',
    identity_mismatch: 'Anonim ya da profilli görünüşün değişti. Mesajını tekrar gönder.',
    client_id_reused: 'Bu mesaj gönderilemedi. Yeniden yaz.',
    identity_switch_used:
      'Anonim ile profilli arasında bu girişte bir kez geçebilirsin; hakkını kullandın.',
    district_required: 'Önce semtini bulalım.',
    gate_closed: 'Geçit şimdilik kapalı. Sonraki soru için bekle.',
    question_expired: 'Günün sorusu değişti. Yeniden dene.',
    no_question: 'Bugün soru yok, Geçit açık.',
    no_session: 'Semt oturumun kapandı.',
    not_due: 'Süren henüz dolmadı.',
    nick_refresh_too_soon: 'Anonim adını 30 günde bir yenileyebilirsin.',
    icon_taken: 'Bu simge mekandaki başka bir masada. Başka bir simge seç.',
    already_in_table: 'Zaten bir masadasın.',
    table_full: 'Masa dolu.',
    forbidden: 'Bunu yapmaya yetkin yok.',
    invite_unavailable: 'Davet artık geçerli değil.',
    wrong_side: 'Bu masaya yalnızca daha önce bulunduğun taraftan katılabilirsin.',
    not_leader: 'Bunu yalnızca masanın lideri yapabilir.',
    already_friends: 'Zaten arkadaşsınız.',
    not_friends: 'Artık arkadaş değilsiniz.',
    not_judge: 'Bu turda hakem diğer masa.',
    // Signum (docs/SPEC_V4.md Adım 4.6.7). The screens and their words come with Aura v87; until
    // then these plain lines only name each refusal.
    not_captain: 'Bunu yalnızca kaptan yapabilir.',
    not_guesser: 'Bunu yalnızca tahminciler yapabilir.',
    not_your_turn: 'Sıra sizde değil.',
    bad_clue: 'İpucu tek kelime olmalı.',
    clue_on_board: 'İpucu panodaki bir kelime olamaz.',
    tile_open: 'Bu karo açık.',
    not_pointed: 'Önce karoyu işaretle.',
    action_id_conflict: 'Bu istek zaten gönderildi.',
    seq_conflict: 'İşaret zaten gönderildi.',
    content_unavailable: 'Bu oyun için kelime yok.',
    pack_locked: 'Bu paket yakında açılacak.',
    no_pack: 'Açılacak paketin yok.',
    not_owned: 'Bu aksesuar sende yok.',
    slot_conflict: 'Aynı yuvaya iki aksesuar takılamaz.',
    questions_exhausted: 'Bu masada yeni bir Kaupholl oyunu için yeterli uygun soru kalmadı.',
    captain_missing: 'İki takımın da kaptanı onaylanmalı.',
    not_in_team: 'Önce bir takım seç.',
    no_offer: 'Kaptanlık önerisi yok.',
    not_candidate: 'Bu kişi kaptan adayı değil.',
    no_candidate: 'Takımda kimse yok.',
    display_name_required: 'Önce profilinde bir ad seç.',
    display_name_invalid: 'Ad 2–24 karakter olmalı ve uygun olmayan ifade içermemeli.',
    bio_invalid: `Tanıtım en fazla ${BIO_MAX} karakter olmalı ve uygun olmayan ifade içermemeli.`,
    contact_not_allowed: 'Telefon, e-posta, kullanıcı adı ya da bağlantı ekleyemezsin.',
    photo_invalid: 'Fotoğraf yüklenemedi. Başka bir fotoğraf dene.',
    method_not_allowed: 'İstek geçersiz.',
    update_required: 'Uygulamanın yeni sürümünü yüklemen gerekiyor.',
    feature_off: 'Bu özellik henüz açık değil.',
    signup_not_allowed: 'Bu numarayla devam edilemiyor.',
    internal: 'Bir şeyler ters gitti. Tekrar dener misin?',
  },
} as const;
