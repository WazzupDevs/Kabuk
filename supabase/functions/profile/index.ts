// Profiles (docs/arsiv/SPEC_V2.md §5). `get` returns a profile only to the owner, friends and current
// room members of a table that joined with its profile; every other case answers exactly like an
// unknown public_id. Photos are re-encoded and stripped of metadata on the phone and checked here
// again before they count (rule 6). A photo's path is random (p/{uuid}.jpg) and carries nothing of the
// account (rule 4); the path photo-upload-url issued is kept as the pending upload, and only that
// one can be committed.
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { assignCapsuleIdentity, refreshCapsuleNick } from '../_shared/capsule.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { handle } from '../_shared/http.ts';
import { reachablePhotoUrl } from '../_shared/photos.ts';
import { profileOwner } from '../_shared/profileOwner.ts';
import {
  clearedColumns,
  currentYear,
  dropUnusedArt,
  ensureArt,
  FAVORITE_COLUMNS,
  KIMYA_PRIVATE_COLUMNS,
  favoriteColumns,
  favoritesOf,
  kimyaFactsOf,
  searchMedia,
} from './media.ts';
import { loadProfanity } from '../_shared/profanity.ts';
import type {
  ChatProfileView,
  ProfileRef,
  ProfileRequest,
  ProfileResponse,
  ProfileView,
} from '../_shared/pure/api/profile.ts';
import { ageOn, istanbulToday, parseIsoDate } from '../_shared/pure/age.ts';
import { earnedBadges } from '../_shared/pure/badges.ts';
import { LOOK_MAX_LENGTH, nickRefreshAt, normalizeLook } from '../_shared/pure/capsule.ts';
import { KANKI_SLOTS, piecesOf, withPieces } from '../_shared/pure/kankiPieces.ts';
import type { Gender } from '../_shared/pure/gender.ts';
import { accessoriesOf, slotConflict, withoutNewRetiredParts } from '../_shared/pure/gifts.ts';
import { AppError } from '../_shared/pure/errors.ts';
import {
  MEDIA_QUERY_MAX,
  MEDIA_QUERY_MIN,
  MEDIA_SEARCH_WINDOW_MAX,
  MEDIA_SEARCH_WINDOW_SECONDS,
} from '../_shared/pure/favorites.ts';
import { inspectJpeg } from '../_shared/pure/jpegMetadata.ts';
import {
  chemistryPercent,
  isQuestionId,
  isTrait,
  KIMYA_ROUND,
  pickRound,
  type Trait,
} from '../_shared/pure/kimyaName.ts';
import {
  checkBio,
  checkDisplayName,
  COVER_MAX_BYTES,
  isCoverPath,
  isPhotoPath,
  newCoverPath,
  newPhotoPath,
  PHOTO_BUCKET,
  PHOTO_MAX_BYTES,
  PHOTO_URL_SECONDS,
  UPLOAD_URL_OPEN_SECONDS,
  UPLOAD_URLS_OPEN_MAX,
} from '../_shared/pure/profile.ts';
import {
  isReservedUsername,
  isRudeUsername,
  USERNAME_CHANGE_DAYS,
  USERNAME_CHECKS_DAILY,
  usernameChangeAt,
  usernameOf,
} from '../_shared/pure/username.ts';

