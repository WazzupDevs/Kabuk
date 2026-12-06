// A venue's name for one line of Keşfet's list and its map card (the owner's ask, 20 Kasım: a long
// word in a set short form). The page of the venue keeps the full name. A university's name is
// never shortened to "Üni." (the owner's ask, 24 Kasım). The line itself cuts what does not fit at
// its edge with "…", never shrinking nor going to a second line (the owner's call, 6 Aralık, in
// place of the rule that no text ends in "...", for this line only; a 22-letter cut before).
const SHORT: readonly [RegExp, string][] = [
  [/Fakültesi/g, 'Fak.'],
  [/Yerleşkesi/g, 'Yerl.'],
  [/Kampüsü/g, 'Kamp.'],
  [/Mahallesi/g, 'Mah.'],
  [/Caddesi/g, 'Cad.'],
];

// A campus is listed under its university's name alone: what follows "Üniversitesi" (the campus's
// own name) is left out (the owner's call, 20 Kasım); the district under it says which campus.
const AFTER_UNIVERSITY = /(Üniversitesi)\s.+$/;

export function shortVenueName(name: string): string {
  const base = name.replace(AFTER_UNIVERSITY, '$1');
  return SHORT.reduce((text, [long, to]) => text.replace(long, to), base);
}
