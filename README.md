# Tile Club

A mobile-first social tile game. Players choose a name, start with 100 coins, and sit at tables that cost coins to enter.

## Run

```bash
npm install
npm run dev
```

Open http://127.0.0.1:3000.

## Play

- Create a room with 2 to 4 players and a coin cost. The default cost is 20.
- Waiting rooms are listed so other players can join.
- Coins are collected when the game starts.
- Four players: the winner receives 75% of the pot and second place receives 25%.
- Three players: the winner receives 90% and second place receives 10%.
- Two players: the winner receives the whole pot.
- Table guests can fill empty seats. They do not pay coins.

The first meld must total at least 30. Runs share a color and groups share a number.

Tile Club opens fullscreen and plays in landscape. On a phone or tablet held upright, turn the device sideways to continue. Add the page to the home screen to launch it as a fullscreen landscape app.