const Body: z.ZodType<ProfileRequest> = z.union([
  z.strictObject({ action: z.literal('get'), publicId: z.uuid() }),
  z.strictObject({ action: z.literal('get'), venueChatMessageId: z.uuid() }),
  z.strictObject({ action: z.literal('get'), districtChatMessageId: z.uuid() }),
  z.strictObject({ action: z.literal('get'), venuePostId: z.uuid() }),
  z.strictObject({ action: z.literal('get'), lobbyRoomId: z.uuid() }),
  z.strictObject({ action: z.literal('get'), districtPersonRef: z.uuid() }),
  z.strictObject({ action: z.literal('get'), dmMessageId: z.uuid() }),
  z.object({
    action: z.literal('update'),
    displayName: z.string().max(200).optional(),
    bio: z.string().max(2000).optional(),
    notifyDm: z.boolean().optional(),
    notifyFriendRequests: z.boolean().optional(),
    notifyInvites: z.boolean().optional(),
    notifyFeed: z.boolean().optional(),
    shareProfile: z.boolean().optional(),
    defaultParticipation: z.enum(['anonymous', 'profile']).optional(),
  }),
  z.strictObject({ action: z.literal('check-username'), username: z.string().max(100) }),
  z.strictObject({
    action: z.literal('set-username'),
    username: z.string().max(100),
    findable: z.boolean(),
  }),
  z.object({ action: z.literal('photo-upload-url') }),
  z.object({ action: z.literal('photo-commit'), path: z.string().max(200) }),
  z.object({ action: z.literal('photo-remove') }),
  z.object({ action: z.literal('cover-upload-url') }),
  z.object({ action: z.literal('cover-commit'), path: z.string().max(200) }),
  z.object({ action: z.literal('cover-remove') }),
  z.object({ action: z.literal('refresh-nick') }),
  // Only the look: no account and no emotion goes with it (K-47, K-52).
  z.strictObject({ action: z.literal('set-look'), look: z.string().max(LOOK_MAX_LENGTH) }),
  // §4.U: the look and the whole worn set in one write (one accessory per slot, six slots).
  z.strictObject({
    action: z.literal('save-look'),
    look: z.string().max(LOOK_MAX_LENGTH),
    pieces: z.array(z.string().max(40)).max(KANKI_SLOTS.length).optional(),
    accessoryIds: z
      .array(
        z
          .string()
          .regex(/^[a-z0-9]+$/)
          .max(64),
      )
      .max(6),
  }),
  // §4.AH: the favourite film and song.
  z.strictObject({
    action: z.literal('media-search'),
    kind: z.enum(['film', 'song']),
    q: z.string().trim().min(MEDIA_QUERY_MIN).max(MEDIA_QUERY_MAX),
  }),
  z.strictObject({
    action: z.literal('set-favorite'),
    kind: z.enum(['film', 'song']),
    id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  }),
  z.strictObject({
    action: z.literal('set-favorite'),
    kind: z.enum(['film', 'song']),
    clear: z.literal(true),
  }),
  // §4.AI.1: the kimya test.
  z.strictObject({ action: z.literal('kimya-questions') }),
  z.strictObject({
    action: z.literal('kimya-answer'),
    answers: z
      .array(
        z.strictObject({
          id: z.string().regex(/^q[0-9]{3,4}$/),
          option: z.number().int().min(0).max(3),
        }),
      )
      .length(KIMYA_ROUND),
  }),
]);

const db = serviceClient();
const photos = () => db.storage.from(PHOTO_BUCKET);

// K-34: a phone, an e-mail, a username or a link in a display name or a bio.
function contactError(): AppError {
  return new AppError('contact_not_allowed', 'Contact details are not allowed.');
}

async function ownProfile(userId: string) {
  const { data, error } = await db
    .from('profiles')
    .select(
      'public_id, display_name, bio, photo_path, photo_pending_path, cover_path, cover_pending_path',
    )
    .eq('id', userId)
    .single();
  if (error) throw dbError('profiles', error);
  return data;
}

// The cover's signed URL; none while it is hidden after reports (its own count, as the photo's:
// two accounts reporting the same cover, cover_hidden_at).
// Keeps the new path as the account's pending upload and as an open upload (B2: an earlier URL can
// still put a file at its path for two hours), before any URL for it exists. Returns what to remove
// once the new URL is out: the earlier pending upload and the paths whose URL has expired and that
// the profile no longer names (profile_upload_issue).
async function issueUpload(
  userId: string,
  kind: 'photo' | 'cover',
  path: string,
): Promise<{ previous: string | null; expired: string[] }> {
  const { data, error } = await db.rpc('profile_upload_issue', {
    target_user_id: userId,
    upload_kind: kind,
    new_path: path,
    url_seconds: UPLOAD_URL_OPEN_SECONDS,
    max_open: UPLOAD_URLS_OPEN_MAX,
  });
  if (error) throw dbError('profile_upload_issue', error);
  const row = data[0];
  if (!row || row.limited) throw new AppError('rate_limited', 'Too many uploads.');
  return { previous: row.previous_path, expired: row.expired_paths ?? [] };
}

