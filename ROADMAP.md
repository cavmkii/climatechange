# Roadmap

What is planned, what is decided and what is only an idea. Status was checked against the code on 2026-12-27.
How things work today is in the game doc; why, in [DECISIONS.md](DECISIONS.md).

**Status:** ⬜ not started · 🟨 in progress · ✅ done

---

## Build order

| | Step | Status |
|---|---|---|
| 1 | Habits (called tricks at first) for the Barbarian and the Weather mage | ✅ |
| 2 | Shuffled Valley, two more regular bosses, a second final boss | ✅ |
| 3 | Level-by-level table to 60 for all nine classes, agreed before any of it is built | 🟨 Proposed in [LEVELS.md](LEVELS.md), waiting for an answer |
| 4 | Make the stats compete. Then levels 1–20 with their camp unlocks and item slots, cap at 20, and the best-gear list | ⬜ |
| 5 | Highland moors and the drowned town, cap 40, then reactions | ⬜ |
| 6 | The cave and Thawing ice, cap 60 | ⬜ |

Stop after each step so it can be played.

---

## Decided

### 1. Character progression

| Item | Status | In the code today |
|---|---|---|
| Level cap of 60, about 40 hours or 120 runs. First run ends around level 5 | ⬜ | Cap is 10 |
| Something new at least every 2 levels, something big every 10. Mostly options, not bigger numbers | ⬜ | |
| Cap goes up with the regions: 20, 40, 60 | ⬜ | |
| Characters above a region's range are scaled down but keep every ability. Friends below are scaled up | ⬜ | |
| Existing characters keep everything they have | ⬜ | |
| Habits: Barbarian and Weather mage, 12 each | ✅ | |
| Habits: the other seven classes | ⬜ | Waiting for feedback on the first two |
| Final talents, at 60 | ⬜ | |
| Subclass at 5, so the first run ends with that choice | ⬜ | Opens at 4 |
| Talents start at 10 | ⬜ | At 6, 8, 9 and 10 |
| Abilities up to level 10 are learned on level-up, during a run. After that, trainers at camp teach new ones | ⬜ | All learned on level-up |
| Item slots open across the levels. Existing characters keep all of theirs | ⬜ | All twelve from the start |

**Camp unlocks.** Trainers and other characters arrive as you level and teach you new abilities and camp unlocks for scrap. Unlocks are shared by all of a player's characters. Levels are the suggested ones.

| Level | Unlock | Status | In the code today |
|---|---|---|---|
| 1–5 | Setup, payoff and interrupt, all within the first run | ✅ | All three by level 3 |
| 5 | Subclass | ⬜ | Opens at level 4 |
| 10 | First talent | ⬜ | Opens at level 6 |
| 15 | Crafting bench | ⬜ | New stats and new effects can already be bought with scrap from the character window |
| 20 | Mount, outside combat only | ⬜ | |
| 25 | Second habit slot | 🟨 | The rule is in; the level can't be reached yet |
| 30 | Reactions, with a first small macro | ⬜ | |
| 35 | Scout: choose between two forecasts | ⬜ | |
| 40 | Faster mount, and the shared party board | ⬜ | |
| 45 | A way back: reach one lost area per run. It takes a different form in each region. In the cave it’s a lantern that relights one area | ⬜ | |
| 50 | Third habit slot | 🟨 | As the second |
| 60 | Final talents and the hardest weather | ⬜ | |

Mounts and the way back must not make it possible to kill all six bosses.

### 2. Reactions

The core late-game system, from about level 30. Nothing is built.

**Editor**

| Item | Status |
|---|---|
| A visual editor like ArcGIS ModelBuilder, where each output feeds the next step | ⬜ |
| Blue ovals are inputs: a party member's spell, or something happening in the fight | ⬜ |
| Yellow boxes are my abilities | ⬜ |
| Green ovals are results, such as Soaked or Cracked on the target. A result can feed anyone's next ability | ⬜ |
| Conditions sit on the arrows: "only if it's a boss", "only above 40 Rage" | ⬜ |
| Shared party board: everyone's macros in one diagram | ⬜ |
| Problems flagged before the fight: loops, links that can't fire, two players after the same setup | ⬜ |
| Practice dummy where each step lights up as it fires, with slow motion | ⬜ |
| Ready-made macros for every class | ⬜ |

```mermaid
flowchart LR
  A(["Weather mage: Downpour"]):::input --> B(["Soaked"]):::result
  B -- "only above 40 Rage" --> C["Barbarian: Big Finish"]:::mine
  classDef input fill:#9cc7ee,stroke:#2c5f8d,color:#000
  classDef mine fill:#f6d667,stroke:#8d6f1c,color:#000
  classDef result fill:#a5d79a,stroke:#3b7a2e,color:#000
```

This chain already works by hand: Downpour leaves Soaked, and Big Finish uses it up.

**Rules**

| Item | Status |
|---|---|
| A person always starts the chain | ⬜ |
| Never automated: interrupts, taunts, dives, leaps, flasks, defensive abilities. Instant abilities only | ⬜ |
| Starts with 1 macro of 4 steps, grows to 3 macros of 8 | ⬜ |
| Each macro fires once per chain, and each player adds at most 2 links | ⬜ |
| Links ignore the global cooldown but use the ability's own cooldown, cost and range. About 0.25 seconds apart | ⬜ |
| First reaction hits at 75%, each later one 10 points more. The same chain on the same enemy within 30 seconds is 25% weaker each time | ⬜ |
| When two reactions want the same setup, the order on the party board decides, the same way on every PC | ⬜ |
| One key holds my reactions back, another swaps between two saved boards | ⬜ |
| Macros are data and never run code | ⬜ |
| Each link looks bigger and sounds higher. Long chains end in a finisher. Afterwards, the longest chain and what stopped the others | ⬜ |

