(() => {
  "use strict";

  function bolumuGoster() {
    const hash = location.hash;
    if (!/^#bolum-\d+$/.test(hash)) return;
    const bolum = document.getElementById(hash.slice(1));
    const sezon = bolum?.closest(".titan-sezon");
    if (!sezon || sezon.open) return;
    sezon.open = true;
    bolum.scrollIntoView({block: "nearest"});
  }

  window.addEventListener("hashchange", bolumuGoster);
  bolumuGoster();
})();
