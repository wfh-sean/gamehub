'use strict';
// Everything Santa (the host) says. {tokens} get filled in by the game.
// Keep lines short: they're read out loud, and short lines land better.

module.exports = {
  join: [
    '{name} has entered the workshop.',
    'Oh good, {name} is here. Somebody hide the cookies.',
    "{name}! I've been expecting you. Not in a good way.",
    'Welcome, {name}. Your file is... thick.',
    '{name} just walked in. The Naughty List just got longer.',
    'Look who it is. {name}. Everybody act natural.',
    'Ah, {name}. The elves warned me about you.',
    "{name} has joined. I'm told you're on probation.",
    "Hello, {name}. I've read your file. All of it.",
    '{name} is here! Quick, everyone pretend you like your presents.',
  ],
  lobbyIdle: [
    'Grab your phone, go to the address on the screen, and type in the room code. Even Grandpa can do it. Probably.',
    "Take your time. My elves are paid by the hour. Ho ho ho. Just kidding. They're not paid at all.",
    'When everyone is in, the first player can press start on their phone. No pressure. Well, some pressure.',
  ],

  intakeIntro: [
    "Ho ho ho! Welcome to {title}! Yes, it's really me. Santa. I keep a file on every one of you, and tonight, we're updating those files.",
    "Look at your phone and answer a few questions about yourself. Tell the truth. Everything you say will be used against you.",
  ],
  intakeHurry: ["Thirty seconds! I'm running out of patience. And cookies."],
  intakeDone: [
    'The files are in. Oh. Oh, these are juicy. Let us begin.',
    "All files received. Some of you have a lot of explaining to do. Let's get started.",
  ],

  roundIntro: {
    naughty: [
      "I'll ask who's most likely to do something terrible. Vote for someone on your phone. You get points if you vote with the crowd, and whoever gets the most votes goes on the list.",
    ],
    files: [
      "I'll read something from one of your files, with a word missing. Everybody else writes a fake answer. Then everyone tries to find the truth. Fool your family, and you get points. Lying is encouraged. I'll look the other way, just this once.",
    ],
    quips: [
      'You each get two prompts. Write the funniest answer you can, then everyone votes for their favorite. Points are worth one and a half times as much. Be funny. Or at least be fast.',
    ],
    sketch: [
      "Everyone gets something secret to draw. Then you'll write fake titles for each other's masterpieces and try to find the real one. Points are doubled. Artistic talent is not required. Clearly.",
    ],
  },

  naughty: {
    single: [
      "The family has spoken. {name}, you're going on the Naughty List.",
      '{name}! Shocking. Absolutely nobody is surprised.',
      "It's {name}! I'm updating your file as we speak.",
      '{name} wins! And by wins, I mean loses.',
      "{name}. The votes don't lie. Families do, but votes don't.",
      '{name}, pack your bags. You are going on the list.',
    ],
    tie: [
      "It's a tie between {names}. I'm ordering extra coal.",
      "{names}, you're tied. You can share the shame.",
    ],
    unanimous: [
      "Unanimous! Every single person said {name}. That's not a vote, that's an intervention.",
      'Every vote went to {name}. Wow. The whole family agrees on something for once.',
    ],
    selfVote: ['And {name} voted for themselves. At least you are honest.'],
    noVotes: ['Nobody voted. Wow. You are all protecting each other. Very suspicious.'],
    roast: [
      "I'm downgrading your present to a gift card.",
      'Your stocking is getting a lump of coal and a strongly worded letter.',
      'The elves have been told to keep an eye on you.',
      'This is going on your permanent record.',
    ],
  },

  files: {
    ask: ["Here's what {subject}'s file says."],
    write: ['Everybody except {subject}, write something believable.'],
    pick: ['Now find the truth.', 'Which one is real? Choose carefully.', 'One of these is true. Find it.'],
    lie: [
      '{pickers} picked: {answer}. That was a lie from {authors}!',
      '{answer}? {pickers} believed it. Nice lie, {authors}.',
      '{pickers} fell for {answer}. {authors}, you are a menace.',
      '{answer}. {pickers} bought it. Written by {authors}.',
    ],
    house: [
      "{pickers} picked: {answer}. Ho ho ho! That one's mine. I made it up. I'm very good at this.",
      '{answer}? That was my lie, {pickers}. Santa wins again.',
    ],
    truth: ['The truth is... {answer}!', 'And the real answer is... {answer}!'],
    truthFound: ['{pickers} found the truth.', 'Points for {pickers}. You know your family.'],
    truthNobody: [
      'Nobody found it! {subject}, you are a mystery wrapped in tinsel.',
      'Not one person got it. {subject}, who even are you?',
    ],
    truthEveryone: ["Everybody got it. {subject}, you're an open book."],
    truthNobodyFamily: ['Nobody got it! Clearly this family needs to talk more.'],
    truthEveryoneFamily: ['Everybody got it! This family knows way too much about each other.'],
    story: ['{subject}, we need the story behind this.', '{subject}, explain yourself.', 'Okay {subject}. Tell us everything.'],
  },

  quips: {
    write: ['Check your phones. You each have two prompts. Write something funny!'],
    or: ['Or...'],
    win: [
      '{winner} takes it!',
      'The family prefers {winner}.',
      "{winner} wins this one. {loser}, there's always next Christmas.",
      'Point to {winner}!',
    ],
    sweep: ['JINGLE SWEEP! Every single vote went to {winner}!', 'A clean sweep for {winner}! Nobody voted for {loser}. Ouch.'],
    tie: ["It's a tie! You're both equally funny. Or equally not."],
    forfeit: ["{loser} didn't answer, so {winner} wins by default. I see everything, {loser}."],
    nobody: ['Nobody answered this one. Moving on before it gets awkward.'],
    authors: ['That was {a}... versus {b}.'],
  },

  sketch: {
    draw: ['Check your phone for something secret to draw. Draw it, and make it a masterpiece. Or at least make it something.'],
    ask: ['Here is a masterpiece by {artist}. What is it?', "Next up, a piece by {artist}. What on earth is this?", '{artist} drew this. Everybody else, give it a fake title.'],
    pick: ['Find the real title.', 'Which title is real?'],
    truth: ['The real title is... {answer}!', 'It was actually... {answer}!'],
    truthNobody: ['Nobody got it! {artist}, art is subjective. Very, very subjective.'],
    truthEveryone: ['Everybody got it! {artist}, frame that and hang it on the fridge.'],
    empty: ['{artist} drew... nothing. A bold artistic choice. Moving on.'],
  },

  scores: {
    intro: ["Let's check the scores.", "Here's where everybody stands."],
    leader: ["{name} is in the lead. Don't get cocky.", '{name} is winning. I find that suspicious.', '{name} is on top. For now.'],
    last: [
      "{name}, you're in last place. There's still time. Not much, but some.",
      '{name} is bringing up the rear. Somebody has to.',
      "{name}, you're in last. But I love an underdog. Not really, but it sounded nice.",
    ],
  },

  final: {
    intro: ["The votes are in. I've checked the list. Twice. And I've made my decision."],
    award: ['The {award} goes to... {name}!'],
    winner: ['And the winner, who gets the star on top of the tree, is... {name}!'],
    coal: ['And the lump of coal goes to... {name}. Merry Christmas!'],
    outro: ["Thanks for playing The Naughty List. Ho ho ho! Merry Christmas. And remember, I'm always watching. Especially you, {name}."],
  },

  timeUp: ["Time's up!", 'Pencils down!', 'And... time!'],

  // ───────────── North Pole Party (board game) ─────────────
  board: {
    intro: [
      "Ho ho ho! Welcome to North Pole Party! Roll the dice on your phone and race around the North Pole collecting cookies. Twenty cookies buys you the Christmas Star. Whoever has the most stars at the end wins. Avoid the coal. And if you see Krampus, run.",
    ],
    round: [
      "Turn {n}! Let's go.", 'Turn {n}. Everybody still friends? Not for long.', 'Here comes turn {n}.',
      'Turn {n}. Somebody is about to have a very bad time.', 'On to turn {n}. Keep your cookies close.', 'Turn {n}! Ho ho ho. Let the chaos continue.',
    ],
    secretStars: [
      "One more thing. I've picked three secret bonus stars for this game. You'll find out what they are at the very end.",
      "And I've hidden three secret bonus stars in this game. I'm not telling you what they're for. Ho ho ho.",
    ],
    rule: ["Santa's rule of the round: {title}!", 'New rule this round: {title}!', "This round, I'm changing the rules. {title}!"],
    ruleTailwind: ['Tailwind! That makes {n}.', 'Plus three from the tailwind. {n} spaces!'],
    ruleBlizzard: ['But the blizzard cuts it to {n}.', 'Blizzard! Only {n} spaces.'],
    ruleSeven: ['A seven! Lucky sevens! Seven cookies for {name}.'],
    lastTurns: ['Only three turns left! Gift and coal spaces are now worth double. Things are about to get ugly.'],
    turn: [
      "{name}, you're up. Roll the dice on your phone.", "{name}'s turn. Roll it!", '{name}, step up and roll.',
      '{name}, the dice are waiting.', "Let's see what {name} can do.", '{name}. Roll. No pressure.',
    ],
    rollLow: ['A {n}. Tragic.', 'A {n}. The reindeer are embarrassed for you.', 'A {n}. My grandma moves faster. And she does not exist.', 'Only {n}. Ho ho... no.'],
    rollMid: ['{name} rolled a {n}.', 'A {n}! Off you go.', '{n}. Respectable.', 'A {n}. Not bad, not great.'],
    rollHigh: ['{n}! Hold on to your sleigh bells!', 'A {n}! Somebody fed the reindeer.', '{n}! Look at {name} go!', 'A {n}! Ho ho ho!'],
    double: ['Double dice! {a} plus {b}. That makes {n}!'],
    gift: ['{name} lands on a gift. Plus {n} cookies!', 'A present for {name}! Plus {n} cookies.', 'Gift space! {n} cookies for {name}.', 'Ho ho ho! {n} cookies for {name}.', 'Somebody was good this year. Plus {n}, {name}.'],
    coal: ['Coal! {name} loses {n} cookies.', "Coal space. Sorry, {name}. That's {n} cookies gone.", "{name} hit coal. I'm disappointed. Minus {n}.", 'Coal for {name}. I keep a big pile just for you. Minus {n}.', "{name} found coal. I'm not saying you deserved it. Minus {n}."],
    item: ['{name} found {item}!', 'Ooh, {name} picked up {item}.'],
    itemFull: ["{name}'s pockets are full, so here are three cookies instead."],
    starReach: ['{name} reached the Christmas Star!'],
    starBuy: ['{name} buys the Christmas Star! Everyone else, start worrying.', 'A star for {name}! The North Pole is shook.'],
    starNoMoney: ["{name} can't afford the star. It's {n} cookies. I don't do layaway.", "{name} is short. The star costs {n} cookies, and I don't take IOUs."],
    starDecline: ['{name} said no to the star. Bold strategy.'],
    starMove: ['The star flies off to a new spot.'],
    fork: ['{name} hit a fork. The scenic route, or Krampus Alley?'],
    coalThrow: ['{name} throws a lump of coal at {target}! Minus five cookies. Merry Christmas.'],
    globe: ['{name} shakes a snow globe and swaps places with {target}!'],
    useDouble: ['{name} is using double dice!'],
    santa: ["Ho ho ho! It's a Santa space! Everyone else: was {name} naughty or nice this year? Vote on your phone."],
    santaNice: ['The family says nice! Plus five cookies, {name}.', '{name} is officially nice. Plus five. Nobody believes it, but okay.'],
    santaNaughty: ['Naughty! Minus five cookies, {name}.', 'The family has spoken. {name} was naughty. Minus five.'],
    events: {
      vote: ['Naughty List pop quiz! Everyone vote on your phone. Whoever gets the most votes loses five cookies.'],
      voteResult: ['Five cookies gone for {names}!'],
      swap: ['Cookie exchange! {name}, pick anyone to swap cookie totals with.'],
      swapResult: ['{name} swaps cookies with {target}! {name} now has {a}, and {target} has {b}.'],
      storm: ['Coal storm! Everyone except {name} loses three cookies.'],
      krampus: ["Uh oh. Krampus is here. {name}, he's taking half your cookies."],
      krampusEmpty: ['Krampus came for your cookies, {name}, but you have none. He left, embarrassed.'],
      express: ["Reindeer Express! {name} gets flown right up to the star."],
      shuffle: ['Snow globe shake-up! Everybody swaps places!'],
      spirit: ['Christmas spirit! Everybody gives {name} two cookies.'],
      quiz: ['Pop quiz for {name}! Get it right for six cookies.'],
      quizRight: ['Correct! Plus six cookies.'],
      quizWrong: ['Wrong! The answer was {answer}. Minus two cookies.'],
    },
    bonusIntro: ["The game is over! But first, Santa's bonus stars. This is where it gets interesting."],
    bonus: ['The {title} goes to {names}! Plus one star.'],
    bonusNone: ['Nobody earned the {title}.'],
  },

  mg: {
    intro: ['Minigame time! {title}!', 'Everybody grab your phones. {title}!', 'Next minigame: {title}!', "It's minigame time. This one's called {title}."],
    go: ['Ready... go!', 'Three, two, one... go!', 'Go go go!'],
    win: ['{names} won it!', 'First place: {names}!', '{names} takes the top spot!', 'Nobody beat {names}!'],
    formatTeams: ["But this time, it's teams! Red versus green.", "Plot twist: you're playing in teams. Red versus green."],
    formatSolo: ["And this one's {name} against everybody else!", "It's {name} versus the whole family. Good luck, {name}. You'll need it."],
    twist: ['And a twist: {title}!', "Ho ho ho! Santa's twist: {title}!", 'Twist! {title}!'],
    teamWin: ['The {team} team wins!', 'Victory for the {team} team!'],
    soloWin: ['{name} beat the whole family!', 'Unbelievable. {name} took on everyone and won.'],
    soloLose: ['The family beat {name}!', 'Sorry, {name}. Teamwork wins this time.'],
    twistResult: {
      heist: ['Cookie heist! {names} stole {n} cookies.', '{names} swiped {n} cookies from everybody. Ho ho ho!'],
      coal: ['And coal for last place. {names} loses five cookies.', 'Last place gets coal. Sorry, {names}. Minus five.'],
      star: ['{names} wins the Christmas Star!', 'A whole star for {names}!'],
      underdog: ['Underdog bonus! {name} gets {n} cookies.'],
      double: ['Double cookies for everybody!', 'All prizes doubled. Merry Christmas.'],
    },
    tug: ['The {team} team wins the tug-of-war!'],
    tugTie: ["It's a tie! Nobody wins. Everybody's arms hurt."],
    spill: ['{name} spilled the cocoa! Everyone else gets six cookies.'],
    nobody: ["Nobody played. I'm not mad. I'm just disappointed."],
  },
};
