# Arabul

Windows app that estimates the market value of a used car and tells you if a listing price is fair.

You enter model, engine, package, year, km, gearbox, sunroof, tramer amount and the state of each body part. It shows the estimated value with every adjustment listed, and if you enter the listing price it says whether it's below, close to or above the market.

## Price updates

The exe downloads `web/fiyatlar.json` (prices) and `web/calc.js` (formula) from this repo every time it starts. So when I update prices here, everyone gets them next time they open the app without downloading a new exe.

If there's no internet it uses the last downloaded copy, and if the downloaded files are broken it falls back to the copy embedded in the exe.

## Calculation

Every model has a base price for a reference car. Then:

| Adjustment | Rule |
| --- | --- |
| Package | fixed difference per trim (e.g. Megane Touch +70,000 TL over Joy) |
| Year | step table per model/engine |
| Km | different amount per 10,000 km in each range |
| Gearbox | automatic bonus or manual deduction depending on model |
| Sunroof | fixed per model |
| Tramer | 100% of first 50k TL, 75% of 50-75k, 50% above |
| Body parts | painted, local paint (half of painted) or replaced, per part and model |

Cars outside the data (manual Megane, heavy damage record, damaged roof etc.) are rejected with a reason instead of getting a made up number.

Current models: Passat, Clio, Megane, Golf, Corsa, Focus.

## Updating prices

Edit `web/fiyatlar.json`, change `"guncelleme"` to the current date, run the test and push. GitHub can take ~5 minutes to serve the new file.

```bash
node test/hesap.test.js
```

## Build

Go 1.24:

```bash
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H=windowsgui" -o dist/Arabul.exe .
```

It only listens on 127.0.0.1 and closes when the browser tab is closed. The exe isn't signed so SmartScreen may warn the first time (More info -> Run anyway).
