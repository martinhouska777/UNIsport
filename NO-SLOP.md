# What the owner has rejected: the "AI slop" list

Read this before building or changing any screen, text, image or video for UNIsport. Every
line is something the owner saw, called out and had changed. Don't build any of it again.

Built on 2026-10-11 from a read of every UNIsport chat (12 Sep to 11 Oct) and the owner's
words in the commit messages. Rules for every project are in `C:\Users\marti\.claude\CLAUDE.md`;
Rowbase keeps its own list (`C:\Rowbase\NO-SLOP.md`).

**Keeping this list:** whenever the owner asks for a change to how something looks, reads or
behaves, add a line here the same day, in the same commit as the fix: the rule, the owner's
own words, the date. Newest at the bottom of each part.

## Words on screen

1. **No sentence explaining a control, a state or a result.** The control is the state:
   Publish or Unpublish, and which one is showing is the answer. Something happened = a word
   and a tick ("✓ Uploaded"). Empty screens say only what is empty ("No favourites yet.").
   Only exceptions: an error you can act on, a warning before a permanent delete. No
   reassurance tacked on either ("Nothing else.", "No spam."). The most
   repeated complaint by far, about 100 times. (2026-09-12: "cut the AI slop … people know it";
   2026-09-20: "it doesn't need to explain how to do it. You just know."; 2026-10-11;
   2026-10-15: "Cut 'Nothing else.' from the waitlist done screen.")
2. **No example text in a field that already has a label.** A placeholder only when it is the
   field's only name (a search box) or a format the app parses (mm:ss). (2026-09-22: "Harvard
   students are pretty smart.")
3. **No dots between words or values**: no "·", "•" or " - ". Use a comma, a new line or a
   separate element. (2026-10-11: "It looks really AI.")
