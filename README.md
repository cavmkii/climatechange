# Climate Change

> **New work happens in the [Unity repo](https://github.com/cavmkii/climatechange-unity), which is private.** The roadmap, level table and decision log moved there, into `Docs`. This repo stays as the playable version, its installer, and the reference the new C# rules are checked against. The documents as they were are in the history here, at `5558411`.

A co-op fantasy RPG for Windows. Every run draws a new valley: six of eight bosses, one of two last bosses, and different ground. Floods, rockslides or wildfire take part of it after the first and third kills, so you can't have them all.

## Install

Download `ClimateChange-Setup` from the [latest release](https://github.com/cavmkii/climatechange/releases/latest) and run it. Windows will probably say it doesn't recognize the app, because the installer isn't signed: choose **More info**, then **Run anyway**.

Running it again, or running a newer one, closes the game, deletes the whole installed folder and puts in a fresh copy. Your characters are not in that folder and stay. To erase them as well, delete `%APPDATA%\Climate Change Saves`.

## Playing with friends

Create a game and send your friends its invite code. The first time someone joins, a friend already in the group needs to have the game open. After that everyone keeps the latest version of each other's characters, updated whenever you're online at the same time.

There is no server. Public relays introduce the PCs to each other, and everything after that goes directly between them. This means the people you play with can see your internet address, and a few strict networks won't allow a direct connection. Everyone needs the same version of the game.

## Working on it

    npm ci
    npm start          # build and run (run npx install-electron once first)
    npm test           # rules, balance, loot and live play
    npm run friends    # two copies of the game find each other and play
    npm run exe        # build the installer into release/

`packages/sim` is the rules, `packages/content/game.json` every number, `packages/bots` plays absent characters, `packages/net` keeps matches in step and connects friends, `packages/client` is the game's screen and `desktop` the Windows program. Why things are the way they are is in the decision log, now in the [Unity repo](https://github.com/cavmkii/climatechange-unity/blob/main/Docs/DECISIONS.md).

To release: raise the version in `package.json`, update `desktop/release-notes.md`, then push a tag such as `v0.2.0`. GitHub builds the installer, installs it twice, plays a match with it and attaches it to the release.
