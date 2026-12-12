import type { VenuePost, VenuePostQuote, VenuePostReaction } from '@shared/venueFeed.ts';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { Av, T, Tag, useKit } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { Menu, type MenuAnchor, MenuItem, measureMenuAnchor, Tap } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { useTheme } from '@/theme/ThemeProvider';
import { VENUE_FEED_COLORS, VENUE_FEED_LOOK } from '@/theme/venueFeed';

import { FeedFace, FeedLine } from '@/components/FeedArt';
import { feedAge } from './feedLogic';

// The feed's time in words, without "önce" (ifade tuvali, Akış · sıkı üst, 2 Aralık: "22 saat").
export function midAge(createdAt: string, now: number): string {
  const age = feedAge(createdAt, now);
  switch (age.unit) {
    case 'now':
      return tr.venueFeed.ageNow;
    case 'minutes':
      return tr.venueFeed.ageMinutesMid(age.n);
    case 'hours':
      return tr.venueFeed.ageHoursMid(age.n);
    case 'days':
      return tr.venueFeed.ageDaysMid(age.n);
  }
}

// The time in words (the replies' page, ifade tuvali AkisYanit: "20 saat önce").
export function longAge(createdAt: string, now: number): string {
  const age = feedAge(createdAt, now);
  switch (age.unit) {
    case 'now':
      return tr.venueFeed.ageNowLong;
    case 'minutes':
      return tr.venueFeed.ageMinutesLong(age.n);
    case 'hours':
      return tr.venueFeed.ageHoursLong(age.n);
    case 'days':
      return tr.venueFeed.ageDaysLong(age.n);
  }
}

