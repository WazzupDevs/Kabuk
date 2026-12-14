// remote (Uzak Masa, deneme özelliği `remote_table`; docs/SPEC_V4.md §4.AH).
export type RemoteRequest =
  | { action: 'search'; roomId: string }
  | { action: 'cancel'; roomId: string }
  | { action: 'start'; roomId: string };

export type RemoteSearchAnswer = { state: 'searching' | 'matched' };
export type RemoteCancelAnswer = { state: 'none' };
export type RemoteStartAnswer = { applied: true } | { applied: false; reason: 'busy' };
