const EASE = "cubic-bezier(.32,.04,.18,1)";

function namespaceArtwork(root, suffix) {
  const ids = new Map([...root.querySelectorAll("[id]")].map(node => [node.id, node.id + suffix]));
  root.querySelectorAll("*").forEach(node => {
    if (node.id) node.id = ids.get(node.id);
    [...node.attributes].forEach(attribute => {
      const match = attribute.value.match(/^url\(#(.+)\)$/);
      if (match && ids.has(match[1])) node.setAttribute(attribute.name, `url(#${ids.get(match[1])})`);
    });
  });
}

function accountPose(element) {
  const art = element.querySelector(".hxr-account-art");
  const rect = art.getBoundingClientRect();
  const feature = element.closest(".hxr-feature");
  return {
    rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
    angle: feature ? 90 : 0,
    clip: feature ? Math.max(0, rect.bottom - feature.getBoundingClientRect().bottom) : 0,
    edge: feature?.getBoundingClientRect().bottom,
  };
}

async function animateAccountView(home, key, change, reducedMotion) {
  const find = () => [...home.querySelectorAll("[data-account-key]")].find(element => element.dataset.accountKey === key);
  const source = find();
  if (!source || reducedMotion) { change(); return; }
  const from = accountPose(source);
  const front = source.querySelector(".hxr-account-art").cloneNode(true);
  const section = home.querySelector(".hxr-accounts");
  const bounds = section.getBoundingClientRect();
  const departure = document.createElement("div");
  departure.className = "hxr-grid-departure";
  departure.setAttribute("aria-hidden", "true");
  departure.inert = true;
  const snapshot = section.cloneNode(true);
  namespaceArtwork(snapshot, "-departing");
  snapshot.style.cssText = `position:absolute;left:${bounds.left}px;top:${bounds.top}px;width:${bounds.width}px;margin:0`;
  let sourceFeature = null;
  snapshot.querySelectorAll("[data-account-key]").forEach(element => {
    if (element.dataset.accountKey === key) {
      element.classList.add("is-card-away");
      sourceFeature = element;
    }
  });
  const snapshotTrack = snapshot.querySelector(".hxr-track");
  snapshotTrack.style.scrollSnapType = "none";
  departure.append(snapshot);
  home.append(departure);
  snapshotTrack.scrollLeft = section.querySelector(".hxr-track").scrollLeft;
  const positions = [...home.querySelectorAll(".hxr-actions, .hxr-feed")].map(element => [element, element.getBoundingClientRect().top]);
  const layer = document.createElement("div");
  layer.className = "hxr-view-flight";
  layer.setAttribute("aria-hidden", "true");
  const card = document.createElement("div");
  card.className = "hxr-view-flight-card";
  const turn = document.createElement("div");
  turn.className = "hxr-view-flight-turn";
  card.append(turn);
  layer.append(card);
  home.classList.add("is-view-moving");
  change();
  const destination = find();
  if (!destination) { departure.remove(); home.classList.remove("is-view-moving"); return; }
  const to = accountPose(destination);
  const back = destination.querySelector(".hxr-account-art").cloneNode(true);
  [front, back].forEach((art, index) => {
    const face = document.createElement("div");
    face.className = "hxr-view-flight-face" + (index ? " is-back" : "");
    // cssText затирал inline color карты, и надпись xavero в полёте становилась белой.
    art.style.display = "block";
    art.style.width = "100%";
    art.style.height = "100%";
    art.style.visibility = "visible";
    art.style.filter = "none";
    namespaceArtwork(art, "-flight-" + index);
    face.append(art);
    turn.append(face);
  });
  destination.classList.add("is-card-away");
  document.body.append(layer);
  home.inert = true;
  const options = { duration: 1120, easing: "cubic-bezier(.4,0,.2,1)", fill: "both" };
  const pose = ({ rect, angle }) => `translate3d(${rect.left + rect.width / 2 - 160}px,${rect.top + rect.height / 2 - 100}px,0) rotate(${angle}deg) scale(${(angle ? rect.height : rect.width) / 320})`;
  // Карта в single-виде повёрнута на 90°, поэтому переворот идёт в обратную сторону — иначе край уезжает не туда.
  const spin = from.angle ? 1 : -1;
  const animations = [
    card.animate([{ transform: pose(from) }, { transform: pose(to) }], options),
    turn.animate([
      { transform: "perspective(1100px) rotateY(0deg) rotateX(0deg)" },
      { transform: `perspective(1100px) rotateY(${180 * spin}deg) rotateX(0deg)` },
    ], options),
  ];
  const edge = from.edge ?? to.edge;
  if (edge != null) {
    const slotEdge = edge - 18;
    layer.style.maskImage = `linear-gradient(to bottom,#000 ${slotEdge}px,rgba(0,0,0,calc(1 - var(--xac-mask-strength))) ${slotEdge + 1}px)`;
    animations.push(layer.animate([
      { "--xac-mask-strength": from.angle ? "1" : "0" },
      { "--xac-mask-strength": "0" },
    ], { duration: options.duration * .3, easing: EASE, fill: "both" }));
    if (to.angle) animations.push(layer.animate([
      { "--xac-mask-strength": "0" },
      { "--xac-mask-strength": "1" },
      // Ревил заканчиваем с большим запасом до конца анимации: маска перерисовывается
      // на главном потоке с лагом, и если она доходит до единицы лишь к cleanup —
      // тень липа «вспыхивает» в самом конце.
    ], { delay: options.duration * .6, duration: options.duration * .16, easing: EASE, fill: "forwards" }));
  }
  animations.push(departure.animate([
    { transform: "translate3d(0,0,0)" },
    { transform: "translate3d(-100vw,0,0)" },
  ], options));
  // Надпись большого баланса не уезжает со снимком: компенсируем сдвиг родителя
  // тем же таймингом и растворяем текст на месте.
  const departingBalance = from.angle ? sourceFeature?.querySelector(".hxr-feature-balance-inner") : null;
  if (departingBalance) {
    animations.push(departingBalance.animate([
      { transform: "translate3d(0,0,0)" },
      { transform: "translate3d(100vw,0,0)" },
    ], options));
    animations.push(departingBalance.animate([
      { opacity: 1 },
      { opacity: 0 },
    ], { duration: 720, easing: EASE, fill: "both" }));
  }
  // Точки пагинации не уезжают вместе с лентой: гасим их на месте,
  // компенсируя сдвиг снимка тем же таймингом.
  const departingDots = snapshot.querySelector(".hxr-pagination");
  if (departingDots) {
    animations.push(departingDots.animate([
      { transform: "translate3d(0,0,0)" },
      { transform: "translate3d(100vw,0,0)" },
    ], options));
    animations.push(departingDots.animate([
      { opacity: 1 },
      { opacity: 0 },
    ], { duration: 420, easing: EASE, fill: "both" }));
  }
  const departingLip = snapshot.querySelector(".hxr-pocket-lip");
  if (departingLip) {
    animations.push(departingLip.animate([
      { transform: "translate3d(0,0,0)" },
      { transform: "translate3d(100vw,0,0)" },
    ], options));
    animations.push(departingLip.animate([
      { opacity: 1 },
      { opacity: 0 },
    ], { duration: 300, easing: EASE, fill: "both" }));
  }
  const destinationSection = destination.closest(".hxr-accounts");
  if (!to.angle) animations.push(destinationSection.animate([
    { transform: "translate3d(-100vw,0,0)" },
    { transform: "translate3d(0,0,0)" },
  ], options));

  // Лип одновременно с секцией появляется на месте (секция не уезжает при to.angle),
  // поэтому гасим его до прилёта карточки, иначе оно перекрывает кнопки действий.
  const arrivingLip = destinationSection.querySelector(".hxr-pocket-lip");
  if (arrivingLip) {
    animations.push(arrivingLip.animate([
      { opacity: 0 },
      { opacity: 0, offset: 0.45 },
      { opacity: 1, offset: 0.88 },
      { opacity: 1 },
    ], { duration: options.duration, easing: EASE, fill: "both" }));
  }

  const arrivingBalance = to.angle ? destination.querySelector(".hxr-feature-balance-inner") : null;
  if (arrivingBalance) {
    animations.push(arrivingBalance.animate([
      { opacity: 0, transform: "translate3d(0, 18px, 0) scale(0.96)" },
      { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
    ], { delay: 540, duration: 540, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "both" }));
  }
  const arrivingDots = destinationSection.querySelector(".hxr-pagination");
  if (arrivingDots) {
    if (!to.angle) animations.push(arrivingDots.animate([
      { transform: "translate3d(100vw,0,0)" },
      { transform: "translate3d(0,0,0)" },
    ], options));
    animations.push(arrivingDots.animate([
      { opacity: 0 },
      { opacity: 1 },
    ], { delay: 180, duration: 460, easing: EASE, fill: "both" }));
  }
  positions.forEach(([element, top]) => animations.push(element.animate([
    { transform: `translateY(${top - element.getBoundingClientRect().top}px)` },
    { transform: "translateY(0)" },
  ], options)));
  try { await Promise.all(animations.map(animation => animation.finished.catch(() => {}))); }
  finally {
    destination.classList.remove("is-card-away");
    home.classList.remove("is-view-moving");
    home.inert = false;
    layer.remove();
    departure.remove();
    animations.forEach(animation => animation.cancel());
  }
}

export { animateAccountView };