// Removes the files issueUpload named; an expired path leaves upload_paths only once its file is
// gone (a failed removal keeps it for account deletion).
async function removeIssued(
  userId: string,
  path: string,
  issued: { previous: string | null; expired: string[] },
): Promise<void> {
  const gone = [...new Set([issued.previous, ...issued.expired])].filter(
    (p): p is string => !!p && p !== path,
  );
  if (gone.length === 0) return;
  const removed = await photos().remove(gone);
  if (removed.error) throw new Error(`storage remove failed (${removed.error.message})`);
  if (issued.expired.length === 0) return;
  const forgot = await db.rpc('profile_upload_forget', {
    target_user_id: userId,
    gone_paths: issued.expired,
  });
  if (forgot.error) throw dbError('profile_upload_forget', forgot.error);
}

async function coverUrlOf(path: string | null, hidden: boolean): Promise<string | null> {
  if (!path || hidden) return null;
  const signed = await photos().createSignedUrl(path, PHOTO_URL_SECONDS);
  if (signed.error) throw new Error(`storage sign failed (${signed.error.message})`);
  return reachablePhotoUrl(signed.data.signedUrl);
}

function requireName(displayName: string | null): void {
  if (!displayName) throw new AppError('display_name_required', 'Choose a display name first.');
}

async function ageAndBadges(userId: string) {
  const [stats, birth] = await Promise.all([
    db.rpc('user_stats', { target_user_id: userId }),
    db.from('profiles').select('birth_date').eq('id', userId).single(),
  ]);
  if (stats.error) throw dbError('user_stats', stats.error);
  if (birth.error) throw dbError('profiles', birth.error);
  const counts = stats.data[0];
  const born = birth.data.birth_date ? parseIsoDate(birth.data.birth_date) : null;
  return {
    age: born ? ageOn(born, istanbulToday(new Date())) : null,
    badges: earnedBadges({
      games: counts?.games ?? 0,
      voiceTabuWins: counts?.voice_tabu_wins ?? 0,
      distinctTables: counts?.distinct_tables ?? 0,
    }),
  };
}

// The profile behind a profiled message, a feed post, a row of Odadakiler or a profile card in a DM
// (docs/SPEC_V3.md §7.5, docs/SPEC_V4.md §4.V, §4.Y, §4.AM): the profile without its public_id and
// without the table's alias; not_found for everything the viewer may not open, all alike. Across a
// block a row of Odadakiler gives only what it already shows (the list is not filtered by a block
// and a not_found would tell of it).
async function getChatProfile(viewer: string, ref: ProfileRef): Promise<ChatProfileView> {
  const owner = await profileOwner(db, viewer, ref);
  if (!owner) throw new AppError('not_found', 'Profile not found.');
  return await chatProfileOf(viewer, owner.id, owner.limited);
}

// The score, how many friends and whether it may be shared (§4.AL, §4.AM).
async function countsOf(userId: string) {
  const { data, error } = await db.rpc('profile_counts', { target_user_id: userId });
  if (error) throw dbError('profile_counts', error);
  const row = data[0];
  return {
    score: row?.score ?? 0,
    friendCount: row?.friends ?? 0,
    shareable: row?.shareable ?? false,
  };
}

async function chatProfileOf(viewer: string, ownerId: string, limited = false) {
  const owner = { data: ownerId };
  const [a, b] = viewer < owner.data ? [viewer, owner.data] : [owner.data, viewer];
  const [{ data, error }, friendship] = await Promise.all([
    db
      .from('profiles')
      .select(
        `public_id, display_name, bio, photo_path, photo_hidden_at, cover_path, cover_hidden_at, ${FAVORITE_COLUMNS}, ${KIMYA_PRIVATE_COLUMNS}`,
      )
      .eq('id', owner.data)
      .single(),
    db.from('friendships').select('user_a').eq('user_a', a).eq('user_b', b).maybeSingle(),
  ]);
  if (error) throw dbError('profiles', error);
  if (friendship.error) throw dbError('friendships', friendship.error);
  let photoUrl: string | null = null;
  if (data.photo_path && !data.photo_hidden_at) {
    const signed = await photos().createSignedUrl(data.photo_path, PHOTO_URL_SECONDS);
    if (signed.error) throw new Error(`storage sign failed (${signed.error.message})`);
    photoUrl = reachablePhotoUrl(signed.data.signedUrl);
  }
  const [more, counts] = await Promise.all([ageAndBadges(owner.data), countsOf(owner.data)]);
  if (limited) {
    return {
      displayName: data.display_name,
      bio: null,
      photoUrl,
      coverUrl: null,
      age: more.age,
      badges: [],
      // The same keys as the full view: a missing key would tell of the block.
      favorites: { film: null, song: null, kimya: null },
      score: 0,
      friendCount: 0,
      shareable: false,
    };
  }
  return {
    displayName: data.display_name,
    bio: data.bio,
    photoUrl,
    coverUrl: await coverUrlOf(data.cover_path, !!data.cover_hidden_at),
    ...more,
    ...counts,
    favorites: await favoritesOf(db, data),
    // A friend's profile kimliği goes to the friend (rule 4): the screen offers the DM, not a
    // request (the owner's report, 29 Ekim).
    ...(friendship.data ? { friendPublicId: data.public_id } : {}),
    ...(friendship.data ? await chemistryWith(viewer, kimyaFactsOf(data)) : {}),
  };
}

