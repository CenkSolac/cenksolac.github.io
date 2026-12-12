(() => {
  "use strict";

  const vitrin = document.querySelector(".anime-vitrin");
  const kontroller = vitrin?.querySelector(".anime-vitrin-kontroller");
  if (!kontroller) return;

  const yol = vitrin.querySelector(".anime-vitrin-yol");
  const kartlar = Array.from(yol.children);
  const noktalar = Array.from(kontroller.querySelectorAll("[data-vitrin-sira]"));
  const duraklat = kontroller.querySelector('[data-vitrin="duraklat"]');
  const hareket = matchMedia("(prefers-reduced-motion: reduce)");
  const masaustu = matchMedia("(min-width: 761px) and (pointer: fine)");
  const ingilizce = window.Dil?.dil === "en";
  let sira = 0;
  let zamanlayici;
  let durdu = false;
  let uzerinde = false;
  let odakli = false;

  function zamanla() {
    clearTimeout(zamanlayici);
    if (masaustu.matches && !hareket.matches && !durdu && !uzerinde && !odakli && !document.hidden) {
      zamanlayici = setTimeout(() => git(sira + 1), 7000);
    }
  }

  function etkinlestir(yeniSira) {
    sira = yeniSira;
    kartlar.forEach((kart, i) => {
      kart.classList.toggle("anime-vitrin-etkin", sira === i);
      kart.querySelector("a").tabIndex = i === sira ? 0 : -1;
      if (sira === i) noktalar[i].setAttribute("aria-current", "true");
      else noktalar[i].removeAttribute("aria-current");
    });
  }

  function git(hedef) {
    const yeniSira = (hedef + kartlar.length) % kartlar.length;
    yol.scrollTo({left: yeniSira * yol.clientWidth, behavior: hareket.matches ? "auto" : "smooth"});
    zamanla();
  }

  yol.addEventListener("scroll", () => {
    if (!yol.clientWidth) return;
    const yeniSira = Math.min(kartlar.length - 1, Math.round(yol.scrollLeft / yol.clientWidth));
    if (sira !== yeniSira) etkinlestir(yeniSira);
    zamanla();
  }, {passive: true});

  yol.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    git(sira + (event.key === "ArrowLeft" ? -1 : 1));
  });

  kontroller.querySelector('[data-vitrin="geri"]').addEventListener("click", () => git(sira - 1));
  kontroller.querySelector('[data-vitrin="ileri"]').addEventListener("click", () => git(sira + 1));
  noktalar.forEach((nokta, i) => nokta.addEventListener("click", () => git(i)));

  duraklat.addEventListener("click", () => {
    durdu = !durdu;
    vitrin.classList.toggle("anime-vitrin-duraklatildi", durdu);
    duraklat.setAttribute("aria-pressed", String(durdu));
    duraklat.setAttribute("aria-label", ingilizce
      ? (durdu ? "Resume autoplay" : "Pause autoplay")
      : (durdu ? "Otomatik geçişi başlat" : "Otomatik geçişi durdur"));
    duraklat.firstElementChild.textContent = durdu ? "▶" : "Ⅱ";
    zamanla();
  });

  vitrin.addEventListener("mouseenter", () => { uzerinde = true; zamanla(); });
  vitrin.addEventListener("mouseleave", () => { uzerinde = false; zamanla(); });
  vitrin.addEventListener("focusin", () => { odakli = true; zamanla(); });
  vitrin.addEventListener("focusout", event => { odakli = vitrin.contains(event.relatedTarget); zamanla(); });

  function gorunum() {
    duraklat.hidden = !masaustu.matches || hareket.matches;
    zamanla();
  }

  document.addEventListener("visibilitychange", zamanla);
  masaustu.addEventListener("change", gorunum);
  hareket.addEventListener("change", gorunum);
  kontroller.hidden = false;
  etkinlestir(0);
  gorunum();
})();
