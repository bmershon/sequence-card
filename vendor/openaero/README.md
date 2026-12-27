# OpenAero renderer

Unmodified files from [OpenAero](https://github.com/OpenAero/main), commit
`8fcbc9c88d1467a8e11e661ef1671873875c2a50` (4 December 2026):

- `js/config.js`, `js/main.js`, `js/rulesWorker.js`
- `data/figures/figures.js`
- `components/languages/en.js`

OpenAero was originally designed by Ringo Massa and built upon ideas of Jose Luis Aresti,
Michael Golan, Alan Cassidy and many others. It is free software under the GNU General
Public License, version 3 or (at your option) any later version. See `LICENSE`.

`render.html` is not part of OpenAero. It was written for Sequence card, under the same
license. It loads the files above without OpenAero's interface, draws Form B and Form C,
and returns the shapes to the page that embeds it.

To update, copy the same files from a newer OpenAero commit and change the commit above.