// §4.AI.1: the chemistry of the viewer's kimya and a friend's (both need one); only on a friend's
// profile, so the caller has checked the friendship.
async function chemistryWith(viewer: string, friendFacts: ReturnType<typeof kimyaFactsOf>) {
  if (!friendFacts) return {};
  const { data, error } = await db
    .from('profiles')
    .select(`${FAVORITE_COLUMNS}, ${KIMYA_PRIVATE_COLUMNS}`)
    .eq('id', viewer)
    .single();
  if (error) throw dbError('profiles', error);
  const mine = kimyaFactsOf(data);
  return mine ? { chemistry: chemistryPercent(mine, friendFacts, currentYear()) } : {};
}

// §4.AH: searches and picks together, per account.
async function mediaRateHit(userId: string): Promise<void> {
  const hit = await db.rpc('media_search_rate_hit', {
    target_user_id: userId,
    window_seconds: MEDIA_SEARCH_WINDOW_SECONDS,
    window_max: MEDIA_SEARCH_WINDOW_MAX,
  });
  if (hit.error?.code === 'P0001' && hit.error.message === 'rate_limited') {
    throw new AppError('rate_limited', 'Too many searches.');
  }
  if (hit.error) throw dbError('media_search_rate_hit', hit.error);
}

// §4.AN: the name for its owner and the owner's friends; the switch and the wait only for the owner.
async function usernameFields(userId: string, own: boolean) {
  const { data, error } = await db.rpc('username_of', { target_user_id: userId });
  if (error) throw dbError('username_of', error);
  const row = data[0];
  const username = row?.name ?? null;
  if (!own) return { username };
  return {
    username,
    usernameFindable: row?.findable ?? true,
    usernameChangeAt: usernameChangeAt(row?.changed_at ?? null, new Date()),
  };
}

// A reserved or rude name is told apart from a taken one nowhere.
async function refusedUsername(name: string): Promise<boolean> {
  return isReservedUsername(name) || isRudeUsername(name, await loadProfanity(db));
}

