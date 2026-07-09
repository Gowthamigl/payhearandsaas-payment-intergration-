// Mobile nav toggle
const toggle = document.getElementById("navToggle");
const nav = document.getElementById("nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => nav.classList.toggle("open"));
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => nav.classList.remove("open")));
}

// Hero rotating highlight words
const rotator = document.getElementById("rotator");
if (rotator) {
  const words = ["Affordable", "Skill Development", "Career Guidance", "Job Focused"];
  let i = 0;
  rotator.style.transition = "opacity .25s";
  setInterval(() => {
    i = (i + 1) % words.length;
    rotator.style.opacity = 0;
    setTimeout(() => { rotator.textContent = words[i]; rotator.style.opacity = 1; }, 250);
  }, 2400);
}
