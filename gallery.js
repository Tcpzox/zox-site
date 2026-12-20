(() => {
  // The thumbnail links still lead to the original images without JavaScript.
  const views = document.querySelector(".views");
  const tabs = [...views.querySelectorAll("a")];
  const compactViews = document.querySelector(".compact-views");
  const picker = compactViews.querySelector("select");
  const panels = [...document.querySelectorAll(".shot")];
  const expand = document.querySelector(".expand");
  const viewer = document.querySelector(".viewer");
  const title = viewer.querySelector("h2");
  const stage = viewer.querySelector(".viewer-image");
  const zoom = viewer.querySelector(".zoom");
  const photo = zoom.querySelector("img");
  let selected = 0;
  let viewerTrigger;
  
  function select(index) {
    selected = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === selected));
      tab.tabIndex = i === selected ? 0 : -1;
      panels[i].hidden = i !== selected;
    });
    picker.selectedIndex = selected;
    const tab = tabs[selected];
    const left = tab.getBoundingClientRect().left - views.getBoundingClientRect().left;
    if (left < 0) views.scrollLeft += left;
    else if (left + tab.offsetWidth > views.clientWidth) {
      views.scrollLeft += left + tab.offsetWidth - views.clientWidth;
    }
    if (viewer.open) showPhoto();
  }
  
  function move(event) {
    const steps = { ArrowLeft: -1, ArrowRight: 1, Home: -selected, End: tabs.length - 1 - selected };
    if (!Object.hasOwn(steps, event.key)) return;
    event.preventDefault();
    select(selected + steps[event.key]);
    if (!viewer.open) tabs[selected].focus({ preventScroll: true });
  }
  
  views.setAttribute("role", "tablist");
  views.setAttribute("aria-label", "App screenshots");
  views.addEventListener("keydown", move);
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    picker.add(new Option(tab.textContent.trim(), String(index)));
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    tab.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(index);
    });
    tab.addEventListener("keydown", event => {
      if (event.key === " ") {
        event.preventDefault();
        select(index);
      }
    });
    panel.querySelector("a").addEventListener("click", openViewer);
  });
  compactViews.hidden = false;
  picker.addEventListener("change", () => select(picker.selectedIndex));
  select(0);
  
  function setZoom(on) {
    zoom.setAttribute("aria-pressed", String(on));
    zoom.setAttribute("aria-label", on ? "Zoom out" : "Zoom in");
  }
  
  function showPhoto() {
    const preview = panels[selected].querySelector("img");
    setZoom(false);
    title.textContent = tabs[selected].textContent.trim();
    photo.width = Number(preview.getAttribute("width"));
    photo.height = Number(preview.getAttribute("height"));
    photo.src = preview.src;
    photo.alt = preview.alt;
    stage.scrollTo(0, 0);
  }
  
  function openViewer(event) {
    if (!viewer.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    viewerTrigger = event.currentTarget;
    showPhoto();
    viewer.showModal();
  }
  
  expand.hidden = !viewer.showModal;
  expand.addEventListener("click", openViewer);
  for (const controls of [compactViews, viewer]) {
    controls.querySelector(".previous").addEventListener("click", () => select(selected - 1));
    controls.querySelector(".next").addEventListener("click", () => select(selected + 1));
  }
  viewer.querySelector(".close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("keydown", move);
  viewer.addEventListener("click", event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) viewer.close();
  });
  viewer.addEventListener("close", () => {
    if (viewer.open) return;
    // Switching screens can hide the link that opened the viewer.
    const target = viewerTrigger === expand ? expand : panels[selected].querySelector("a");
    target.focus({ preventScroll: true });
  });
  
  zoom.addEventListener("click", event => {
    const enlarge = zoom.getAttribute("aria-pressed") !== "true";
    const x = event.detail ? event.offsetX / photo.width : .5;
    const y = event.detail ? event.offsetY / photo.height : .5;
    setZoom(enlarge);
    if (enlarge) {
      stage.scrollTo(x * photo.width - stage.clientWidth / 2, y * photo.height - stage.clientHeight / 2);
    }
  });
})();
