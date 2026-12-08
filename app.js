function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function timecode(duration) {
  const seconds = Math.round(duration);
  return [Math.floor(seconds / 60), seconds % 60].map(part => String(part).padStart(2, "0")).join(":");
}

function conditionThumbnail(reference, title) {
  const link = element("a", "condition-thumbnail");
  link.href = reference.preview || reference.url;
  link.target = "_blank";
  link.rel = "noopener";
  link.dataset.label = reference.label;
  link.dataset.fallback = reference.url;
  link.setAttribute("aria-label", `Enlarge ${reference.label} for ${title}`);
  const image = element("img");
  image.loading = "lazy";
  image.src = reference.url;
  image.alt = "";
  link.append(image, element("span", "", reference.label));
  return link;
}

function conditionStrip(inputs, title, group) {
  const block = element("details", "condition-strip");
  block.append(element("summary", "condition-heading", "Input conditions"));
  const images = inputs?.images?.length ? inputs.images : inputs?.outputPreview ? [inputs.outputPreview] : [];
  if (!inputs?.images?.length) {
    block.append(element("p", "condition-note", "Original input image unavailable."));
  }
  if (images.length) {
    const refs = element("div", "condition-images");
    const pair = images.filter(({ label }) => label === "Initial frame" || label === "Holistic reference");
    if (pair.length === 2 && pair[0].label !== pair[1].label) {
      const bundle = element("figure", "condition-image-pair");
      const members = element("div", "condition-pair-members");
      pair.forEach(reference => members.append(conditionThumbnail(reference, title)));
      bundle.append(members, element("figcaption", "", "Initial frame/Holistic reference"));
      refs.append(bundle);
    }
    for (const reference of images) {
      if (pair.length === 2 && pair[0].label !== pair[1].label && pair.includes(reference)) continue;
      refs.append(conditionThumbnail(reference, title));
    }
    block.append(refs);
  }
  if (inputs?.audio) {
    const label = inputs.audioLabel || (group.includes("dialogue") ? "Mixed driving audio" : "Driving audio");
    const input = element("div", "audio-input");
    const audio = element("audio");
    audio.controls = true;
    audio.preload = "none";
    audio.src = inputs.audio;
    audio.setAttribute("aria-label", `${label} for ${title}`);
    input.append(element("span", "", label), audio);
    block.append(input);
  }
  if (inputs?.actionPlan?.length) {
    const plan = element("details", "action-prompts");
    plan.append(element("summary", "", "Action prompts by segment"));
    const list = element("div", "action-prompt-list");
    for (const { time, caption } of inputs.actionPlan) {
      const entry = element("div", "action-prompt");
      entry.append(element("strong", "", time), element("p", "", caption));
      list.append(entry);
    }
    plan.append(list);
    block.append(plan);
  }
  return block;
}

for (const slot of document.querySelectorAll("[data-inputs]")) {
  const inputs = window.BEYONDFATE_FEATURED_INPUTS?.[slot.dataset.inputs];
  const card = slot.closest("article");
  slot.replaceWith(conditionStrip(inputs, card.querySelector("h3").textContent, card.closest("[data-gallery]").dataset.gallery));
}

for (const [group, demos] of Object.entries(window.BEYONDFATE_DEMOS || {})) {
  const grid = document.querySelector(`[data-gallery="${group}"]`);
  if (!grid) continue;
  const featured = [...grid.querySelectorAll(".card")];
  const prependCount = Number(grid.dataset.prependDemos || 0);
  for (const [index, demo] of demos.entries()) {
    const prepend = index < prependCount;
    const title = `Case ${index + 1 + (prepend ? 0 : featured.length)}`;
    const card = element("article", group === "long-talk" ? "card long-card" : "card");
    const video = element("video");
    if (demo.width > 0 && demo.height > 0) {
      video.width = demo.width;
      video.height = demo.height;
    }
    video.controls = true;
    video.playsInline = true;
    video.preload = "none";
    video.poster = demo.poster;
    video.setAttribute("aria-label", title);
    const source = element("source");
    source.src = demo.video;
    source.type = "video/mp4";
    const fallback = element("a", "", "Download video");
    fallback.href = source.src;
    video.append(source, fallback);
    card.append(video);

    const body = element("div", "card-body");
    const heading = element("div", "card-heading");
    heading.append(element("h3", "", title), element("span", "chip", timecode(demo.duration)));
    body.append(heading, conditionStrip(demo, title, group));
    card.append(body);
    grid.insertBefore(card, prepend ? featured[0] || null : null);
  }
}

