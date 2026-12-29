# Glen vs Heritage

The all-time basketball record between friends from Gleneagle Secondary and Heritage Woods Secondary.

It is a static site written in strict TypeScript and compiled with `tsc`. There is no framework or bundler. Everything on the page is worked out from one file, [`data/rivalry.json`](data/rivalry.json).

## Run it

You need Node 24 or newer.

```bash
npm install
npm start
```

Then open http://localhost:4173. Run `npm start` again after a change.

`npm test` type-checks everything, checks the data file and runs the tests. GitHub does the same on every push to `main` and only updates the live site if it all passes.

## Code

- `src/types.ts`: the shape of the data
- `src/parse.ts`: checks `rivalry.json` against those types when it loads
- `src/stats.ts`: works out standings and player records
- `src/trivia.ts`: works out the trivia, so it updates itself
- `src/drought.ts`: works out the drought clock
- `src/arena.ts`: the full-screen lineup intro
- `src/motion.ts`: the scoreboard animation and confetti
- `src/icons.ts`: the team icons
- `src/hovercard.ts`: the card that pops up over a player's name
- `src/comments.ts`: the trash talk under each series
- `src/comment-store.ts`: loads and saves comments
- `src/config.ts`: which Supabase project comments are saved in
- `src/dom.ts`: small helpers for building the page
- `src/app.ts`: draws the page

## Add players

Add each person once to `players`, then list their ids in the `roster` of every series they played in.

```json
{ "id": "sam", "firstName": "Sam", "lastName": "Lee", "team": "glen", "photo": "sam.jpg" }
```

```json
"roster": { "glen": ["sam"], "heritage": ["alex"] }
```

`team` is `glen` or `heritage`. `photo` is a file in `photos/`, ideally cropped to 7:8 (such as 560 by 640). Use `null` to show initials instead. You can also add `"nickname": "Slim"` and `"number": 8` for a nickname and jersey number.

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

Copy an existing entry in `series`, give it a new `id` and `name`, and put it at the end. Set `date` to the day it was played, like `"2026-07-18"`, because the drought clock counts from it. If you only know the month, use `"2026-07"` and the clock will say it is approximate. The list runs oldest to newest, and the current holder and streak depend on that order.

## List injuries

Every series has an injured spot. Add anyone who missed it to that series' `injured` list. `note` is optional.

```json
"injured": [{ "player": "sam", "note": "Rolled an ankle." }]
```

## Hand out awards

Add an `awards` list to a series. `note` is optional. Awards also show in the player's stats.

```json
"awards": [
  { "title": "Least Valuable Player", "player": "sam", "note": "Air-balled a layup." }
]
```

## Set up comments

Comments are anonymous, and anyone with the link can post one.

1. In a Supabase project, open the SQL Editor, paste in all of `supabase/comments.sql` and run it.
2. Put the Project URL and Publishable key in `src/config.ts`. Both are safe to be public. Never use a secret key.

To delete a comment, open the `comments` table in the Supabase Table Editor and delete its row. To stop all new comments, run this in the SQL Editor:

```sql
revoke execute on function public.post_comment(text, text, text) from anon;
```

Free Supabase projects pause after about a week with little activity. Resume one from the Supabase dashboard.

## Change team colours

Edit the four team colours at the top of `styles.css`.

## Ideas for later

- A page for each player
- A form for adding games without editing JSON
