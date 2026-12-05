// Applies the saved theme before first paint. Stores only "light" or "dark", never document content.
(function () {
  try {
    var v = localStorage.getItem('anonimizator.theme');
    if (v === 'light' || v === 'dark') document.documentElement.setAttribute('data-theme', v);
  } catch {
    /* storage blocked */
  }
})();
