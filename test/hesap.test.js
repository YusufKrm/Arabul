const assert = require("assert");
const veri = require("../web/fiyatlar.json");
const { hesapla } = require("../web/calc.js");

const ornek = hesapla(veri, {
  arac: "megane", motor: "1.5", paket: "touch", yil: 2019, km: 135000, vites: "Otomatik",
  tramer: 18000, ilanFiyati: 1150000,
  parcalar: { kaput: "boya", solOnKapi: "lokal", sagArkaCamurluk: "degisen" },
});
assert.strictEqual(ornek.deger, 1209500);
assert.strictEqual(ornek.karar, "altinda");

const t = n => hesapla(veri, { arac: "golf", motor: "1.6", paket: "comfortline", yil: 2019, km: 80000, vites: "Otomatik", tramer: n }).deger;
assert.strictEqual(t(0) - t(120000), 50000 + 18750 + 12500 + 10000);

assert.ok(hesapla(veri, { arac: "focus", motor: "1.5", paket: "trendx", yil: 2021, km: 50000, vites: "Manuel" }).red.length > 0);
assert.ok(hesapla(veri, { arac: "clio", motor: "1.0", paket: "joy", yil: 2020, km: 50000, vites: "Manuel" }).red.length > 0);
console.log("all tests passed");
