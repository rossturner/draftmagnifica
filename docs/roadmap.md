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
- [x] The organiser plays as the player who has the same name as their account. If no player does, or more than one, they open their own player link while signed in. Opening another player's link takes them to that player instead. Their page then shows the organiser controls and that player's steps together. Nobody has to say whether the organiser is playing.

**Viewers.**
- [ ] Anyone with the game's link can view the game page without being able to change anything. The organiser can turn this off. The viewer switch and the rest of the game page for viewers are not built. Only the shared screen is open to viewers.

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
- [x] The settings on the game form are shown as rows of cards. Choices that are not built yet are shown disabled and marked "Coming soon".
- [ ] Whether the site is used to keep track of the game on game day.
- [x] A 9-player game uses Bureaucracy as the 8th strategy card and Imperial as the 9th. There is no choice.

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

**The Council Keleres.**
- [ ] The Council Keleres is a faction like any other in games with Thunder's Edge, in every way of deciding factions and in the Milty draft. Its home system, command tokens, control markers and hero come from whichever of the Mentak Coalition, the Xxcha Kingdom and the Argent Flight nobody is playing, so they are settled once every other player has a faction: the Keleres player chooses among those left, or takes the one left. Keleres cannot be offered or assigned when all three are being played. The design has to settle how each way of deciding factions handles this, and what a map shows for the Keleres home before it is known.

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
- [x] Options for dealing tiles at random: the fewest alpha wormholes, beta wormholes and legendary planets, the most legendary planets, and the share of red systems. "Seat scoring" holds the points for each part of the seat value, saved with the map: what resources, influence, each planet, technology specialties, legendary planets, space stations, anomalies, wormholes and the way to Mecatol Rex are worth. Dealing and balancing give every seat at least two open systems next to home whenever the tiles allow it, and a seat with fewer is listed as a placement to check. Systems count for more the nearer they are to home. Balancing also keeps every seat close in planets next to home, resources and influence, and the map page names the seats that are furthest apart. The rest of TI4 Lab's draft options belong to Milty draft.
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

- [x] **Milty draft** (standard): decides each player's faction, slice of the map, seat and speaker.
  - [x] Slices: random slices of the map, sorted by tier, with a value measured on the same scale as seat values.
  - [x] Rules: the organiser can set the value range, optimal resources and influence, wormholes, legendary planets and the layout of each slice, and a slice that fails is rerolled.
  - [x] Pasted slices in the Milty generator's format.
  - [x] The slice check: the organiser sees every slice, rerolls any of them and then starts the draft.
  - [x] Open bans: a player may ban a faction, and every ban is shown to all players as soon as it is made.
  - [x] The pool: the factions left after the bans, cut to the size the organiser chose.
  - [x] Snake picks: each player in turn picks a faction, a slice or a seat, and ends with all three.
  - [x] Confirmation: a pick is confirmed before it is sent, for the turn it was opened on.
  - [x] Picking for a player: on another player's turn the organiser sees what the players see, with one button to pick for that player. It covers that turn only.
  - [x] Take-back: the last pick can be taken back, by the player or the organiser, until the game is in play.
  - [x] The end of the draft: seats, factions, colours, speaker (seat 1) and the map are set from the picks, and the game moves to game day.
  - [x] The pick order: drawn at random, or set by the organiser.
  - [x] Four players: a Milty draft for 4 players needs Thunder's Edge, because the 4-player board is built from its hyperlane tiles.
  - [x] Milty EQ and Nucleus.
  - [x] Shared systems: the systems outside the slices are placed before the draft, shown on the board, and can be rerolled together.
  - [x] Automatic picks: a pick with only one possible choice is made by the site.
  - [ ] Minor factions.
  - [ ] Texas style.
  - [ ] Milty EQ on the large board for 7 players.