**Bosses that need chains**

| Item | Status |
|---|---|
| From about level 30, some bosses have a guard that only breaks after a chain of a set length | ⬜ |
| 3 links at first, and party size plus 2 on the hardest weather. Computer allies count | ⬜ |
| Some guards need a certain setup, or links from different players | ⬜ |
| A chain can’t break two guards in a row on the same boss. This is separate from the damage penalty for repeating one | ⬜ |
| Ready-made macros can break the early guards, also when playing with the computer | ⬜ |

### 3. Regions

Rule for every region: it must lose ground in a way no other region does.

Bosses and arenas are made by hand and shuffled each run: which six of about eight bosses appear, where they are and how high the ground is. Each region has two possible final bosses, and you see which one from the start.

| Region | Levels | How it loses ground | Status |
|---|---|---|---|
| The Valley | 1–20 | Flood, rockslide, wildfire | ✅ |
| Highland moors | 15–30 | Peat fire travels underground. It isn’t announced: smoke rises in several places and you judge where it will surface. Mist cuts how far you can see. If a prototype doesn’t feel different from wildfire, the moors change | ⬜ |
| Drowned town | 25–40 | A reservoir in drought. Each kill lowers the water and opens streets, but some bosses need deep water and leave as it drops. Healing springs dry up too | ⬜ |
| The cave | 35–50 | Each wave puts out the lights in some areas. You can still go in, but enemies are stronger and one person has to carry the lamp. One large cavern, because the ground can only have one height at each spot | ⬜ |
| Thawing ice | 45–60 | Paths break as it melts, but old things thaw out: you lose ground and gain bosses | ⬜ |

The Valley in detail:

| Item | Status |
|---|---|
| Flood, rockslide, wildfire | ✅ |
| Six regular bosses and the Assayer | ✅ |
| Shuffled layouts, each checked as playable | ✅ |
| Two more regular bosses: Mother Comb, the Lockkeeper | ✅ |
| Second final boss: the Almanac | ✅ |

---

### 4. Best gear for your level

In the spirit of the WoW Forever add-on [Forever Leveling BiS](https://www.curseforge.com/wow/addons/forever-leveling-bis). Asked for by the user. It comes after the stats have been made to compete. The rows marked "proposed" aren't agreed yet.

| Item | Status | |
|---|---|---|
| **First:** split Power into ability damage and basic attack damage | ⬜ | The code already has a separate modifier for each |
| **First:** raise Haste or replace it | ⬜ | |
| **First, the aim:** no stat is best for more than half of the 27 subclasses, and the top two are within about 15% for each | ⬜ | To be measured with simulated fights |
| The top three items for every slot, each with a reason, from your subclass, abilities and habits. Within 5% is a tie, and nothing is called the best | ⬜ | |
| Where each one comes from | ⬜ | The boss, its real odds, and whether it's in this valley |
| A score on every item: how close it is to the best you could have in that slot now | ⬜ | Goes in the comparison tooltip, which is already in |
| How many upgrades each boss could give you, on the planning map | ⬜ | |
| Pin a piece straight from the list | ⬜ | Proposed. Uses the wish list, which is already in |
| Scores for playing alone and in a party, since combos and healing change what is good | ⬜ | Proposed |
| Scores measured by simulated fights, not set by hand, and measured again when the balance changes | ⬜ | Proposed |
| Change how much each stat counts | ⬜ | Proposed |

Why the stats come first: for damage classes twelve Power items add about 13 damage a second and twelve Haste items about 5, so today the list would say Power nearly everywhere.

---

## Ideas, not decided

- **Classes:** Mesmer (steals resource, punishes casting and attacking) is next in line, then Necromancer and a Dark Knight tank.
- **Subclasses:** Enchanter for the Ranger, Leper and Huskar for the Barbarian, position swap for the Weather mage, bear form for the Druid. Original versions only.
- **Binder:** one pact that stays between runs. Proposed, not answered.
- **Leech Jar:** soften it, because it slightly hurts most parties. Proposed, not answered.
- **On hold:** Zealot, effects that make setups land faster, changes to Provoke and Worse Company.

---

- **Dropped:** the Salt Coast and the Dust Plain. The High Ice became Thawing ice.

---

## Questions to settle

The ten earlier conflicts were answered on 2026-12-27 and are worked in above. New ones, from the level table:

1. **Habits per region.** At today's 12 per class, four more regions need 432. Proposed: 4 per class and region, 144 in all.
2. **Two guards on one boss.** Someone alone has one macro until level 36, so they can't make two different chains before then. Proposed: no boss has two guards before Thawing ice.
3. **The Binder's lesson at 32** is the pact that stays between runs, which was proposed earlier and never answered.
4. **Bosses in the drowned town and Thawing ice.** One loses bosses and the other gains them. The aim of about four per run has to be measured again for each.

DECISIONS 8 (level cap 10) and 9 (when talents open) will be replaced when step 4 is built.
