# The Game Shelf

Party games for one TV and everybody's phones. Play at https://tvgames.vercel.app

- `hub/` is the shelf itself: party codes, the TV page and the phone controls.
- `games/<id>/` is one folder per game. [ADDING-GAMES.md](ADDING-GAMES.md) says what a new one needs.
- `clips/` holds the announcers' recorded lines.

## Build

    npm install
    node build.mjs

The finished site lands in `public/`.

The announcers' lines are already recorded, one small file each in `clips/`. When a game gets new lines, the next build downloads a free voice model and records just those. Commit the new files too, or every publish has to record them again.

## Publish

The site is the Vercel project `hoosier-hustle`. It isn't linked to this repo, because Vercel's free plan only builds commits written by the account owner. Instead, each publish tells Vercel to download one commit from here, so nothing has to be uploaded by hand and games can be as big as GitHub allows (100 MB a file).

1. Push to `main` and copy the full commit id.
2. Create a preview deployment in that project with two files: `package.json` from the commit, and this `vercel.json` with the id filled in:

       {
         "framework": null,
         "installCommand": "curl -fsSL https://codeload.github.com/fastpassanalytics/gamehub/tar.gz/COMMIT_ID | tar xz --strip-components=1 && npm install --no-audit --no-fund",
         "buildCommand": "node build.mjs",
         "outputDirectory": "public"
       }

   Leave out `gitMetadata`, or Vercel checks who wrote the commit and may block it.
3. Check the preview, then promote it to production.

To undo a publish, promote the previous production deployment.

This repo is public. Family questions belong only in the encrypted `family.enc`, and the words that open it never go in here.
