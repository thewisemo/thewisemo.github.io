# تقويم كدانة 2027: الكيس القماش

صفحة المعاينة: https://thewisemo.github.io/kidana-box/ · العلبة الهاردكفر القديمة: `hardcover/`

- `index.html` + `app.js` (متجمّع من `src/` بـ esbuild مع three.js).
- `src/bag.js` تشغيل محاكاة القماش من `tex/cloth.bin` · `src/calendar.js` التقويم والتقليب · `src/main.js` المشهد والأزرار.
- `tex/` خامات من ملفات الطباعة: `p00..p25` صفحات التقويم بالترتيب (وش ثم ضهر)، و`bag_front/back` وشين الكيس.

تغيير صورة شهر: استبدل `tex/pNN.webp` (900×1200). يوليو = p14 وp15، أكتوبر = p20 وp21.

البناء: `npm i three esbuild && npx esbuild src/main.js --bundle --minify --format=esm --outfile=app.js`

المقاسات (سم): الكيس القماش مفرود 20×28 · الرسمة عليه 10.5×14.7 (4.75 من كل جنب) والشعار تحتها بعرض 6.8 · من غير حشو · الورق 12×16 · أكريليك عرض 12.9 وطالع 17.2 فوق القاعدة · القاعدة 13.4×3 وعمق تقريبي 4.

محاكاة القماش: `sim/cloth.c` (قماش 20×28 والتقويم جسم صلب) ثم `sim/bake.py` بيفحص إن التقويم مش خارم القماش ويطلّع `tex/cloth.bin`:
`gcc -O3 -march=native -ffast-math cloth.c -o cloth -lm && ./cloth d.bin 1.4 2.2 20 4.5 && python3 bake.py d.bin`
