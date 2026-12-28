// 코치진 페이지: 사진을 고르면 그 사진이 화면 반쪽으로 날아가 커지고, 이름·기록·이력이 차례로 펼쳐진다.
(function () {
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, G = window.gsap && !reduce ? window.gsap : null;

  // ---------- menu (same behaviour as the home page) ----------
  var btn = document.querySelector(".menu-btn"), menu = document.getElementById("menu");
  function setMenu(open) {
    btn.setAttribute("aria-expanded", open); btn.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
    menu.hidden = !open; document.body.classList.toggle("menu-open", open);
    if (open && G) G.fromTo(".menu-list li", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.05, ease: "power3.out" });
  }
  btn.addEventListener("click", function () { setMenu(menu.hidden); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });

  // ---------- coach data (from the trainers' posters and pages) ----------
  var C = {
    sunghwa: { role: "HEAD COACH · VIVA GYM 대표", name: "SUNGHWA", img: "assets/img/trainer-ceo.webp", stat: [9, "대회·수상 기록"],
      list: ["2022 전국체전 보디빌딩 −70kg 3위", "2021 Mr.대구시장배 보디빌딩대회 전체급 그랑프리", "2021 Mr.대구시장배 보디빌딩대회 −75kg 1위", "2019 Mr.대구시장배 보디빌딩대회 −75kg 1위",
        "2018 Mr.대구시장배 보디빌딩대회 −70kg 1위", "2017 · 2016 Mr.대구시장배 보디빌딩대회 −70kg 2위", "2014 Mr.대구시장배 보디빌딩대회 −65kg 1위", "2015 대구시 최우수 선수상",
        "생활체육지도사 2급 · 대구과학기술고 보디빌딩부 코치"] },
    sehyeon: { role: "TRAINER · 세현", name: "SEHYEON", img: "assets/img/trainer-sehyeon.webp", stat: [8, "대회 기록"], link: "https://vivagym-daesin-sehyeon.netlify.app",
      list: ["2018 Ms.대구 비키니 통합체급 그랑프리", "2020 NABBA GP 비키니 · 클래식모델 TOP6", "대한보디빌딩협회 2급 심판", "여성 PT · 산전 · 산후 관리", "전자책 『여성 다이어트와 호르몬』"] },
    wonjun: { role: "TRAINER · 이원준", name: "WONJUN", img: "assets/img/trainer-wonjun.webp", bw: true, stat: [5, "대회 기록"], link: "https://vivagym-wonjun.netlify.app",
      list: ["ICN 스포츠모델 1등 PRO", "머슬매니아 1등", "미스터대구 스포츠모델 2등 · 피지크 2등", "다이어트 · 체형교정 · 대회 준비", "유아 · 노인 지도"] },
  };

  var cd = document.getElementById("cp-detail"), q = function (s) { return cd.querySelector(s); }, lastCard = null;

  function fill(c) {
    q(".cd-bg").textContent = (c.name + " ").repeat(4);
    q(".cd-role").textContent = c.role;
    q(".cd-name").innerHTML = c.name.split("").map(function (ch) { return "<i>" + ch + "</i>"; }).join("");
    q(".cd-stat b").textContent = c.stat[0]; q(".cd-stat span").textContent = c.stat[1];
    q(".cd-list").innerHTML = c.list.map(function (t) { return "<li>" + t + "</li>"; }).join("");
    var a = q(".cd-link"); a.hidden = !c.link; if (c.link) a.href = c.link;
    var img = q(".cd-photo img"); img.src = c.img; img.alt = c.name + " 프로필 사진"; q(".cd-photo").classList.toggle("bw", !!c.bw);
  }

  function open(id, card) {
    var c = C[id]; if (!c) return;
    lastCard = card || document.querySelector('.cp-card[data-id="' + id + '"]');
    fill(c); cd.hidden = false; document.body.classList.add("cd-open");
    if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
    q(".cd-close").focus({ preventScroll: true });
    if (!G) return;
    // the picked photo flies from its card to the left half (spatial link between list and detail)
    var from = lastCard.querySelector("img").getBoundingClientRect(), target = q(".cd-photo"), to = target.getBoundingClientRect();
    var fly = document.createElement("img"); fly.src = c.img; fly.className = "cd-fly"; if (c.bw) fly.style.filter = "grayscale(1)";
    document.body.appendChild(fly); target.style.visibility = "hidden";
    G.set(fly, { left: from.left, top: from.top, width: from.width, height: from.height });
    var tl = G.timeline({ onComplete: function () { target.style.visibility = ""; fly.remove(); } });
    tl.fromTo(cd, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power1.out" }, 0)
      .to(fly, { left: to.left, top: to.top, width: to.width, height: to.height, duration: 0.7, ease: "power3.inOut" }, 0)
      .fromTo(".cd-name i", { yPercent: 110 }, { yPercent: 0, duration: 0.6, stagger: 0.035, ease: "power4.out" }, 0.35)
      .fromTo([".cd-role", ".cd-stat"], { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.08, ease: "power3.out" }, 0.45)
      .fromTo(".cd-list li", { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: "power3.out" }, 0.6)
      .fromTo(".cd-link", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.9);
    var n = { v: 0 }, b = q(".cd-stat b");
    tl.to(n, { v: c.stat[0], duration: 0.9, ease: "power2.out", onUpdate: function () { b.textContent = Math.round(n.v); } }, 0.5);
  }

  function close() {
    if (cd.hidden) return;
    var done = function () { cd.hidden = true; document.body.classList.remove("cd-open"); history.replaceState(null, "", location.pathname); if (lastCard) lastCard.focus({ preventScroll: true }); };
    if (G) G.to(cd, { opacity: 0, duration: 0.25, ease: "power1.in", onComplete: done }); else done();
  }

  document.querySelectorAll(".cp-card").forEach(function (card) { card.addEventListener("click", function () { open(card.dataset.id, card); }); });
  q(".cd-close").addEventListener("click", close);
  addEventListener("keydown", function (e) { if (e.key !== "Escape") return; if (!cd.hidden) close(); else if (!menu.hidden) { setMenu(false); btn.focus(); } });
  if (location.hash) open(location.hash.slice(1));   // coaches.html#sehyeon opens straight to her
  addEventListener("hashchange", function () { if (C[location.hash.slice(1)]) open(location.hash.slice(1)); });

  // first view: cards rise in once
  if (G) G.from(".cp-card", { y: 50, opacity: 0, duration: 0.7, stagger: 0.1, ease: "power3.out", delay: 0.1 });
})();