- There is no separate speaker draft, because the speaker order follows the seating: the player in seat 1 is the speaker.
- [x] **Twilight's Fall**: the Thunder's Edge game mode, in which each player is a Mahact King. It needs Thunder's Edge and is for 3 to 8 players. The site runs all of its setup before game day, so that at the table players only take out the cards it names. The rules are in `docs/twilight-imperium.md`, section 7.
  - [x] Two versions, chosen as the Setup card:
    - **Twilight's Fall**, close to the rulebook. Players draft faction reference cards, keeping one and passing the rest left until each holds three. Then, in one secret step, each player uses one card for its priority number, one for its home system and one for its starting units, and ranks the Kings. Everything is revealed together once every player has finished. Priority numbers set the seats and the speaker. Kings are given out in the rulebook's order, beginning with the player to the speaker's right and going counter-clockwise, so the speaker is last: each player gets the highest King on their ranking that is still free. The rulebook instead has players choose homes and Kings one at a time after the board is made. Doing it in one step means everyone waits once. The board is then made in any of the game's usual ways.
    - **Twilight's Fall Milty**: a Milty draft whose snake picks are a slice, a pack of three faction reference cards and a King, as AsyncTI4 and TI4 Lab do it. Each player then assigns their three cards, in secret, to the priority number, the home system and the starting units, and the cards are revealed together. Priority order sets the seats and the speaker.
  - [x] The organiser chooses how the faction reference cards are dealt: "At random", or "Spread evenly", with each hand or pack holding one card from the lowest third of priority numbers, one from the middle third and one from the highest third. This gives everyone a low number to use for the speaker. It does not even out home systems or starting units.
  - [x] A player who takes the Council Keleres home system draws a random unused faction's home instead.
  - [x] The site draws the two stage I public objectives that start face up, and the game day tracker starts with them revealed. Secret objectives are dealt at the table on game day, after the splice: players would otherwise have to find their own in the deck, and could pick a better one unseen.
  - [x] The inaugural splice: each player is dealt 3 abilities, 2 unit upgrades and 2 genomes, keeps one and passes the rest right, never keeping more than 3, 2 and 2 of each type. Each then keeps 2 abilities, 1 unit upgrade and 1 genome, any of which may be one of their King's two faction technologies instead, and all kept cards are revealed together. Hands and kept cards are hidden from other players until the reveal.
  - [ ] *Proposed:* Veiled Heart, the rulebook's option to keep spliced cards face down. Left out of the first version, because keeping cards secret during play needs its own rules.
  - [x] Game day: the benediction phase in place of the agenda phase, run by the tyrant and skipped when there is no tyrant; the eight Twilight's Fall strategy cards; edicts; Aeterna's victory point for Mecatol Rex; Unravel's victory point; and no Betray a Friend, Dictate Policy, Drive the Debate or Strengthen Bonds. A Cards tab holds the cards each player has, beginning with their starting cards. Anyone can add or remove a card, so that everyone can read another King's cards. Splices themselves are drawn from the physical decks at the table.
  - [x] The Game day step lists every component to take out of the box, for each player and for the table, with the faction symbol printed on each card.
- There is no separate SCPT option, because it is Milty with custom slices.

## The game page

One page per game. What it shows depends on how far the game has got and on who is looking.

- [x] **Top of the page:** the game's title, its date with the number of days to go, a status such as "Your turn" or "Waiting for others", and the organiser's note.
- [x] **Steps to game day:** one step for each thing to settle, such as bans, choosing factions and the map, ending with game day. The current step is open. Finished steps close to a one-line result and can be reopened. Later steps are greyed.
- [x] **Beside the steps:** where everyone sits, and the game's settings.
- [x] **For the organiser:** each player's link, and the controls to change the game.
- [x] Players can see which players have finished a step and which have not.
- [x] The page says who you are viewing it as.
- [x] **Live updates:** the page is told of changes over a live connection, and fetches when it opens, when you return to it, when the connection reopens and after you submit. It does not poll and has no refresh button.
- [x] **In play:** once the game starts, the page has four tabs (Round, Points, Map and History), or five in Twilight's Fall, which adds Cards between Points and Map. The tabs are along the bottom on a phone and under the title on a wide screen, with the game's settings and players behind a Game details button. My games shows "In play, round N", or the winner once the game is finished.

**Faction information.**
- [x] Selecting a faction's icon anywhere on the site opens a panel with the faction's name and expansion, and links to its reference pages.
- [x] The site links to rules references wherever it can.

## On game day

These rules are agreed. A box is ticked when the site does it.

Any player starts the game with Start game on the Game day step, choosing the victory points needed to win: 10, 12 or 14, with 10 chosen at first. While systems are still being placed, only the organiser can. In Twilight's Fall nobody can until every player has finished the inaugural splice and chosen their starting cards. Once the game starts, the game page changes from the steps to the game in play.

### Who can change what

- [x] Any player can change any part of the game's state, for themselves or for any other player. In practice one or two people at the table keep it up to date.
- [x] Every change is recorded with the player who made it and when.
- [x] Any player can undo the latest record. Earlier records cannot be undone until the later ones have been.
- [ ] Viewers can open the game page without being able to change anything, and the organiser can turn this off. Only the shared screen is open to viewers.
- [x] The shared screen cannot change anything.

### Rounds and phases

- [x] A round has four phases in order: strategy, action, status, agenda.
- [x] The agenda phase is skipped until the custodians token has been taken from Mecatol Rex. From the round in which it is taken, every round ends with an agenda phase. The site knows this from the custodians victory point being recorded.
- [x] Players can move to the next phase or back to the previous one.
- [x] When the status phase ends, the site clears the strategy card assignments and every player's passed state.
- [x] The game cannot move on from the strategy phase until the strategy cards have been assigned.
- [x] The site does not require every player to be marked as passed before the action phase ends. Passing is recorded to help the table keep track, and players can move on whenever they agree the phase is over.

### Strategy cards and turn order

