(() => {
  "use strict";

  const favori = document.querySelector(".anime-favori");
  const oklar = favori?.querySelector(".anime-favori-oklar");
  if (!oklar) return;

  const sira = favori.querySelector(".anime-favori-sira");
  const geri = oklar.querySelector("[data-favori-geri]");
  const ileri = oklar.querySelector("[data-favori-ileri]");
  const hareketsiz = matchMedia("(prefers-reduced-motion: reduce)");

  function okDurumunuGuncelle() {
    const sinir = sira.scrollWidth - sira.clientWidth;
    const konum = sira.scrollLeft;
    oklar.hidden = sinir <= 2;
    geri.disabled = konum <= 2;
    ileri.disabled = konum >= sinir - 2;
  }

  function kaydir(yon) {
    const [ilk, ikinci] = sira.children;
    const adim = ikinci.offsetLeft - ilk.offsetLeft;
    sira.scrollBy({left: yon * adim, behavior: hareketsiz.matches ? "auto" : "smooth"});
  }

  geri.addEventListener("click", () => kaydir(-1));
  ileri.addEventListener("click", () => kaydir(1));
  sira.addEventListener("scroll", okDurumunuGuncelle, {passive: true});
  sira.addEventListener("keydown", event => {
    if (event.target !== sira || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    kaydir(event.key === "ArrowLeft" ? -1 : 1);
  });
  new ResizeObserver(okDurumunuGuncelle).observe(sira);
  okDurumunuGuncelle();
})();
