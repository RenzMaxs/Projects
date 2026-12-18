// Embedded edition of RenzMaxs/quintet at 356ea5e. Audio stays with the parent deck.
/* =====================================================
   QUINTET - script.js
   1) PEOPLE list (edit this)   2) helpers   3) build the page
   4) photo fallbacks           5) 3D tilt   6) scroll reveal
   7) mobile menu               8) star field
   Works with index.html (#menu, #people, #stars, #burger) and style.css.
   ===================================================== */

/* 1) PEOPLE LIST - change the text inside the quotes.
   The first item is you. The next  items are your friends.
   The order here is also the order in the menu and on the page.
   photo = the picture file inside the images folder. */
const PEOPLE = [
  {
    name: "Rensford Dave Macas",
    nickname: "Renzo",
    photo: "images/me.webp",
    about:
      "A BSIT student at University of Northwestern Mindanao, and he really enjoy listening to music, playing games, and watching movies. Also an anime fan and devote myself to studying my course. Lowkey, just a friendly and chill guy.",
    traits: ["Compassionate", "Humble", "Open-minded"],
    hobbies: ["Astrology", "Gym Workout", "Landscape Photography"],
    strengths: ["Logical Thinker", "Persistent"],
    weaknesses: ["People-Pleaser", "Insecured"],
  },

  {
    name: "Neal Belvestre",
    nickname: "Vien",
    photo: "images/friend-1.webp",
    about:
      "A 2nd year BSMAR-E student at Misamis University, and a very friendly and approachable person. he enjoys playing basketball, and spending time with my friends. Also a very determined and hardworking individual who is always willing to learn new things.",
    traits: ["Generous", "Reliable", "Understanding"],
    hobbies: ["Basketball", "Table Tennis", "Home Workout"],
    strengths: ["Empathatic", "Active Listener"],
    weaknesses: ["Womanizer", "Easily Distracted"],
  },

  {
    name: "Jason Caylan Edilo",
    nickname: "Decienza",
    photo: "images/friend-2.webp",
    about:
      "A curious, kind, and open-minded person whose beliefs are solely focused on the 18th century. He values honesty, respect, and sincerity, and always try to be someone people can trust and rely on.",
    traits: ["Confident", "Optimistic", "Analytical"],
    hobbies: ["Antiquing", "Poetry", "Consuming Historical Events"],
    strengths: ["Analytical Thinker", "Communication"],
    weaknesses: ["Jealousy", "Attachment Issues"],
  },

  {
    name: "Jiremy Pepito",
    nickname: "wayzz",
    photo: "images/friend-3.webp",
    about:
      "A second year BEED student at La Salle University who is very approachable, affectionate, and ambitious. He is proud of his identity, works hard to achieve his goals, and takes his studies seriously. He can be sensitive and easily feel sad when it comes to grades, as he always wants to do his best. Despite this, he remains caring, friendly, and supportive of the people around him.",
    traits: ["Ambitious", "Authentic", "Determined"],
    hobbies: ["Studying", "Blogging", "Walking"],
    strengths: ["Problem-Solver", "Leadership"],
    weaknesses: ["Procrastinator", "Perfectionism"],
  },

  {
    name: "John Rey Barroga",
    nickname: "Dadanskie",
    photo: "images/friend-4.webp",
    about:
      "A 2nd year BSBA Major in Financial Management student at La Salle University, and a kind and approachable person who enjoys playing computer games, and basketball. He is also a smart fella who is always willing to help others and learn new things.",
    traits: ["Openness", "Honest", "Affectionate"],
    hobbies: ["Basketball", "Gaming", "Doom-Scrolling"],
    strengths: ["Emotional Awareness", "Conflict Resolution"],
    weaknesses: ["Laziness", "Lack of Discipline"],
  },

  {
    name: "Justin John Diapana",
    nickname: "Var",
    photo: "images/friend-5.webp",
    about:
      "A silent and mysterious person who enjoys playing ROS, and CODM. He is also a very smart but also a clout chaser person who is always willing to learn new things and improve himself.",
    traits: ["Clout Chaser", "Presentable", "Enthusiastic"],
    hobbies: ["Gaming", "Pickeball", "Jogging"],
    strengths: ["Active Listener", "Adaptability"],
    weaknesses: ["Impulsiveness", "Indecisiveness"],
  },

  {
    name: "Princess Althea Almonia",
    nickname: "Yang",
    photo: "images/friend-6.webp",
    about:
      "A 2nd year BSIT student at Misamis University, and a very demanding and approachible person whose beliefs are focused on the modern age. She is somewhat lazy and likes eating but also a very kind and affectionate individual.",
    traits: ["Ambitious", "Initiative", "Sincere"],
    hobbies: ["Sleeping", "Eating", "Gaming"],
    strengths: ["Creative", "Resilient"],
    weaknesses: ["Obesity", "Inpatience"],
  },
];

/* 2) HELPERS */
const $ = (sel, root = document) => root.querySelector(sel);
// true when the visitor asked the device for less motion
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let reduceMotion = motion.matches;
motion.addEventListener("change", () => {
  reduceMotion = motion.matches;
});
// makes text safe before we put it inside HTML
const esc = (t) =>
  String(t).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const items = (arr) => arr.map((x) => `<li>${esc(x)}</li>`).join("");

