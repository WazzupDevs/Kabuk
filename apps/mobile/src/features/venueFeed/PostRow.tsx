import type { VenuePost, VenuePostQuote, VenuePostReaction } from '@shared/venueFeed.ts';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { Av, T, useKit } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { Menu, type MenuAnchor, MenuItem, measureMenuAnchor, Tap } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { useTheme } from '@/theme/ThemeProvider';
import { VENUE_FEED_COLORS, VENUE_FEED_LOOK } from '@/theme/venueFeed';

import { FeedFace, FeedLine } from '@/components/FeedArt';
import { feedAge } from './feedLogic';

export function ageLabel(createdAt: string, now: number): string {
  const age = feedAge(createdAt, now);
  switch (age.unit) {
    case 'now':
      return tr.venueFeed.ageNow;
    case 'minutes':
      return tr.venueFeed.ageMinutes(age.n);
    case 'hours':
      return tr.venueFeed.ageHours(age.n);
    case 'days':
      return tr.venueFeed.ageDays(age.n);
  }
}

// One post of the feed (yeni arayüz tuvali, MekanAkis `.po`; ifade tuvali C1 · D1, alıntı, 6A): the
// author's face (the profile photo, or the name's first letter), the name and the age on one row
// with the ⋮ at the right, the words, the quoted post's card, the newest reply's box, then one row:
// the reader's reaction by name ("Beğen", or the face and name given; a long press opens the seven
// faces), the reply and the quote with their counts, and at the right the three most given faces
// with the total. A post opens its replies; a reply (`reply`) has no replies, no quote and no
// box. The face and the name open the author's profile (`onProfile`, §4.Y; not on one's own post):
// the feed carries no profile id (rule 4).
export function PostRow({
  post,
  now,
  first,
  reply,
  onOpen,
  onOpenQuote,
  onProfile,
  onReact,
  onHold,
  onQuote,
  onDelete,
  onReport,
  onMute,
  likeDisabled,
}: {
  post: VenuePost;
  now: number;
  first: boolean;
  // A reply in a post's replies.
  reply?: boolean;
  onOpen?: (post: VenuePost) => void;
  // The quoted post, opened from its card.
  onOpenQuote?: (postId: string) => void;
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
  likeDisabled?: boolean;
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
  const words = (
    <T v="body" ink style={{ marginTop: L.head.textTop }}>
      {post.body}
    </T>
  );

  return (
    <View
      style={{
        flexDirection: 'row',
        gap: L.post.gap,
        paddingTop: L.post.padTop,
        paddingBottom: L.post.padBottom,
      }}
    >
      {first ? null : (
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
      {openProfile ? (
        <Tap
          testID="venue-feed-face"
          accessibilityLabel={tr.venueFeed.openProfile(name)}
          onPress={() => onProfile?.(post)}
        >
          <Av name={name} photoUrl={post.photoUrl} size="list" />
        </Tap>
      ) : (
        <Av name={name} photoUrl={post.photoUrl} size="list" />
      )}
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
            {openProfile ? (
              <Tap
                testID="venue-feed-name"
                sink={false}
                accessibilityLabel={tr.venueFeed.openProfile(name)}
                onPress={() => onProfile?.(post)}
              >
                <T v="body" ink strong>
                  {name}
                </T>
              </Tap>
            ) : (
              <T v="body" ink strong>
                {name}
              </T>
            )}
            <T v="fine">{`· ${ageLabel(post.createdAt, now)}`}</T>
          </View>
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
        </View>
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
        {reply || !post.lastReply || !onOpen ? null : (
          <Tap
            testID="venue-feed-last-reply"
            sink={false}
            accessibilityLabel={tr.venueFeed.allReplies(post.replies)}
            onPress={() => onOpen(post)}
            style={{
              marginTop: L.lastReply.top,
              paddingVertical: L.lastReply.padY,
              paddingHorizontal: L.lastReply.padX,
              borderRadius: L.lastReply.radius,
              backgroundColor: VENUE_FEED_COLORS[scheme].replyBg,
            }}
          >
            <View style={{ flexDirection: 'row', gap: L.lastReply.gap }}>
              <Av
                name={post.lastReply.displayName ?? tr.venueFeed.someone}
                photoUrl={post.lastReply.photoUrl}
                size="roomFace"
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T v="fine">
                  <T v="fine" ink strong>
                    {post.lastReply.displayName ?? tr.venueFeed.someone}
                  </T>
                  {` · ${ageLabel(post.lastReply.createdAt, now)}`}
                </T>
                <T v="body" ink lines={1}>
                  {post.lastReply.body}
                </T>
              </View>
            </View>
            <T v="fine" strong color={c.link} style={{ marginTop: L.lastReply.allTop }}>
              {tr.venueFeed.allReplies(post.replies)}
            </T>
          </Tap>
        )}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: L.actions.gap,
            marginTop: L.actions.top,
          }}
        >
          <View ref={likeRef} collapsable={false}>
            <ReactButton
              reaction={post.reaction}
              disabled={likeDisabled}
              ink={post.reaction ? tags.pink.fg : c.muted}
              onPress={() => onReact(post, post.reaction ? null : 'like')}
              onLongPress={() => onHold(post, likeRef.current)}
            />
          </View>
          {reply || !onOpen ? null : (
            <CountButton
              testID="venue-feed-reply"
              label={tr.venueFeed.replyCount(post.replies)}
              icon="reply"
              ink={c.muted}
              count={post.replies}
              onPress={() => onOpen(post)}
            />
          )}
          {reply || !onQuote ? null : (
            <CountButton
              testID="venue-feed-quote"
              label={tr.venueFeed.quoteCount(post.quotes)}
              icon="quote"
              ink={c.muted}
              count={post.quotes}
              onPress={() => onQuote(post)}
            />
          )}
          {post.likes > 0 ? (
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
      </View>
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
  onOpenQuote?: (postId: string) => void;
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
        <T v="fine">{`· ${ageLabel(quote.createdAt, now)}`}</T>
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
      onPress={() => onOpenQuote(quote.id)}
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
      style={{ flexDirection: 'row', alignItems: 'center', gap: L.iconGap, height: L.height }}
    >
      {reaction ? (
        <FeedFace kind={reaction} size={L.face} alive />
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
  onPress,
}: {
  testID: string;
  label: string;
  icon: 'reply' | 'quote';
  ink: string;
  count: number;
  onPress: () => void;
}) {
  const L = VENUE_FEED_LOOK.actions;
  return (
    <Tap
      testID={testID}
      accessibilityLabel={label}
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
