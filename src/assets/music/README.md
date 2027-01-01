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
| `music-stage-11.mp3` | Space, in Endless Mode |
| `music-moon.mp3` | While the Moon, a planet or another great sight is near, in Endless Mode |
| `music-sidequests.mp3` | The side quests |
| `music-results.mp3` | After a fall |
| `music-grail.mp3` | Once, from reaching the Holy Grail to the end of the song, on every screen |

One song can run on through several stages: `music-stage-01-03.mp3` plays from stage 1 to stage 3
without starting again.

Each song's volume and key are set in `src/audio/tunes.js`; one that is not listed plays as it is.

Songs are MP3 at 128 kbit/s, which keeps the apps small.

Songs loop. On the web they stream, so they need a connection; offline the built-in music plays. The apps carry them.