async function getProfile(viewer: string, publicId: string): Promise<ProfileView> {
  const { data, error } = await db.rpc('profile_view', {
    viewer,
    target_public_id: publicId,
  });
  if (error) throw dbError('profile_view', error);
  const row = data[0];
  // Unknown, blocked, or not allowed: the same answer on the same path.
  if (!row) throw new AppError('not_found', 'Profile not found.');
  // The own profile shows the nick: an account left without one gets it here (_shared/capsule.ts).
  if (row.is_self) await assignCapsuleIdentity(db, row.user_id);

  const [stats, tally, birth] = await Promise.all([
    db.rpc('user_stats', { target_user_id: row.user_id }),
    countsOf(row.user_id),
    db
      .from('profiles')
      .select(
        `birth_date, gender, capsule_nick, capsule_look, capsule_nick_changed_at, cover_path, cover_hidden_at, kimya_traits, ${FAVORITE_COLUMNS}`,
      )
      .eq('id', row.user_id)
      .single(),
  ]);
  if (stats.error) throw dbError('user_stats', stats.error);
  if (birth.error) throw dbError('profiles', birth.error);
  const counts = stats.data[0];
  const born = birth.data.birth_date ? parseIsoDate(birth.data.birth_date) : null;
  const age = born ? ageOn(born, istanbulToday(new Date())) : null;
  // A friend sees the two kimyas' chemistry (§4.AI.1); a table's people and the rest do not.
  let chemistry = {};
  let isFriend = false;
  if (!row.is_self) {
    const [a, b] = viewer < row.user_id ? [viewer, row.user_id] : [row.user_id, viewer];
    const friendship = await db
      .from('friendships')
      .select('user_a')
      .eq('user_a', a)
      .eq('user_b', b)
      .maybeSingle();
    if (friendship.error) throw dbError('friendships', friendship.error);
    isFriend = !!friendship.data;
    if (isFriend) chemistry = await chemistryWith(viewer, kimyaFactsOf(birth.data));
  }

  let photoUrl: string | null = null;
  if (row.photo_path && !row.photo_hidden) {
    const signed = await photos().createSignedUrl(row.photo_path, PHOTO_URL_SECONDS);
    if (signed.error) throw new Error(`storage sign failed (${signed.error.message})`);
    photoUrl = reachablePhotoUrl(signed.data.signedUrl);
  }
  return {
    publicId: row.public_id,
    displayName: row.display_name,
    bio: row.bio,
    photoUrl,
    coverUrl: await coverUrlOf(birth.data.cover_path, !!birth.data.cover_hidden_at),
    favorites: await favoritesOf(db, birth.data),
    badges: earnedBadges({
      games: counts?.games ?? 0,
      voiceTabuWins: counts?.voice_tabu_wins ?? 0,
      distinctTables: counts?.distinct_tables ?? 0,
    }),
    age,
    ...tally,
    ...chemistry,
    ...(row.is_self || isFriend ? await usernameFields(row.user_id, row.is_self) : {}),
    // The owner sees their own birth date (Ayarlar → Hesap) and gender; nobody else does (rules 11
    // and 12). The capsule and the nick too: never on another's profile, a friend's included (K-49).
    ...(row.is_self
      ? {
          photoHidden: row.photo_hidden,
          birthDate: birth.data.birth_date,
          gender: birth.data.gender as Gender | null,
          capsuleNick: birth.data.capsule_nick,
          capsuleLook: birth.data.capsule_look,
          nickRefreshAt: nickRefreshAt(birth.data.capsule_nick_changed_at, new Date()),
        }
      : {}),
  };
}

