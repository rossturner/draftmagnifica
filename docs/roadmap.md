# Roadmap

What Draft Magnifica should do. This is the list to design and build from, so add to it when a requirement is agreed and correct it when one changes.

A box is ticked when the feature works in the site as built. The site can be run locally with `npm run dev` and is not deployed yet. *Proposed* marks a suggestion that has not been agreed. Open decisions are collected at the end.

## What the site is for

Draft Magnifica helps a group organise a game of Twilight Imperium 4th Edition. The group sets the game up together before game day, keeps track of it while they play, and has a record of it afterwards.

The site is public. Anyone can sign in and organise games, so many groups may have games in progress on the same day. Every feature has to work, and stay within the hosting limits, with many games at once.

## People and access

**Organisers.**
- [x] An organiser signs in with Google or Discord. The site takes the verified email address the provider gives, and refreshes it at each sign-in.
- [x] An organiser has an account page where they change their display name, see their email address, sign out and delete their account. The email address cannot be changed there.
- [x] The organiser's display name is filled in as the first player of a new game.
- [x] An organiser can have up to 50 games at a time. The site does not mention the limit until an organiser reaches it.
- [x] An organiser can delete any of their games. They must type a confirmation first.
- [x] An organiser can delete their account. This deletes every game they have created, including games not yet played and games under way, so they must type a confirmation first.

**Players.**
- [x] Players have no accounts. The organiser sends each player a personal link, and the player's browser remembers it.
- [x] If a browser that remembers one player opens another player's link for the same game, it switches to the new player and says so.
- [x] The organiser can copy a player's link again at any time, or reset it, which cancels the old link.
- [x] The organiser plays by opening their own player link while signed in. Their page then shows the organiser controls and that player's steps together. Nobody has to say whether the organiser is playing.

**Viewers.**
- [ ] Anyone with the game's link can view the game page without being able to change anything. The organiser can turn this off.

**Email.**
- [ ] The site sends only transactional email about games, such as reminders, never marketing.
- [ ] The organiser can have the site email each player their link.
- [ ] Players give their own email address if they want emails; the site never takes one for them.

## Creating a game

- [x] Title.
- [x] Date: no date yet, a month, or an exact day, chosen from a calendar.
- [x] Note for players, shown at the top of the game page with no author's name. The form tells the organiser it usually says where the game is and when it starts.
- [x] Expansions: Prophecy of Kings, Thunder's Edge, Discordant Stars, Uncharted Space. The first three decide which factions are available and how many players the game can have. Uncharted Space is fan-made, adds 24 system tiles (4253 to 4276) for maps and can be chosen on its own. Maps can be made from its tiles.
- [x] Players: 3 to 6 with any expansions, 7 or 8 with Prophecy of Kings, 9 with Prophecy of Kings and Thunder's Edge under house rules. Player numbers on the form are not the order around the table.
- [x] How factions are decided, and how seats, the speaker and colours are decided. Each is described below.
- [x] How the map is made. Described below.
- [x] The settings on the game form are shown as rows of cards. Choices that are not built yet are shown disabled and marked "Coming later".
- [ ] The number of victory points needed to win. 10 by default.
- [ ] Whether the site is used to keep track of the game on game day.
- [ ] How many strategy cards each player chooses in a 3 or 4 player game.
- [ ] Which ninth strategy card a 9-player game uses.

- [x] Before the game starts, the organiser can change these settings, and can add, remove or replace players.

## Before game day

### Factions

**Ban and rank.**
- [x] Each player may ban one faction, or decide not to ban. Bans are hidden until every player has decided, then revealed together.
- [x] Each player then ranks at least four of the factions that remain (three in a 3-player game), favourite first. Rankings are hidden until factions are assigned.
- [x] The site draws a random order of players, then moves everyone who did not ban ahead of everyone who did. Each player in that order is assigned the highest faction on their ranking that is still free.
- [x] A player whose ranked factions have all been taken chooses any faction that is left.
- [x] A player can change a ban or ranking until the last player submits.

**Choose from a selection.**
- [x] Each player is offered a selection of factions at random and chooses one of them. No faction is offered to more than one player.
- [x] The organiser sets how many factions each player is offered, and whether players can see each other's offers. New games start with 3 factions per player and offers visible.
- [x] Choices are hidden until every player has chosen.

**Assigned by the organiser.**
- [x] Players do nothing. The organiser gives each player a faction on the game page, in any order, and confirms once every player has one. Players see each faction as soon as it is assigned.

