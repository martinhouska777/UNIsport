-- The HUBC winter break plan, weeks 13 to 18 (7 Dec 2026 to 17 Jan 2027), from the coach's
-- sheet "HUBC training 26_27 - Phase 3: Thanksgiving" (week 12 is already in, from
-- db/varsity_restore_fall_2026-12-05.sql). A cell that spans AM and PM on the sheet is one AM
-- session, as in week 12. Orange Threshold is UT1 and red Threshold w/shifts is Hard, the
-- sheet's colours as the app reads them (lib/varsity/coachPlan.ts).
--
-- New column `info`: the coach's options for a session, opened with the i on its card. The
-- threshold days carry the sheet's "Threshold w/shifts" and "Threshold" lists, one option per
-- paragraph. Owner (2026-12-06): "can you put there like an i sign same as in winter points
-- for both trashold and the red one and there you will show the workouts that he wrote there".
-- Harvard Rowing only. Safe to run twice.

begin;

alter table public.varsity_plan_sessions add column if not exists info text;

insert into public.varsity_plan_blocks (team_id, id, name, start_date, end_date, status, updated_at)
values ('32cd25d3-7906-43ad-8311-51a88ac0b75a', 'hubc-winter-2026', 'HUBC Winter 2026', '2026-12-07', '2027-01-17', 'published', now())
on conflict (team_id, id) do update set name = excluded.name, start_date = excluded.start_date,
  end_date = excluded.end_date, status = excluded.status, updated_at = now();

insert into public.varsity_plan_sessions (team_id, day_key, category, intensity, description, info, time, team_workout, board, updated_at) values
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-7-AM','flex','UT2','45'' UT2 (optional)',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-7-PM','flex','UT1','3x15'' UT1',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-8-AM','flex','UT2','60-90'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-8-PM','weights',null,'Weights',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-9-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-9-PM','flex','hard','Threshold w/shifts','Over unders: 3x10'' as 4''/1''/4''/1''; 4''@95%CP, 1''@105%CP

Pyramids 1: 3x11'' as 3''/2''/1''/2''/1''; 3''@90%CP, 2''@95, 1''@CP, 2''@97%, 3''@92%

Builders as 3x10'' as 5''/3''/2''; 5''@90% CP, 3''@95%, 2''@100%

Pyramids 2 as 4''/3''/2''/1''/2''/3''/4''; 4''@85%, 3''@88%, 2''@91%, 1''@94% and reverse back down
If you choose Pyramids 2, pair it with 3x8'' in a given week','4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-10-AM','flex','UT2','60-90'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-10-PM','weights',null,'Weights',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-11-AM','flex','UT2','Total of 75-105'' UT2: can be 1 or 2 sessions',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-12-AM','flex','UT1','Threshold','30@20

10k@24

2x6k@24

3x10'' as piece 1@24, piece 2@26, piece 3@28','7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-12-PM','flex',null,'Recovery/Flex: 45'' volume OR Full roll out + core circuit',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-13-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-13-PM','off',null,'',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-14-AM','flex','UT2','45'' UT2 (optional)',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-14-PM','flex','UT1','4x12'' UT1',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-15-AM','flex','UT2','60-90'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-15-PM','weights',null,'Weights',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-16-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-16-PM','flex','hard','Threshold w/shifts','Over unders: 3x10'' as 4''/1''/4''/1''; 4''@95%CP, 1''@105%CP

Pyramids 1: 3x11'' as 3''/2''/1''/2''/1''; 3''@90%CP, 2''@95, 1''@CP, 2''@97%, 3''@92%

Builders as 3x10'' as 5''/3''/2''; 5''@90% CP, 3''@95%, 2''@100%

Pyramids 2 as 4''/3''/2''/1''/2''/3''/4''; 4''@85%, 3''@88%, 2''@91%, 1''@94% and reverse back down
If you choose Pyramids 2, pair it with 3x8'' in a given week','4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-17-AM','flex','UT2','60-90'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-17-PM','weights',null,'Weights',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-18-AM','flex','UT2','Total of 80-110'' UT2: can be 1 or 2 sessions',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-19-AM','flex','UT1','Threshold','30@20

10k@24

2x6k@24

3x10'' as piece 1@24, piece 2@26, piece 3@28','7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-19-PM','flex',null,'Recovery/Flex: 45'' volume OR Full roll out + core circuit',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-20-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-20-PM','off',null,'',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-21-AM','flex','UT2','45'' UT2 (optional)',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-21-PM','flex','UT1','5x11'' UT1',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-22-AM','flex','UT2','60-90'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-22-PM','weights',null,'Weights',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-23-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-23-PM','flex','hard','Threshold w/shifts','Over unders: 3x10'' as 4''/1''/4''/1''; 4''@95%CP, 1''@105%CP

