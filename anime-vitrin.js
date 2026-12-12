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
  const masaustu = matchMedia("(min-width: 761px) and (hover: hover) and (pointer: fine)");
  const ingilizce = window.Dil?.dil === "en";
  const medyalar = kartlar.map(kart => ({
    video: kart.querySelector("[data-vitrin-video]"),
    gif: kart.querySelector("[data-vitrin-gif]"),
    videoArizali: false
  }));
  let sira = 0;
  let zamanlayici;
  let durdu = false;
  let uzerinde = false;
  let odakli = false;
  let ekranda = true;

  function hareketAcik() {
    return masaustu.matches && !hareket.matches && !durdu && ekranda && !document.hidden;
  }

  function zamanla() {
    clearTimeout(zamanlayici);
    if (kartlar.length > 1 && hareketAcik() && !uzerinde && !odakli) {
      zamanlayici = setTimeout(() => git(sira + 1), 7000);
    }
  }

  function gizle(eleman) {
    if (!eleman) return;
    eleman.hidden = true;
    eleman.classList.remove("anime-vitrin-hazir");
  }

  function durdurVideo(video) {
    if (!video) return;
    if (!video.paused) video.pause();
    gizle(video);
  }

  function durdurGif(gif) {
    if (!gif) return;
    gizle(gif);
    gif.removeAttribute("src");
  }

  function gorunenMi(i) {
    return i === sira && hareketAcik();
  }

  function videoOlmadi(i) {
    const medya = medyalar[i];
    if (medya.videoArizali) return;
    medya.videoArizali = true;
    durdurVideo(medya.video);
    if (gorunenMi(i)) medyayiGuncelle();
  }

  function medyayiGuncelle() {
    vitrin.classList.toggle("anime-vitrin-hareket-acik", hareketAcik());
    medyalar.forEach((medya, i) => {
      const { video, gif } = medya;
      if (!gorunenMi(i)) {
        durdurVideo(video);
        durdurGif(gif);
        return;
      }

      if (video && !medya.videoArizali) {
        durdurGif(gif);
        video.hidden = false;
        if (!video.hasAttribute("src")) video.src = video.dataset.vitrinVideo;
        if (video.paused) {
          video.play().catch(hata => {
            if (hata.name !== "AbortError" && gorunenMi(i)) videoOlmadi(i);
          });
        }
      } else if (gif) {
        gif.hidden = false;
        if (!gif.hasAttribute("src")) gif.src = gif.dataset.vitrinGif;
        if (gif.complete && gif.naturalWidth) gif.classList.add("anime-vitrin-hazir");
      }
    });
  }

  medyalar.forEach(({ video, gif }, i) => {
    video?.addEventListener("playing", () => {
      if (gorunenMi(i)) video.classList.add("anime-vitrin-hazir");
    });
    video?.addEventListener("error", () => videoOlmadi(i));
    gif?.addEventListener("load", () => {
      if (gorunenMi(i)) gif.classList.add("anime-vitrin-hazir");
    });
    gif?.addEventListener("error", () => gizle(gif));
  });

  function etkinlestir(yeniSira) {
    sira = yeniSira;
    kartlar.forEach((kart, i) => {
      kart.classList.toggle("anime-vitrin-etkin", sira === i);
      kart.querySelector("a").tabIndex = i === sira ? 0 : -1;
      if (sira === i) noktalar[i]?.setAttribute("aria-current", "true");
      else noktalar[i]?.removeAttribute("aria-current");
    });
    medyayiGuncelle();
  }

  function git(hedef) {
    const yeniSira = (hedef + kartlar.length) % kartlar.length;
    yol.scrollTo({left: yeniSira * yol.clientWidth, behavior: hareket.matches ? "auto" : "smooth"});
    zamanla();
  }

  yol.addEventListener("scroll", () => {
    if (!yol.clientWidth) return;
    const yeniSira = Math.max(0, Math.min(kartlar.length - 1, Math.round(yol.scrollLeft / yol.clientWidth)));
    if (sira !== yeniSira) etkinlestir(yeniSira);
    zamanla();
  }, {passive: true});

  yol.addEventListener("keydown", event => {
    if (kartlar.length < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    git(sira + (event.key === "ArrowLeft" ? -1 : 1));
  });

  kontroller.querySelector('[data-vitrin="geri"]')?.addEventListener("click", () => git(sira - 1));
  kontroller.querySelector('[data-vitrin="ileri"]')?.addEventListener("click", () => git(sira + 1));
  noktalar.forEach((nokta, i) => nokta.addEventListener("click", () => git(i)));

  duraklat.addEventListener("click", () => {
    durdu = !durdu;
    vitrin.classList.toggle("anime-vitrin-duraklatildi", durdu);
    duraklat.setAttribute("aria-pressed", String(durdu));
    duraklat.setAttribute("aria-label", ingilizce
      ? (durdu ? "Resume banner animation" : "Pause banner animation")
      : (durdu ? "Vitrin animasyonunu başlat" : "Vitrin animasyonunu durdur"));
    duraklat.firstElementChild.textContent = durdu ? "▶" : "Ⅱ";
    gorunum();
  });

  vitrin.addEventListener("mouseenter", () => { uzerinde = true; zamanla(); });
  vitrin.addEventListener("mouseleave", () => { uzerinde = false; zamanla(); });
  vitrin.addEventListener("focusin", () => { odakli = true; zamanla(); });
  vitrin.addEventListener("focusout", event => { odakli = vitrin.contains(event.relatedTarget); zamanla(); });

  function gorunum() {
    duraklat.hidden = !masaustu.matches || hareket.matches;
    kontroller.hidden = kartlar.length < 2 && duraklat.hidden;
    medyayiGuncelle();
    zamanla();
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([giris]) => {
      ekranda = giris.isIntersecting;
      gorunum();
    }).observe(vitrin);
  }

  document.addEventListener("visibilitychange", gorunum);
  masaustu.addEventListener("change", gorunum);
  hareket.addEventListener("change", gorunum);
  etkinlestir(0);
  gorunum();
})();
