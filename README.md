# Sequence Card [Folder]

Turns a sequence PDF into a two-sided cockpit card that folds to fit a 4 inch holder, without cutting.

**[Open the live app](https://bmershon.github.io/sequence-card/)**. There is nothing to install.

[![The app, with the crop box over a sequence on the left and the sheet to print on the right](docs/app.png)](https://bmershon.github.io/sequence-card/)

1. Drop in a PDF or an OpenAero `.seq` file.
2. Drag the box over the sequence. Drag inside it to move it, an edge or corner to resize it, or outside it to draw a new one.
3. Print the sheet and fold it twice. The preview shows the sheet as it prints, with the fold lines.

![The printed sheet: a blank flap, the front with wind left, and the back with wind right](docs/sheet.png)

With a PDF saved from [OpenAero](https://openaero.net), the box starts in the right place: Form B (wind left) goes on the front and Form C (wind right) on the back, at the same scale. The header, K table and blue sequence code are left off and the original wind arrow is kept. For any other PDF, pick the page for each side. Both sides can use the same page with different crops.

With a `.seq` file, or sequence text pasted under **Paste OpenAero text instead**, the app draws both forms with OpenAero's own drawing code. Anything OpenAero cannot read is marked with a red cross. Contest rules are not checked.

PDFs and sequences are read in your browser and are not uploaded.

## Run

Use the [live app](https://bmershon.github.io/sequence-card/), or run your own copy: open `index.html`, or serve the folder:

```sh
python3 -m http.server 8124 --bind 127.0.0.1
```

Then open http://127.0.0.1:8124/. There is nothing to install or build, and a local copy works offline.

## Print

1. Choose **Print the alignment test** and print it on plain paper at Actual size (100%). Check the ruler.
2. If it is off, open **Correct a printer that is off-size or off-center** and enter the correction.
3. Fold the test and try it in your holder. FRONT and BACK should face out on opposite sides, both right side up when you turn it like a page.
4. Print the card on card stock and fold it the same way.

![The alignment test: a blank flap, then FRONT, then BACK, each with a ruler and a box, and short marks at the edges where it folds](docs/alignment-test.png)

To fold it, keep the printing on the outside. Fold the blank flap behind FRONT at the first pair of marks, then fold BACK behind that at the second pair.

## iPhone and iPad

Printing goes through the share sheet: tap the print button, choose **Print**, and pick your AirPrint printer. Sharing needs the page to be served over HTTPS, for example from GitHub Pages. Over plain HTTP the PDF opens in a tab instead; use Share, then Print from there.

AirPrint has no Actual size setting and may resize the page. Print the alignment test once from the phone, measure from 0 to 3 on its ruler, and enter the result under **Correct a printer that is off-size or off-center**. Each device remembers its own correction.

## Stock

| Choice | Result |
| --- | --- |
| Full sheet, folded across | 4 × 8.5 card (default). One-sided print, two folds. |
| Full sheet, folded lengthwise | 4 × 11 card, thinner. One-sided print, two folds. |
| Pre-cut cards | The PDF page is the card. Two-sided, or front and back separately. |
| Perforated sheet | Two 4 × 6 cards centered on a letter sheet. |

Width, length, clear borders, flip direction, paper (Letter or A4) and copies are adjustable, and settings are remembered in the browser. The side border defaults to 0.4 inch so holder clamps do not cover the figures.

Always compare a new card with the original form before flying it.

## Code

- `reference/alignment-test-fold-4x8.5.pdf`: the test fold that was printed and fits a 4 inch holder. The app’s default alignment test matches it.
- `app.js`: page reading, card layout, PDF output and interface
- `vendor/openaero/`: [OpenAero](https://github.com/OpenAero/main) (GPL-3.0-or-later), unmodified, and `render.html`, which runs it in a sandboxed frame
- `vendor/`: [pdf-lib](https://pdf-lib.js.org) 1.17.1 (MIT), [PDF.js](https://mozilla.github.io/pdf.js/) 3.11.174 (Apache-2.0), [Saira](https://fonts.google.com/specimen/Saira) (OFL)

## Version

The version is shown next to the title and set by `VERSION` in `app.js`. Raise it with every change and add a line to [CHANGELOG.md](CHANGELOG.md):

- major: a card prints or folds differently by default
- minor: a new feature
- patch: a fix

## License

Copyright (C) 2026 Brooks Mershon

Sequence card is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It comes with no warranty. See [LICENSE](LICENSE).

It includes OpenAero, originally designed by Ringo Massa and built upon ideas of Jose Luis Aresti, Michael Golan, Alan Cassidy and many others, under the same license. The other libraries in `vendor/` keep their own licenses.
