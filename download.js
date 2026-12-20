(() => {
  const decision = document.querySelector(".decision");
  const portable = decision.querySelector("#portable");
  const runtime = decision.querySelector("#runtime");
  const result = decision.querySelector(".recommendation");
  const rows = [...document.querySelectorAll(".build")];
  const marker = document.querySelector(".recommended");
  const reasons = [
    "Choose the installer for shortcuts and help setting up .NET. It needs an internet connection.",
    "Choose Portable to use your existing .NET 8 Desktop Runtime.",
    "Choose Standalone to run Zox with its own copy of .NET."
  ];
  function recommend() {
    const choice = !portable.checked ? 0 : runtime.checked ? 1 : 2;
    runtime.closest("label").hidden = !portable.checked;
    rows[choice].querySelector("strong").append(marker);
    result.textContent = reasons[choice];
  }
  decision.hidden = false;
  decision.addEventListener("change",recommend);
  recommend();
})();
