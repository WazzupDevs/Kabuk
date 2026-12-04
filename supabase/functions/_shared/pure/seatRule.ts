// Whether the app shows a person as sitting anonymously at a table (AN-01/02/03,
// docs/decisions/karar-belgesi.md). Until the server's seat rule changes (Y-02), only a woman sits
// as her check-in chose and everyone else with the profile (gender.ts → seatsAnonymously); the
// screen must say what the server will do. Once the server says so (its own profile's
// `anonymousTables`), everyone sits as the check-in chose, whatever the gender.
import { type Gender, seatsAnonymously } from './gender.ts';

export function seatsAnonymouslyAt(
  identity: 'anonymous' | 'profiled',
  gender: Gender | null | undefined,
  anonymousTables: boolean,
): boolean {
  return anonymousTables ? identity === 'anonymous' : seatsAnonymously(identity, gender);
}

// Whether "anonim" reaches the table too, or only the venue chat (the identity sheet's words).
export function anonymousAtTables(
  gender: Gender | null | undefined,
  anonymousTables: boolean,
): boolean {
  return anonymousTables || gender === 'female';
}
