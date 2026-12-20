const header = document.querySelector(".header");
const nav = header.querySelector(".nav");
const menu = header.querySelector(".menu-toggle");
menu.hidden = false;

if (!location.hash && performance.getEntriesByType("navigation")[0]?.type === "navigate") {
  document.querySelector("main").classList.add("arrive");
}

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("is-open", open);
  if (open) nav.querySelector("a").focus({ preventScroll: true });
}

window.addEventListener("resize", () => {
  if (!menu.offsetWidth) setMenu(false);
});
menu.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
document.addEventListener("click", event => {
  if (nav.classList.contains("is-open") && !menu.contains(event.target)) setMenu(false);
});
header.addEventListener("focusout", event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && nav.classList.contains("is-open")) {
    setMenu(false);
    menu.focus();
  }
});

// Preserve links shared from the previous single-page site.
if (document.body.classList.contains("page-index")) {
  const destination = new Map([["#why","features.html"],["#download","download.html"],["#faq","community.html#faq"]]);
  if (destination.has(location.hash)) location.replace(destination.get(location.hash));
}

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
if ("IntersectionObserver" in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      if (!reduced.matches) target.classList.add("revealed");
      reveal.unobserve(target);
    }
  }, { rootMargin: "0px 0px -4% 0px" });
  const sections = document.querySelectorAll(".section, .closing, .timeline article, .feature-set, .showcase, .demo");
  sections.forEach(element => {
    if (element.getBoundingClientRect().top > innerHeight) reveal.observe(element);
  });
}

const links = [...document.querySelectorAll(".version-links a")];
if (links.length) {
  const articles = links.map(a=>document.getElementById(a.hash.slice(1)));
  let current;
  function track() {
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
    const index = articles.findLastIndex(el => atEnd || el.getBoundingClientRect().top < innerHeight*.38);
    const next = links[Math.max(0,index)];
    if (next === current) return;
    current?.removeAttribute("aria-current");
    articles.forEach((article,i) => article.classList.toggle("current", links[i] === next));
    current = next;
    current.setAttribute("aria-current","location");
  }
  track();
  addEventListener("scroll",track,{passive:true});
  addEventListener("resize",track);
}

// Only plain, same-site page changes take the animated path. Keep browser
// handling for fragments, new tabs, modified clicks and file downloads.
const wipe = document.querySelector(".route-wipe");
const root = document.documentElement;
const sectionUrl = url => url.href.split("#")[0].split("?")[0].replace(/\/$/,"/index.html");
const routes = [...header.querySelectorAll('a[aria-current], .nav a, a.button-small')]
  .map(link=>sectionUrl(link));
let leaving;
function clearTransition() {
  clearTimeout(leaving);
  leaving = undefined;
  root.classList.remove("switch-out","switch-in");
}
function arrive() {
  clearTransition();
  if (reduced.matches) return;
  root.classList.add("switch-in");
}
try {
  const lastLink = JSON.parse(sessionStorage.getItem("zox-next"));
  sessionStorage.removeItem("zox-next");
  if (lastLink && lastLink.page === sectionUrl(location) && Date.now() - lastLink.time < 5000) arrive();
} catch { /* Storage may be unavailable in a local file or private tab. */ }
wipe.addEventListener("animationend", event => {
  if (event.animationName === "slide-away" && event.target === wipe.lastElementChild) {
    root.classList.remove("switch-in");
  }
});
window.addEventListener("pageshow", event => { if (event.persisted) arrive(); });
reduced.addEventListener("change", () => root.classList.remove("switch-in"));

document.addEventListener("click", event => {
  const link = event.target.closest("a[href]");
  if (!link || event.defaultPrevented || event.button || event.altKey || event.shiftKey ||
      event.ctrlKey || event.metaKey || link.target || link.hasAttribute("download")) return;
  if (link.closest(".finder")) finder.close();
  const page = sectionUrl(link);
  if (reduced.matches || !routes.includes(page) || page===sectionUrl(location)) {
    if (leaving) clearTransition();
    return;
  }
  event.preventDefault();
  const href = link.href;
  clearTransition();
  root.classList.add("switch-out");
  leaving = setTimeout(() => {
    try { sessionStorage.setItem("zox-next",JSON.stringify({page,time:Date.now()})); } catch {}
    location.assign(href);
    // Return to the current screen if the browser cancels navigation.
    leaving = setTimeout(clearTransition,1100);
  }, 235);
});

// Site search also works from a file URL, without fetching a search index.
const finder = document.querySelector(".finder");
const findButton = document.querySelector(".find-page");
const findInput = finder.querySelector("input");
const destinations = [...finder.querySelectorAll("a")];
let choices = [], currentResult = 0;

function highlight(index) {
  if (!choices.length) return;
  choices[currentResult]?.classList.remove("highlighted");
  currentResult = (index+choices.length)%choices.length;
  const option = choices[currentResult];
  option.classList.add("highlighted");
  option.scrollIntoView({block:"nearest",behavior:"instant"});
}
function search() {
  const terms = findInput.value.toLowerCase().trim().split(/\s+/);
  choices = destinations.filter(link => {
    link.classList.remove("highlighted");
    const name = link.querySelector("span").textContent;
    const text = [name, name.replaceAll(" ",""), link.querySelector("small").textContent, link.dataset.terms].join(" ").toLowerCase();
    link.hidden = !terms.every(term => text.includes(term));
    return !link.hidden;
  });
  finder.querySelector('[role="status"]').hidden = !!choices.length;
  highlight(0);
}
function openFinder() {
  if (document.querySelector("dialog[open]")) return;
  setMenu(false);
  findInput.value = "";
  finder.showModal();
  findInput.focus();
  search();
}
findButton.hidden = false;
findButton.onclick = openFinder;
findInput.oninput = search;
for (const link of destinations) {
  link.addEventListener("pointermove",event => {
    if (event.pointerType === "mouse" && link !== choices[currentResult]) highlight(choices.indexOf(link));
  });
}
finder.querySelector("button").onclick = () => finder.close();
finder.addEventListener("click",event => {
  if (event.target!==finder) return;
  const box = finder.getBoundingClientRect();
  if (event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) finder.close();
});
finder.addEventListener("keydown", event => {
  if (event.key==="ArrowDown" || event.key==="ArrowUp") {
    event.preventDefault();
    highlight(currentResult + (event.key==="ArrowDown" ? 1 : -1));
    findInput.focus();
  } else if (event.key==="Enter" && event.target===findInput) {
    event.preventDefault();
    choices[currentResult]?.click();
  }
});
document.addEventListener("keydown", event => {
  if (event.defaultPrevented || event.altKey || event.repeat || event.target.matches("input,textarea,select,[contenteditable]")) return;
  const shortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase()==="k";
  if ((shortcut && !document.querySelector(".search-field")) || event.key==="/") {
    event.preventDefault();
    openFinder();
  }
});