for (const grid of document.querySelectorAll("[data-gallery]")) {
  const cards = [...grid.querySelectorAll(".card")];
  for (const card of cards) {
    const video = card.querySelector("video");
    const ratio = video.width > 0 && video.height > 0 ? video.width / video.height : 16 / 9;
    video.style.setProperty("--video-aspect", ratio);
    card.dataset.orientation = ratio < 1 ? "portrait" : "landscape";
    const frame = element("div", "embed-frame");
    const play = element("button", "embed-play");
    play.type = "button";
    play.setAttribute("aria-label", `Play ${video.getAttribute("aria-label")}`);
    video.before(frame);
    frame.append(video, play);
    video.controls = false;
    function showControls() {
      video.controls = true;
      if (document.activeElement === play) video.focus({ preventScroll: true });
      play.hidden = true;
    }
    play.addEventListener("click", () => {
      showControls();
      video.play().catch(() => {});
    });
    video.addEventListener("play", showControls, { once: true });
  }
  grid.classList.add("embedded-gallery");
  const preserveOrder = grid.hasAttribute("data-prepend-demos");
  const portraits = cards.filter(card => card.dataset.orientation === "portrait");
  const landscapes = cards.filter(card => card.dataset.orientation === "landscape");
  const ordered = preserveOrder ? cards : [];
  // Interleave the shapes while preserving the order within each orientation.
  let next = cards[0]?.dataset.orientation;
  while (!preserveOrder && (portraits.length || landscapes.length)) {
    if (next === "portrait") ordered.push(portraits.shift() || landscapes.shift());
    else ordered.push(landscapes.shift() || portraits.shift());
    next = next === "portrait" ? "landscape" : "portrait";
  }
  let portraitOnLeft = true;
  for (let i = 0; i < ordered.length; i += 2) {
    const pair = ordered.slice(i, i + 2);
    const row = element("div", pair.length === 1 ? "gallery-pair gallery-single" : "gallery-pair");
    if (!preserveOrder && pair.length === 2 && pair[0].dataset.orientation !== pair[1].dataset.orientation) {
      if ((pair[0].dataset.orientation === "portrait") !== portraitOnLeft) pair.reverse();
      portraitOnLeft = !portraitOnLeft;
    }
    if (pair.length === 2) {
      // Widths proportional to the native ratios put both video frames at the same height.
      for (const card of pair) card.style.setProperty(
        "--pair-weight", card.querySelector("video").style.getPropertyValue("--video-aspect"),
      );
    }
    row.append(...pair);
    grid.append(row);
  }
}

for (const count of document.querySelectorAll("[data-count-galleries]")) {
  const total = count.dataset.countGalleries.split(/\s+/).reduce((sum, name) =>
    sum + document.querySelectorAll(`[data-gallery="${name}"] .card`).length, 0);
  count.textContent = `${total} showcased videos`;
}
document.querySelector(".code-button")?.addEventListener("click", event => event.currentTarget.focus());

const preview = document.querySelector("#input-preview");
let previewSource;
document.addEventListener("click", event => {
  const link = event.target.closest(".condition-thumbnail");
  if (!link || !preview?.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  try {
    if (!preview.open) preview.showModal();
  } catch {
    // Keep the normal link behavior if the browser cannot open a modal here.
    return;
  }
  event.preventDefault();
  previewSource = link;
  const image = preview.querySelector("img");
  const status = preview.querySelector(".preview-status");
  const original = preview.querySelector(".preview-original");
  const fallback = new URL(link.dataset.fallback, document.baseURI).href;
  status.hidden = true;
  image.hidden = false;
  image.alt = link.dataset.label;
  preview.querySelector("figcaption").textContent = link.dataset.label;
  original.href = link.href;
  image.onerror = () => {
    if (image.src !== fallback) {
      image.src = fallback;
      original.href = fallback;
      status.textContent = "Full-size image unavailable. Showing the available preview.";
    } else {
      image.hidden = true;
      status.textContent = "This image could not be loaded.";
    }
    status.hidden = false;
  };
  image.src = link.href;
});
preview?.addEventListener("click", event => {
  if (event.target === preview || event.target.closest(".preview-close")) preview.close();
});
preview?.addEventListener("close", () => {
  if (preview.open) return;
  const image = preview.querySelector("img");
  image.onerror = null;
  image.removeAttribute("src");
  previewSource?.focus();
});

const featured = document.querySelector("#featured-video");
const seek = document.querySelector(".seek");

if (featured && seek) {
  seek.hidden = false;
  let requested = null;
  function jump() {
    if (requested === null || featured.readyState < 1) return;
    featured.currentTime = Math.min(requested, featured.duration);
    requested = null;
  }
  featured.addEventListener("loadedmetadata", jump);
  seek.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-time]");
    if (!button) return;
    requested = Number(button.dataset.time);
    jump();
    featured.play().catch(() => {});
  });
}

const players = [...document.querySelectorAll("video, audio")];
const coverVideo = document.querySelector("#cover-video");
const coverSound = document.querySelector(".hero-sound");

function pauseOtherPlayers(active) {
  for (const other of players) {
    if (other === active) continue;
    if (other === coverVideo) other.muted = true;
    else if (!other.paused) other.pause();
  }
}

if (coverVideo && coverSound) {
  function updateCoverSound() {
    coverSound.textContent = coverVideo.muted ? "Sound on" : "Mute";
    coverSound.setAttribute("aria-pressed", String(!coverVideo.muted));
  }
  coverSound.addEventListener("click", () => {
    if (coverVideo.muted) {
      pauseOtherPlayers(coverVideo);
      coverVideo.muted = false;
      coverVideo.play().catch(() => {
        coverVideo.muted = true;
      });
    } else {
      coverVideo.muted = true;
    }
    updateCoverSound();
  });
  coverVideo.addEventListener("volumechange", updateCoverSound);
  updateCoverSound();
}

for (const player of players) {
  player.addEventListener("play", () => {
    if (player === coverVideo && coverVideo.muted) return;
    pauseOtherPlayers(player);
  });
}
