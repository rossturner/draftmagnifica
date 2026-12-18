export const copy = {
  site: {
    name: "Draft Magnifica",
    rules: "Rules",
    rulesReferences: "Rules references",
    myGames: "My games",
    signIn: "Sign in",
    privacy: "Privacy",
    terms: "Terms",
    fanProject:
      "Draft Magnifica is a fan project and is not affiliated with Fantasy Flight Games.",
    wentWrong: "Something went wrong.",
    offline:
      "The site could not be reached. Check your connection and try again.",
    tryAgain: "Try again",
  },
  symbols: {
    up: "↑",
    down: "↓",
    remove: "✕",
    more: "⋯",
    tick: "✓",
    expand: "▾",
    external: "↗",
    separator: " · ",
  },
  home: {
    headline: "Organise your Twilight Imperium game",
    purpose: "Set up the game with your group before game day.",
    google: "Sign in with Google",
    discord: "Sign in with Discord",
    signInNote:
      "Only the organiser signs in. Players join from a link the organiser sends them.",
    signInFailed: "Sign-in did not work. Try again.",
    before: "Before game day",
    reasons: [
      [
        "More of the day for playing",
        "Factions and seating are settled before anyone arrives, so the day is spent playing.",
      ],
      [
        "In each player’s own time",
        "Players make their choices when it suits them in the days before the game. The group does not need to be online together.",
      ],
      [
        "Nothing for players to set up",
        "The organiser sends each player a link. Players do not need an account.",
      ],
    ],
    factions: "Two ways to decide factions",
    tableOverline: "The table",
    tableTitle: "Seats, colours and speaker",
    table: [
      "Seats can be drawn at random or set by the organiser. Colours can follow each faction, be chosen by players or be random. The speaker can be the player who got their lowest choice of faction, be chosen at random, be chosen by the organiser or be decided at the table.",
      "Every player sees the finished table on the game page.",
    ],
    also: "Also",
    alsoItems: [
      "Base game, Prophecy of Kings, Thunder’s Edge and Discordant Stars",
      "3 to 8 players, or 9 with house rules",
      "Every faction links to a reference for its abilities, units and technology",
      "Free to use",
    ],
  },
  account: {
    title: "Your account",
    nameLabel: "Name",
    save: "Save",
    saved: "Saved.",
    email: "Email address",
    noEmail:
      "Not known yet. It is taken from Google or Discord when you sign in.",
    signOut: "Sign out",
    signOutTitle: "Sign out?",
    stay: "Stay signed in",
    delete: "Delete my account",
    deleteTitle: "Delete your account",
    deleteBody: [
      "This deletes your account and every game you have created. That includes games that have not been played yet and games that are under way.",
      "Players’ links to those games will stop working.",
      "This cannot be undone.",
    ],
    created: (count: number) =>
      count === 0
        ? "You have not created any games."
        : `You have created ${count} ${count === 1 ? "game" : "games"}.`,
    createdFailed: "The number of games you have created could not be loaded.",
    phrase: "delete my account and all my games",
    typeToConfirm: (phrase: string) => `To confirm, type “${phrase}”.`,
    confirmLabel: "Confirmation",
    confirm: "Delete my account and all my games",
    keep: "Keep my account",
  },
  games: {
    title: "My games",
    newGame: "New game",
    none: "You have not created a game yet.",
    otherSignIn:
      "Games made with a different sign-in appear when you sign in that way.",
    noDate: "No date set",
    players: (count: number) => `${count} players`,
    progress: (done: number, count: number) =>
      `${done} of ${count} players ${done === 1 ? "has" : "have"} finished this step`,
    step: {
      setting_up: "Not started",
      banning: "Bans",
      ranking: "Choose factions",
      leftover: "Choose factions",
      picking: "Choose your faction",
      ready: "Ready to play",
    },
  },
  form: {
    newTitle: "New game",
    editTitle: "Change the game",
    intro: "You can change any of this until you start the draft.",
    closed:
      "The draft has started, so the settings can no longer be changed. Players can still be added, removed or replaced on the game page.",
    back: "Back to the game",
    create: "Create game",
    save: "Save changes",
    cancel: "Cancel",
    titleAndDate: "Title and date",
    title: "Title",
    noDate: "No date yet",
    monthOnly: "Month",
    exactDay: "Exact day",
    date: "Date",
    month: "Month",
    note: "Note for players",
    noteHelp:
      "Shown at the top of the game page. Usually where the game is and when it starts.",
    expansions: "Expansions",
    expansionsHelp:
      "Expansions decide which factions are available and how many players the game can have.",
    fanExpansion: " (fan expansion, requires Prophecy of Kings)",
    players: "Players",
    playersHelp:
      "3 to 6 players. A game of 7 or 8 requires Prophecy of Kings. A game of 9 also requires Thunder’s Edge, and house rules. Player numbers here are not the order around the table, which is decided separately. A player left blank is named by their number, and you can rename them later.",
    player: (number: number) => `Player ${number}`,
    onlyOrganiser: "Only the organiser can change this game.",
    removePlayer: (number: number) => `Remove player ${number}`,
    addPlayer: "Add a player",
    factions: "Factions",
    factionsHelp: "How each player ends up with a faction.",
    banRank: "Ban and rank",
    banRankHelp:
      "Each player may ban a faction, then ranks the factions they want from those that remain. Players who do not ban have priority.",
    hand: "Choose from a hand",
    handHelp:
      "Each player is dealt a hand of factions and chooses one of them to play.",
    dealt: "Factions dealt to each player",
    handsVisible: "Players can see the factions dealt to other players",
    seats: "Seats",
    seatsRandom: "Drawn at random when the draft starts",
    seatsManual: "Set by the organiser",
    speaker: "Speaker",
    speakerDraft: "The player who got their lowest choice",
    speakerDraftHelp:
      "The speaker token goes to the player who was assigned the faction lowest on their ranking. A player who chose from the factions that were left counts as lowest. A tie goes to the player who was later in the random draw.",
    speakerRandom: "Chosen at random",
    speakerOrganiser: "Chosen by the organiser",
    speakerTable: "Decided at the table on game day",
    colours: "Assigned colours",
    coloursFaction: "By faction",
    coloursFactionHelp:
      "Each player gets the colour usually associated with their faction.",
    coloursPlayers: "Chosen by players",
    coloursPlayersHelp: "Players rank colours when they choose their faction.",
    coloursRandom: "Assigned at random",
    errors: {
      title: "Enter a title.",
      titleLong: "A title can be at most 100 characters.",
      name: "Enter a name.",
      nameLong: "A name can be at most 40 characters.",
      noteLong: "A note can be at most 1,000 characters.",
      date: "Choose a date.",
      month: "Choose a month.",
      tooFew: "A game needs at least 3 players.",
      needsPok: "A game of 7 or 8 players requires Prophecy of Kings.",
      needsTe:
        "A game of 9 players requires Prophecy of Kings and Thunder’s Edge.",
      tooMany: "A game can have at most 9 players.",
      dealt: (max: number) => `Each player can be dealt 2 to ${max} factions.`,
    },
  },
  game: {
    playingAs: (name: string) => `Playing as ${name}`,
    switched: (name: string) => `You are now playing as ${name}.`,
    needLink: "The organiser of the game has a link for each player.",
    daysToGo: (days: number) =>
      days === 0 ? "today" : days === 1 ? "1 day to go" : `${days} days to go`,
    updatedAt: (time: string) => `Updated at ${time}`,
    checkForUpdates: "Check for updates",
    steps: "Steps to game day",
    notStarted: "Not started",
    edit: "Edit",
    editTitle: "Title, date and note",
    save: "Save",
    cancel: "Cancel",
    status: {
      notStartedYet: "Not started yet",
      yourTurn: "Your turn",
      waitingForOthers: "Waiting for others",
      waitingForOne: "Waiting for one player",
      ready: "Ready to play",
      notStarted: "Not started",
      underWay: "Draft under way",
    },
    introBanRank:
      "In this game, first players may optionally ban a faction. Then players can choose from all of the factions that remain, with ranked preferences. Not banning a faction means that your choices will have priority over those players who do ban a faction.",
    introHand: (dealt: string) =>
      `In this game, each player is dealt ${dealt} factions at random and chooses one of them to play. No faction is dealt to more than one player. Choices are revealed once every player has chosen.`,
    step: {
      bans: "Bans",
      factions: "Choose factions",
      choose: "Choose your faction",
      gameDay: "Game day",
      banned: (count: number) =>
        count === 0
          ? "No factions banned"
          : count === 1
            ? "1 faction banned"
            : `${count} factions banned`,
      assigned: "Factions assigned",
    },
    grid: {
      search: "Search factions",
      none: "No faction matches that search.",
      banned: "banned",
      ranked: "in your ranking",
      rankedFor: "in the ranking",
      assignedTo: (name: string) => `assigned to ${name}`,
    },
    bans: {
      what: "You may ban one faction. A banned faction cannot be played by anyone in this game, including you.",
      why: "Banning is optional. Players who do not ban have priority when factions are assigned, so they are more likely to get the faction they want most.",
      reveal: "All bans are revealed together once every player has decided.",
      last: "You are the last player to decide. Your decision reveals the bans and cannot be changed.",
      lastFor: (name: string) =>
        `${name} is the last player to decide. This decision reveals the bans and cannot be changed.`,
      choose: "Ban a faction",
      ban: (faction: string) => `Ban ${faction}`,
      decline: "Do not ban",
      banned: (faction: string) =>
        `You have banned ${faction}. You can change this until the last player has decided.`,
      declined:
        "You have decided not to ban, so you will have priority when factions are assigned. You can change this until the last player has decided.",
      change: "Change my decision",
      bannedBy: (name: string) => `Banned by ${name}`,
      bannedByLeft: "Banned by a player who has left the game",
      didNotBan: (count: number) =>
        count === 1 ? "1 player did not ban." : `${count} players did not ban.`,
    },
    ranking: {
      what: (minimum: string) =>
        `Rank at least ${minimum} factions, starting with the one you most want to play. Factions are assigned once every player has submitted a ranking.`,
      priority: "You did not ban a faction, so you have priority.",
      banned:
        "You banned a faction, so players who did not ban are assigned their factions before you.",
      late: "You joined after the bans were revealed, so you are last in priority.",
      last: "You are the last player to submit. Your ranking assigns the factions and cannot be changed.",
      lastFor: (name: string) =>
        `${name} is the last player to submit. This ranking assigns the factions and cannot be changed.`,
      yours: "Your ranking",
      theirs: "Ranking",
      empty: "Select a faction to add it to your ranking.",
      emptyFor: "Select a faction to add it to the ranking.",
      item: (position: number, name: string) => `${position}: ${name}`,
      up: (name: string) => `Move ${name} up`,
      down: (name: string) => `Move ${name} down`,
      remove: (name: string) => `Remove ${name}`,
      more: (count: number) =>
        `Rank ${count} more ${count === 1 ? "faction" : "factions"}`,
      submit: "Submit my ranking",
      submitFor: "Submit this ranking",
      submitted:
        "Your ranking has been submitted. You can change it until the last player has submitted theirs.",
      change: "Change my ranking",
      colours:
        "Rank the colours you would like, starting with the one you want most. This is optional.",
      coloursTitle: "Your colours",
      coloursFor:
        "Rank the colours, starting with the one wanted most. This is optional.",
      coloursTitleFor: "Colours",
      addColour: (name: string) => `Add ${name}`,
    },
    leftover: {
      mine: "Every faction you ranked has been assigned to another player. Choose any faction that has not been assigned.",
      mineLate:
        "Factions have been assigned. Choose any faction that has not been assigned.",
      final: "This choice cannot be changed.",
      choose: "Choose a faction",
      chooseFaction: (faction: string) => `Choose ${faction}`,
      waiting:
        "One player is choosing from the factions that are left. The rest have been assigned.",
    },
    hand: {
      what: "These are the factions you were dealt. Choose one of them to play.",
      visible:
        "The other players can see which factions you were dealt, but not which one you choose.",
      hidden: "Only you can see your hand until every player has chosen.",
      yours: "Your hand",
      theirs: "Hand",
      others: "The other hands",
      all: "Hands",
      last: "You are the last player to choose. Your choice reveals every player’s choice and cannot be changed.",
      lastFor: (name: string) =>
        `${name} is the last player to choose. This choice reveals every player’s choice and cannot be changed.`,
      choose: "Choose a faction",
      chooseFaction: (faction: string) => `Choose ${faction}`,
      chosen: (faction: string) =>
        `You have chosen ${faction}. You can change this until the last player has chosen.`,
      change: "Change my choice",
      colourOrder:
        "This game has no priority order, so the order in which players get their colours is drawn at random.",
      hiddenFromOrganiser:
        "Hands are hidden. To choose for a player, open their link in a private window.",
    },
    day: {
      youArePlaying: "You are playing",
      playing: (faction: string, colour: string, seat: number) =>
        `You are playing ${faction} with the ${colour} pieces, in seat ${seat}.`,
      speakerIs: (name: string) => `${name} is the speaker.`,
      speakerYou: "You are the speaker.",
      speakerTable: "The speaker will be decided at the table.",
      speakerUnset: "The speaker has not been chosen yet.",
      yourChoice: (place: string) => `This was your ${place} choice.`,
      fromLeft: "You chose this from the factions that were left.",
      table: "The table",
      seat: (seat: number) => `Seat ${seat}`,
      how: "How the factions were assigned",
      howBody:
        "The players were drawn in a random order. Players who did not ban were then moved ahead of players who did. In that order, each player was assigned the highest faction on their ranking that had not already been assigned. Players who joined after the bans came after everyone else. A player whose ranked factions had all been assigned chose from the factions that were left.",
      speakerHow: {
        draft:
          "The speaker token went to the player who got their lowest choice. If several players shared the lowest choice, the token went to the one drawn latest.",
        random: "The speaker was chosen at random.",
        organiser: "The speaker was chosen by the organiser.",
      },
      handBody: "Each player chose one faction from the hand they were dealt.",
      handColours:
        "Colours were then given out in a random order, each player receiving the highest colour on their list that was still free.",
      order: "Order of assignment",
      inDraw: (place: string) => `${place} in the draw`,
      didNotBan: "did not ban",
      banned: (faction: string) => `banned ${faction}`,
      joinedLate: "joined after the bans",
      assigned: (place: string) => `Assigned their ${place} choice`,
      choseFromLeft: "Chose from the factions that were left",
    },
    results: {
      title: "Factions assigned",
      row: (name: string, detail: string) => `${name}: ${detail}`,
      choice: (place: string) => `${place} choice`,
      fromLeft: "chosen from the factions that were left",
      fromHand: "chosen from their hand",
      choosing: "choosing now",
    },
    progress: {
      players: "Players",
      banning: (done: number, count: number) =>
        `${done} of ${count} players ${done === 1 ? "has" : "have"} decided whether to ban.`,
      ranking: (done: number, count: number) =>
        `${done} of ${count} players ${done === 1 ? "has" : "have"} submitted a ranking.`,
      picking: (done: number, count: number) =>
        `${done} of ${count} players ${done === 1 ? "has" : "have"} chosen.`,
      done: { banning: "decided", ranking: "submitted", picking: "chosen" },
      waiting: {
        banning: "still to decide",
        ranking: "still to submit",
        picking: "still to choose",
      },
      enterFor: (name: string) => `Enter for ${name}`,
      enterTitle: {
        banning: (name: string) => `Enter a decision for ${name}`,
        ranking: (name: string) => `Enter a ranking for ${name}`,
        picking: (name: string) => `Choose for ${name}`,
        leftover: (name: string) => `Choose for ${name}`,
      },
      close: "Close",
    },
    about: {
      title: "About this game",
      players: "Players",
      expansions: "Expansions",
      baseOnly: "Base game only",
      factions: "Factions",
      dealt: (count: number) => `Choose from a hand of ${count}`,
      handsHidden: "Hands are hidden until every player has chosen",
      seats: "Seats",
      speaker: "Speaker",
      colours: "Assigned colours",
    },
    table: {
      title: "Where everyone sits",
      seats: "Seats",
      clockwise: "Seats are numbered clockwise from seat 1.",
      randomLater: "Seats will be drawn at random when the draft starts.",
      you: " (you)",
      seat: (seat: number, name: string) => `Seat ${seat}: ${name}`,
      finished: "finished this step",
      stillTo: "still to finish this step",
      speaker: "speaker",
      speakerLabel: "Speaker",
      progress: (done: number, count: number) =>
        `${done} of ${count} players ${done === 1 ? "has" : "have"} finished this step.`,
      tick: "A gold tick marks each player who has finished this step.",
    },
    setup: {
      player:
        "The draft has not started. The organiser starts it once the players and settings are right.",
      organiser:
        "The draft has not started. Check the players and settings, send each player their link, then start the draft.",
      change: "Change the players and settings",
      start: "Start the draft",
      startTitle: "Start the draft?",
      startSeats: "Seats are drawn at random.",
      startBody:
        "After this, the settings cannot be changed. Players can still be added, removed or replaced.",
      restart: "Restart the draft",
      restartTitle: "Restart the draft?",
      restartBody:
        "Every ban, ranking and choice is cleared, and the game goes back to before the draft started.",
      delete: "Delete this game",
      deleteTitle: "Delete this game?",
      deleteBody:
        "The game and everything in it is deleted. Players’ links stop working. This cannot be undone.",
      manage: "Manage the game",
    },
    players: {
      title: "Players and links",
      copy: "Copy link",
      copied: "Copied",
      copyByHand:
        "The link could not be copied automatically. Select it and copy it by hand.",
      linkFor: (name: string) => `Link for ${name}`,
      playing:
        "To play in this game yourself, open your own link in this browser.",
      you: "You",
      more: (name: string) => `More for ${name}`,
      rename: "Rename",
      renameTitle: (name: string) => `Rename ${name}`,
      name: "Name",
      replace: "Replace",
      replaceTitle: (name: string) => `Replace ${name}`,
      replaceBody: (name: string) =>
        `The new player takes the same place and keeps any choices already made. ${name}’s current link stops working, and the new player gets a new link.`,
      newName: "Name of the new player",
      reset: "Reset link",
      resetTitle: (name: string) => `Reset the link for ${name}?`,
      resetBody: (name: string) =>
        `${name}’s current link stops working. Send them the new one.`,
      remove: "Remove",
      removeTitle: (name: string) => `Remove ${name}?`,
      add: "Add a player",
      addConfirm: "Add",
      removal: {
        link: "Their link stops working.",
        seats: "The other players’ seats close up.",
        ban: "The faction they banned stays banned.",
        last: "They are the only player still to finish this step, so the step finishes at once.",
        faction: "Their faction becomes free.",
        speakerRandom:
          "They are the speaker, so a new speaker is drawn at random.",
        speakerDraft:
          "They are the speaker, so a new speaker is worked out the same way among the remaining players.",
        speakerOrganiser:
          "They are the speaker, so you will need to choose another.",
      },
      joining: {
        banning: "This player bans and ranks like the others.",
        ranking:
          "The bans have been revealed, so this player does not ban and is last in priority.",
        assigned:
          "Factions have been assigned, so this player chooses from the factions that are left. The game waits for them.",
        hand: "This player is dealt a hand from the factions nobody holds, and the game waits for their choice.",
      },
      seatsTitle: "Seats",
      earlier: (name: string) => `Move ${name} to an earlier seat`,
      later: (name: string) => `Move ${name} to a later seat`,
      saveSeats: "Save the seats",
      speaker: "Speaker",
      noSpeaker: "Not chosen",
    },
  },
  faction: {
    about: (name: string) => `About ${name}`,
    aboutUnnamed: "About this faction",
    reference: "Abilities, units and technology",
    wiki: "Wiki page and lore",
    readAbout: "Select a faction’s icon to read about it.",
  },
  notFound: {
    title: "Page not found",
    body: "There is no page at this address.",
    home: "Go to the homepage",
  },
  privacy: {
    title: "Privacy",
    sections: [
      {
        heading: "What the site stores",
        body: ["Draft Magnifica stores only what it needs to organise a game."],
      },
      {
        heading: "Organisers",
        body: [
          "When you sign in with Google or Discord, the site stores the display name and the account ID that the provider gives it. It also stores the email address the provider gives it, and will use it only to send you emails about your games, such as reminders. It never sends marketing emails. You can change your name on your account page.",
          "A cookie keeps you signed in until you sign out, or until 30 days pass without a visit.",
        ],
      },
      {
        heading: "Players",
        body: [
          "Players do not have accounts. The site stores the name that the organiser types for each player, and the choices that player makes in the game.",
          "A cookie remembers a player’s personal link for each game, so that the game page opens without the link next time.",
        ],
      },
      {
        heading: "Sharing",
        body: [
          "The site does not share or sell any of this. It has no advertising and no tracking.",
          "The site is hosted by Cloudflare, which handles the requests made to it.",
        ],
      },
      {
        heading: "Removing your information",
        body: [
          "An organiser removes a game by deleting it from the game page.",
          "An organiser removes their account, and every game they have created, with “Delete my account” on their account page.",
          "A player who wants their name removed from a game asks the organiser of that game.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms of use",
    body: [
      "Draft Magnifica is a free fan project for organising games of Twilight Imperium.",
      "The site is offered as it is, with no guarantee that it will be available or that games will be kept. Games and accounts may be removed, for example when they are abandoned or misused.",
      "Do not put anything in a game’s title, note or player names that you would not want the players of that game to read.",
      "Draft Magnifica is not affiliated with Fantasy Flight Games. Twilight Imperium and its artwork belong to Fantasy Flight Games.",
    ],
  },
};

export const rulesSummaryUrl =
  "https://scottmk.github.io/ti4-reference/rules-summary";
