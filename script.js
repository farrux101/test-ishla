// ================= Sozlamalar =================
const MAX_HAJM = 15 * 1024 * 1024; // 15 MB
const KENGAYTMA = { pdf: ".pdf", word: ".docx", txt: ".txt" };
const $ = id => document.getElementById(id);

// ================= Holat =================
let savollar = [];   // [{savol, variantlar, togri}]  (togri: to'g'ri javob indeksi)
let javoblar = [];   // foydalanuvchi tanlovi (indeks yoki null)
let joriy = 0;
let faol = false;    // test ketyaptimi
let boshlanish = 0;
let soatId = null;
let tugatishUrinish = false;

// ================= Ekranlar =================
function ekran(id) {
  ["bosh", "yuklanmoqda", "tayyor", "test", "natija"].forEach(e => ($(e).hidden = e !== id));
  window.scrollTo(0, 0);
}
const xatoKorsat = matn => ($("xato").textContent = matn);

// ================= Fayl tanlash =================
const turi = () => document.querySelector('input[name="turi"]:checked').value;

function nomniYangila(input, belgi) {
  const f = input.files[0];
  belgi.textContent = f ? f.name : "Fayl tanlanmagan";
  belgi.classList.toggle("tanlangan", !!f);
}
function turniYangila() {
  $("fayl").accept = turi() === "pdf" ? ".pdf,application/pdf" : KENGAYTMA[turi()];
  $("fayl").value = "";
  nomniYangila($("fayl"), $("faylNom"));
}
document.querySelectorAll('input[name="turi"]').forEach(r => r.addEventListener("change", turniYangila));
$("fayl").addEventListener("change", () => nomniYangila($("fayl"), $("faylNom")));
$("javobFayl").addEventListener("change", () => nomniYangila($("javobFayl"), $("javobNom")));

// ================= Fayldan matn o'qish =================
function oqi(f, rejim) {
  return new Promise((ok, xato) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => xato(new Error("Faylni o'qib bo'lmadi."));
    rejim === "matn" ? r.readAsText(f) : r.readAsArrayBuffer(f);
  });
}

async function pdfMatn(fayl) {
  if (typeof pdfjsLib === "undefined") throw new Error("PDF o'qish kutubxonasi yuklanmadi. Internetni tekshiring.");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const doc = await pdfjsLib.getDocument({ data: await oqi(fayl) }).promise;
  let matn = "";
  for (let p = 1; p <= doc.numPages; p++) {
    const kontent = await (await doc.getPage(p)).getTextContent();
    let oxirgiY = null, oxirgiX = 0, qator = "";
    for (const it of kontent.items) {
      const x = it.transform[4], y = it.transform[5];
      if (oxirgiY !== null && Math.abs(y - oxirgiY) > 2) { matn += qator + "\n"; qator = ""; oxirgiX = 0; }
      else if (qator && x - oxirgiX > 1.5 && !qator.endsWith(" ") && !it.str.startsWith(" ")) qator += " ";
      qator += it.str;
      oxirgiX = x + it.width;
      oxirgiY = y;
    }
    matn += qator + "\n";
  }
  return matn;
}

async function faylMatni(fayl, tur) {
  let matn;
  if (tur === "pdf") matn = await pdfMatn(fayl);
  else if (tur === "word") {
    if (typeof mammoth === "undefined") throw new Error("Word o'qish kutubxonasi yuklanmadi. Internetni tekshiring.");
    matn = (await mammoth.extractRawText({ arrayBuffer: await oqi(fayl) })).value;
  } else matn = await oqi(fayl, "matn");
  if (!matn.trim()) throw new Error(`"${fayl.name}" faylidan matn o'qib bo'lmadi (skaner qilingan rasm bo'lishi mumkin).`);
  return matn;
}

function turniAniqla(nom) {
  nom = nom.toLowerCase();
  if (nom.endsWith(".pdf")) return "pdf";
  if (nom.endsWith(".docx")) return "word";
  if (nom.endsWith(".txt")) return "txt";
  return null;
}