New games start with Choose from a selection, seats at random, the speaker at random and colours matched to factions.

**Organiser entering choices for a player.**
- [x] The organiser can enter a ban, ranking or choice for a player who has not submitted. They cannot do this where it would show them something hidden, such as the factions another player is offered. The page tells them to open that player's link in a private window.

### Seats, speaker and colours

**Seats.** One of:
- [x] Drawn at random when the draft starts.
- [x] Set by the organiser.

**Speaker.** One of:
- [x] The player who got their lowest choice of faction, with a tie going to the player latest in the random draw. Only with ban and rank.
- [x] Chosen at random.
- [x] Chosen by the organiser.
- [x] Decided at the table on game day.

**Assigned colours.** One of:
- [x] Matched to factions: each player gets the colour usually associated with their faction.
- [x] Chosen by players, who rank colours when they choose their faction.
- [x] At random.

### Map

Every game has a board layout from the start, and the game page shows it. The organiser can choose one of the site's layouts, use one from a saved map, import one or change it. The form shows the site's layouts for the number of players as cards, with how many blue and red systems each player places and how many the speaker places first. Until the organiser chooses, a game for 4, 5, 7 or 8 players uses the layout with hyperlanes when its expansions include them, and otherwise the standard layout. System placement is one of:
- [x] Placed at the table: players place the systems on game day, not on this site.
- [x] Placed by the organiser: the organiser prepares the full map from a saved map, an import or the map builder, where it can also be randomised. Players see it from the start, or once factions are settled.
- [x] Placed by the players online: players take turns placing systems according to the rules once factions are settled. The speaker also places the extra tiles the rules call for: with 5 players and no hyperlanes, one random red tile next to Mecatol Rex; with 7 players, 2 red and 3 blue; with 8 players, 2 red and 2 blue. The alternate 7 and 8-player layouts have no extra tiles.

When players place the systems online:
- [x] Each player keeps the hand they are dealt, or passes the rest of it to the player on their left after each turn. The page tells players before they choose that the hand will leave them.
- [x] A player sees only the hand they hold.
- [x] The organiser can place for the player whose turn it is, undo placements and restart the map. A player can take back their last placement until another player places a system.
- [x] The map records who placed each system, and can be coloured by it.
- [ ] Email reminders when it is a player's turn to place a system.

- [x] Any map can be copied out as a map string.

Boards and maps are separate. A board decides which spaces exist: Mecatol Rex, system spaces, homes and hyperlanes. A map is a board with system tiles on it. They are built in this order:
- [x] "Board layouts" and the map builder, behind one "Map builder" link: people choose a layout first, and the map builder links to information about it. They need no sign-in and no game: a library of boards for 3 to 9 players, and a map that can be viewed, edited, randomised, balanced, imported, exported and shared by its link. They work on phones and computers.
- [x] A map shows what each seat has near it and a value for each seat as a guide. A system counts for the home it is nearest in moves, shared equally when tied.
- [x] The seats table shows what each entry adds to a seat's value or takes from it.
- [x] Options for dealing tiles at random: the fewest alpha wormholes, beta wormholes and legendary planets, the most legendary planets, and the share of red systems. "Seat scoring" holds the points for each part of the seat value, saved with the map: what resources, influence, technology specialties, legendary planets, space stations, anomalies, wormholes and the way to Mecatol Rex are worth. Dealing and balancing give every seat at least two open systems next to home whenever the tiles allow it, and a seat with fewer is listed as a placement to check. The rest of TI4 Lab's draft options belong to Milty draft.
- [x] Selecting a wormhole draws an animated line to each matching one.
- [x] People can change the board layout in the map builder: add and remove spaces and whole rings, add, remove and move home systems, and place, turn and remove hyperlanes. The site's own layouts stay as they are. There is no separate board designer: a layout is designed by changing one and placing no tiles.
- [x] On the pages a board is always called a "board layout".
- [x] Signed-in organisers can save up to 100 named maps and open them again from "My maps". A board layout is saved as a map with no tiles. Anyone with a link can view a map and make their own copy. A link shows the map as it was when the link was copied.
- [x] A game can use a board layout only, with the systems settled later, or a full map. The organiser decides whether players see it before or after they choose factions.

