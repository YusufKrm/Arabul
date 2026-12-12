(function (root) {
  "use strict";

  function yilFarki(adimlar, hedefYil, bazYil) {
    if (!adimlar || !adimlar.length) return 0;
    const kum = {};
    kum[adimlar[0].from] = 0;
    adimlar.forEach(s => { kum[s.to] = (kum[s.from] || 0) + s.diff; });
    const yillar = Object.keys(kum).map(Number).sort((a, b) => a - b);
    const deger = yil => {
      if (kum[yil] !== undefined) return kum[yil];
      if (yil <= yillar[0]) return kum[yillar[0]];
      if (yil >= yillar[yillar.length - 1]) return kum[yillar[yillar.length - 1]];
      for (let i = yillar.length - 1; i >= 0; i--) if (yillar[i] <= yil) return kum[yillar[i]];
      return 0;
    };
    return deger(hedefYil) - deger(bazYil);
  }

  function kmDususu(tablo, km) {
    if (!tablo) return 0;
    let toplam = 0, onceki = 0;
    for (let i = 0; i < tablo.length; i++) {
      const { max, drop } = tablo[i];
      if (km <= onceki) break;
      if (drop === 0) { onceki = max; continue; }
      const ust = Math.min(km, max);
      toplam += Math.floor((ust - onceki) / 10000) * drop;
      onceki = max;
      if (km <= max) break;
      if (i === tablo.length - 1 && km > max) toplam += Math.floor((km - max) / 10000) * drop;
    }
    return toplam;
  }

  function tramerDususu(kademeler, ustOran, tutar) {
    if (tutar <= 0) return 0;
    let dusus = 0, onceki = 0;
    for (let i = 0; i < kademeler.length; i++) {
      const { max, oran } = kademeler[i];
      if (tutar <= onceki) break;
      dusus += (Math.min(tutar, max) - onceki) * oran;
      onceki = max;
      if (tutar <= max) break;
      if (i === kademeler.length - 1 && tutar > max) dusus += (tutar - max) * ustOran;
    }
    return dusus;
  }

  const PARCA_TURU = {
    kaput: "kaput", bagaj: "bagaj", tavan: "tavan",
    solOnKapi: "kapi", sagOnKapi: "kapi", solArkaKapi: "kapi", sagArkaKapi: "kapi",
    solOnCamurluk: "camurluk", sagOnCamurluk: "camurluk", solArkaCamurluk: "camurluk", sagArkaCamurluk: "camurluk",
  };
  const PARCA_ADI = {
    kaput: "Kaput", bagaj: "Bagaj", tavan: "Tavan",
    solOnKapi: "Sol ön kapı", sagOnKapi: "Sağ ön kapı", solArkaKapi: "Sol arka kapı", sagArkaKapi: "Sağ arka kapı",
    solOnCamurluk: "Sol ön çamurluk", sagOnCamurluk: "Sağ ön çamurluk",
    solArkaCamurluk: "Sol arka çamurluk", sagArkaCamurluk: "Sağ arka çamurluk",
  };

  function hesapla(veri, g) {
    const red = [];
    const a = veri.araclar[g.arac];
    if (!a) return { red: ["Bu araç için fiyat verisi yok."], kalemler: [], deger: null };
    const m = a.motorlar[g.motor];
    if (!m) return { red: ["Bu motor için fiyat verisi yok."], kalemler: [], deger: null };

    let yil = Number(g.yil) || 0;
    const km = Number(g.km) || 0;
    const tramer = Number(g.tramer) || 0;
    const manuel = g.vites === "Manuel";
    const parcalar = g.parcalar || {};

    if (!yil || !km) red.push("Yıl ve kilometre girilmeli.");
    let b8 = false;
    if (g.arac === "passat" && g.motor === "1.6" && yil === 2014 && g.b8) { yil = 2015; b8 = true; }
    if (yil && (yil < m.yilMin || yil > m.yilMax))
      red.push(`${a.ad} ${m.ad}: fiyat verisi ${m.yilMin}–${m.yilMax} arası modeller için var.`);
    if (a.paketMinYil && a.paketMinYil[g.paket] && yil < a.paketMinYil[g.paket])
      red.push(`${a.ad} ${a.paketAdlari[g.paket]}: ${a.paketMinYil[g.paket]} ve sonrası için değerlendirilir.`);
    if (manuel && !a.manuelKabul) red.push(`${a.ad}: fiyat verisi yalnızca otomatik vites için var.`);
    if (a.camTavanZorunlu && !g.camTavan) red.push(`${a.ad}: fiyat verisi yalnızca cam tavanlı araçlar için var.`);
    if (g.agirHasar) red.push("Ağır hasar kayıtlı araçlar değerlendirilmez.");
    if (parcalar.tavan && parcalar.tavan !== "orijinal") red.push("Tavanı boyalı veya değişen araçlar değerlendirilmez.");

    const kalemler = [];
    let deger = a.bazFiyat;
    const ekle = (ad, aciklama, tutar) => { deger += tutar; kalemler.push({ ad, aciklama, tutar, toplam: deger }); };
    kalemler.push({ ad: "Baz fiyat", aciklama: a.ad, tutar: a.bazFiyat, toplam: deger });

    ekle("Paket farkı", a.paketAdlari[g.paket] || "-", a.paketler[g.paket] || 0);
    if (m.motorFarki) ekle("Motor farkı", m.ad, m.motorFarki);
    if (g.camTavan && a.camTavan) {
      if (a.camTavan.hepsi !== undefined) ekle("Cam tavan", "Var", a.camTavan.hepsi);
      else ekle("Cam tavan", yil >= 2014 ? "Var (2014 ve sonrası)" : "Var (2014 öncesi)",
        yil >= 2014 ? a.camTavan["2014VeSonrasi"] : a.camTavan["2014Oncesi"]);
    }
    if (!manuel && a.otomatikFarki) ekle("Otomatik vites", "Otomatik", a.otomatikFarki);
    if (manuel && a.manuelDususu) ekle("Manuel vites", "Baz fiyat otomatik vitese göre", -a.manuelDususu);
    if (yil) ekle("Yıl farkı", `${yil}${b8 ? " (B8 kasa)" : ""} / baz ${m.bazYil}`, yilFarki(veri.yilAdimlari[m.yilAdimi], yil, m.bazYil));
    if (km) ekle("KM farkı", `${km.toLocaleString("tr-TR")} km / baz ${a.bazKm.toLocaleString("tr-TR")} km`,
      -(kmDususu(a.kmKademeleri, km) - kmDususu(a.kmKademeleri, a.bazKm)));
    ekle("Tramer", tramer ? `${tramer.toLocaleString("tr-TR")} TL kayıt` : "Kayıt yok",
      -tramerDususu(veri.tramerKademeleri, veri.tramerUstOran, tramer));

    const fiyat = (tablo, tur) => tablo[tur] || tablo.diger || 0;
    for (const durum of ["boya", "lokal", "degisen"]) {
      Object.keys(PARCA_TURU).forEach(p => {
        if (p === "tavan" || parcalar[p] !== durum) return;
        const tur = PARCA_TURU[p];
        if (durum === "boya") ekle("Boyalı parça", PARCA_ADI[p], -fiyat(a.parcalar.boya, tur));
        if (durum === "lokal") ekle("Lokal boya", PARCA_ADI[p], -Math.round(fiyat(a.parcalar.boya, tur) / 2));
        if (durum === "degisen") ekle("Değişen parça", PARCA_ADI[p], -fiyat(a.parcalar.degisen, tur));
      });
    }

    const sonuc = { red, kalemler, deger: Math.round(deger) };
    const ilan = Number(g.ilanFiyati) || 0;
    if (ilan) {
      sonuc.ilanFiyati = ilan;
      sonuc.fark = sonuc.deger - ilan;
      sonuc.karar = sonuc.fark >= veri.esik ? "altinda" : sonuc.fark <= -veri.esik ? "ustunde" : "yakin";
    }
    return sonuc;
  }

  const api = { hesapla, yilFarki, kmDususu, tramerDususu, PARCA_ADI, PARCA_TURU };
  if (typeof module !== "undefined") module.exports = api; else root.ArabulHesap = api;
})(this);