// One post of the feed (yeni arayüz tuvali, MekanAkis `.po`; ifade tuvali C1 · D1, alıntı, 6A): the
// author's face (the profile photo, or the name's first letter), the name and the age on one row
// with the ⋮ at the right, the words, the quoted post's card (no reply under it in the feed: the
// owner's call, 2 Aralık; a reply and a quote looked alike), then one row:
// the reader's reaction by name ("Beğen", or the face and name given; a long press opens the seven
// faces), the reply and the quote with their counts, and at the right the three most given faces
// with the total. A post opens its replies; a reply (`reply`) has no replies and no quote. The face and the name open the author's profile (`onProfile`, §4.Y; not on one's own post):
// the feed carries no profile id (rule 4).
export function PostRow({
  post,
  now,
  first,
  reply,
  onOpen,
  onReply,
  onOpenQuote,
  onProfile,
  onReact,
  onHold,
  onQuote,
  onDelete,
  onReport,
  onMute,
  onBlock,
  onModerate,
  likeDisabled,
  thread,
  lineBelow,
  place,
  onAnswer,
  still,
}: {
  post: VenuePost;
  now: number;
  first: boolean;
  // A reply in a post's replies.
  reply?: boolean;
  onOpen?: (post: VenuePost) => void;
  // The reply button where the post is already open (its replies' page): the page to reply.
  onReply?: (post: VenuePost) => void;
  // The quoted post, opened from its card (its id and its time).
  onOpenQuote?: (postId: string, at: string) => void;
  // The author's profile, through the post (not one's own).
  onProfile?: (post: VenuePost) => void;
  // A short press: "Beğen", or the reader's own one taken back.
  onReact: (post: VenuePost, kind: VenuePostReaction | null) => void;
  // A long press: the seven faces over the button.
  onHold: (post: VenuePost, view: View | null) => void;
  onQuote?: (post: VenuePost) => void;
  onDelete: (post: VenuePost) => void;
  onReport: (post: VenuePost) => void;
  onMute: (post: VenuePost) => void;
  // C+ (docs/decisions/engelleme.md): the author's profiled identity, asked first.
  onBlock?: (post: VenuePost) => void;
  // A moderator's "Kaldır" (docs/SPEC_V4.md §4.AF); only on a moderator's phone.
  onModerate?: (post: VenuePost) => void;
  likeDisabled?: boolean;
  // A post's replies' page (ifade tuvali, AkisYanit): `lead`, the post on top (its face 48, the name
  // over the time and `place`, larger words under them); `reply`, one of its replies (its face 32,
  // no hairline, `lineBelow` joins it to the next one). On both "sen" by one's own name, the time
  // in words, and at the right the reactions only when someone else gave one.
  thread?: 'lead' | 'reply';
  lineBelow?: boolean;
  place?: string;
  // A reply's "Yanıtla" (ifade tuvali, Akış · Yanıta yanıt): the field at the page's foot answers
  // this reply. Over the words of a reply that answers another, which one (or that it is gone).
  onAnswer?: (post: VenuePost) => void;
  // The own profile's Gönderiler (the owner's call, 6 Aralık): the row as the feed draws it, its
  // reaction, reply and quote only shown, never pressed; `place` the venue beside the time.
  still?: boolean;
}) {
  const { c, scheme, tags } = useKit();
  const { colors } = useTheme();
  const L = VENUE_FEED_LOOK;
  const name = post.displayName ?? tr.venueFeed.someone;
  const moreRef = useRef<View>(null);
  const likeRef = useRef<View>(null);
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);
  const [menu, setMenu] = useState(false);
  const openMenu = () =>
    measureMenuAnchor(moreRef.current, (at) => {
      setAnchor(at);
      setMenu(true);
    });
  const openProfile = !!onProfile && !post.fromMe;
  const R = L.thread;
  const lead = thread === 'lead';
  const age = thread ? longAge(post.createdAt, now) : midAge(post.createdAt, now);
  const faceSize = lead ? 'row' : thread === 'reply' ? 'sm' : 'list';
  const words = (
    <T
      v={lead ? 'postLead' : 'body'}
      ink
      style={{
        marginTop: lead
          ? R.lead.textTop
          : thread === 'reply' && post.answer
            ? L.thread.answer.textTop
            : L.head.textTop,
      }}
    >
      {post.body}
    </T>
  );
  const face = openProfile ? (
    <Tap
      testID="venue-feed-face"
      accessibilityLabel={tr.venueFeed.openProfile(name)}
      onPress={() => onProfile?.(post)}
    >
      <Av name={name} photoUrl={post.photoUrl} size={faceSize} />
    </Tap>
  ) : (
    <Av name={name} photoUrl={post.photoUrl} size={faceSize} />
  );
  const nameText = (
    <T v={lead ? 'postLeadName' : 'body'} ink strong={!lead}>
      {name}
    </T>
  );
  const nameEl = openProfile ? (
    <Tap
      testID="venue-feed-name"
      sink={false}
      accessibilityLabel={tr.venueFeed.openProfile(name)}
      onPress={() => onProfile?.(post)}
    >
      {nameText}
    </Tap>
  ) : (
    nameText
  );
  const mine = post.fromMe ? <Tag label={tr.venueFeed.mine} tone="green" height={R.tag} /> : null;
  const more = (
    <View ref={moreRef} collapsable={false}>
      <Tap
        testID="venue-feed-more"
        accessibilityLabel={tr.venueFeed.postOptions}
        onPress={openMenu}
        hitSlop={L.head.more / 2}
        style={{
          width: L.head.more,
          height: L.head.more,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CapIcon name="more" color={c.muted} size={L.head.moreIcon} />
      </Tap>
    </View>
  );
  const A = R.answer;
  const answerStrip =
    thread === 'reply' && post.answer ? (
      <View
        testID="venue-feed-answer"
        style={{
          marginTop: A.top,
          flexDirection: 'row',
          alignItems: 'center',
          gap: A.gap,
          paddingVertical: A.padY,
          paddingHorizontal: A.padX,
          borderRadius: A.radius,
          borderLeftWidth: A.bar,
          borderLeftColor: colors.violet,
          backgroundColor: VENUE_FEED_COLORS[scheme].answerBg,
        }}
      >
        {post.answer.gone ? (
          <T v="fine">{tr.venueFeed.answerGone}</T>
        ) : (
          <>
            <T v="fine" strong color={colors.violet}>
              {post.answer.displayName ?? tr.venueFeed.someone}
            </T>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="fine" lines={1}>
                {post.answer.body}
              </T>
            </View>
          </>
        )}
      </View>
    ) : null;
  const body = (
    <>
      {answerStrip}
      {onOpen ? (
        <Tap
          testID="venue-feed-open"
          sink={false}
          accessibilityLabel={`${name}: ${post.body}`}
          onPress={() => onOpen(post)}
        >
          {words}
        </Tap>
      ) : (
        words
      )}
      {reply || !post.quote ? null : (
        <QuoteCard quote={post.quote} now={now} scheme={scheme} onOpenQuote={onOpenQuote} />
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: L.actions.gap,
          marginTop: lead
            ? R.lead.actionsTop
            : thread
              ? R.reply.actionsTop
              : post.quote
                ? L.actions.afterQuote
                : L.actions.top,
        }}
      >
        <View ref={likeRef} collapsable={false}>
          <ReactButton
            reaction={post.reaction}
            disabled={likeDisabled || still}
            ink={post.reaction ? tags.pink.fg : c.muted}
            onPress={() => onReact(post, post.reaction ? null : 'like')}
            onLongPress={() => onHold(post, likeRef.current)}
          />
        </View>
        {onAnswer ? (
          <Tap
            testID="venue-feed-answer-button"
            accessibilityLabel={tr.venueFeed.answerTo(name)}
            hitSlop={L.actions.gap / 2}
            onPress={() => onAnswer(post)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: L.actions.iconGap,
              height: L.actions.height,
            }}
          >
            <FeedLine name="answer" color={c.muted} size={L.actions.icon} />
            <T v="fine" strong color={c.muted}>
              {tr.venueFeed.answer}
            </T>
          </Tap>
        ) : null}
        {reply || !(still || onReply || onOpen) ? null : (
          <CountButton
            testID="venue-feed-reply"
            label={tr.venueFeed.replyCount(post.replies)}
            icon="reply"
            ink={c.muted}
            count={post.replies}
            disabled={still}
            onPress={() => (onReply ?? onOpen)?.(post)}
          />
        )}
        {reply || !(still || onQuote) ? null : (
          <CountButton
            testID="venue-feed-quote"
            label={tr.venueFeed.quoteCount(post.quotes)}
            icon="quote"
            ink={c.muted}
            count={post.quotes}
            disabled={still}
            onPress={() => onQuote?.(post)}
          />
        )}
        {post.likes > (post.reaction ? 1 : 0) ? (
          <View
            accessible
            accessibilityLabel={tr.venueFeed.reactionCount(post.likes)}
            style={{
              marginLeft: 'auto',
              flexDirection: 'row',
              alignItems: 'center',
              gap: L.stack.gap,
            }}
          >
            <View style={{ flexDirection: 'row' }}>
              {post.topReactions.map((kind, i) => (
                <View
                  key={kind}
                  style={{
                    marginLeft: i === 0 ? 0 : -L.stack.overlap,
                    borderRadius: L.stack.face / 2 + L.stack.ring,
                    borderWidth: L.stack.ring,
                    borderColor: colors.canvas,
                  }}
                >
                  <FeedFace kind={kind} size={L.stack.face} />
                </View>
              ))}
            </View>
            <T v="fine" strong tabular>
              {String(post.likes)}
            </T>
          </View>
        ) : null}
      </View>
    </>
  );

  return (
    <View
      style={
        lead
          ? { paddingTop: R.lead.padTop, paddingBottom: R.lead.padBottom }
          : {
              flexDirection: 'row',
              gap: thread ? R.reply.gap : L.post.gap,
              paddingTop: thread ? R.reply.padTop : L.post.padTop,
              paddingBottom: thread ? R.reply.padBottom : L.post.padBottom,
            }
      }
    >
      {first || thread ? null : (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: L.post.hairLeft,
            right: L.post.hairRight,
            height: KIT.size.hair,
            backgroundColor: c.hair,
          }}
        />
      )}
      {lineBelow ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: (KIT.size.av.sm - R.line.width) / 2,
            top: R.reply.padTop + KIT.size.av.sm + R.line.under,
            bottom: R.line.under - R.reply.padTop,
            width: R.line.width,
            borderRadius: R.line.width / 2,
            backgroundColor: VENUE_FEED_COLORS[scheme].threadLine,
          }}
        />
      ) : null}
      {lead ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: R.lead.gap }}>
            {face}
            <View style={{ flex: 1, minWidth: 0 }}>
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  columnGap: L.head.gap,
                }}
              >
                {nameEl}
                {mine}
              </View>
              <T v="fine" style={{ marginTop: R.lead.subTop }}>
                {place ? `${age} · ${place}` : age}
              </T>
            </View>
            {more}
          </View>
          {body}
        </>
      ) : (
        <>
          {face}
          <View style={{ flex: 1, minWidth: 0 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: L.head.gap,
                minHeight: L.head.height,
              }}
            >
              <View
                style={{
                  flex: 1,
                  minWidth: 0,
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  columnGap: L.head.gap,
                }}
              >
                {nameEl}
                {mine}
                <T v="fine">{place ? `· ${place} · ${age}` : `· ${age}`}</T>
              </View>
              {more}
            </View>
            {body}
          </View>
        </>
      )}
      {anchor ? (
        <Menu anchor={anchor} visible={menu} onClose={() => setMenu(false)}>
          {post.fromMe ? (
            <MenuItem
              testID="venue-feed-delete"
              cap="trash"
              negative
              label={tr.venueFeed.delete}
              onPress={() => onDelete(post)}
            />
          ) : null}
          {post.fromMe ? null : (
            <MenuItem
              testID="venue-feed-mute"
              cap="mute"
              label={tr.venueFeed.mute}
              onPress={() => onMute(post)}
            />
          )}
          {post.fromMe ? null : (
            <MenuItem
              testID="venue-feed-report"
              cap="report"
              negative
              label={tr.safety.report}
              onPress={() => onReport(post)}
            />
          )}
          {post.fromMe || !onBlock ? null : (
            <MenuItem
              testID="venue-feed-block"
              cap="block"
              negative
              label={tr.safety.block}
              onPress={() => onBlock(post)}
            />
          )}
          {post.fromMe || !onModerate ? null : (
            <MenuItem
              testID="venue-feed-moderate"
              cap="trash"
              negative
              label={tr.moderation.hide}
              onPress={() => onModerate(post)}
            />
          )}
        </Menu>
      ) : null}
    </View>
  );
}