System tiles:
- [x] The site has its own artwork for every system tile of the base game, Prophecy of Kings, Thunder's Edge, Discordant Stars and Uncharted Space, including both sides of the hyperlane tiles.
- [x] A game with Thunder's Edge uses tile 112 for Mecatol Rex, which is the same planet marked as legendary, in place of tile 18.
- [x] A hyperlane tile is placed with a side and a rotation in steps of 60 degrees. Using one side makes the other unavailable, and a tile is never mirrored. No other tile has an orientation.
- [x] Uncharted Space adds tiles 4253 to 4276 to the tiles a map can be made from.
- [x] The home systems offered for a seat come from the expansions chosen for the map. Discordant Stars can be chosen for its home systems.
- [x] A legendary planet shows the name and full text of its ability, so players can judge what the planet is worth to them.
- [x] Importing a map from another tool translates that tool's numbers for the Discordant Stars home systems, which differ between TI4 Lab, the Milty draft generator and the Tabletop Playground mod.

### Whole-game drafts

- [ ] **Milty draft** (standard, then Milty EQ and Nucleus): decides each player's faction, slice of the map, seat and speaker. Standard Milty takes random slices, or custom slices pasted in the Milty generator's format.
- [ ] **Twilight's Fall** has its own draft.
- There is no separate SCPT option, because it is Milty with custom slices.

## The game page

One page per game. What it shows depends on how far the game has got and on who is looking.

- [x] **Top of the page:** the game's title, its date with the number of days to go, a status such as "Your turn" or "Waiting for others", and the organiser's note.
- [x] **Steps to game day:** one step for each thing to settle, such as bans, choosing factions and the map, ending with game day. The current step is open. Finished steps close to a one-line result and can be reopened. Later steps are greyed.
- [x] **Beside the steps:** where everyone sits, and the game's settings.
- [x] **For the organiser:** each player's link, and the controls to change the game.
- [x] Players can see which players have finished a step and which have not.
- [x] The page says who you are viewing it as.
- [x] **Check for updates:** the page fetches when it opens, when you return to it, after you submit, and when you press the button. It does not poll.

**Faction information.**
- [x] Selecting a faction's icon anywhere on the site opens a panel with the faction's name and expansion, and links to its reference pages.
- [x] The site links to rules references wherever it can.

## On game day

The rules below are the agreed starting point.

Once the game starts, the game page changes from the steps to the game in play.

### Who can change what

- [ ] Any player can change any part of the game's state, for themselves or for any other player. In practice one or two people at the table keep it up to date.
- [ ] Every change is recorded with the player who made it and when.
- [ ] Any player can undo a change.
- [ ] Viewers and the shared screen cannot change anything.

### Rounds and phases

- [ ] A round has four phases in order: strategy, action, status, agenda.
- [ ] The agenda phase is skipped until the custodians token has been taken from Mecatol Rex. From the round in which it is taken, every round ends with an agenda phase. The site knows this from the custodians victory point being recorded.
- [ ] Players can move to the next phase or back to the previous one.
- [ ] When the status phase ends, the site clears the strategy card assignments and every player's passed state.
- [ ] The game cannot move on from the strategy phase until the strategy cards have been assigned.
- [ ] The site does not require every player to be marked as passed before the action phase ends. Passing is recorded to help the table keep track, and players can move on whenever they agree the phase is over.

### Strategy cards and turn order

- [ ] Players record which player chose each strategy card. Cards nobody chose are shown as not chosen.
- [ ] Each player chooses one strategy card with 5 or more players. With 3 or 4 players, a game setting decides how many each player chooses. The standard rule is two each.
- [ ] The site tracks the trade goods on strategy cards that were not chosen. Each unchosen card gains a trade good at the end of the strategy phase, and the page shows how many each card holds. They are cleared from a card when a player chooses it.
- [ ] Turn order follows the strategy cards, lowest number first. A player with two cards acts on their lower number.
- [ ] The Naalu Collective act first whatever strategy card they hold, as if it were numbered 0. For one round they can give this to another player with their promissory note, Gift of Prescience. Players can mark which player has the 0 token each round, and the turn order follows it.
- [ ] The page shows which player is acting. Players can end the acting player's turn, mark them as passed, or make a different player the acting player.
- [ ] The speaker is shown, and players can change who holds the speaker token.
- [ ] A 9-player game needs a ninth strategy card. This comes with 9-player support, later. A game setting chooses one of:
  - [ ] a custom card as the 8th, with Imperial moved to 9th
  - [ ] a custom card as the 9th
  - [ ] Bureaucracy as the 8th, with Imperial moved to 9th

### Victory points

