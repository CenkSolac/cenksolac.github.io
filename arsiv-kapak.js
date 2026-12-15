(() => {
  const backup = "/assets/kapak/yedek.svg";
  const attempts = new WeakMap();

  function recover(img) {
    if (!(img instanceof HTMLImageElement) || !img.hasAttribute("data-kapak")) return;
    const step = attempts.get(img) || 0;
    if (step >= 3 || img.getAttribute("src") === backup) return;
    if (step === 0) {
      attempts.set(img, 1);
      const url = new URL(img.currentSrc || img.src);
      url.searchParams.set("tekrar", "1");
      setTimeout(() => {
        if (img.isConnected && !img.naturalWidth && attempts.get(img) === 1) img.src = url.href;
      }, 650);
    } else if (step === 1 && img.dataset.kapak) {
      attempts.set(img, 2);
      img.src = img.dataset.kapak;
    } else {
      attempts.set(img, 3);
      img.src = backup;
    }
  }

  document.addEventListener("error", event => recover(event.target), true);
  document.querySelectorAll("img[data-kapak]").forEach(img => {
    if (img.complete && !img.naturalWidth) recover(img);
  });
})();
