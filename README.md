# Sequence card

Turns an aerobatic sequence PDF into a two-sided cockpit card, exactly 4 inches wide by default, without cutting.

Drop in a PDF saved from [OpenAero](https://openaero.net). The app finds Form B (wind left) and Form C (wind right), leaves off the header, K table and blue sequence code, keeps the original wind arrow, and prints the two forms back to back at the same scale, with the file name across the top. Other PDFs work too: pick the pages, drag the crop, hide an area, or turn a wide sequence sideways.

PDFs are read in your browser and are not uploaded.

## Run

Open `index.html`, or serve the folder:

```sh
python3 -m http.server 8124 --bind 127.0.0.1
```

Then open http://127.0.0.1:8124/. There is nothing to install or build, and a local copy works offline.

## Print

1. Print **Alignment test** on plain paper at Actual size (100%). Check the ruler.
2. If it is off, open **Correct a printer that is off-size or off-center** and enter the correction.
3. Print the card on card stock.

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

- `app.js`: page reading, card layout, PDF output and interface
- `vendor/`: [pdf-lib](https://pdf-lib.js.org) 1.17.1 (MIT), [PDF.js](https://mozilla.github.io/pdf.js/) 3.11.174 (Apache-2.0), [Saira](https://fonts.google.com/specimen/Saira) (OFL)