/* 3) BUILD THE PAGE: one menu link and one section for each person.
   The classes used here (card, photo, tag, info ...) are styled in style.css. */
const menu = $("#menu");
const peopleBox = $("#people");

PEOPLE.forEach((p, i) => {
  // menu link that scrolls to #person-0, #person-1 ...
  const link = document.createElement("a");
  link.href = "#person-" + i;
  link.textContent = p.nickname;
  menu.appendChild(link);

  // the person's section
  const sec = document.createElement("section");
  sec.className = "person reveal";
  sec.id = "person-" + i;
  sec.innerHTML = `
    <div class="card" data-tilt>
      <div class="orbit"><i></i></div>
      <div class="photo">
        <img loading="lazy" src="${esc(p.photo)}" alt="Photo of ${esc(p.name)}">
        <span class="initial">${esc(p.name.charAt(0))}</span>
      </div>
      <div class="tag">${esc(p.nickname)}</div>
    </div>
    <div class="info">
      <h2>${esc(p.name)}</h2>
      <p class="bio">${esc(p.about)}</p>
      <h3>Personality traits</h3><ul class="chips">${items(p.traits)}</ul>
      <h3>Hobbies</h3><ul class="dots">${items(p.hobbies)}</ul>
      <div class="duo">
        <div><h3>Strengths</h3><ul class="dots">${items(p.strengths)}</ul></div>
        <div><h3>Weaknesses</h3><ul class="dots">${items(p.weaknesses)}</ul></div>
      </div>
    </div>`;
  peopleBox.appendChild(sec);
});

/* 4) PHOTO FALLBACKS: if a picture is missing, add the class "missing" to its box.
   style.css then hides the broken image and shows the first letter (or a note). */
function addFallback(img, box) {
  const miss = () => box.classList.add("missing");
  img.addEventListener("error", miss);
  if (img.complete && img.naturalWidth === 0) miss(); // already failed before this line ran
}
document
  .querySelectorAll(".photo")
  .forEach((box) => addFallback($("img", box), box));
addFallback($("#groupImg"), $(".group"));
addFallback($("#logoImg"), $(".logo"));

/* 5) 3D TILT: mouse (desktop) and finger drag (mobile) change --rx and --ry.
   style.css turns those two numbers into the 3D rotation.
   "zone" is the area that listens. Up and down finger drags still scroll the page. */
function makeTilt(el, max, zone) {

  let frame = 0;
  const set = (rx, ry) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      el.style.setProperty("--rx", rx + "deg");
      el.style.setProperty("--ry", ry + "deg");
    });
  };
  zone.addEventListener("pointermove", (e) => {
    if (reduceMotion) return;
    const r = zone.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    set((-y * max * 2).toFixed(1), (x * max * 2).toFixed(1));
  });
  ["pointerleave", "pointerup", "pointercancel"].forEach((t) =>
    zone.addEventListener(t, () => set(0, 0)),
  );
}
document.querySelectorAll("[data-tilt]").forEach((el) =>
  // the group photo + QUINTET text listen on the whole top section
  makeTilt(el, Number(el.dataset.tilt) || 10, el.closest(".hero") || el),
);

/* 6) SCROLL REVEAL: add the class "in" when a section comes into view */
const reveals = document.querySelectorAll(".reveal");
if (reduceMotion || !("IntersectionObserver" in window)) {
  reveals.forEach((n) => n.classList.add("in"));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.15 },
  );
  reveals.forEach((n) => io.observe(n));
}

/* 7) MOBILE MENU: the hamburger button opens and closes #menu */
const burger = $("#burger");
burger.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
menu.addEventListener("click", (e) => {
  // close the menu after a link is tapped
  if (e.target.tagName === "A") {
    menu.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  }
});

/* 8) STAR FIELD (draws on <canvas id="stars">).
   Stars twinkle slowly and shift a little with the pointer. Near stars move more. */
(function stars() {
  const canvas = $("#stars");
  const ctx = canvas.getContext("2d");
  let w,
    h,
    list = [],
    mx = 0,
    my = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = innerWidth;
    h = innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.max(70, Math.min(220, Math.round((w * h) / 7000))); // fewer stars on small screens
    list = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.4 + 0.3, // size
      d: Math.random() * 0.9 + 0.1, // depth
      t: Math.random() * 6.28, // twinkle start
      s: Math.random() * 0.02 + 0.005, // twinkle speed
    }));
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (const s of list) {
      s.t += s.s;
      ctx.globalAlpha = reduceMotion ? 0.8 : 0.45 + Math.sin(s.t) * 0.4;
      ctx.fillStyle = s.d > 0.8 ? "#ffd9a0" : "#cfd8ff";
      ctx.beginPath();
      ctx.arc(s.x + mx * s.d * 18, s.y + my * s.d * 18, s.r, 0, 6.283);
      ctx.fill();
    }
  }

  function loop() {
    draw();
    if (!reduceMotion) requestAnimationFrame(loop);
  }

  addEventListener("resize", resize);
  addEventListener("pointermove", (e) => {
    mx = e.clientX / w - 0.5;
    my = e.clientY / h - 0.5;
  });
  resize();
  if (!reduceMotion) loop();
  motion.addEventListener("change", () => { if (!reduceMotion) loop(); });
})();