// The quoted post (AkisAlinti): a framed card under the words, its author's small face, name and
// age, then the words; pressed, it opens that post. Gone (deleted, hidden, a block, muted), one line.
// Also under the words on the page to write a quote, where it does not open.
export function QuoteCard({
  quote,
  now,
  scheme,
  onOpenQuote,
}: {
  quote: VenuePostQuote;
  now: number;
  scheme: 'light' | 'dark';
  onOpenQuote?: (postId: string, at: string) => void;
}) {
  const L = VENUE_FEED_LOOK.quote;
  const colors = VENUE_FEED_COLORS[scheme];
  const box = {
    marginTop: L.top,
    borderWidth: L.edge,
    borderColor: colors.quoteEdge,
    borderRadius: L.radius,
    paddingVertical: L.padY,
    paddingHorizontal: L.padX,
    backgroundColor: colors.quoteBg,
  } as const;
  if (quote.gone) {
    return (
      <View testID="venue-feed-quote-gone" style={box}>
        <T v="fine">{tr.venueFeed.quoteGone}</T>
      </View>
    );
  }
  const name = quote.displayName ?? tr.venueFeed.someone;
  const body = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: L.gap }}>
        <Av name={name} photoUrl={quote.photoUrl} size="xs" />
        <T v="fine" ink strong>
          {name}
        </T>
        <T v="fine">{`· ${midAge(quote.createdAt, now)}`}</T>
      </View>
      <T v="body" ink style={{ marginTop: L.textTop }}>
        {quote.body}
      </T>
    </>
  );
  return onOpenQuote ? (
    <Tap
      testID="venue-feed-quote-card"
      sink={false}
      accessibilityLabel={tr.venueFeed.quoteOpen(name)}
      onPress={() => onOpenQuote(quote.id, quote.createdAt)}
      style={box}
    >
      {body}
    </Tap>
  ) : (
    <View testID="venue-feed-quote-card" style={box}>
      {body}
    </View>
  );
}

