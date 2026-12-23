# Music

Put a song here under one of these names and the game plays it. Where a file is missing, the
built-in music plays instead. `.mp3`, `.ogg` and `.m4a` all work.

| File | Where it plays |
|---|---|
| `music-menu.mp3` | Main menu |
| `music-people.mp3` | People |
| `music-camelot.mp3` | Camelot, the village page |
| `music-stage-01.mp3` | Village |
| `music-stage-02.mp3` | River |
| `music-stage-03.mp3` | Fields |
| `music-stage-04.mp3` | Ramparts |
| `music-stage-05.mp3` | Forest |
| `music-stage-06.mp3` | Marsh |
| `music-stage-07.mp3` | Mine |
| `music-stage-08.mp3` | Mountain |
| `music-stage-09.mp3` | Cinder Keep |
| `music-stage-10.mp3` | Heavens |
| `music-results.mp3` | After a fall |
| `music-grail.mp3` | From reaching the Holy Grail until leaving the main menu after it |

One song can run on through several stages: `music-stage-01-03.mp3` plays from stage 1 to stage 3
without starting again.

Each song's volume and key are set in `src/audio/tunes.js`; one that is not listed plays as it is.

Stages 4 to 6 borrow the stage 8 song until there is a `music-stage-04-06.mp3`.

Songs loop. They stream, so they need a connection; offline the built-in music plays.
