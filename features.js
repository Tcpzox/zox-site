(() => {
  const field = document.querySelector(".search-field input");
  const buttons = [...document.querySelectorAll("[data-group]")];
  const groups = [...document.querySelectorAll(".feature-set")];
  const clear = document.querySelector(".clear-filter");
  const results = document.querySelector(".results");
  const entries = [...document.querySelectorAll(".feature-set details")].map(row =>
    ({row, text: row.textContent.toLowerCase(), title: row.querySelector("summary").textContent.toLowerCase()}));
  let group = "all";
  document.querySelector(".tools").hidden = document.querySelector(".categories").hidden = false;

  function filter() {
    const query = field.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    for (const {row, text, title} of entries) {
      row.hidden = query.some(term => !text.includes(term));
      row.open = !row.hidden && query.some(term => !title.includes(term));
    }
    let count = 0;
    for (const section of groups) {
      const size = section.querySelectorAll("details:not([hidden])").length;
      section.hidden = !size || (group !== "all" && group !== section.id);
      if (!section.hidden) count += size;
    }
    buttons.forEach(btn => btn.setAttribute("aria-pressed",String(btn.dataset.group === group)));
    results.hidden = !query.length;
    results.textContent = count ? count + (count === 1 ? " result" : " results") : "No matching features. Try a different name or clear your filters.";
    clear.hidden = count > 0;
  }
  field.addEventListener("input",filter);
  clear.onclick = () => {
    group = "all";
    field.value = "";
    filter();
    field.focus();
  };
  buttons.forEach(btn => btn.onclick = () => {
    group = btn.dataset.group;
    filter();
    if (field.getBoundingClientRect().top < 75) field.closest(".tools").scrollIntoView({block:"start"});
  });
  document.addEventListener("keydown", event => {
    if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !document.querySelector("dialog[open]")) {
      event.preventDefault();
      field.focus({preventScroll:true});
      field.select();
      field.closest(".tools").scrollIntoView({block:"start"});
    }
  });
  function showFeature() {
    const item = document.getElementById(location.hash.slice(1));
    if (!item?.matches(".feature-set details")) return;
    group = "all";
    field.value = "";
    filter();
    item.open = true;
    item.scrollIntoView({block:"start"});
  }
  showFeature();
  window.addEventListener("hashchange",showFeature);
})();