// ================= Fayllarni yuklash va tayyorlash =================
$("yuklashForma").addEventListener("submit", async e => {
  e.preventDefault();
  xatoKorsat("");
  const tf = $("fayl").files[0];
  const jf = $("javobFayl").files[0];

  if (!tf) return xatoKorsat("Test faylini yuklang.");
  if (!jf) return xatoKorsat("Test javobini yuklang.");

  const nom = tf.name.toLowerCase();
  if (nom.endsWith(".doc")) return xatoKorsat("Eski .doc formati qo'llanmaydi. Faylni .docx qilib saqlang.");
  if (!nom.endsWith(KENGAYTMA[turi()])) return xatoKorsat(`Siz ${KENGAYTMA[turi()]} turini tanladingiz, lekin test fayli boshqa turda.`);
  const jTur = turniAniqla(jf.name);
  if (!jTur) return xatoKorsat("Javoblar fayli PDF, Word (.docx) yoki matn (.txt) bo'lishi kerak.");
  if (tf.size > MAX_HAJM || jf.size > MAX_HAJM) return xatoKorsat("Fayl juda katta (15 MB dan oshmasin).");

  ekran("yuklanmoqda");
  try {
    const topilgan = savollarniAjrat(await faylMatni(tf, turi()));
    if (topilgan.length === 0) {
      throw new Error("Test faylidan savollar topilmadi. Savollar \"1. Savol matni\" va variantlar \"A) ... B) ...\" ko'rinishida bo'lishi kerak.");
    }
    const kalit = javoblarniAjrat(await faylMatni(jf, jTur));
    if (Object.keys(kalit).length === 0) {
      throw new Error("Javoblar faylidan javoblar topilmadi. Format: 1-A 2-B 3-C (yoki 1. A, 2. B).");
    }

    // Har bir savolga to'g'ri javobni raqami bo'yicha bog'laymiz
    savollar = [];
    let javobsizSavol = 0, notogriHarf = 0;
    topilgan.forEach(s => {
      const idx = kalit[s.nomer];
      if (idx === undefined) { javobsizSavol++; return; }
      if (idx >= s.variantlar.length) { notogriHarf++; return; }
      savollar.push({ savol: s.savol, variantlar: s.variantlar, togri: idx });
    });
    if (savollar.length === 0) throw new Error("Savollar va javoblar mos kelmadi. Raqamlarni tekshiring.");

    $("savolSoni").textContent = savollar.length;
    const eslatma = [];
    if (javobsizSavol) eslatma.push(`${javobsizSavol} ta savolga javob topilmadi`);
    if (notogriHarf) eslatma.push(`${notogriHarf} ta javob harfi variantlarga mos kelmadi`);
    $("eslatmaTayyor").hidden = eslatma.length === 0;
    $("eslatmaTayyor").textContent = eslatma.length ? eslatma.join(", ") + ". Ular testga qo'shilmadi." : "";
    ekran("tayyor");
  } catch (err) {
    ekran("bosh");
    xatoKorsat(err.message || "Xatolik yuz berdi. Qayta urinib ko'ring.");
  }
});

// ================= Test =================
function testniBoshlash() {
  javoblar = savollar.map(() => null);
  joriy = 0;
  tugatishUrinish = false;
  faol = true;
  boshlanish = Date.now();
  document.body.classList.add("testda");
  $("test-bar").hidden = false;
  nazorat(true);
  soatId = setInterval(soat, 1000);
  soat();
  ekran("test");
  savolniChizish();
}

const vaqtMatni = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
function soat() { $("vaqt").textContent = vaqtMatni(Math.floor((Date.now() - boshlanish) / 1000)); }

function savolniChizish() {
  const s = savollar[joriy];
  $("hisob").textContent = `${joriy + 1} / ${savollar.length}`;
  $("olchov").style.width = ((joriy + 1) / savollar.length) * 100 + "%";
  $("savolMatni").textContent = s.savol;
  $("eslatma").textContent = "";
  tugatishUrinish = false;

  const harf = "ABCDE";
  const joy = $("variantlar");
  joy.innerHTML = "";
  s.variantlar.forEach((v, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "variant" + (javoblar[joriy] === i ? " tanlangan" : "");
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", javoblar[joriy] === i);
    const h = document.createElement("b");
    h.textContent = harf[i] + ")";
    const t = document.createElement("span");
    t.textContent = v;
    b.append(h, t);
    b.addEventListener("click", () => { javoblar[joriy] = i; savolniChizish(); });
    joy.appendChild(b);
  });

  const nav = $("raqamlar");
  nav.innerHTML = "";
  savollar.forEach((_, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = i + 1;
    b.className = (javoblar[i] !== null ? "javob " : "") + (i === joriy ? "joriy" : "");
    b.setAttribute("aria-label", `${i + 1}-savol`);
    b.addEventListener("click", () => { joriy = i; savolniChizish(); });
    nav.appendChild(b);
  });

  $("oldingi").disabled = joriy === 0;
  $("keyingi").textContent = joriy === savollar.length - 1 ? "Testni tugatish" : "Keyingi";
}

$("oldingi").addEventListener("click", () => { if (joriy > 0) { joriy--; savolniChizish(); } });
$("keyingi").addEventListener("click", () => {
  if (joriy < savollar.length - 1) { joriy++; savolniChizish(); return; }
  const bosh = javoblar.filter(j => j === null).length;
  if (bosh > 0 && !tugatishUrinish) {
    tugatishUrinish = true;
    $("eslatma").textContent = `${bosh} ta savolga javob berilmagan. Tugatish uchun yana bir marta bosing.`;
    return;
  }
  testniTugatish();
});
$("boshlash").addEventListener("click", testniBoshlash);

// ================= Nazorat (boshqa sahifaga o'tishni aniqlash) =================
const chiqdi = () => { if (faol) testniTugatish("Siz test sahifasidan chiqdingiz, shuning uchun test tugatildi."); };
const korinmas = () => { if (document.hidden) chiqdi(); };
const taqiq = e => { if (faol) e.preventDefault(); };
const tugmaTaqiq = e => {
  if (!faol) return;
  const k = e.key.toLowerCase();
  const ctrl = e.ctrlKey || e.metaKey;
  if (e.key === "F12" || (ctrl && ["c", "x", "v", "a", "u", "s", "p"].includes(k)) || (ctrl && e.shiftKey && ["i", "j", "c"].includes(k))) e.preventDefault();
};
const yopishOgohi = e => { if (faol) { e.preventDefault(); e.returnValue = ""; } };

