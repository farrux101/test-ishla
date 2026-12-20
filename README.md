# Test ishla

Test faylini (PDF, Word yoki matn) va javoblar faylini yuklab, onlayn test ishlash uchun veb-sayt. Choraklik imtihon loyihasi.

## Qanday ishlaydi
1. Foydalanuvchi test fayli turini tanlaydi va ikkita fayl yuklaydi: **Test faylini yuklang** va **Test javobini yuklang**.
2. Sayt savollarni va javoblar kalitini brauzerda o'qiydi (tashqi xizmat yoki API kaliti kerak emas).
3. Savollar ketma-ket chiqadi. To'g'ri javoblar test tugaguncha ko'rsatilmaydi.
4. Boshqa sahifa yoki oynaga o'tilsa, test tugatiladi (test boshida va test ustida qizil ogohlantirish bor).
5. Javoblar tekshirilib, natija foizda chiqadi va natijaga qarab tavsiya beriladi.
6. "Qayta ishlash" va "Yangi test ishlash" tugmalari chiqadi. Yangi testda yangi fayllar yuklash shart.

## Fayl formati
Test fayli:
```
1. Savol matni?
A) Birinchi variant
B) Ikkinchi variant
C) Uchinchi variant
D) To'rtinchi variant

2. Keyingi savol...
```
Javoblar fayli (ikkalasidan biri):
```
1-A 2-C 3-B 4-D
```
yoki har qatorda `1. A`, `2) c`. Namuna fayllar `namuna` papkasida.

## Fayllar
- `index.html` — sahifa tuzilishi
- `style.css` — dizayn
- `tahlil.js` — matndan savol va javoblarni ajratish
- `script.js` — asosiy dastur (yuklash, test, nazorat, natija)

## Texnologiyalar
HTML, CSS, JavaScript, mammoth.js (Word o'qish), pdf.js (PDF o'qish)

## Muallif
Ismingizni shu yerga yozing
