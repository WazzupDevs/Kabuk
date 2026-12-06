// The code in a message: the first run of exactly `length` digits (a longer number is not it).
export function codeIn(message: string, length: number): string | null {
  const found = new RegExp(`(?<!\\d)\\d{${length}}(?!\\d)`).exec(message);
  return found ? found[0] : null;
}
