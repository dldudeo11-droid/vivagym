(function () {
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var loader = document.querySelector(".loader");
  // menu: open / close, Esc, close on pick
  var btn = document.querySelector(".menu-btn"), menu = document.getElementById("menu");
  function setMenu(open) {
    btn.setAttribute("aria-expanded", open); btn.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
    menu.hidden = !open; document.body.classList.toggle("menu-open", open);
    if (open && window.gsap && !reduce) gsap.fromTo(".menu-list li", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.05, ease: "power3.out" });
  }
  btn.addEventListener("click", function () { setMenu(menu.hidden); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { setMenu(false); btn.focus(); } });
  if (reduce || !window.gsap) { if (loader) loader.remove(); return; }
  gsap.registerPlugin(ScrollTrigger);
  // 3D tour (tour.js) replaces hero + photo run when WebGL2 exists; it removes .gl again if it fails
  var gl = document.body.classList.contains("gl") || !!document.createElement("canvas").getContext("webgl2");   // index.html asked once already, before first paint: asking again built one more 3D context (about 0.2 s on a first visit)
  if (gl) document.body.classList.add("gl");

  // 0. loader: letters scatter in, snap together, curtain lifts
  setTimeout(function () { if (loader.isConnected) loader.remove(); }, 3000); // safety: never trap the page
  var letters = gsap.utils.toArray(".loader-word span:not(.gap)");
  gsap.timeline({ onComplete: function () { loader.remove(); } })
    .from(letters, { y: function () { return gsap.utils.random(-120, 120); }, x: function () { return gsap.utils.random(-60, 60); },
      rotate: function () { return gsap.utils.random(-40, 40); }, opacity: 0, duration: 0.55, ease: "power4.out", stagger: 0.04 })
    .to(".loader-word", { letterSpacing: "0.32em", duration: 0.25, ease: "power2.in" })
    .to(loader, { yPercent: -100, duration: 0.5, ease: "power4.inOut" })
    .from(".ht-line", { yPercent: 110, opacity: 0, duration: 0.7, ease: "power4.out", stagger: 0.08 }, "-=0.25");

  if (!gl) photoRun();
  function photoRun() {
  // 1. hero: camera dives in, title splits apart
  gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } })
    .to(".hero-media img", { scale: 1.45, ease: "none" }, 0)
    .fromTo(".ht-line:first-child", { xPercent: 0, opacity: 1 }, { xPercent: -40, opacity: 0, ease: "none", immediateRender: false }, 0)
    .fromTo(".ht-line:last-child", { xPercent: 0, opacity: 1 }, { xPercent: 40, opacity: 0, ease: "none", immediateRender: false }, 0)
    .to(".hero-sub, .hero-place, .scroll-cue", { opacity: 0, ease: "none" }, 0);

  // 2. run: one scrubbed timeline, one segment per zone
  var layers = gsap.utils.toArray(".layer");
  var titles = gsap.utils.toArray(".zt");
  var infos = gsap.utils.toArray(".zone-info li");
  // minimap points (viewBox units) — 머신·프리·덤벨·유산소·스트레칭·락커·태닝
  var spots = [[330, 200], [230, 300], [190, 360], [600, 200], [710, 125], [70, 260], [1075, 92]];
  var tl = gsap.timeline({ defaults: { ease: "none" },
    scrollTrigger: { trigger: ".run", start: "top top", end: "bottom bottom", scrub: 0.6 } });

  layers.forEach(function (layer, i) {
    var at = i; // each zone = 1 unit of timeline
    var img = layer.querySelector("img");
    if (i > 0) {
      // V-shaped wedge opens from the top (logo motif) + red flash
      tl.fromTo(layer, { clipPath: "polygon(48% 0%, 52% 0%, 50% 4%)" },
        { clipPath: "polygon(-150% 0%, 250% 0%, 50% 250%)", duration: 0.28, ease: "power3.in" }, at)
        .fromTo(".flash", { opacity: 0 }, { opacity: 0.55, duration: 0.05 }, at + 0.22)
        .to(".flash", { opacity: 0, duration: 0.12 }, at + 0.27)
        .to(infos[i - 1], { opacity: 0, y: -30, duration: 0.1 }, at);
    }
    // camera push: image glides from 1.25 to 1.05 across its segment
    tl.fromTo(img, { scale: 1.25, xPercent: i % 2 ? 3 : -3 }, { scale: 1.05, xPercent: 0, duration: 1 }, at)
      .fromTo(titles[i], { x: "100vw", opacity: 1 }, { x: function () { return -titles[i].offsetWidth - 40; }, duration: 1 }, at)
      .fromTo(infos[i], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.15 }, at + 0.25)
      .to(".mm-dot", { attr: { cx: spots[i][0], cy: spots[i][1] }, duration: 0.3, ease: "power2.inOut" }, at);
  });

  // count-up numbers when their zone appears
  gsap.utils.toArray(".zone-info em[data-count]").forEach(function (el) {
    var end = +el.dataset.count, obj = { v: 0 };
    var li = el.closest("li"), i = infos.indexOf(li);
    tl.fromTo(obj, { v: 0 }, { v: end, duration: 0.3, onUpdate: function () { el.textContent = Math.round(obj.v); } }, i + 0.25);
  });
  }

  // 3. coaches: section pins, track runs sideways; each coach bursts in as it reaches center
  var track = document.querySelector(".coaches-track");
  var run = gsap.to(track, { x: function () { return -(track.scrollWidth - innerWidth); }, ease: "none",
    scrollTrigger: { trigger: ".coaches", pin: true, scrub: 0.8, end: function () { return "+=" + (track.scrollWidth - innerWidth) * 1.1; }, invalidateOnRefresh: true } });
  gsap.utils.toArray(".coach").forEach(function (c) {
    var ct = { trigger: c, containerAnimation: run, start: "left 75%", end: "left 15%", scrub: true };
    var name = c.querySelector(".coach-bgname");
    gsap.fromTo(name, { xPercent: 10 }, { xPercent: -25, ease: "none", scrollTrigger: { trigger: c, containerAnimation: run, start: "left right", end: "right left", scrub: true } });
    var photo = c.querySelector(".coach-photo");
    if (!photo) return;
    gsap.timeline({ scrollTrigger: ct })
      .fromTo(photo, { clipPath: "polygon(40% 0%, 60% 0%, 50% 12%)", scale: 1.25, rotate: -4 },
        { clipPath: "polygon(-60% 0%, 160% 0%, 50% 230%)", scale: 1, rotate: 0, ease: "power3.out" }, 0)
      .fromTo(c.querySelector(".coach-slash"), { xPercent: -120 }, { xPercent: 0, ease: "power4.out" }, 0.1)
      .fromTo(c.querySelector(".coach-name"), { xPercent: 30, opacity: 0 }, { xPercent: 0, opacity: 1, ease: "power4.out" }, 0.15)
      .fromTo(c.querySelectorAll(".coach-role, .coach-stat, .coach-list li"), { y: 30, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.05, ease: "power3.out" }, 0.3);
    var num = c.querySelector(".coach-stat b"), o = { v: 0 }, end = +num.dataset.count;
    gsap.to(o, { v: end, ease: "power2.out", scrollTrigger: ct, onUpdate: function () { num.textContent = Math.round(o.v); } });
    // poster tilts toward the pointer (mouse devices only)
    if (matchMedia("(hover: hover)").matches) {
      var rx = gsap.quickTo(photo, "rotationY", { duration: 0.6, ease: "power3.out" }), ry = gsap.quickTo(photo, "rotationX", { duration: 0.6, ease: "power3.out" });
      gsap.set(photo, { transformPerspective: 900 });
      c.addEventListener("pointermove", function (e) { rx((e.clientX / innerWidth - 0.5) * 14); ry((0.5 - e.clientY / innerHeight) * 10); });
      c.addEventListener("pointerleave", function () { rx(0); ry(0); });
    }
  });
  // finale: the three posters fan out from one stack, then the page continues downward
  var trio = gsap.utils.toArray(".trio > *");
  gsap.timeline({ scrollTrigger: { trigger: ".coach--all", containerAnimation: run, start: "left 80%", end: "left 10%", scrub: true } })
    .fromTo(trio, { xPercent: function (i) { return [100, 0, -100][i]; }, rotate: 0, y: 80, opacity: 0 },
      { xPercent: 0, rotate: function (i) { return [-8, 0, 8][i]; }, y: 0, opacity: 1, ease: "power3.out", stagger: 0.05 }, 0)
    .fromTo(".trio-text > *", { y: 40, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.08, ease: "power3.out" }, 0.3);
  gsap.utils.toArray(".sec-title").forEach(function (t) {
    if (t.closest(".coaches")) return;
    gsap.from(t, { scrollTrigger: { trigger: t, start: "top 85%" }, xPercent: -12, opacity: 0, duration: 0.7, ease: "power4.out" });
  });

})();
