# Lokale OCR-Dateien (selbst gehostet, kein CDN)

Die Kassenbon-App lädt die Texterkennung von diesem eigenen Speicher.
Bonfotos werden nicht hochgeladen; die Erkennung läuft im Browser auf dem Handy.

- `tesseract.min.js` + `worker.min.js`: Tesseract.js 6.0.1 (Apache-2.0, siehe LICENSE-tesseract-js.txt)
- `core/tesseract-core-lstm.wasm.js` + `core/tesseract-core-simd-lstm.wasm.js`:
  Tesseract.js-Core (Apache-2.0, siehe LICENSE-tesseract-core.txt).
  Der Browser lädt nur die passende Variante (SIMD oder ohne).
- `lang/deu.traineddata.b64.txt`: deutsches Tesseract-Sprachmodell (`deu`),
  als Base64-Textdatei abgelegt, damit es über den normalen Text-Deploy
  veröffentlicht werden kann. Die App dekodiert es einmalig und legt es in
  den lokalen Browser-Cache der Erkennung. Rohgröße ca. 2,0 MB.

Erster Scan: ca. 6 MB Download von diesem Speicher, danach Cache.
