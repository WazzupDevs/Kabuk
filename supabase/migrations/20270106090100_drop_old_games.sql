-- K-15 and Y-02 (docs/decisions/karar-belgesi.md): İbre, Harf, Şarkı and Sohbet leave the server. Their
-- Edge Functions are gone, and so are the functions only they called, with their grants. The
-- shared pieces the active games use stay: the game frame, the cards and the concepts' rows.
drop function public.ibre_advance(target_user_id uuid, target_room_id uuid);
drop function public.ibre_begin(target_user_id uuid, target_room_id uuid);
drop function public.ibre_local_deck(target_user_id uuid, target_room_id uuid);
drop function public.ibre_lock(target_user_id uuid, target_room_id uuid, round integer, value integer);
drop function public.ibre_side(target_user_id uuid, target_room_id uuid, round integer, side text);
drop function public.ibre_target(target_user_id uuid, target_room_id uuid, round integer);
drop function public.say_advance(target_user_id uuid, target_room_id uuid, kind text);
drop function public.say_begin(target_user_id uuid, target_room_id uuid, kind text);
drop function public.say_claim(target_user_id uuid, target_room_id uuid, kind text, round integer, step integer, letter text);
drop function public.say_local_deck(target_user_id uuid, target_room_id uuid, kind text);
drop function public.say_object(target_user_id uuid, target_room_id uuid, kind text, round integer, step integer);
drop function private.ibre_band(distance integer);
drop function private.ibre_config();
drop function private.ibre_deal(target_room_id uuid);
drop function private.ibre_end_round(r public.rooms, side text);
drop function private.ibre_room(target_user_id uuid, target_room_id uuid);
drop function private.ibre_secret(r public.rooms);
drop function private.ibre_start_clock(r public.rooms, describer uuid);
drop function private.ibre_target();
drop function private.ibre_turn_table(round_no integer);
drop function private.say_board(kind text);
drop function private.say_config(kind text);
drop function private.say_deal(target_room_id uuid, kind text);
drop function private.say_end_round(r public.rooms, winner text, reason text);
drop function private.say_letters();
drop function private.say_room(target_user_id uuid, target_room_id uuid, kind text);
drop function private.say_round_starter(round_no integer);
drop function private.say_steps_used(state jsonb);
drop function private.say_turn_seconds(kind text, round_no integer);
drop function private.start_ibre(r public.rooms);
drop function private.start_say(r public.rooms, kind text);
