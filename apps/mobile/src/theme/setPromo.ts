// A set's card in Aktiviteler → Etkinlikler (the accessory canvas → KartYilbasi, "Aktiviteler
// tanıtım kartı": 350 × 148; the owner's ask, 6 Aralık): the scene fills the card, the words stand
// on its left 176: the tag 22 high, the title, the line under it, and the set's chat balloon as a
// small preview at the foot. The same in light and dark (the board's two halves are one card).
// Everything here is in the board's 350 × 148 box; the card draws it scaled to its width.
export const SET_PROMO = {
  // The ground under the scene until its pictures are made (the scene's own middle colour).
  ground: '#3A0F2A',
  words: { width: 176, padY: 14, padLeft: 16, gap: 3 },
  tag: {
    height: 22,
    padX: 9,
    gap: 6,
    bottom: 2,
    ground: '#FFE21E',
    ink: '#16141C',
    gem: 7,
    gemRadius: 1.5,
    gemInk: '#E08A00',
  },
  title: '#FFFFFF',
  sub: 'rgba(255, 255, 255, 0.85)',
  // The Yılbaşı balloon (`.b-ylb`): red, a gold line round it, the tail's corner 6; a garland over
  // it, a gift at its foot, a bauble swinging at its top right (5° in 3 s).
  balloon: {
    // From the card's foot: the gift under it ends at the card's edge.
    bottom: 12,
    padX: 16,
    padY: 8,
    radius: 20,
    tail: 6,
    line: 2,
    ground: 'linear-gradient(135deg, #B81F30, #E5394A)',
    // The same two for the card's canvas (motion/SetCardCanvas.tsx).
    inks: ['#B81F30', '#E5394A'],
    lineInk: '#FFC93C',
    ink: '#FFFFFF',
    garland: { left: 8, top: -7, height: 10 },
    gift: { right: -14, bottom: -12, side: 26 },
    bauble: { right: -4, top: -14, width: 14, height: 18, swing: 5, ms: 3000 },
  },
} as const;

export const SET_PROMO_GARLAND =
  '<svg viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M0 8Q4 0 10 6Q16 0 22 6Q28 0 34 6Q40 0 46 6Q52 0 58 6Q64 0 70 6Q76 0 82 6Q88 0 94 6Q98 2 100 8Z" fill="#FFFFFF"/></svg>';
export const SET_PROMO_GIFT =
  '<svg viewBox="0 0 26 26"><rect x="3" y="9" width="18" height="15" rx="2" fill="#1F7A4A"/><rect x="10" y="9" width="4" height="15" fill="#FFC93C"/><rect x="2" y="7" width="20" height="4" rx="1.4" fill="#2FA36B"/><path d="M12 7Q6 1 6 5Q8 7 12 7Q18 1 18 5Q16 7 12 7Z" fill="#FFC93C"/></svg>';
export const SET_PROMO_BAUBLE =
  '<svg viewBox="0 0 14 18"><path d="M7 0V5" stroke="#FFC93C" stroke-width="1.2"/><circle cx="7" cy="11" r="5" fill="#3FD0E0"/><rect x="5.25" y="4.8" width="3.5" height="1.6" fill="#FFC93C"/><circle cx="5.25" cy="9.25" r="1.4" fill="#FFFFFF" fill-opacity=".6"/></svg>';
