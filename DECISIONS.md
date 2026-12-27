# Decisions

**1. A run is a valley of dungeon-like areas you can leave at any time.** Changed on 2026-12-27; it replaced a 12 minute, two-day match, which had replaced the charter's MMO. Six areas each have a boss, and three boss kills open the seventh, the Mint. A bot party takes 18 to 37 minutes to finish one. Relics last for the run; levels, talents and gear last for good. There are no quests. `GAME_CHARTER.md` hasn't been rewritten and conflicts with this in sections 1, 2, 3.4 to 3.7, 3.9 to 3.12 and 4.

**2. Rising water is based on elevation, and killing bosses raises it.** Ground height lives in the sim (`world.hills` in content). The river comes up after the first boss and again after the third, with two minutes' warning, and drowns any boss still standing on low ground. So the order you pick matters, and one run can't reach everything. Rejected: a clock from the start of the run, which would punish a slow or interrupted session.

**3. Demo runs entirely in the browser.** Same sim and bots as the headless tests. There is no server; see 19 for how people play together without one.

**4. Role modifiers apply only in a party.** Otherwise a lone Mender needs 50 seconds per normal enemy.

**5. Enemies match the party's level when they appear, and low-level enemies are softer.** Difficulty comes from four weather stages, plus a set health and damage increase for each day's boss. With those removed, equal-level fights still meet the charter's section 3.1 and 3.2 targets, and tests check that.

**6. No trigonometry in the sim.** Those functions can differ between browsers. Facing is a direction vector.

**7. Nine classes replace the charter's four.** Two tanks, one healer, five damage and the Duo, which does both. They began as named characters; since 2026-12-27 players name their own. A payoff accepts either of two or three setups. With one each, classes formed closed pairs and some groups got half the combo damage. Boss fights now get 16 to 20% of their damage from combos in every pairing tested.

**8. Vermintide is the reference for gear and levelling, not combat.** Combat stays tab-target. Each character keeps a level (cap 10), talents and gear. Matches pay XP and a boss chest, and winning opens the next weather stage. Relics found in a match improve the chest odds. Since 2026-12-27 the boss chest is gone. Loot comes from bodies, and each boss has its own list (see 27).

**9. Talents are five forks, at levels 4, 6, 8, 9 and 10. The first is the subclass.** Three subclasses per class. Each gives two abilities no one else has (levels 4 and 8) and its own choices at 6 and 10; later forks are either-or. Changing is free outside fights, and abilities from another subclass leave the bar. Rejected: the three-path passive tree, where points added up and little was given up.

**10. All items share one stat total (charter 3.10).** Since 2026-12-27 there are eleven places to wear things: weapon, head, shoulders, chest, cloak, hands, legs, feet, ring and two trinkets. Each stat point is worth 3/11 of what it was, so a full set adds up to the old total. The same effect worn twice counts once. Rarity adds an effect, or for storied weapons a changed ability with a cost. There is no item power number and nothing gates on gear. A second weapon or shield made it twelve places on the same day, and stat points were scaled down by 11/12 to match.

**11. Hordes, grabbers and banter are off by default.** They came from reading the Vermintide reference as a combat one. Switches are in Tuning.

**12. Progress saves to the account when the page offers it, and always to the browser.** The page trusts its own save, so someone could cheat. Fine among friends. Superseded in part by 17.

**13. Basic attacks repeat by themselves.** They run on a swing timer outside the global cooldown and take no place on the action bar (see 22). They start when you right-click an enemy, press T or are hit. Druid and weather mage must stand still for it. Abilities no longer compete with a filler, so roughly half of sustained damage is automatic at level 10 and all of it is at level 1.

**14. Characters start with only the basic attack.** Abilities open at 2 to 6, with the interrupt at 3; the subclass at 4 with one ability and at 7 with its second; talents at 6, 8, 9 and 10. Druids, who have no interrupt, run a level later. XP is paid as enemies die, so abilities arrive mid-match. Rejected: paying it at the end, which would mean a full match of nothing but auto-attack. Content is checked so that no talent changes an ability that hasn't opened yet.

**15. Enemies drop loot, which can be worn mid-match outside combat.** The bag holds 40. Everything you find is made for your class, with your class's names and effects, and nobody else can find it. Items still share one stat total (charter 3.10); what makes loot matter is effects, quick and heavy weapons, and stats that are worth about half again as much as before. Flasks reset each match. Losing keeps everything picked up.

