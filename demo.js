(() => {
  const preview = document.querySelector(".preview");
  const demo = preview.querySelector(".demo");
  const status = demo.querySelector("#demo-status");
  const undo = demo.querySelector(".undo-demo");
  const views = [...demo.querySelectorAll("[data-view]")];
  const flags = [
    ["Frame rate limit", ["60 FPS","120 FPS","144 FPS","240 FPS","Uncapped"]],
    ["Texture detail", ["Low","Medium","High"]],
    ["Shadows", ["Off","On"]],
    ["Graphics quality", ["Low","Automatic","High"]],
    ["Show frame rate", ["Off","On"]],
    ["Fullscreen", ["Off","On"]]
  ];
  const presets = [
    ["Balanced", "120 FPS, medium textures and automatic quality", [1,1,1,1,0,1]],
    ["Performance", "Uncapped FPS, low graphics and no shadows", [4,0,0,0,1,1]],
    ["High detail", "60 FPS, high textures and shadows", [0,2,1,2,0,1]]
  ];
  const initial = () => ({values: [...presets[0][2]], enabled: [true,true,true,true,false,false], marks: ["","",""], artwork: false, opacity: "45", blur: "4"});
  const baseline = initial();
  let state = initial();
  const history = [];
  let part = 0;
  const rows = flags.map(([label, options], i) => {
    const row = document.createElement("div");
    row.className = "demo-row";
    row.innerHTML = `<label><input type="checkbox" class="toggle"><span>${label}<small hidden></small></span></label>
      <select aria-label="${label} value">${options.map(v => '<option>'+v+'</option>').join("")}</select>`;
    const box = row.querySelector("input"), value = row.querySelector("select");
    box.onchange = () => {
      remember();
      state.enabled[i] = box.checked;
      render(label + (box.checked ? " selected" : " deselected"));
    };
    value.onchange = () => {
      remember();
      state.values[i] = value.selectedIndex;
      state.enabled[i] = true;
      render(label+" · "+value.value);
    };
    demo.querySelector(".demo-table").append(row);
    return { box, value, note: row.querySelector("small") };
  });

  function remember() {
    if (history.length >= 30) history.shift();
    history.push(structuredClone(state));
  }
  function switchView(name) {
    views.forEach(button => {
      const active = button.dataset.view === name;
      button.setAttribute("aria-pressed",String(active));
      document.getElementById(button.dataset.view).hidden = !active;
    });
  }
  views.forEach(button => button.onclick = () => switchView(button.dataset.view));
  const custom = demo.querySelector(".custom-presets");
  const form = demo.querySelector(".save-preset");
  const nameInput = form.elements.namedItem("name");
  const storageKey = "zox-preview-presets";
  let saved = [];
  try {
    const records = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(records)) saved = records.filter(p =>
      typeof p?.name === "string" && p.values?.length === flags.length &&
      p.enabled?.length === flags.length && flags.every(([,opts],i) =>
        Number.isInteger(p.values[i]) && opts[p.values[i]] && typeof p.enabled[i] === "boolean"));
  } catch {}

  function saveLocal() {
    try { localStorage.setItem(storageKey,JSON.stringify(saved)); return true; }
    catch { return false; }
  }

  demo.querySelector(".open-presets").onclick = () => {
    switchView("presets");
    nameInput.focus();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name || [...presets.map(p=>p[0]), ...saved.map(p=>p.name)].some(n=>n.toLowerCase()===name.toLowerCase())) {
      nameInput.setCustomValidity(name ? "Choose a different name." : "Enter a name.");
      nameInput.reportValidity();
      return;
    }
    saved.unshift({name, values:[...state.values], enabled:[...state.enabled]});
    form.reset();
    renderSaved();
    render(name + (saveLocal() ? " saved in this browser" : " saved for this visit"));
    nameInput.focus();
  };
  nameInput.oninput = () => nameInput.setCustomValidity("");

  function renderSaved() {
    custom.replaceChildren();
    for (const preset of saved) {
      const row = document.createElement("div");
      const open = document.createElement("button");
      open.textContent = preset.name + " · " + preset.enabled.filter(Boolean).length + " selected";
      open.setAttribute("aria-label","Load "+preset.name);
      open.onclick = () => loadPreset(preset);
      const remove = document.createElement("button");
      remove.textContent = "Delete";
      remove.setAttribute("aria-label","Delete "+preset.name);
      remove.onclick = () => {
        saved = saved.filter(item=>item!==preset);
        renderSaved();
        render(preset.name + (saveLocal() ? " removed" : " removed for this visit"));
        nameInput.focus();
      };
      row.append(open,remove);
      custom.append(row);
    }
  }
  function loadPreset({name,values,enabled}) {
    remember();
    state.values = [...values];
    state.enabled = [...enabled];
    state.marks.fill("");
    switchView("flags");
    views[0].focus({preventScroll:true});
    render(name+" loaded");
  }

  renderSaved();
  for (const [name, description, values] of presets) {
    const button = document.createElement("button");
    button.innerHTML = `<span><strong>${name}</strong><small>${description}</small></span><span>Load →</span>`;
    button.onclick = () => loadPreset({name,values,enabled:flags.map(()=>true)});
    demo.querySelector(".preset-options").append(button);
  }
  const parts = state.marks.map((_,index) => {
    const btn = document.createElement("button");
    btn.onclick = () => { part = index; render("Part "+(index+1)+" selected"); };
    demo.querySelector(".parts").append(btn);
    return btn;
  });
  demo.querySelectorAll("[data-mark]").forEach(button => button.onclick = () => {
    remember();
    state.marks[part] = button.dataset.mark;
    render("Part "+(part+1)+" · "+(state.marks[part] || "Mark cleared"));
  });

  function render(message) {
    rows.forEach(({box, value, note}, i) => {
      box.checked = state.enabled[i];
      value.selectedIndex = state.values[i];
      const changed = state.enabled[i] !== baseline.enabled[i] || state.values[i] !== baseline.values[i];
      const before = !baseline.enabled[i] ? "unselected"
        : state.values[i] === baseline.values[i] ? "selected" : flags[i][1][baseline.values[i]];
      note.hidden = !changed;
      note.textContent = changed ? "Was " + before : "";
    });
    demo.querySelector("#selection").textContent = state.enabled.filter(Boolean).length+" of "+flags.length+" selected";
    parts.forEach((button,i) => {
      button.setAttribute("aria-pressed",String(i===part));
      button.innerHTML = "Part "+(i+1)+"<small>"+(state.marks[i] || "Untested")+"</small>";
    });
    demo.querySelector(".part-detail").textContent = flags.slice(part*2,part*2+2).map(f=>f[0]).join(" · ");
    status.textContent = message;
    undo.disabled = !history.length;
    paint();
  }

  const background = demo.querySelector("#backdrop");
  const opacity = demo.querySelector("#opacity");
  const blur = demo.querySelector("#blur");
  function paint() {
    background.selectedIndex = Number(state.artwork);
    opacity.value = state.opacity;
    blur.value = state.blur;
    demo.querySelector('[for="opacity"]').value = state.opacity+"%";
    demo.querySelector('[for="blur"]').value = state.blur+" px";
    demo.style.setProperty("--opacity", state.artwork ? state.opacity/100 : 0);
    demo.style.setProperty("--blur",state.blur+"px");
  }
  background.onchange = () => {
    remember();
    state.artwork = !!background.selectedIndex;
    render("Background changed");
  };
  for (const range of [opacity,blur]) {
    let dragging = false;
    range.oninput = () => {
      if (!dragging) remember();
      dragging = true;
      state.artwork = true;
      state[range.id] = range.value;
      render("Artwork adjusted");
    };
    range.onchange = range.onblur = () => { dragging = false; };
  }
  undo.onclick = () => {
    state = history.pop();
    render("Last edit undone");
  };
  demo.querySelector(".reset-demo").onclick = () => {
    state = initial();
    history.length = 0;
    part = 0;
    nameInput.setCustomValidity("");
    form.reset();
    switchView("flags");
    render("Preview reset");
  };
  render("Preview only");
  preview.hidden = false;
})();
