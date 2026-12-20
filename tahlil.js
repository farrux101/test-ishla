// Matndan savollar va javoblar kalitini ajratib olish (DOM'siz, alohida sinash mumkin)
const HARFLAR = [["A", "А"], ["B", "В"], ["C", "С"], ["D", "Д"], ["E", "Е"]]; // lotin va kirill
const HARF_INDEKS = { A: 0, "А": 0, B: 1, "В": 1, C: 2, "С": 2, D: 3, "Д": 3, E: 4, "Е": 4 };

const tozala = t => t.replace(/\r/g, "").replace(/[ \t\u00a0]+/g, " ");
const birQator = t => t.replace(/\s+/g, " ").trim();

// Savol blokidan savol matni va variantlarni ajratadi (A, B, C, D ketma-ketligi bo'yicha)
function variantlarniAjrat(blok) {
  for (const qatorBoshi of [true, false]) {
    const joylar = [];
    let boshlash = 0;
    for (const [lot, kir] of HARFLAR) {
      const old = qatorBoshi ? "(^|\\n)\\s*" : "(^|\\s)";
      const re = new RegExp(`${old}[${lot}${kir}]\\s*[.)]\\s*`, "g");
      re.lastIndex = boshlash;
      const m = re.exec(blok);
      if (!m) break;
      joylar.push({ boshi: m.index, matn: m.index + m[0].length });
      boshlash = m.index + m[0].length;
    }
    if (joylar.length >= 2) {
      return {
        savol: birQator(blok.slice(0, joylar[0].boshi)),
        variantlar: joylar.map((j, i) => birQator(blok.slice(j.matn, joylar[i + 1] ? joylar[i + 1].boshi : blok.length)))
      };
    }
  }
  return null;
}

// Matnni "1. ...", "2. ..." bo'yicha savollarga bo'ladi
function savollarniAjratUrinish(matn, qatorBoshi) {
  const joylar = [];
  let n = 1, dan = 0;
  const old = qatorBoshi ? "(^|\\n)\\s*" : "(^|\\s)";
  while (true) {
    const re = new RegExp(`${old}${n}\\s*[.)]\\s+`, "g");
    re.lastIndex = dan;
    const m = re.exec(matn);
    if (!m) break;
    joylar.push({ nomer: n, boshi: m.index, matn: m.index + m[0].length });
    dan = m.index + m[0].length;
    n++;
  }
  const natija = [];
  joylar.forEach((j, i) => {
    const blok = matn.slice(j.matn, joylar[i + 1] ? joylar[i + 1].boshi : matn.length);
    const t = variantlarniAjrat(blok);
    if (t && t.savol) natija.push({ nomer: j.nomer, savol: t.savol, variantlar: t.variantlar });
  });
  return natija;
}

function savollarniAjrat(matn) {
  matn = tozala(matn);
  const qatorli = savollarniAjratUrinish(matn, true);
  if (qatorli.length >= 2) return qatorli;
  // Matn bir qatorga qo'shilib ketgan bo'lsa (ba'zi PDF'lar)
  const bosh = savollarniAjratUrinish(matn, false);
  return bosh.length > qatorli.length ? bosh : qatorli;
}

// "1-A 2-B 3-C", "1. a", "1) B" yoki shunchaki "ABCD..." ko'rinishidagi kalitni o'qiydi
function javoblarniAjrat(matn) {
  const xarita = {};
  const re = /(?<!\d)(\d{1,3})\s*[-–—.):=]*\s*([A-Ea-eАВСДЕавсде])(?![A-Za-zА-Яа-я])/g;
  let m;
  while ((m = re.exec(matn)) !== null) {
    const nomer = Number(m[1]);
    if (!(nomer in xarita)) xarita[nomer] = HARF_INDEKS[m[2].toUpperCase()];
  }
  if (Object.keys(xarita).length === 0 && /^[A-Ea-eАВСДЕавсде\s,;.\-]+$/.test(matn.trim())) {
    const harflar = matn.replace(/[^A-Ea-eАВСДЕавсде]/g, "");
    [...harflar].forEach((h, i) => (xarita[i + 1] = HARF_INDEKS[h.toUpperCase()]));
  }
  return xarita;
}

if (typeof module !== "undefined") module.exports = { savollarniAjrat, javoblarniAjrat };
