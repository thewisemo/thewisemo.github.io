# تقويم كدانة 2027: الكيس القماش

صفحة المعاينة: https://thewisemo.github.io/kidana-box/ · العلبة الهاردكفر القديمة: `hardcover/`

- `index.html` + `app.js` (متجمّع من `src/` بـ esbuild مع three.js).
- `src/bag.js` الكيس (مقفول ومفتوح) · `src/calendar.js` التقويم والتقليب · `src/main.js` المشهد والأزرار.
- `tex/` خامات من ملفات الطباعة: `p00..p25` صفحات التقويم بالترتيب (وش ثم ضهر)، و`bag_front/back` وشين الكيس.

تغيير صورة شهر: استبدل `tex/pNN.webp` (900×1200). يوليو = p14 وp15، أكتوبر = p20 وp21.

البناء: `npm i three esbuild && npx esbuild src/main.js --bundle --minify --format=esm --outfile=app.js`

المقاسات (سم): طباعة الكيس 20×28 · ورق التقويم 12×16 · أكريليك 12.9×16.5×0.5 · القاعدة الخشب 14.8×3×4.
