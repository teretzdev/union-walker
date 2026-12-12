# union-walker

Interactive 3D Union Walker site (three.js): exterior orbit, rooms, hotspots.

## Source of truth

`main` on GitHub is the source of truth:
https://github.com/teretzdev/union-walker

Each chat works in its own copy on its own branch. A copy is not part of the
project until it is pushed to `main`.

Rules:

1. Run `git fetch origin` and `git merge origin/main` before you change a file.
2. Push to `main` when the change is ready.
3. If a push is rejected, pull again, then push.
4. Do not start new work from an old copy.

The legs are in `src/crawler.js`.