function nazorat(yoq) {
  const amal = yoq ? "addEventListener" : "removeEventListener";
  window[amal]("blur", chiqdi);
  document[amal]("visibilitychange", korinmas);
  window[amal]("pagehide", chiqdi);
  window[amal]("beforeunload", yopishOgohi);
  ["contextmenu", "copy", "cut", "paste"].forEach(h => document[amal](h, taqiq));
  document[amal]("keydown", tugmaTaqiq);
}

// ================= Tugatish va natija =================
function testniTugatish(sabab) {
  if (!faol) return;
  faol = false;
  nazorat(false);
  clearInterval(soatId);
  document.body.classList.remove("testda");
  $("test-bar").hidden = true;

  const sarf = Math.floor((Date.now() - boshlanish) / 1000);
  const jami = savollar.length;
  const togri = savollar.filter((s, i) => javoblar[i] === s.togri).length;
  const javobsiz = javoblar.filter(j => j === null).length;
  const notogri = jami - togri - javobsiz;
  const foiz = Math.round((togri / jami) * 100);

  $("majburiy").hidden = !sabab;
  $("majburiy").textContent = sabab || "";
  $("foiz").textContent = foiz + "%";
  $("halqa").style.background = `conic-gradient(${foiz >= 50 ? "var(--yashil)" : "var(--qizil)"} ${foiz}%, var(--fon) 0)`;
  $("jami").textContent = jami;
  $("togri").textContent = togri;
  $("notogri").textContent = notogri;
  $("javobsiz").textContent = javobsiz;
  $("sarfVaqt").textContent = vaqtMatni(sarf);

  let sarlavha, tavsiya;
  if (foiz >= 90) {
    sarlavha = "Barakalla! A'lo natija!";
    tavsiya = "Bilimingiz juda yaxshi. Shu tarzda davom eting, harakatdan to'xtamang. Murakkabroq testlarni ham sinab ko'ring.";
  } else if (foiz >= 70) {
    sarlavha = "Yaxshi natija!";
    tavsiya = "Bir oz qoldi. Xato qilgan savollaringizni ko'rib chiqing va mavzularni takrorlang, keyingi safar yanada yaxshi bo'ladi.";
  } else if (foiz >= 50) {
    sarlavha = "Qoniqarli, lekin yaxshiroq qila olasiz";
    tavsiya = "Asosiy mavzularni qayta o'qib chiqing va xatolar ustida ishlang. Muntazam mashq qilsangiz natija tez ko'tariladi. Davom eting!";
  } else {
    sarlavha = "Hali tayyorgarlik kerak";
    tavsiya = "Xafa bo'lmang, bu boshlanishi xolos. Mavzularni boshidan takrorlang, xatolarni tahlil qiling va yana urinib ko'ring. Harakatdan to'xtamang, albatta natija bo'ladi!";
  }
  if (sabab) tavsiya += " Eslatma: sahifadan chiqqaningiz uchun test muddatidan oldin tugatildi.";
  $("sarlavha").textContent = sarlavha;
  $("tavsiya").textContent = tavsiya;

  $("tahlil").hidden = true;
  $("korish").textContent = "Javoblarni ko'rish";
  ekran("natija");
}

// Javoblarni ko'rish (faqat test tugagach)
$("korish").addEventListener("click", () => {
  const t = $("tahlil");
  if (!t.hidden) { t.hidden = true; $("korish").textContent = "Javoblarni ko'rish"; return; }
  t.innerHTML = "";
  const qosh = (q, sinf, matn) => { const d = document.createElement("div"); d.className = sinf; d.textContent = matn; q.appendChild(d); };
  savollar.forEach((s, i) => {
    const q = document.createElement("div");
    q.className = "tahlil-savol";
    const p = document.createElement("p");
    p.textContent = `${i + 1}. ${s.savol}`;
    q.appendChild(p);
    const tn = javoblar[i];
    if (tn === null) qosh(q, "n", "Javob berilmagan");
    else if (tn !== s.togri) qosh(q, "n", "Sizning javobingiz: " + s.variantlar[tn]);
    qosh(q, "t", "To'g'ri javob: " + s.variantlar[s.togri]);
    t.appendChild(q);
  });
  t.hidden = false;
  $("korish").textContent = "Javoblarni yashirish";
});

$("qayta").addEventListener("click", testniBoshlash);

$("yangi").addEventListener("click", () => {
  savollar = [];
  javoblar = [];
  $("fayl").value = "";       // yangi test va javob fayli yuklash majburiy
  $("javobFayl").value = "";
  nomniYangila($("fayl"), $("faylNom"));
  nomniYangila($("javobFayl"), $("javobNom"));
  xatoKorsat("");
  ekran("bosh");
});

ekran("bosh");