**16. The Duo is one party slot with two bodies.** They share health and a balance meter between the fighter's rage and the healer's care. The fighter is the body in the sim. The healer's position is only drawn, so the two can't be targeted or hit separately. Rejected for now: two real bodies, which would need two health bars, enemy targeting for both and a way to steer the second.

**17. A game is a friend group, with one character per person.** Each person writes only their own record and everyone can read all of them. Weather stages open for the group when anyone in it wins. Supersedes one save per class.

**18. Friends' characters fight in your solo party with their own level, talents and gear,** held between one level below you and three above. With no lower limit, a friend who hadn't played made early matches unwinnable. With no upper limit, a level 10 friend would play the match for you. Hired help fills empty places and is always one level below. They earn a quarter of the match's XP for their owner (see 20). In live matches enemies use the average level of the people playing, and anyone below it earns 25% more XP per level of gap.

**19. Live matches send presses, not world state.** Every browser runs the same deterministic match. One browser orders the presses, and another takes over if it leaves. Browsers compare a checksum every 5 seconds and reload the match if they differ. Characters are played by the computer until their owner walks in. Up to eight can play; past four, enemies gain health. Rejected: a server, because the page can't run one. The cost is that nothing stops a modified browser from cheating.

**20. A character earns XP when a friend brings it along.** A quarter of the match, collected by the owner at camp. It can't lift a character past the level of the friend who played; above that it only fills the bar. So being popular never beats playing. Each person writes only their own record, so the friend logs a running total and the owner collects the difference. Loot isn't shared this way.

**21. No two people in a group play the same class.** There are nine, and a match holds eight. If two pick at once, the later one chooses again and keeps their level.

**22. Controls and layout follow World of Warcraft: Forever,** from a screenshot and published key lists, with our own art. Player and target frames sit low and centred around the resource and swing timer; objectives are under the minimap. Left out on purpose: threat and damage meters, extra action bars, chat tabs. Unlike there, a new ability goes in the first empty slot when learned, because levels come fast mid-match. That happens once per ability, so moving it or dragging it off sticks. Space jumps, and pressing it twice dives about 5 m the way you're moving, every 5 seconds. A/D strafe and Q/E turn, with a switch for the other way round. Different from it: abilities are learned on level-up with no trainer, because a match is 12 minutes; and heals go to a chosen friend, separate from your enemy target.

**23. Bodies stay until looted, and loot can be taken one piece at a time.** Each person still has their own loot. Taking a piece is a rule in the sim, by item id, so two quick clicks in a live match can't take the wrong thing. Going home collects anything of yours still on the ground.

**24. A shared match has a code.** Six letters and numbers, without ones that look alike (no I, L, O, 0 or 1). Each match runs in its own room named by the code, so people from different groups can meet in one, and two of the same class can play together there. The group still sees "Join them". There is no list of matches: the code is the only way in from outside. The page can only reach people it is shared with on claude.ai, so a code does not replace sharing the page. Joining with no account would need the game hosted elsewhere with a relay.

**25. Combat effects are only drawn.** They live in `client/fx.ts`, read the sim's events and never change it, so browsers may draw them differently. Sparks come from one fixed pool and the number of other effects is capped, lower on phones. Ground warnings keep their exact size and timing.

**26. Going home is free, and the run waits.** Six seconds without being hit, from anywhere. You keep everything, including XP and progress to the next stage: six bosses on your highest stage open the next one, or one finished run. Playing alone or with the computer, the run is kept in the browser and carries on where it was. With other people in it, the computer takes over your character and they play on. A kept run is dropped when an update changes the content. Rejected: losing unbanked loot on leaving or dying, which is what "exfil" means in extraction games, because it punishes exactly the short session this is for.

**27. Loot chances are shown, and they are the real ones.** The guide (L, or Loot at camp) reads the same table the drops are rolled from, and a test compares the two over 4,000 kills. Storied pieces come mostly from named bosses, at 10% each plus 1.5 points for each point of loot luck and 3 for each stage. That tops out at 28%, or 33% with Magpie's Eye. Luck is bosses killed this run minus times the whole party fell. That is the only cost of a wipe, and it is what makes staying in one run worth more than starting over.

**28. Tab only picks what you can reach.** On screen and within your longest attack, or 10 metres if that is shorter, nearest first, then outward, with anything behind you last. An ability pressed with no target looks within its own range. The 10 metre floor is so melee classes can pick something to walk to.

**29. Bow and staff classes fight hand to hand within 4 metres,** with their own second weapon, automatically. It hits about as hard, works while moving and gives back some resource, so being caught isn't a dead end but isn't better than range either.