Pyramids 1: 3x11'' as 3''/2''/1''/2''/1''; 3''@90%CP, 2''@95, 1''@CP, 2''@97%, 3''@92%

Builders as 3x10'' as 5''/3''/2''; 5''@90% CP, 3''@95%, 2''@100%

Pyramids 2 as 4''/3''/2''/1''/2''/3''/4''; 4''@85%, 3''@88%, 2''@91%, 1''@94% and reverse back down
If you choose Pyramids 2, pair it with 3x8'' in a given week','4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-24-AM','flex','UT2','60-90'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-24-PM','weights',null,'Weights',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-25-AM','flex','UT2','OFF or Total of 80-110'' UT2: can be 1 or 2 sessions',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-26-AM','flex','UT1','Threshold','30@20

10k@24

2x6k@24

3x10'' as piece 1@24, piece 2@26, piece 3@28','7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-26-PM','flex',null,'Recovery/Flex: 45'' volume OR Full roll out + core circuit',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-27-AM','flex','UT2','OFF or Total of 80-110'' UT2: can be 1 or 2 sessions',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-28-AM','flex','UT2','45'' UT2 (optional)',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-28-PM','flex','UT1','5x12'' UT1',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-29-AM','flex','UT2','60-90'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-29-PM','weights',null,'Weights',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-30-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-30-PM','flex','hard','Threshold w/shifts','Over unders: 3x10'' as 4''/1''/4''/1''; 4''@95%CP, 1''@105%CP

Pyramids 1: 3x11'' as 3''/2''/1''/2''/1''; 3''@90%CP, 2''@95, 1''@CP, 2''@97%, 3''@92%

Builders as 3x10'' as 5''/3''/2''; 5''@90% CP, 3''@95%, 2''@100%

Pyramids 2 as 4''/3''/2''/1''/2''/3''/4''; 4''@85%, 3''@88%, 2''@91%, 1''@94% and reverse back down
If you choose Pyramids 2, pair it with 3x8'' in a given week','4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-31-AM','flex','UT2','60-90'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2026-11-31-PM','weights',null,'Weights',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-1-AM','flex','UT2','OFF or Total of 80-110'' UT2: can be 1 or 2 sessions',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-2-AM','flex','UT1','Threshold','30@20

10k@24

2x6k@24

3x10'' as piece 1@24, piece 2@26, piece 3@28','7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-2-PM','flex',null,'Recovery/Flex: 45'' volume OR Full roll out + core circuit',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-3-AM','flex','UT2','OFF or Total of 80-110'' UT2: can be 1 or 2 sessions',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-4-AM','flex','UT2','45'' UT2 (optional)',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-4-PM','flex','UT1','4x15'' UT1',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-5-AM','flex','UT2','60-90'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-5-PM','weights',null,'Weights',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-6-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-6-PM','flex','hard','Threshold w/shifts','Over unders: 3x10'' as 4''/1''/4''/1''; 4''@95%CP, 1''@105%CP

Pyramids 1: 3x11'' as 3''/2''/1''/2''/1''; 3''@90%CP, 2''@95, 1''@CP, 2''@97%, 3''@92%

Builders as 3x10'' as 5''/3''/2''; 5''@90% CP, 3''@95%, 2''@100%

Pyramids 2 as 4''/3''/2''/1''/2''/3''/4''; 4''@85%, 3''@88%, 2''@91%, 1''@94% and reverse back down
If you choose Pyramids 2, pair it with 3x8'' in a given week','4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-7-AM','flex','UT2','60-90'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-7-PM','weights',null,'Weights',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-8-AM','flex','UT2','75'' UT2',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-8-PM','off',null,'',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-9-AM','flex','UT1','Threshold','30@20

10k@24

2x6k@24

3x10'' as piece 1@24, piece 2@26, piece 3@28','7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-9-PM','flex',null,'Recovery/Flex: 45'' volume OR Full roll out + core circuit',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-10-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-10-PM','off',null,'',null,'4:30 PM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-11-AM','flex','UT2','60'' UT2 or travel',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-12-AM','flex','UT2','60'' UT2 or travel',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-13-AM','water','UT2','Rig and row',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-14-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-15-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-16-AM','off',null,'',null,'7:00 AM',false,'average',now()),
('32cd25d3-7906-43ad-8311-51a88ac0b75a','2027-0-17-AM','off',null,'',null,'7:00 AM',false,'average',now())
on conflict (team_id, day_key) do update set category = excluded.category, intensity = excluded.intensity,
  description = excluded.description, info = excluded.info, time = excluded.time, updated_at = now();

commit;