- [x] Players record which player chose each strategy card. Cards nobody chose are shown as not chosen.
- [x] Each player chooses one strategy card with 5 or more players. With 3 or 4 players, each player chooses two, as the rules say.
- [x] The site tracks the trade goods on strategy cards that were not chosen. Each unchosen card gains a trade good at the end of the strategy phase, and the page shows how many each card holds. They are cleared from a card when a player chooses it.
- [x] Turn order follows the strategy cards, lowest number first. A player with two cards acts on their lower number.
- [x] The Naalu Collective act first whatever strategy card they hold, as if it were numbered 0. For one round they can give this to another player with their promissory note, Gift of Prescience. Players can mark which player has the 0 token each round, and the turn order follows it.
- [x] The page shows which player is acting. Players can end the acting player's turn, mark them as passed, or make a different player the acting player.
- [x] The speaker is shown, and players can change who holds the speaker token.
- [x] A 9-player game has Bureaucracy as the 8th strategy card and Imperial as the 9th. There is no setting for this.

### Victory points

- [x] Every victory point is recorded against where it came from. A player's total is always the sum of their records and is never entered directly.
- [x] The page normally shows totals. The breakdown by source can be opened.
- [x] Sources:
  - [x] Public objectives: stage I, 1 point each; stage II, 2 points each.
  - [x] Secret objectives.
  - [x] The custodians token.
  - [x] The Imperial strategy card, while controlling Mecatol Rex.
  - [x] Support for the Throne promissory notes, recorded with who gave it and who holds it.
  - [x] Relics: Shard of the Throne, Crown of Emphidia, Book of Latvinia, The Silver Flame.
  - [x] Legendary planets: Styx.
  - [x] Action cards: Imperial Rider.
  - [x] Agendas: Political Censure, Mutiny, Seed of an Empire, and without Prophecy of Kings also Holy Planet of Ixth, Shard of the Throne and Crown of Emphidia.
  - [x] Galactic events: Total War, Monuments to the Ages and Zealous Orthodoxy, offered in games with Thunder's Edge.
  - [x] Other, with a description, for house rules and anything not listed.
- [x] Some points can be lost or pass to another player, so a record can be removed or moved.
- [x] The game is won at the number of victory points set for the game: 10, 12 or 14. Any player can finish the game.

### Objectives

- [x] Players reveal public objectives as the game reveals them.
- [x] Unrevealed objectives are shown face down on the shared screen.
- [x] Each revealed objective shows its name, its condition and which players have scored it.
- [x] Players mark an objective as scored by any player, and can remove the mark.

### Laws

- [x] Players record the laws in play, and selecting a law on the players' game page shows its card text. The shared screen shows the laws but not their text.

## The shared screen

A display page for a screen at the table, at `/game/{id}/screen`. It has no controls, and everything on it comes from what players enter on their own game pages. Anyone with the game's ID can open it. It has a wide layout and one for a screen turned on its side, and keeps the display awake.

- [x] The round, the current phase and the speaker. It does not show the game's title.
- [x] Turn order by strategy card, with the acting player marked and passed players dimmed.
- [x] A victory point track with each player's faction icon on their score.
- [x] Public objectives as cards, stage I above stage II, each with its condition, its value and the players who have scored it.
- [x] Sections for the other sources of victory points: secret objectives, custodians, Imperial, Support for the Throne, and relics, laws and other.
- [x] Laws in play.
- [x] It does not show the map.
- [x] It must stay readable in a 9-player game with every objective revealed and every Support for the Throne held.
- [x] It updates at once over a live connection. While the connection is lost it fetches once a minute.

## After the game

- [ ] When the game ends, the game page becomes a report: the winner, the final victory points, the victory points after each round, where the points came from, the factions and the map.
- [ ] Anyone with the link can view the report.

## Other pages

- [x] **Homepage:** an overview for people who organise games, answering what they would ask: what the site is for, how factions are chosen, how the map is made, what a Milty draft is, what happens on game day and how to start. It shows the site's own maps, slices, shared screen and phone page with an example game. The sign-in buttons, with Google's and Discord's own branding, are at the end, after an explanation of the organiser's sign-in and the players' links.
- [ ] The homepage shows what the site does after the game, once the report is built.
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

- [x] Game pages and the shared screen do not poll. Each game has a room that holds its open connections and tells them of every change, so players' pages and the shared screen update at once.
- [x] Before play the room tells pages only that the game changed. In play it sends the state of play, and the shared screen only what it shows.
- [x] A game of about 300 records costs about 300 requests to its room, so many games can be played on the same day.
- [x] A room holds at most 40 connections.
- [x] When the site is updated, open pages reload themselves, but not while someone is typing or sending.
- [x] A page whose connection is lost says so, and fetches again when the connection returns.

## Open decisions

- [ ] **Agenda phase:** whether the site records agendas and votes, or only the laws that result.
- [ ] **Timing:** whether the site times turns or the whole game.