Deno.serve(
  handle(async (req, raw): Promise<ProfileResponse> => {
    const body = Body.parse(raw);
    const user = await requireUser(req, db);

    switch (body.action) {
      case 'get':
        return 'publicId' in body
          ? await getProfile(user.id, body.publicId)
          : await getChatProfile(user.id, body);

      // K-9: once in 30 days; the look stays, only the nick changes.
      case 'refresh-nick': {
        const refreshed = await refreshCapsuleNick(db, user.id);
        return {
          capsuleNick: refreshed.nick,
          nickRefreshAt: nickRefreshAt(refreshed.changedAt, new Date()),
        };
      }

      // K-47: the caller's own look, as the catalog knows it (unknown parts dropped). Written now;
      // what was written before keeps its look (K-10).
      // The worn pack accessory stays (§4.U: the database keeps its "x:" token), so do the 3D pieces, and a capsule part
      // that became a pack accessory is kept only by a look that already wears it.
      case 'set-look': {
        const requested = normalizeLook(body.look);
        for (let attempt = 0; attempt < 3; attempt++) {
          const current = await db
            .from('profiles')
            .select('capsule_look')
            .eq('id', user.id)
            .maybeSingle();
          if (current.error) throw dbError('profiles', current.error);
          if (!current.data)
            throw new AppError('onboarding_required', 'Complete onboarding first.');
          const { data, error } = await db.rpc('profile_set_look', {
            target_user_id: user.id,
            new_look: withPieces(
              withoutNewRetiredParts(requested, current.data.capsule_look),
              piecesOf(current.data.capsule_look),
            ),
            read_look: current.data.capsule_look ?? '',
          });
          if (error) throw dbError('profile_set_look', error);
          if (data !== null) return { capsuleLook: data };
        }
        throw new Error('profile_set_look: the look kept changing');
      }

      // §4.U: Kaydet in one write, the look as set-look writes it and the worn set as gifts/wear
      // checks it (owned, no two in one slot). On an error nothing is written, the look included.
      case 'save-look': {
        if (slotConflict(body.accessoryIds)) {
          throw new AppError('slot_conflict', 'Two accessories in one slot.');
        }
        const requested = normalizeLook(body.look);
        for (let attempt = 0; attempt < 3; attempt++) {
          const current = await db
            .from('profiles')
            .select('capsule_look')
            .eq('id', user.id)
            .maybeSingle();
          if (current.error) throw dbError('profiles', current.error);
          if (!current.data)
            throw new AppError('onboarding_required', 'Complete onboarding first.');
          const { data, error } = await db.rpc('profile_save_look', {
            target_user_id: user.id,
            new_look: withPieces(
              withoutNewRetiredParts(requested, current.data.capsule_look),
              body.pieces ?? piecesOf(current.data.capsule_look),
            ),
            read_look: current.data.capsule_look ?? '',
            target_accessory_ids: body.accessoryIds,
          });
          if (error?.code === 'P0001' && error.message === 'not_owned') {
            throw new AppError('not_owned', 'Not an accessory of yours.');
          }
          if (error?.code === 'P0001' && error.message === 'slot_conflict') {
            throw new AppError('slot_conflict', 'Two accessories in one slot.');
          }
          if (error) throw dbError('profile_save_look', error);
          if (data !== null) return { capsuleLook: data, worn: accessoriesOf(data) };
        }
        throw new Error('profile_save_look: the look kept changing');
      }

      // §4.AH: TMDB and Apple are reached from here only; the search text goes to no log or event.
      case 'media-search': {
        await mediaRateHit(user.id);
        return { hits: await searchMedia(body.kind, body.q) };
      }

      case 'set-favorite': {
        // Each pick fetches from a catalogue and may keep a picture: on the search's limit.
        await mediaRateHit(user.id);
        const me = await ownProfile(user.id);
        requireName(me.display_name);
        const columns =
          'clear' in body
            ? clearedColumns(body.kind)
            : await favoriteColumns(db, body.kind, body.id, true);
        const artColumn = body.kind === 'film' ? 'fav_film_poster_path' : 'fav_song_art_path';
        const old = await db.from('profiles').select(artColumn).eq('id', user.id).single();
        if (old.error) throw dbError('profiles', old.error);
        const { error } = await db.from('profiles').update(columns).eq('id', user.id);
        if (error) throw dbError('profiles', error);
        const oldPath = (old.data as Record<string, string | null>)[artColumn] ?? null;
        const newPath = columns[artColumn] ?? null;
        if (oldPath !== newPath) await dropUnusedArt(db, oldPath);
        await ensureArt(db, newPath);
        return { ok: true };
      }

      // §4.AI.1: a new round of three; the pool's sides stay here.
      case 'kimya-questions': {
        await mediaRateHit(user.id);
        const [pool, me] = await Promise.all([
          db.from('kimya_questions').select('id').eq('is_active', true),
          db.from('profiles').select('kimya_round').eq('id', user.id).single(),
        ]);
        if (pool.error) throw dbError('kimya_questions', pool.error);
        if (me.error) throw dbError('profiles', me.error);
        const ids = pickRound(
          pool.data.map((q) => q.id),
          me.data.kimya_round ?? [],
          Math.random,
        );
        if (ids.length < KIMYA_ROUND) throw new Error('kimya_questions: the pool is too small');
        const picked = await db.from('kimya_questions').select('id, body, options').in('id', ids);
        if (picked.error) throw dbError('kimya_questions', picked.error);
        const kept = await db
          .from('profiles')
          .update({ kimya_round: ids, kimya_round_open: true })
          .eq('id', user.id);
        if (kept.error) throw dbError('profiles', kept.error);
        const byId = new Map(picked.data.map((q) => [q.id, q]));
        return {
          questions: ids.flatMap((id) => {
            const q = byId.get(id);
            return q ? [{ id: q.id, text: q.body, options: q.options }] : [];
          }),
        };
      }

      // §4.AI.1: only the round last given is answered, each question once; only the sides are
      // kept, the answers go nowhere.
      case 'kimya-answer': {
        await mediaRateHit(user.id);
        const me = await db
          .from('profiles')
          .select('kimya_round, kimya_round_open')
          .eq('id', user.id)
          .single();
        if (me.error) throw dbError('profiles', me.error);
        // A round is answered once; the next answer needs a new round.
        const round = me.data.kimya_round_open ? (me.data.kimya_round ?? []) : [];
        const ids = body.answers.map((a) => a.id);
        if (
          new Set(ids).size !== KIMYA_ROUND ||
          ids.some((id) => !isQuestionId(id) || !round.includes(id))
        ) {
          throw new AppError('round_mismatch', 'Not the round you were given.');
        }
        const asked = await db.from('kimya_questions').select('id, traits').in('id', ids);
        if (asked.error) throw dbError('kimya_questions', asked.error);
        const sides = new Map(asked.data.map((q) => [q.id, q.traits]));
        const traits: Trait[] = body.answers.map((a) => {
          const side = sides.get(a.id)?.[a.option];
          if (!isTrait(side)) throw new AppError('round_mismatch', 'Not the round you were given.');
          return side;
        });
        const { error } = await db
          .from('profiles')
          .update({ kimya_traits: traits, kimya_round_open: false })
          .eq('id', user.id)
          .eq('kimya_round_open', true);
        if (error) throw dbError('profiles', error);
        return { ok: true };
      }

      case 'update': {
        const me = await ownProfile(user.id);
        const terms = await loadProfanity(db);
        const changes: {
          display_name?: string;
          bio?: string | null;
          notify_dm?: boolean;
          notify_friend_requests?: boolean;
          notify_invites?: boolean;
          notify_feed?: boolean;
          share_profile?: boolean;
          default_participation?: 'anonymous' | 'profile';
        } = {};
        let name = me.display_name;

        if (body.displayName !== undefined) {
          const checked = checkDisplayName(body.displayName, terms);
          if (!checked.ok && checked.reason === 'contact') throw contactError();
          if (!checked.ok || checked.value === null) {
            throw new AppError('display_name_invalid', 'Invalid display name.');
          }
          changes.display_name = checked.value;
          name = checked.value;
        }
        // An unchanged bio is not checked again: one from before the 80 limit stays until it is
        // edited (K-34).
        if (body.bio !== undefined && body.bio.trim() !== (me.bio ?? '')) {
          const checked = checkBio(body.bio, terms);
          if (!checked.ok && checked.reason === 'contact') throw contactError();
          if (!checked.ok) throw new AppError('bio_invalid', 'Invalid bio.');
          if (checked.value !== null) requireName(name);
          changes.bio = checked.value;
        }
        if (body.notifyDm !== undefined) changes.notify_dm = body.notifyDm;
        if (body.notifyFriendRequests !== undefined) {
          changes.notify_friend_requests = body.notifyFriendRequests;
        }
        if (body.notifyInvites !== undefined) changes.notify_invites = body.notifyInvites;
        if (body.notifyFeed !== undefined) changes.notify_feed = body.notifyFeed;
        if (body.shareProfile !== undefined) changes.share_profile = body.shareProfile;
        // Ayarlar → "Oyunlara katılım": the identity each check-in starts with (start_table_session;
        // a profiled start needs a visible photo there). Rule 12 still decides the table seat.
        if (body.defaultParticipation !== undefined) {
          changes.default_participation = body.defaultParticipation;
        }

        if (Object.keys(changes).length === 0) return { ok: true };
        const { error } = await db.from('profiles').update(changes).eq('id', user.id);
        if (error) throw dbError('profiles', error);
        return { ok: true };
      }

      case 'check-username': {
        const name = usernameOf(body.username);
        if (!name) throw new AppError('username_invalid', 'Not a username.');
        const { data, error } = await db.rpc('username_check', {
          target_user_id: user.id,
          target_name: name,
          daily_max: USERNAME_CHECKS_DAILY,
        });
        if (error) throw dbError('username_check', error);
        if (data === 'rate_limited') throw new AppError('rate_limited', 'Too many checks.');
        return { free: data === 'free' && !(await refusedUsername(name)) };
      }

      case 'set-username': {
        requireName((await ownProfile(user.id)).display_name);
        const name = usernameOf(body.username);
        if (!name) throw new AppError('username_invalid', 'Not a username.');
        const { data, error } = await db.rpc('username_set', {
          target_user_id: user.id,
          new_name: name,
          new_findable: body.findable,
          refused: await refusedUsername(name),
          change_days: USERNAME_CHANGE_DAYS,
          daily_max: USERNAME_CHECKS_DAILY,
        });
        if (error) throw dbError('username_set', error);
        if (data === 'rate_limited') throw new AppError('rate_limited', 'Too many checks.');
        if (data === 'taken') throw new AppError('username_taken', 'Name taken.');
        if (data === 'too_soon') throw new AppError('username_too_soon', 'Changed recently.');
        return { ok: true };
      }

      case 'photo-upload-url': {
        const me = await ownProfile(user.id);
        requireName(me.display_name);
        const path = newPhotoPath(crypto.randomUUID());
        const issued = await issueUpload(user.id, 'photo', path);
        const { data, error } = await photos().createSignedUploadUrl(path);
        if (error) throw new Error(`storage upload url failed (${error.message})`);
        await removeIssued(user.id, path, issued);
        return { path, token: data.token };
      }

      case 'photo-commit': {
        const me = await ownProfile(user.id);
        requireName(me.display_name);
        // Only the path issued to this account (its pending upload). Re-committing the current path
        // would clear a hide after reports; only a new photo does.
        if (
          !isPhotoPath(body.path) ||
          body.path !== me.photo_pending_path ||
          body.path === me.photo_path
        ) {
          throw new AppError('photo_invalid', 'Not a new photo of yours.');
        }
        const file = await photos().download(body.path);
        if (file.error) throw new AppError('photo_invalid', 'Photo not uploaded.');
        const bytes = new Uint8Array(await file.data.arrayBuffer());
        if (bytes.length > PHOTO_MAX_BYTES || !inspectJpeg(bytes).ok) {
          await photos().remove([body.path]);
          const cleared = await db
            .from('profiles')
            .update({ photo_pending_path: null })
            .eq('id', user.id)
            .eq('photo_pending_path', body.path);
          if (cleared.error) throw dbError('profiles', cleared.error);
          throw new AppError('photo_invalid', 'Only JPEG without metadata is accepted.');
        }
        const { error } = await db
          .from('profiles')
          .update({ photo_path: body.path, photo_hidden_at: null, photo_pending_path: null })
          .eq('id', user.id);
        if (error) throw dbError('profiles', error);
        if (me.photo_path && me.photo_path !== body.path) await photos().remove([me.photo_path]);
        return { ok: true };
      }

      case 'cover-upload-url': {
        const me = await ownProfile(user.id);
        requireName(me.display_name);
        const path = newCoverPath(crypto.randomUUID());
        const issued = await issueUpload(user.id, 'cover', path);
        const { data, error } = await photos().createSignedUploadUrl(path);
        if (error) throw new Error(`storage upload url failed (${error.message})`);
        await removeIssued(user.id, path, issued);
        return { path, token: data.token };
      }

      case 'cover-commit': {
        const me = await ownProfile(user.id);
        requireName(me.display_name);
        if (
          !isCoverPath(body.path) ||
          body.path !== me.cover_pending_path ||
          body.path === me.cover_path
        ) {
          throw new AppError('photo_invalid', 'Not a new cover of yours.');
        }
        const file = await photos().download(body.path);
        if (file.error) throw new AppError('photo_invalid', 'Cover not uploaded.');
        const bytes = new Uint8Array(await file.data.arrayBuffer());
        if (bytes.length > COVER_MAX_BYTES || !inspectJpeg(bytes).ok) {
          await photos().remove([body.path]);
          const cleared = await db
            .from('profiles')
            .update({ cover_pending_path: null })
            .eq('id', user.id)
            .eq('cover_pending_path', body.path);
          if (cleared.error) throw dbError('profiles', cleared.error);
          throw new AppError('photo_invalid', 'Only JPEG without metadata is accepted.');
        }
        const { error } = await db
          .from('profiles')
          .update({ cover_path: body.path, cover_hidden_at: null, cover_pending_path: null })
          .eq('id', user.id);
        if (error) throw dbError('profiles', error);
        if (me.cover_path && me.cover_path !== body.path) await photos().remove([me.cover_path]);
        return { ok: true };
      }

      case 'cover-remove': {
        const me = await ownProfile(user.id);
        const files = [me.cover_path, me.cover_pending_path].filter((p): p is string => !!p);
        if (files.length > 0) await photos().remove(files);
        const { error } = await db
          .from('profiles')
          .update({ cover_path: null, cover_hidden_at: null, cover_pending_path: null })
          .eq('id', user.id);
        if (error) throw dbError('profiles', error);
        return { ok: true };
      }

      case 'photo-remove': {
        const me = await ownProfile(user.id);
        const files = [me.photo_path, me.photo_pending_path].filter((p): p is string => !!p);
        if (files.length > 0) await photos().remove(files);
        const { error } = await db
          .from('profiles')
          .update({ photo_path: null, photo_hidden_at: null, photo_pending_path: null })
          .eq('id', user.id);
        if (error) throw dbError('profiles', error);
        return { ok: true };
      }
    }
  }),
);
