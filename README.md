# Glen vs Heritage

The all-time basketball record between friends from Gleneagle Secondary and Heritage Woods Secondary.

It is a plain static site with no build step. Everything on the page is worked out from one file, [`data/rivalry.json`](data/rivalry.json).

## Run it

```bash
npm start
```

Then open http://localhost:4173. To check the data and logic, run `npm test`. GitHub runs the same check on every push.

## Add players

Add each person once to `players`, then list their ids in the `roster` of every series they played in.

```json
{ "id": "sam", "name": "Sam", "team": "glen" }
```

```json
"roster": { "glen": ["sam"], "heritage": ["alex"] }
```

`team` is `glen` or `heritage`.

## Add scores

Replace `"score": null` on a game. `points` is optional and holds each player's points.

```json
{
  "winner": "glen",
  "score": { "glen": 21, "heritage": 17 },
  "points": { "sam": 9, "alex": 6 }
}
```

## Add a series

Copy an existing entry in `series`, give it a new `id` and `name`, and put it at the end. The list runs oldest to newest, and the current holder and streak depend on that order.

## Change team colours

Edit the four team colours at the top of `styles.css`. Heritage's blue is a placeholder.

## Ideas for later

- Series MVPs and photos
- A page for each player
- A form for adding games without editing JSON
