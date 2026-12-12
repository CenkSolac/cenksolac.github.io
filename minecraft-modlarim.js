(() => {
  "use strict";

  const filtreler = document.querySelector(".arsiv-filtreler");
  const arama = document.querySelector("#arsiv-ara");
  const kategori = document.querySelector("#arsiv-kategori");
  const durum = document.querySelector("#arsiv-durum");
  const ingilizce = window.Dil?.dil === "en";

  function aramaMetni(deger) {
    return deger.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("ı", "i");
  }

  const bolumler = Array.from(document.querySelectorAll(".arsiv-bolum"), bolum => ({
    bolum,
    kartlar: Array.from(bolum.querySelectorAll(".arsiv-kart"), kart => ({
      kart,
      ad: aramaMetni(kart.querySelector("h3").textContent),
      kategori: kart.dataset.kategori
    }))
  }));

  function filtrele() {
    const aranan = aramaMetni(arama.value).trim();
    const secim = kategori.value;
    let toplam = 0;

    for (const { bolum, kartlar } of bolumler) {
      let gorunen = 0;
      for (const kart of kartlar) {
        const kategoriUyuyor = secim === "" || secim === kart.kategori ||
          (secim === "mod" && kart.kategori !== "shader" && kart.kategori !== "kutuphane");
        const goster = kategoriUyuyor && kart.ad.includes(aranan);
        kart.kart.hidden = !goster;
        if (goster) gorunen++;
      }
      bolum.hidden = gorunen === 0;
      toplam += gorunen;
    }

    durum.textContent = toplam === 0
      ? (ingilizce ? "No results found." : "Sonuç bulunamadı.")
      : (ingilizce ? toplam + (toplam === 1 ? " result" : " results") : toplam + " sonuç");
  }

  filtreler.hidden = false;
  durum.hidden = false;
  arama.addEventListener("input", filtrele);
  kategori.addEventListener("change", filtrele);
  filtrele();
})();