// "Beğen" (D1): the heart's line and "Beğen", or the reader's own face (moving) and its name in
// the pink ink. A short press likes or takes it back; a long press opens the seven faces.
function ReactButton({
  reaction,
  ink,
  disabled,
  onPress,
  onLongPress,
}: {
  reaction: VenuePostReaction | null;
  ink: string;
  disabled?: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const L = VENUE_FEED_LOOK.actions;
  const words = reaction ? tr.venueFeed.reactions[reaction] : tr.venueFeed.like;
  return (
    <Tap
      testID="venue-feed-like"
      accessibilityLabel={reaction ? tr.venueFeed.reactTakeBack(words) : tr.venueFeed.like}
      accessibilityState={{ selected: reaction !== null }}
      disabled={disabled}
      hitSlop={L.gap / 2}
      onPress={onPress}
      onLongPress={onLongPress}
      holdMs={L.holdMs}
      style={{ flexDirection: 'row', alignItems: 'center', gap: L.iconGap, height: L.height }}
    >
      {reaction ? (
        <FeedFace kind={reaction} size={L.face} />
      ) : (
        <FeedLine name="heart" color={ink} size={L.icon} />
      )}
      <T v="fine" strong color={ink}>
        {words}
      </T>
    </Tap>
  );
}

// The reply and the quote (D1): the line icon, then the count (none while it is 0).
function CountButton({
  testID,
  label,
  icon,
  ink,
  count,
  disabled,
  onPress,
}: {
  testID: string;
  label: string;
  icon: 'reply' | 'quote';
  ink: string;
  count: number;
  disabled?: boolean;
  onPress: () => void;
}) {
  const L = VENUE_FEED_LOOK.actions;
  return (
    <Tap
      testID={testID}
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={L.gap / 2}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: L.iconGap, height: L.height }}
    >
      <FeedLine name={icon} color={ink} size={L.icon} />
      {count > 0 ? (
        <T v="fine" strong color={ink} tabular>
          {String(count)}
        </T>
      ) : null}
    </Tap>
  );
}
