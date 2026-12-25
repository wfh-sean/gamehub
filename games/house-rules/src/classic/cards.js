// The two card decks. t is what it says, do is what the engine carries out.
// go: walk forward to that space. near: next station or utility ahead. back: walk backward. jail: Security. keep: hold on to it, it gets you out of Security once.
// cash: from the bank. pay: to the Jackpot. each: from (or, minus, to) every player. fix: [per star, per five-star resort].
export const DECKS = {
  alley: { n: 'Back Alley', L: [
    { t: 'Your cab driver only knows one address. Go to the Welcome Sign and collect $200.', do: { go: 0 } },
    { t: 'A limo pulls up. It isn’t for you. You get in anyway. Go to The Royal Flush.', do: { go: 31 } },
    { t: 'Somebody hands you two tickets to a dinosaur musical. Go to Dinomite.', do: { go: 15 } },
    { t: 'You hear the corn dogs are free. They aren’t. Go to The Tin Rocket.', do: { go: 9 } },
    { t: 'You fall asleep on the monorail and wake up at Front Station.', do: { go: 5 } },
    { t: 'You chase your hat into the next station. If somebody owns it, pay double.', do: { near: 'station' } },
    { t: 'Wrong platform. Go to the next station. If somebody owns it, pay double.', do: { near: 'station' } },
    { t: 'Your phone is at one percent. Go to the next utility. If somebody owns it, pay 12 times your roll.', do: { near: 'util' } },
    { t: 'You spot somebody you owe money. Go back three spaces.', do: { back: 3 } },
    { t: 'It turns out the dolphin was not for petting. Go to Security. No payday.', do: { jail: 1 } },
    { t: 'Your cousin works in Security. Keep this card. It gets you out once.', do: { keep: 1 } },
    { t: 'Every ceiling you own leaks. Pay $30 a star, $120 for each five-star resort.', do: { fix: [30, 120] } },
    { t: 'You buy the whole table a round. Pay every player $40.', do: { each: -40 } },
    { t: 'You sell a genuine fake watch. Collect $60.', do: { cash: 60 } },
    { t: 'Your scratch ticket finally pays off. Collect $150.', do: { cash: 150 } },
    { t: 'You get a parking ticket. You were on a boat. Pay $25.', do: { pay: 25 } },
  ] },
  lucky: { n: 'Lucky Break', L: [
    { t: 'You follow the lights and end up right where you started. Go to the Welcome Sign and collect $200.', do: { go: 0 } },
    { t: 'There’s a slot ticket in your old jacket. Collect $200.', do: { cash: 200 } },
    { t: 'You win a hot dog contest you didn’t enter. Collect $100.', do: { cash: 100 } },
    { t: 'You get married by accident. Every player gives you $50.', do: { each: 50 } },
    { t: 'You do one card trick. Nobody asks for a refund. Every player gives you $20.', do: { each: 20 } },
    { t: 'A street magician pulls $50 out of your ear. It’s yours now.', do: { cash: 50 } },
    { t: 'Your lounge act gets a good review. It’s from your mother. Collect $100.', do: { cash: 100 } },
    { t: 'A pigeon steals your lunch. You sue the pigeon and win. Collect $80.', do: { cash: 80 } },
    { t: 'You’re employee of the month. You don’t work here. Collect $125.', do: { cash: 125 } },
    { t: 'You find twenty bucks on the escalator. Collect $20.', do: { cash: 20 } },
    { t: 'You once did a favor for the head of Security. Keep this card. It gets you out once.', do: { keep: 1 } },
    { t: 'The buffet has a limit, and you found it. Go to Security. No payday.', do: { jail: 1 } },
    { t: 'The buffet closes in ten minutes. Run to The Gilded Llama.', do: { go: 24 } },
    { t: 'Resort fee. Nobody knows what it’s for. Pay $75.', do: { pay: 75 } },
    { t: 'The valet parked your car in the lake. Pay $100.', do: { pay: 100 } },
    { t: 'New carpet, everywhere you own. Pay $40 a star, $150 for each five-star resort.', do: { fix: [40, 150] } },
  ] },
};
export const card = c => DECKS[c.deck].L[c.id];