**30. Every item is a small model.** `client/art.ts` builds it from slot, class, name and quality. Pictures are taken of the model, and weapons and shields in hand are the same model, so there are no image files. Rejected: drawn icons, which were silhouettes that all looked alike.

**31. Figures are joined into a few shapes before drawing.** Areas hold up to about 125 creatures. This cut drawing calls from about 1,450 to 440 in the busiest place measured.

**32. The Binder is the ninth class, and the only one that changes during a run.** Every boss except the last offers its pact: one ability, one small bonus, one sign on the body and one rule. The last boss offers none because the run ends there. You hold one pact, two from level 9, one more as Many Voices, and swap them freely outside combat among bosses killed this run. Breaking a rule gives 1 Unrest, up to 5: each point is 5% less damage dealt and 5% more taken, and one fades after 15 quiet seconds. Fair Dealer halves that; Bad Faith turns the loss of damage into a gain and keeps the harm. The rules only judge what happens in a fight, so diving across the valley or drinking between pulls is free. All pact numbers are in `game.json` under `pacts` and `rules.pact`; the ability names its boss in `pact`. Each class adds pairings to balance, so further classes come one at a time.

**33. A run is planned, not improvised.** Floods come after the first and third kills. Each of the six bosses guards one relic, dealt at the start of the run with no repeats and shown on the planning map (M). Gantry Jack's height never floods, so he never guards one of the strongest. This replaces relics rolled at the kill and floods after the second and fourth.

**34. It is a Windows program, and there is no server.** The browser version relied on claude.ai for shared characters and live play. Now each PC keeps its own saves, friends connect directly after public relays introduce them, and characters are swapped whenever two friends are online together. The cost: nobody sees a friend's progress until they've both been online, and strict networks can block a direct connection. Mobile controls are gone.

**35. Installing always starts clean, except for saves.** The installer deletes its whole program folder first. Characters live in a separate folder, because losing them at every update would undo the point of levelling.

**36. Hits have weight, but only on your own screen.** Barbarian and Weather mage come first; the rest wait for feedback. The freeze on a hit holds bodies still for 25 to 120 thousandths of a second and the shove moves only the drawing, so the shared match never waits and positions never differ. Size follows importance: basic attacks, abilities, the biggest abilities, then payoffs, which grow while the party keeps landing them within four seconds of each other. Friends' effects are drawn at 40% strength. Screen washes come at most twice a second, below the rate that can trigger seizures, and can be turned off.

**37. The first screen is your characters.** Like World of Warcraft: a list on the right, the chosen one standing in front of you, and Enter. A new player starts by making one, and only then meets the idea of a group. Every character still belongs to one group, made with it unless you join friends by code. The game opens on whoever you played last.

**38. Each run draws a forecast.** Flood takes the low ground, a rockslide the high ground, and wildfire four areas picked at random. It is settled when the run starts and shown on the map, along with which areas go after the first and third kills. Every boss is lost in at least one of the three, and the Mint in none. Ground lost to rock or fire can be left but not entered. The walls of boulders and burning trunks are stand-ins. Replaces the always-low-first flood in 33.

**39. The purse is what a run can lose.** Each boss adds a reward, better the later it falls, and only beating the Assayer opens it. When the whole party falls, the newest reward goes. On Storm and Deluge bosses no longer weaken after a wipe and the third fall ends the run. Everything already found is kept, always. Going home leaves the purse in the run: carry on later and it is still there, start a new run and it is gone. Its storied pieces come only from bosses killed that run.

**40. Relics are narrow.** Thirteen, and each run deals six. Most suit one setup, one role or one kind of attack, and do nothing for a party without it. In boss fights the same relic is worth anything from nothing to about 20% more damage depending on who holds it, and Leech Jar helps a party with no healer and slightly hurts the rest. Nothing gives everyone flat damage, health or haste any more. Supersedes the nine in 33.

**41. A pinned piece gets likelier.** One pin per character. Each time its boss dies without dropping it, the chance goes up 5 points until it drops. Near misses are counted per piece, so changing the pin loses nothing. The map names who wants what.

**42. Difficulty is set by win rate, with players who make mistakes.** The computer plays with slow reactions, misses 18% of dodges and interrupts, is late on a quarter of the rest, and hesitates before pressing. A win is beating the Assayer before the third fall; Drizzle and Downpour let you go on after that, but for the count it is a loss. The six bosses were brought close together first, because two of them caused most falls and two caused almost none. Class chest pieces moved from the Bellringer to the Stag and class weapons from the Wheelwright to Gantry Jack, so the harder bosses are worth fighting.