- [ ] Every victory point is recorded against where it came from. A player's total is always the sum of their records and is never entered directly.
- [ ] The page normally shows totals. The breakdown by source can be opened.
- [ ] Sources:
  - [ ] Public objectives: stage I, 1 point each; stage II, 2 points each.
  - [ ] Secret objectives.
  - [ ] The custodians token.
  - [ ] The Imperial strategy card, while controlling Mecatol Rex.
  - [ ] Support for the Throne promissory notes, recorded with who gave it and who holds it.
  - [ ] Relics: Shard of the Throne, Crown of Emphidia, Book of Latvinia, The Silver Flame.
  - [ ] Legendary planets: Styx.
  - [ ] Action cards: Imperial Rider.
  - [ ] Agendas: Political Censure, Mutiny, Seed of an Empire, and without Prophecy of Kings also Holy Planet of Ixth, Shard of the Throne and Crown of Emphidia.
  - [ ] Galactic events.
  - [ ] Other, with a description, for house rules and anything not listed.
- [ ] Some points can be lost or pass to another player, so a record can be removed or moved.
- [ ] The game is won at the number of victory points set for the game.

### Objectives

- [ ] Players reveal public objectives as the game reveals them. Unrevealed objectives are shown face down.
- [ ] Each revealed objective shows its name, its condition and which players have scored it.
- [ ] Players mark an objective as scored by any player, and can remove the mark.

### Laws

- [ ] Players record the laws in play.

## The shared screen

A display page for a screen at the table. It is a single landscape page with no controls, and everything on it comes from what players enter on their own game pages.

- [ ] The game's title, the round, the current phase and the speaker.
- [ ] Turn order by strategy card, with the acting player marked and passed players dimmed.
- [ ] A victory point track with each player's faction icon on their score.
- [ ] Public objectives as cards, stage I above stage II, each with its condition, its value and the players who have scored it.
- [ ] Sections for the other sources of victory points: secret objectives, custodians, Imperial, Support for the Throne, and relics, laws and other.
- [ ] Laws in play.
- [ ] It does not show the map.
- [ ] It must stay readable in an 8-player game with every objective revealed and every Support for the Throne held.
- [ ] It checks for updates every 10 seconds.

## After the game

- [ ] When the game ends, the game page becomes a report: the winner, the final victory points, the victory points after each round, where the points came from, the factions and the map.
- [ ] Anyone with the link can view the report.

## Other pages

- [x] **Homepage:** says what the site is for and shows what it does before game day. It has the sign-in buttons, with Google's and Discord's own branding.
- [ ] The homepage also shows what the site does during and after the game, once those are built.
- [x] **My games:** the organiser's games, each with its date and how far it has got.
- [x] **New game:** one form with the settings above.
- [x] **Look:** Material UI with the dark "Imperial" theme, navy and gold.
- [x] **Wording:** text on the site explains what a step is, what to do and what happens next, in plain statements. It does not describe how the site works inside.
- [x] The site says it is a fan project and is not affiliated with Fantasy Flight Games.
- [x] **Privacy notice:** a page on the site's own domain, linked from the homepage, saying what the site stores about organisers (the name and account ID from Google or Discord) and about players (the names the organiser types in). Google requires it before it will show the site's name on its sign-in screen.
- [x] **Terms of use:** a short page, linked beside the privacy notice. Google lists it as part of the sign-in screen's branding but does not appear to require it.
- [ ] **Google sign-in approval:** the site's domain is verified with Google and the sign-in screen is submitted for brand verification before the site opens to the public.

## Updates and scale

The site runs on Cloudflare's free plan, which allows 100,000 requests a day across every game.

- [x] Game pages do not poll.
- [ ] The shared screen checks every 10 seconds. That is 360 requests an hour, or about 2,900 for an 8-hour game. Thirty games with a shared screen on the same day would use most of the day's allowance by themselves.
- [ ] So the 10-second check is a starting point. *Proposed* ways to keep its cost down:
  - [ ] check only while the display is visible
  - [ ] answer the check from a version number, without loading the game
  - [ ] stop checking once the game has finished or has been idle for a long time
- [ ] **Later:** replace the check with the server pushing changes to open pages, so that players' pages and the shared screen update at once without polling.

## Open decisions

- [ ] **Undo:** whether undoing a change leaves later changes in place, or whether only the most recent change can be undone.
- [ ] **Milty draft:** how slices are generated and what the organiser can set.
- [ ] **Agenda phase:** whether the site records agendas and votes, or only the laws that result.
- [ ] **Timing:** whether the site times turns or the whole game.