4. **No em dashes** anywhere a person reads. (2026-10-11: "yes fix the dash".)
5. **No numbers nobody acts on**: "117 athletes", "66 people", "8/8 filled", "1 of 12 days",
   "39 sessions · 32h 59m", "40 points behind", "UT 36%". (2026-09-22: "don't write 44 people,
   25 boats"; 2026-10-02: "we don't care how many logged".)
6. **Never the same information twice on one screen.** (2026-10-11: "3 × 25 UT2, so we don't
   need to write it there again".) A team workout's board row is the name, the rate and the
   result: no count of reps under the name, the 8 of 8×500m is in the workout's own name.
   (2026-11-10: "there is not like the 8 steps for the 8x500m for example just the name and
   then the rate".)
7. **No screen titles inside the app, and the shortest label that works**: "Search", not
   "Search by name or date"; "Publish", not "Unpublish, tell the team". An obvious icon beats a
   word: the pencil, not "Edit"; an open or closed eye, not "Shown to others". (2026-09-13:
   "I don't want there to be Team on top left"; 2026-09-15; 2026-09-16.)
   A preview card says the short version: a gym on the Gyms list shows its rating and how many
   are going ("3 going"), never which day or hour; those are on the gym page. (2026-10-18:
   "in the gym preview can you show rating and just how many people are going and not when".)
8. **Words never used**: "squad" (say team), "missed" (say Log), "outing", "Strong fit",
   "Example" tags everywhere, "optional" (mark required fields with a red asterisk instead).
   Made-up data does not say "Example" either, not as a tag and not in a name: the worked
   boards, races, athlete pages and the coach walk's plan ("Fall block") look like real ones.
   (2026-10-11: "Don't ever mention squad again"; 2026-10-04: "nedávej všude example";
   2026-10-11: "I don't want the strong fit"; 2026-11-10: "if its made up still dont write
   there example", "i need the made up names that is good".)

## Look

9. **White cards with a thin outline and one accent** (a stripe, a coloured tag, a header). No
   grey or dark-grey tiles, no gradients, no black borders, no glow. Plain white alone looks
   unfinished. (2026-09-22: "its just grey everywhere"; 2026-09-27: "Now it's just white, and I
   don't like how it looks", "nedělej ty černé okraje"; 2026-10-11: three app-wide sweeps.)
   No poster style either: never a solid block of the school colour with white words on it as a
   card's header. The colour sits in a crest tile or a thin stripe down the left edge, like the
   Gyms list (main gyms: the school crest; houses: crest + left stripe). (2026-10-18: "i dont like
   how it is poster style a little bit", "I like the D with houses having stripes but on left not
   top".)
   What you share or have picked is SOLID school colour with white words, never the light tint:
   the shared hours, the interests you share on someone's profile, the applied filters, a filter
   tab with something set and the value picked inside it. (2026-10-18: "for interests i think it
   would be good if they had full color aswell", "that are applied will be red like full red".)
   Content laid out as plain lines, with no card around it, sits on white like the top bar, not
   on the page colour; cards stay on the page colour. On the Profile tab only the top is white
   (photo, name, counts, badges, bio); "Did this happen?", the leaderboards and the calendar sit
   on the page colour. (2026-10-18: "make the top in profile white", "calendar and leaderboards
   will have grey background only the top will have white".)
10. **Text people read is black.** Grey is only for marks (`var(--faint)`). Nothing white on
    white, nothing yellow on yellow. (2026-09-30: "je tam spoustu šedých písmen … udělat černé";
    2026-10-11: "make it so it's not white on white".)
11. **Keep the colours nobody asked to change.** A sweep to white never takes the school
    colour or an accent off something else. (2026-10-01: "why are they grey when we have the
    colors"; 2026-10-11: "I want it red as it was before".)
12. **Fill the width, keep it compact, never cramped.** Content edge to edge, controls small,
    symmetrical, no lines, frames or boxes that do nothing. (2026-09-15: "the gray line on the
    top that doesn't do anything"; 2026-09-22: "so much empty space"; 2026-10-02: "they're
    crammed".) Tabs and the options they open are clearly apart: a line across the whole panel
    and room on both sides of it. (2026-10-18: "in filters we want to split more the top and
    bottom".) The improvement on a workout board (better or worse than last time) is small
    green or red words with an arrow, under the result, with no box around them
    (`components/varsity/team/Delta.tsx`). (2026-11-10: "the improvement number make it
    smaller the green or red ... bez toho rámečku", "yes i like it like this".)
13. **Every new screen reuses a pattern the app already has** (Messages is the model). Familiar
    things copy WhatsApp, Instagram, Hevy or Strava closely. (2026-09-14: "just look at WhatsApp
    how he does it and copy it"; 2026-09-27: "I like how it is done on messages".)
    A pale pink tile with a thin red line icon looks generated. Community channels are a solid
    circle in the channel's own colour with a white icon, like Apple Reminders lists, the same
    mark in the list, the chat header and Channel info (`components/messages/ChannelBadge.tsx`).
    (2026-10-18: "they look really ai", direction D of five.) A list of reasons, like Why you
    match, keeps its ticks: no icon per row. Why you match is a done checklist, solid
    school-colour square ticks on a white card with the title in the school's colour.
    (2026-10-18: "i dont want icons just better ticks and color", picked B of four.)
    The tab you are on, in every bar and sidebar, just turns red with its icon solid, the way
    Strava does it: no pink pill behind it. Match's icon is Strava's two people.
    (2026-10-18: "match will be the 2 people from strava", "make it just turn red not like
    we have but the strava type".)
    "When" is asked as two dropdowns on one line, Day beside Time, in the Sessions Filters,
    the post form and Search by time (look A of four), never a grid of day tiles or a row of
    day pills. The gym focus list carries what people actually train, shoulders, glutes,
    upper and lower body included. (2026-10-24: "do A but add everything there like
    shoulders upper body lower body like what people do and apply it to all filters, post a
    session and search by time".)
    A shut boat card shows its cox on a second line under the boat, with the cox's yellow C
    (8+ and 4+, gone once the card is open); a boat with no cox shows its stroke there, with the
    seat's number chip from the hull. "Not in a boat" is one card, always open, a row
    per group like the coach's sheet: the group on the left (Launch, Erg, Rx, OYO), its names
    on the right, never a count. (2026-10-24: "in eights show cox in preveiw and not in baot
    make it by catagories", then "do C" of four; "for the boat without cox put there the stroke
    seat".)
    A person's picture opens their profile, the way Instagram does it: on a Match card a tap on
    the picture does what View profile does. (2026-10-29: "when you click on the profile picture
    it will open the profile aswell not just from view profile".)
    Winter points is a trophy: its row on the athlete's Profile and in the captain's Settings
    carries a trophy icon, not a snowflake. (2026-11-08: "can you do a trophy there for winter
    points".)
14. **Light mode is the main mode**; the landing page is light only. (2026-09-15, 2026-09-20.)
15. **Animation is quick and one continuous motion.** (2026-09-13: "it takes too long … I just
    want to see the thing".)

## Doing the work

16. **When the owner flags one thing, fix the same thing everywhere in the app in the same
    pass**: student mode, Varsity, the coach console and the laptop layout. Don't ask "should I
    do it there too?". (2026-09-17: "Look through the app and use your head"; 2026-10-04:
    "dělej tak u všeho"; 2026-10-11: "go through the app if something else has this issue",
    three times in one day.)
17. **Change only what was named.** Cutting a sentence never removes the control next to it,
    and a request about one screen never lands on another. If "the animation" or "the screen"
    could be two things, ask one question first. (2026-09-16: "put the memories back i want the
    tab there just without pictures"; 2026-10-01: "you did it wrong … revert it back".)
18. **Done means every item in the message is built and pushed**, and checked in the real app,
    signed in, at phone width. Ask the owner to sign in early instead of shipping with "couldn't
    check, no login". (2026-09-20: "And I said it, and you should change it."; 2026-09-22: "let
    me sign into the app then … so you can see it on your own".)
19. **Once the owner has given the direction, do the whole list and then report.** Don't stop
    after every small slice to ask "should I start the next one?". Stop for review before a new
    feature or a new look, and show 3–5 previews for a new look. This narrows rule 4 in
    CLAUDE.md. (2026-09-27: "change everything and then tell me what you did and i will review
    it"; 2026-10-01: "continue".) A new look is built only after the owner names the preview he
    wants. If he moves on without picking, the previews wait and the screen stays as it was;
    never pick one for him. (2026-10-18: "i dont like the why you match i said give me
    preview".)
20. **A suggestion is never filled in for you.** Offer the guess on a button ("Use them");
    nothing is saved until it is pressed. (2026-09-17: "do it as an option … It was very
    confusing.")
    One the owner asked for: an extra session's name fills itself from what you enter, the
    way the coach writes a session ("10k UT2", "50' UT1"), and stays in the field to change
    before Save. Erg and water pick UT2, UT1 or Hard under Type. (2026-12-05: "when i click
    erg i can put there ut 2 and the name i dont need to fill it will preset from what i
    will write like 50 mins 10k erg ut 2".) The button and its sheet say "Log workout", not
    "Add extra session" or "Add workout". (2026-12-05: "instead of add extra session is just add
    workout", then "add workout change to log workout".)
    Logging a workout offers every activity on Marco's Winter points sheet, in its words: Core
    and Stretching are Types of their own, Water opens Big boat or Small boats, Bike opens
    BikeErg, Watt bike or Road / other bike, Other opens Miscellaneous cardio or Cross country
    ski, and Erg's UT2, UT1 and Hard; the pick is what the session counts as, so no separate
    "Counts as" for those. (2026-12-05: "add to the type stratching and core oberall make sure
    when you log workout there are all options like on the sheet we had".)
    A scanned C2, RP3 or BikeErg monitor photo shows under the scan button as soon as it is in,
    the photo row's tile with an × to take it off, and again when the log reopens. (2026-12-05:
    "when youre scanning c2 or rp 3 when you upload it show the photo there".)
    The red Scan button carries a small AI tag, and under it an Add picture button keeps the
    monitor photo with no AI read, so the numbers are typed in by hand. (2026-12-05: "make it so
    people can log manually and add picture so it doesnt use ai all the time", "for the red
    button put there like ai mark".)
    Every other Type (Water, Weights, Core, Stretching, Run, Bike without a BikeErg, Other) has
    the same Add picture button in the same place, between Zone and Result, with no AI and no
    heading; it opens the camera or the gallery, and the picture shows under it. Weights takes a
    picture too now. (2026-12-05: "in water and weight etc put there the add picture between
    result and zone like in erg but dont put thre the ai jsut the add picture adn you ccan take a
    picture or from galery".)
    A teammate's card (Profile, Team, a person) has a Workouts rectangle under Calendar, the
    same row, opening what they did day by day: each day's winter points in the school colour
    beside the date, each workout's points on its right and why one scored nothing under it.
    (2026-12-05: "like a tab or workout liek it had now a ccliclable rectangle and that would
    show what he did by days", "where you will see the winter points clearly".)
    On the Winter points standings a person opens that same card, from the Teams, People and
    Classes lists, and a workout in its Workouts list opens how it was logged (the calendar's
    workout screen). (2026-12-05: "when I click the team and the particular workout or person it
    will show me how he logged it and if I click a person it will show me the profile".)
    Leaderboards too: a person there (People, or inside a group) opens that card, never straight
    into their calendar. (2026-12-05: "when I click in leaderboards it clicks straight to calendar
    I want when you click the person it will show his profile".)
    On the Varsity Profile, Winter points and then Leaderboards sit right under the Statistics
    graph, then Team, then Training mix. (2026-12-05: "move the winter points and then
    leaderboards right under statistics so people see it more clearly", "put training mix under
    team".)
    A workout logged as Erg, Water, Bike or Run asks its zone (UT2, UT1, Hard). Nothing is picked
    for you, and it can't be saved until one is, and every field Save needs carries a red star
    (What did you do?, Type, Zone). The zone is kept on the log and colours it like the plan's
    sessions, in the calendar, the Log tab and a teammate's Workouts: a Bike UT2 is green, never
    grey. (2026-12-05: "bike is grey it should be green if its ut 2", "make people so they need to
    put there zone to save it and mark it by star what is needed to save log", "not picked before
    make it after but that it is required".)
    Before Winter points' first day the standings still list the teams and who is on each (and the
    People and Classes), with no places or numbers: never "No points yet." where the teams were,
    which read as the teams deleted. (2026-12-05: "i said dont delete the teams and you deleted
    them bring them back how it was and how the people were in them".)
    Log workout has the date at the top right, set to the day open on the tab and switchable to
    an earlier day in the strip; the workout is saved on that day and the tab follows it there.
    (2026-12-05: "in log workout on top right make date and preset in on that day but you can
    switch it to days before as well and then make it so once you logged it it will remember it".)
    Varsity Home with no plan published is the normal Home with nothing in it: the week strip with
    empty days, today marked, "Nothing scheduled for today." and the coach's note at the bottom,
    never a "No plan published yet" message. (2026-12-05: "in home screen instead of no plan
    published do everything there should be just empty", "there also should be note from coach".)
    The team's real past training stays in the app: the HUBC fall sheets (weeks 1 to 12) and their
    published lineup sheets are on the calendar, put back by `db/varsity_restore_fall_2026-12-05.sql`.
    What the 2026-12-05 erase was for is the 8x500m boards and the water results, not the plan.
    The 5k erg test of 28 Sep is back as the team's board, all 27 results, a rower who has joined
    since on their own account (`db/varsity_restore_5k_2026-12-05.sql`). (2026-12-05: "can you make
    there the 5k we did do you still have the data it was end of september".) The other erg tests
    on the HUBC sheets are boards too, each on the day it was rowed, year included: the 30'@20s of
    26 Oct and 2 Nov 2026 under Erg, and the 6x500 (7 Mar 2026) and 2k (9 Mar 2026) of the year
    before. Every rower on the team has them on their own account (the nicknames: Fark, Mike, Sam,
    Richard, Jack Hk, Alexander Fretz, Jonathan cleugh, Teddy P), and anyone else's move onto their
    account when they join with that name. They are only in Workouts: no session is switched to
    Team board for them, so the calendar, the Log editor, winter points and the statistics are as
    they were (`db/varsity_erg_tests_2026-12-08.sql`). (2026-12-08: "make sure the app doesnt crash
    or that it would influence somethign else its just in workouts and log it to the dates of the
    test with year aswell", "names are correct".) Home names no block: no "HUBC FALL 2026" and no "Week 10 of 15" over the week. A flex day
    the sheet colours green, yellow or red keeps that zone's colour. (2026-12-05: "put there the past
    real training and lineups there were in past weeks", "dont name the blocks though just when
    somebody click the calendar they will see it there".)
    The app opened from the home screen never shows the website: signed in, it opens the app; signed out, the sign-in
    screen, also after Log out (`lib/installedApp.ts`). (2026-12-05: "when you put in on home screen
    and you signed in it will straight go to app without website just show the animation and be
    there".)
    Not even for a split second: where it opens is decided before the page is drawn. Anyone on a
    team opens on Varsity Home with the oars intro (the owner too, who has the console and Match);
    no team, Match. (2026-12-05: "on my phone it still first shows the webpage", "when the app opens
    it is smooth and even for me it opens in varsity with the animation".)
    Every opening, not only the first: the phone may keep the app's session from one opening to the
    next, so an opening is told by how the page was loaded, never by a flag left in storage.
    (2026-12-05: "still when i open the app from homescreen it showes the webpage for like 30 seconds".)
    Leaderboards has a dropdown at the top left, beside People and Groups: Time trained, or one
    of the Types a workout is logged as (Erg, Water, Weights, Core, Stretching, Run, Bike,
    Other), solid school colour once one is picked. (2026-12-05: "in leaderboards make it also like on top left filter and you can put
    there like all of the types of workouts", "dropdown filter".)
    The dropdown's first choice is "Time trained", not "All workouts": every workout added up by
    time, with no Distance and Time switch, because it mixes bike, erg and the rest. Every single
    Type keeps Distance and Time as it was. (2026-12-05: "all workouts just do time now it shows
    kilometres rowed and it's confusing", then "the singular works and instead of all workouts do
    time trained and there it will be just time otherwise make it as it was".)
    Winter points counts at most one Weights session a day (a second one is "2nd today", 0), in
    the defaults and the HUBC event. (2026-12-05: "cap the wight to 1 a day".)
    A workout's photo is there when someone opens it: a calendar or Workouts list fetches its photos
    as it opens, a photo already seen comes from the phone without downloading again, and one that
    fails is tried once more before it is left out, never a grey box that never fills.
    (2026-12-05: "sometimes when i click ohter people the picture dont load or it takes long to load
    them".)
    Your own workout can be changed or deleted wherever it opens (the calendar, a Workouts list,
    the standings): a pencil at the top right of its screen opens the Log tab's editor on it,
    with Save changes and Delete; someone else's has no pencil. (2026-12-06: "make so in the app
    you can edit the workouts or delete them after you logged them when you click on them in
    calendar or elsewhere".)
    A workout can't be saved without a picture, the monitor scanned or a picture added, except
    Core and Stretching; Add picture carries the red star where it is needed. (2026-12-06: "make
    it so the picture is required in order to log the workoout except core and stretching".)
    A session the coach gave options for carries the Winter points i beside its name, on Home, in
    the day detail and in the Log editor, and it opens his options in his words, one per row: the
    winter sheet's Threshold (orange) and Threshold w/shifts (red) days open his threshold lists
    (`components/varsity/SessionInfo.tsx`, the plan's `info`, weeks 13 to 18 in
    `db/varsity_winter_break_2026-12-06.sql`, applied). (2026-12-06: "can you put there like an i
    sign same as in winter points for both trashold and the red one and there you will show the
    workouts that he wrote there".)
    Home's week strip and month page through every published block, one after the other, never
    only the block holding today: on the fall block's last day the winter weeks after it were
    missing. (2026-12-06: "i dont see it the app look a tit i opened it on a window".)
    Varsity has a profile photo and a short bio: offered at first sign-in in the athlete setup,
    never required to continue, and after that changed only in Settings, Edit profile, never by
    tapping the photo on your Profile. Teammates see both on your card. (2026-12-06: "make it so
    a person can set up profile picture and short bio", "make it so its just in settings for
    those who have the account", "when they sign in for the first time make it optional".)
    The photo is the person's picture everywhere they are listed, never the head-and-shoulders
    glyph while a photo exists: every row on the Team list (and the coach's) carries it. A tap on
    a profile photo (a teammate's card, your own Profile) opens it full screen, like Instagram;
    it never changes it. (2026-12-06: "when i click team now instead of the head and shoulder
    icon i will see the profile picture", "i dont see it there now", "make the profile picture
    clickable so it expands".)
    Physical therapy is a Type in Log workout only while your Profile status is Injured: the last
    chip, after Other, orange like the Injured status, asking minutes and a picture. In winter
    points it is 50 a session, "Injured only" in the rules (`db/varsity_winter_pt_2026-12-07.sql`,
    applied). (2026-12-07: "it counts for 50 points and the status for the people must be injured
    so normal people wont have the option to log it".)
    The Type chips fit three rows on any phone: their sides follow the box's width, the same as
    always from a 390px phone up and a little narrower below it, never a fourth row for one chip.
    (2026-12-07: "can you make it that in type it will fit in 3 rows", "surely you can make it
    adaptable".)
    An erg log (and the BikeErg's, the same block) takes two pictures through Add picture, the
    plain button with no AI: the first fills the first place, the next the second, two can be
    picked at once from the gallery, and with both in Add picture is greyed. The Scan only ever
    reads the first. Both show as tiles with an × in the editor and one under the other on the
    workout's screen (`photo_path_2`, `db/varsity_log_photo_2_2026-12-07.sql`, applied).
    (2026-12-07: "next we need to do that people can upload 2 pictures of erg normal way not the
    ai".)
    Other opens a third choice, Cross training, after Cross country ski. Its name is never built
    for you: What did you do? stays empty until you write what you did (on a flex day a box under
    the choices), and Save waits for it. It counts as Marco's rules say, 1 a minute with heart rate
    inside the week's first 200 cross-training minutes, nothing past them ("Over 200 min")
    (`db/varsity_winter_cross_2026-12-07.sql`, applied). (2026-12-07: "make it so in other you can
    log cross training which is the 200mins a week i think or whats in the rules and people need to
    write there what they did".)
    Those 200 minutes are Cross training's alone: a run, a bike, a cross country ski or
    miscellaneous cardio gets its table points (0.75, 0.75, 0.3, 0.5, 0.1 a minute), never 1:1 on
    its own. (2026-12-08: "cross training is only when people click other and cross training then
    it gets the 1:1 until they run out of the 200 mins", "everything has their points".)
    But every workout that isn't rowing and counts by the minute (Run, the three bikes, Cross
    country ski, Miscellaneous cardio) can be logged 1:1 when you pick it: under Winter points in
    Log workout two tiles, the activity and 1:1, each with what it scores for the minutes typed,
    the activity picked until you tap 1:1, and on the right of 1:1 the week's cross-training
    minutes still left ("155 min left"). 1:1 takes from the same 200 as Cross training, with
    heart rate; past them the rest counts at the activity's own points, and with none left the
    1:1 tile is greyed (`wp_one_to_one`, `db/varsity_winter_one_to_one_2026-12-09.sql`, applied).
    (2026-12-09: "make each workout except rowing an option to be logged as 1:1 aswell like the
    bike or run there will be option to log 1:1 and people will see how many from the 200 points
    per week they have left", then look C of four: "build c but put the 155 on right next to the
    1:1".)
    A session logged straight from the coach's plan counts in winter points like any other. A flex
    day opens with no Type picked (Run used to be, and a plan UT1 went in as a run with no minutes,
    0 points), and its Minutes come from the plan when the plan names one amount ("3x15' UT1" is
    45, a range like "60-90'" is left empty). A prescribed erg session counts as its zone (UT1 as
    Erg UT1, Hard as a hard workout), never Erg UT2 by default. While the points count by the
    minute, Minutes carries the red star and Save waits for it (Metres on the water). A log saved
    before you joined a winter team counts as what you picked. (2026-12-07: "when they log it
    straight from the plan coaches did like ut 1 or ut 2 it counts toward points aswell now a person
    did 45 mins ut 1 and it didn't log", "make it so person needs to press erg or bike from coaches
    session you preset there run".)
    A physical therapy session that day lets Core and Stretching count without the 60 cardio, and
    the Rules and prizes say "60 cardio or physical therapy that day". Core and Stretching are kinds
    of their own, never Weights: their own name and colour in the calendar, the day's list, a
    teammate's Workouts, the Log tab, the workout's screen and Compare, and their own rows in
    Training mix and under Time per person in the statistics, yours and the team's, with Physical
    therapy beside them. A log saved under a hand-added activity (the live event's own
    "Erg UT1" or "Stretching") is stored as the sheet's activity, so it counts and shows as that
    (`db/varsity_logs_wp_key_2026-12-07.sql`, applied). (2026-12-07: "make it so stretching and core
    counts when the person did 50 mins physical therapy", "when you log core and stretching on
    calendar it will show as core and stretching in calendar and don't mix core and stretching into
    weights it's separate".)
    The full week's x1.2 asks for one hard workout: the erg Hard workout, or a water session logged
    with the zone Hard, which still scores its km; a hard run does not. The Hard workout itself stays
    erg only (`db/varsity_winter_hard_zone_2026-12-13.sql`, applied). (2026-12-13: "why isnt the
    multiplier working when sam woodgate has done 6 days at 150 points", "hard workout is only erg",
    "water hard counts aswell".)
21. **No features, stats or links nobody asked for.** No "Add to Home Screen" prompt either:
    UNIsport is going on the App Store. (2026-09-22: "we don't want the telemetry there now";
    2026-10-11: "I don't need to connect it"; 2026-10-16: "it will be on app store why would
    we do this".)
22. **Demo data looks real and varied**: different gyms, concentrations and names, never
    everyone at Malkin studying economics. No friends' real names in screenshots. (2026-09-16:
    "I don't just want everything Malkin … i want different stuff".)
    The account a walk or a video is shot on has a made-up name, and so does anyone called
    Martin Houska it meets (the first card on Match): Lucas Bennett, Ethan Hale, Oliver
    Grant, through `db/shoot_names.sql`. The owner's name is never on the Match tab twice.
    (2026-10-18: "do a fake name and not Martin Houska, then we will shoot it", "also make
    sure that my name is not there twice".)
    Varsity is for real now: no demo season, no worked examples and no made-up training,
    stats or names on any Varsity screen; empty is empty until the team logs. A teammate's
    calendar shows their own sessions and photos. The walks keep their example data, which is
    gone when the walk ends. (2026-12-04: "no demo we are doing it for real now just the
    varsity".) That means the live database too, not only the code: the old fall season (the
    HUBC sheet and demo season's plan, the 8×500m boards, water race results, 5k results,
    lineups) was still in the tables and is erased by `db/varsity_erase_fall_season_2026-12-05.sql`.
    (2026-12-05: "i still see 8x5000 meteres and resuts from water also i seee some water
    workouts that should be erased".)
    For real also means the team is only the people who joined it: no hand-typed roster (the
    HUBC sheet with Cameron Beyki and the rest), no "Which of these is you?" or "Pick your name",
    since your account is your place on the team and your boats. A walk's example crew uses
    made-up names. No tools that were there to test the app either: no Replay athlete setup, no
    Replay onboarding. What the setup asked (photo, name, class year, sex) is changed in
    Settings, Edit profile, in Varsity Mode too. The coach's page on a rower has no Past
    workouts. (2026-12-04: "remove all the features that we had to test the app like replay
    athletes set up and in setting make it so i can change my name", "delete the people in the
    team like cameron beyki ... why is there choose your name now we are doing it for real",
    "the which one of these is you? remove this and also past workouts".)
    Someone who signs up from a team link goes straight into Varsity and is never sent to the
    student onboarding, not by the installed app opening on Match and not by a "set up the
    student side" offer on the waiting screen. The student side comes later. (2026-12-04: "make
    it so people from the link sign up straight for varsity and not the student".)
    A team link lets you straight in as an athlete: no request, no waiting room, nobody
    approves you (`db/varsity_link_lets_you_in_2026-12-04.sql`). (2026-12-04: "make it so
    whonever i send the link can be a athlete in team and i dont need to verifu him", "who
    is waiting approve them".)
    What Varsity does offer is the student side's waitlist: one row in Varsity Settings, "Student
    mode" with a "Next semester" tag and Join waitlist, then "✓ On the waitlist"
    (`components/settings/StudentWaitlistRow.tsx`). It writes onto the same waitlist as the public
    page, never into the student onboarding. (2026-12-04: "make it so they can join the student mode
    coming next semester so that will add them to waitlist".)
    The landing has no "Open the app": its Log in always signs out whoever is still signed in on
    that browser, so you can change account, and a session whose account was deleted signs
    itself out instead of sending you into an app you can't use. (2026-12-04: "also dont have
    the open the app i was signed as martinhouska 701 and then you deleted account and now i
    cant swap and it wants me to go straight to the app".)

## Coach screens

23. **Plain lists.** No podium, medals, emoji or progress bars. Places 1, 2, 3 may be gold,
    silver and bronze number badges. (2026-09-27: "Don't put medals and other emojis there";
    2026-10-01: "don't put the progress bars anywhere, it's for coaches so make it simple".)
24. **Walks and tours explain only what isn't obvious.** Coaches get the how of a workflow, not
    every button. (2026-10-04: "nepotřebujeme vysvětlovat každý button".)
    The captain's console reads the team like the coach's: Team statistics, the week on the Team
    tab and its Full statistics, add up every workout the team logged (Log workout, the plan, the
    scan) for the captain too, never a dash because the reader is a captain. (2026-12-07: "i looked at
    capitain console and there are no workouts under team statistics can you count there the stuff
    we upload like from log workout".)

## Marketing, social and video

25. **Copy uses the owner's own words and the site's tone, one simple message.** No invented
    taglines. Dictated copy goes in as he said it, with only typos fixed. (2026-09-22: "use the
    tone from my website so its not generic ai slop"; 2026-09-28: "just 'find your ideal
    training partner.' Just a text.")
    A campus poster asks the reader his question, "Looking to find somebody to train with or meet
    new people?", then says it is based on your interests and makes the gym more fun. The posts'
    "Search for training partners. Find new friends." is too generic for a poster. Its call is
    "Waitlist open." and "We will be launching next semester.", never "Get in early." or the
    Harvard line (`scripts/posters/posters.mjs`). (2026-11-07: "this is really generic make it
    more like this and cut it get in early unisport is launching".)
26. **The app is described by matching first, for every student**, never as a rowing app.
    (2026-09-20.) The Instagram posts are the student side; no Varsity or Coach post until the
    owner asks for one by name. (2026-09-22: "no, student first"; 2026-10-23: "no not varsity
    we want to continue on the student side".) He named one on 2026-11-10: the grid is the
    Launch post (it has the profile in it), Match second, Varsity Mode third ("dáme tam ten
    basic kde bude i ten profil pak ten match jako druhý post a pak varsity mode").
27. **Social images: white ground, the real current screen in light mode, a whole phone held
    straight, no logo except on a post's last slide.** Arrows are thin, black and solid (a full line, never dashed: tried
    for a few hours on 2026-10-22, then "actually do it full lines"), end in a small arrowhead whose
    tip touches the spot, and never point at what explains itself: Follow, or a plan card's
    gym, day and time (2026-10-22: "dont put the plan card text that is easy"). An arrow is a
    straight line from the label to the spot, the label as level with its spot as the labels
    around it allow; never a curve that bends into an S or runs down the phone's edge
    (2026-10-24: "make the arrows better now some of them have strange shapes"). Message gets
    a label only on a profile, for what it leads to: setting up a session (2026-10-22). No small
    label above a slide's headline ("01 Match", "Browse", "Why you match"): the slide opens
    on its headline. (2026-09-22: "Don't put the logo there", "these are old ones";
    2026-09-28: "just make the phone straight … realistic"; 2026-10-22: "smaž to match
    nahoře to z té webovky ten malý text a udělej tu šipku šipkou na konec a udělej ji
    přerušovaně tu čáru".)
    A part of a screen another slide already shows (the calendars on the profile) is a label
    with an arrow on that slide, never a slide of its own. (2026-10-22: "cut 3 and jsut
    describe calendar on second image with arrow".)
    A feature slide labels every feature on it worth knowing, not just one (the Sessions slide:
    the post button, Filters, Search by time, Accept; the Match slide: Filters too, 2026-10-23:
    "for the first card, also do a filter"), and the screen shows what a label says: "goes into
    both of your calendars" points at a plan just accepted, never one still waiting.
    (2026-10-22: "put all the features you think are worth doing", "show something when you
    just accepted from other guy and say it goes to both of your calendars".)
    A label keeps the feature's own short name, close to the word on the screen, with a verb
    added where it reads more naturally: "Send a message" on Message, "Plan a session", "Build
    memories", "Find a mentor", "See why you match". Never a new name made up to dodge the
    screen's word ("Say hello", "Look back", "Only what suits you" were tried the same day and
    reverted). Match is named on the Match slide, on the left, its arrow on the interests a card
    shares with you. (2026-10-22: "match do it on left adn pointing to intersts etc and on the
    right name it differently and in second dont name it message its obvious", then "actually
    name is close as it is jsut add verb there this is bad so back as it was".)
    On the Match slide the name is "Find people" now, the owner's own (2026-10-23). A label
    whose sentence says it all has no name over it: the plan just accepted is "Once you accept
    the session, it goes into both of your calendars.", alone, never under "Both calendars".
    The lines are the owner's dictated words when he gives them, with only the grammar fixed.
    (2026-10-23: "don't name it 'Both Calendars.' Just write there once [you accept] the
    session, it goes into both your calendars".)
    When he writes the labels himself, his names stand over the screen's word ("Search
    similarities", "Rack up points", "Snap a picture"), and a label missing from his text is
    off the slide. (2026-10-24, both posts rewritten: "can you change the text for this?")
    A post's last slide carries the logo, top to bottom: the name UNIsport as the site writes
    it, the U mark, "Get in early." on one line and smaller than the other headlines, "UNIsport
    is launching at Harvard University first.", then "Link in bio". The slides before it stay
    without a logo. (2026-10-29: "put the logo there in the last thing and like get in early",
    then "the name unisport then the logo then get in early on one line and smaller".)
    Nothing on a post looks like a link or a button when it can't be tapped: no blue pill with
    the address. The waitlist is "Link in bio", in plain words. (2026-10-29: "jestli to nejde
    tak tam nedavej neco co vypada jako odkaz ale neni rekni link in bio".)
28. **Video sound is soft**: instrumental songs only, no aggressive sound effects, none at all
    except the connecting moment. Real downloaded sounds, never synthesised. No speed changes.
    (2026-09-22: "dont want the sounds to be aggressive rather … smooth"; 2026-09-27: "skip all
    sound effects because they're distracting".)
    The intro's sound is only what the owner lists: a mouse click on the two presses (the one in
    his 25 Oct video, kept as it sounds there: "tenhle mouse click"), a normal pop as the three
    tiles pop up, the same pop on each letter of UNIsport at the end. No
    whooshes, no push. When he asks for sounds, look first in the reels he uploaded
    (`C:\VideoEditing\references\reels`; reel 01 plays its effects alone, so its click and pops
    come out clean), never only in the libraries. (2026-10-24: "I want some sound from some reel
    that we put in", "that's all I want for sound".)

## Walks (the tutorials)

29. **What a walk lights works when you tap it.** A tap on the lit control does what it says
    (the invite card's Accept accepts, the leaderboards' arrows switch the competition), never
    a silent Next. After an answer the walk runs on by itself to where the answer lands: Accept
    goes straight through "You're on" to Upcoming sessions on the Profile, no Next in between.
    The app walk's closing card stays on the leaderboards, and Done takes you to Match; the
    finger never taps Match. A screen the walk stops on is never empty: with nothing real on
    it, the walk shows example data (Sessions board, house race, invite chat) that is gone
    when the walk ends. (2026-10-18: "add tap on the message", "when you tap add to calendar
    i want it to go all the way automatically", "when you click the competition it clicked
    badly", "at the end you stay in the leaderboards and say that is all … dont tap the match
    after that", "for the sessions add data there".)
    A tap on the leaderboards' arrows switches the board and the light stays where it is,
    also while the new board is counting and on a board with nobody on it: it never shrinks
    to the arrows and grows back, and the caption never jumps. A stray tap elsewhere in that
    light (a house, the gap beside an arrow) does nothing; Next moves on. (2026-10-18: "when you're supposed to click on leaderboards
    it clicks differently, so fix that and make sure it's smooth".)
30. **A walk never opens on its own.** Not the first time you sign in, not on Varsity, not in
    the Console: it runs only from Take the tour in Settings. (2026-12-05: "make tutorial just
    in setting not automatically".)
