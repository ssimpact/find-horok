(() => {
  "use strict";

  const stages = window.ATLAS_STAGES;
  const posesFor = scene => window.PLACE_POSES[scene.placeId];
  const props = window.DODAM_PROPS;
  const width = 1536;
  const height = 1024;
  const byId = id => document.getElementById(id);
  const app = byId("app");
  const gallery = byId("gallery");
  const play = byId("play");
  const viewport = byId("sceneViewport");
  const canvas = byId("sceneCanvas");
  const landscape = byId("sceneImage");
  const poseLayer = byId("poseLayer");
  const propLayer = byId("propLayer");
  const checklist = byId("poseChecklist");
  const densitySelect = byId("densitySelect");
  const markers = byId("markers");
  const dialog = byId("overlay");
  const key = "hidden-korea.dodam.v4";
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const action = (id, label, primary = false) => `<button type="button" data-action="${id}" class="modal-action${primary ? " primary" : ""}">${escapeHTML(label)}</button>`;
  const stageById = id => stages.find(item => item.id === id);
  const cities = [...new Set(stages.map(item => item.city))].sort((a,b) => a.localeCompare(b, "ko"));
  const journeys = [
    { id: "firstSeoul", places: ["palace", "gwangjang", "seongsu", "jamsil"], pose: 0 },
    { id: "neighbourhoods", places: ["gangnam", "mangwon", "hapjeong"], pose: 2 },
    { id: "music", places: ["sm", "yg", "hybe"], pose: 3 },
    { id: "heritage", places: ["suwon", "cheomseongdae", "jeonju", "hahoe"], pose: 3 },
    { id: "coast", places: ["gamcheon", "jagalchi", "seongsan"], pose: 1 },
    { id: "nature", places: ["gyeongpo", "juknokwon", "suncheon"], pose: 4 },
  ];
  const places = new Map();
  for (const scene of stages) {
    if (!places.has(scene.placeId)) places.set(scene.placeId, []);
    places.get(scene.placeId).push(scene);
  }
  const orderedScenes = journeys.flatMap(journey => journey.places.flatMap(id => places.get(id)));
  const journeyFor = scene => journeys.find(group => group.places.includes(scene.placeId));
  const companion = scene => {
    const pair = places.get(scene.placeId);
    return pair[(pair.indexOf(scene) + 1) % pair.length];
  };

  function readStorage(name) {
    try { return JSON.parse(localStorage.getItem(name)); }
    catch { return null; }
  }
  const translations = window.ATLAS_I18N;
  const searchField = byId("sceneSearch");
  const normalizeText = value => value.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC")
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const sceneKeywords = new Map(stages.map(scene => {
    const chapter = journeyFor(scene);
    const names = [scene.city, scene.place, scene.name, ...Object.values(window.HOROK_FIELD_NOTES[scene.id].text).map(pair => pair[0])];
    for (const copy of Object.values(translations.ui)) names.push(copy[chapter.id]);
    for (const translation of Object.values(translations.content)) {
      names.push(translation.cities[scene.city], translation.places[scene.placeId], translation.scenes[scene.id][0]);
    }
    return [scene.id, names.map(name => normalizeText(name).replaceAll(" ", "")).join(" ")];
  }));
  const localeKey = "hidden-korea.locale.v1";
  const entry = new URLSearchParams(location.search);
  function supportedLocale(tag) {
    if (!tag || typeof tag !== "string") return;
    try {
      const preference = new Intl.Locale(tag);
      let code = preference.language;
      if (code === "zh") code += "-" + preference.maximize().script;
      if (code === "pt") code = "pt-BR";
      if (Object.hasOwn(translations.locales, code)) return code;
    } catch { /* Ignore a malformed language tag in a shared link. */ }
  }
  function defaultLocale() {
    // Players from the Korean-default edition may have a journal but no language setting.
    if (readStorage(key) || readStorage("hidden-korea.dodam.v3")) return "ko";
    for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language]) {
      const code = supportedLocale(tag);
      if (code) return code;
    }
    return "en";
  }
  function rememberLocale(code) {
    try { localStorage.setItem(localeKey, JSON.stringify(code)); } catch {}
  }
  // Keep the player's preference when opening a link in a different language.
  const savedLocale = supportedLocale(readStorage(localeKey));
  const preferredLocale = savedLocale || defaultLocale();
  if (!savedLocale) rememberLocale(preferredLocale);
  let locale = supportedLocale(entry.get("lang")) || preferredLocale;
  function t(key, vars = {}) {
    return translations.ui[locale][key].replace(/\{(\w+)\}/g, (_, name) => vars[name]);
  }
  const sceneText = scene => translations.content[locale].scenes[scene.id];
  const cityName = city => locale === "ko" ? city : translations.content[locale].cities[city];
  const placeName = scene => locale === "ko" ? scene.place : translations.content[locale].places[scene.placeId];
  const poseLabels = scene => translations.poseLabels[locale][scene.placeId];
  const poseTitle = scene => t("placePoses", { place: placeName(scene) });
  const sceneName = scene => locale === "ko" ? scene.name : sceneText(scene)[0];
  const sceneAlt = scene => locale === "ko" ? scene.alt : sceneText(scene)[1];
  const sceneLetter = scene => locale === "ko" ? scene.letter : sceneText(scene)[2];
  const spotHint = (scene, spot) => locale === "ko" ? spot.hint : sceneText(scene)[3 + scene.spots.indexOf(spot)];
  const fieldT = name => window.HOROK_FIELD_UI[locale][name];
  const fieldDetail = scene => window.HOROK_FIELD_NOTES[scene.id].text[locale];
  const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

  const staticTexts = {
    ".skip": "skip", ".brand b": "title", ".nav-item.active span": "explore", "#albumButton span:first-of-type": "journal",
    "#helpButton span": "help", "#poseCue": "intro1", "#quickLabel": "quick",
    "#noResultsText": "noMatches", "#resetSearch": "resetSearch", "#locationsTitle": "places",
    "#playBack span": "places", "#sceneSwap span": "swap", ".density-control span": "density",
    "#densitySelect option[value=normal]": "normal", "#densitySelect option[value=busy]": "busy", ".guide-copy small": "foundPoses",
  };
  const staticLabels = {
    "#sceneSearch": "searchScenes", "#clearSearch": "clearSearch", ".brand": "title", ".masthead nav": "nav", "#albumButton": "journal", "#galleryGuide": "guide",
    "#helpButton": "help", "#coverGuide": "guide", ".feature-pager": "browsePlates", "#prevFeature": "previousPlate", "#swapFeature": "nextPlate",
    "#regionSelect": "filter", "#themeSelect": "themeFilter", "#play": "title",
    "#playBack": "places", "#densitySelect": "density", "#arena": "arena", "#guideButton": "guide",
    "#poseChecklist": "checklist", ".zoom-tools": "zoom", "[data-zoom=out]": "zoomOut",
    "[data-zoom=in]": "zoomIn", "[data-zoom=fit]": "fit", "#zoomValue": "zoomValue", "#modalClose": "close",
    "#clueNote": "hint", "#closeClue": "close",
  };
  function applyStaticText() {
    searchField.placeholder = t("searchScenes");
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    byId("galleryLocaleName").textContent = translations.locales[locale];
    window.HorokFeedback?.setLanguage(locale);
    for (const [selector, key] of Object.entries(staticTexts)) document.querySelector(selector).textContent = t(key);
    for (const [selector, key] of Object.entries(staticLabels)) document.querySelector(selector).setAttribute("aria-label", t(key));
    document.querySelector('meta[name="description"]').content = t("intro1") + " " + t("intro2");
    document.querySelector("[data-zoom=fit]").title = t("fit");
    byId("prevFeature").title = t("previousPlate");
    byId("swapFeature").title = t("nextPlate");
    for (const select of document.querySelectorAll("#galleryLanguage, #playLanguage")) {
      select.value = locale;
      select.setAttribute("aria-label", t("language"));
      select.title = t("language");
    }
    setFocusMode(focusMode);
    updateSound();
  }
  function setupLanguages() {
    for (const select of document.querySelectorAll("#galleryLanguage, #playLanguage")) {
      select.replaceChildren(...Object.entries(translations.locales).map(([code, name]) => {
        const option = new Option(name, code);
        option.lang = code;
        option.dir = code === "ar" ? "rtl" : "ltr";
        return option;
      }));
      select.addEventListener("change", () => {
        locale = select.value;
        rememberLocale(locale);
        const url = new URL(location.href);
        if (url.searchParams.has("lang")) {
          url.searchParams.set("lang", locale);
          history.replaceState(history.state, "", url);
        }
        applyStaticText();
        if (stage) {
          updateSceneText(stage);
          refreshProgress();
          if (shownHint) updateClueNote();
          if (activeMessage) byId("playMessage").textContent = activeMessage();
        } else {
          document.title = galleryTitle();
          drawGallery();
        }
        if (dialog.open && redrawDialog) {
          const scroll = dialog.scrollTop;
          redrawDialog();
          dialog.scrollTop = scroll;
        }
      });
    }
    applyStaticText();
  }
  const galleryTitle = () => `${t("brand")} · ${t("title")}`;
  const previous = readStorage(key);
  const previousEdition = readStorage("hidden-korea.dodam.v3");
  const validStamps = data => Array.isArray(data?.stamps) ? data.stamps.filter(stageById) : [];
  const stamps = new Set([...validStamps(previousEdition), ...validStamps(previous)]);
  const fieldNotes = new Set();
  function mergeFieldNotes(saved) {
    if (Array.isArray(saved)) for (const id of saved) if (stageById(id)) fieldNotes.add(id);
  }
  mergeFieldNotes(previous?.fieldNotes);
  const hasFieldNote = scene => fieldNotes.has(scene.id);
  const rounds = {};
  const viewedAt = {};
  function mergeVisits(saved) {
    for (const [id, time] of Object.entries(saved || {})) {
      if (Number.isFinite(time) && time > (viewedAt[id] || 0) && stageById(id)) viewedAt[id] = time;
    }
  }
  function mergeRounds(saved) {
    for (const item of stages) {
      const other = saved?.[item.id];
      if (!Number.isSafeInteger(other?.turn) || other.turn < 0 || !Array.isArray(other.found)) continue;
      const local = rounds[item.id];
      if (local && local.turn > other.turn) continue;
      const ids = new Set(other.found);
      if (local?.turn === other.turn) local.found.forEach(id => ids.add(id));
      rounds[item.id] = { turn: other.turn, found: posesFor(item).filter(p => ids.has(p.id)).map(p => p.id) };
    }
  }
  mergeRounds(previous?.rounds);
  for (const id of [...stamps, ...Object.keys(rounds)]) viewedAt[id] = 1;
  mergeVisits(previous?.viewedAt);
  const foundCount = id => rounds[id]?.found.length || 0;
  const solved = id => foundCount(id) === posesFor(stageById(id)).length;
  const densityValue = value => ["normal", "busy"].includes(value) ? value : null;
  let densityPreference = densityValue(previous?.density);
  const densityFor = item => densityPreference || (item.difficulty === "중상" ? "busy" : "normal");
  let lastStage = stageById(previous?.lastStage || previousEdition?.lastStage)?.id || stages[0].id;
  let sound = (previous || previousEdition || readStorage("hidden-korea.journey.v2") || readStorage("gyeongbokgung.postcard.v1"))?.sound === true;
  function save() {
    try {
      const stored = readStorage(key);
      validStamps(stored).forEach(id => stamps.add(id));
      mergeFieldNotes(stored?.fieldNotes);
      mergeRounds(stored?.rounds);
      mergeVisits(stored?.viewedAt);
      for (const item of stages) if (solved(item.id)) stamps.add(item.id);
      localStorage.setItem(key, JSON.stringify({ stamps: [...stamps], fieldNotes: [...fieldNotes], rounds, viewedAt, lastStage, sound, density: densityPreference }));
    } catch { /* The current hunt can continue when storage is unavailable. */ }
  }
  const v1Ids = ["musician", "parasol", "cat", "drum", "kite"];
  function previousAlbum() {
    const legacy = readStorage("hidden-korea.journey.v2");
    const count = (value, allowed) => Array.isArray(value) ? allowed.filter(id => value.includes(id)).length : 0;
    let items = 0, postcards = 0;
    if (legacy) {
      const oldStages = {
        palace: ["musician", "fan-shopper", "shutter", "plum-skirt", "stone-beast"],
        jeonju: ["crane-fan", "basket-pack", "bamboo-fan", "fruit-basket", "wooden-top"],
        gamcheon: ["gamcheon-photographer", "gamcheon-cloth", "gamcheon-reader", "gamcheon-cat", "gamcheon-musician"],
      };
      for (const [name, ids] of Object.entries(oldStages)) {
        const n = count(legacy.found?.[name], ids);
        items += n;
        if (n === ids.length || (name === "palace" && legacy.legacyPalacePostcard === true)) postcards++;
      }
      items += count(legacy.archived, v1Ids);
    } else {
      items = count(readStorage("gyeongbokgung.postcard.v1")?.found, v1Ids);
      postcards = Number(items === v1Ids.length);
    }
    return items || postcards ? `<p class="old-record">${escapeHTML(t("legacy", { n: items, p: postcards }))}</p>` : "";
  }

  let featuredScene = !location.hash || location.hash === "#map" ? stageById(entry.get("scene")) : null;
  const coverCity = featuredScene?.city || "서울";
  let city = "전체";
  let theme = "";
  let displayedFeature = null;
  let pendingFeature = null;
  const printPlaces = new Set(["palace", "gwangjang", "seongsu", "gamcheon", "seongsan"]);
  function artworkUrl(scene, preview = false) {
    const path = preview ? `assets/card-${scene.id}.webp` : scene.image;
    return printPlaces.has(scene.placeId) ? path + "?edition=2" : path;
  }
  let galleryOrigin = null;
  let stage = null, selected = null, shownHint = null, focusMode = false;
  let targets = [];
  let hintTimer, missTimer, messageTimer, activeMessage;
  let cover = 1, fit = 1, scale = 1, offset = { x: 0, y: 0 };
  let viewWidth = 0, viewHeight = 0, cursor = null;
  let dragged = false;
  const pointers = new Map();
  let audioContext;
  const sounding = new Set();

  function leastRecent(choices) {
    const oldest = Math.min(...choices.map(s => viewedAt[s.id] || 0));
    return choices.find(s => (viewedAt[s.id] || 0) === oldest);
  }
  function unfinishedScene(choices = stages) {
    return choices.filter(s => foundCount(s.id) && !solved(s.id))
      .sort((a,b) => (viewedAt[b.id] || 0) - (viewedAt[a.id] || 0))[0];
  }
  function coverScenes() {
    const chapter = journeys.find(item => item.id === theme);
    const region = city === "전체" && !chapter ? coverCity : city;
    return orderedScenes.filter(scene => (region === "전체" || scene.city === region)
      && (!chapter || chapter.places.includes(scene.placeId)));
  }
  function refreshFeatured() {
    const choices = coverScenes();
    if (!choices.length) return;
    const newPrints = choices.filter(s => printPlaces.has(s.placeId) && !viewedAt[s.id]);
    featuredScene = unfinishedScene(choices) || leastRecent(newPrints.length ? newPrints : choices);
  }
  function catalogHash() {
    const options = new URLSearchParams();
    if (theme) options.set("theme", theme);
    if (city !== "전체") options.set("city", city);
    return options.size ? "#locations?" + options : "#locations";
  }
  function drawResults() {
    const query = normalizeText(searchField.value);
    const words = query ? query.split(" ") : [];
    let placeCount = 0, sceneCount = 0;
    const chapters = [];
    for (const journey of journeys) {
      if (theme && journey.id !== theme) continue;
      const chapterName = t(journey.id);
      const groups = journey.places.map(id => places.get(id).filter(scene =>
        (city === "전체" || scene.city === city) &&
        words.every(word => sceneKeywords.get(scene.id).includes(word))))
        .filter(group => group.length);
      if (!groups.length) continue;
      placeCount += groups.length;
      const shown = groups.flat();
      sceneCount += shown.length;
      const collected = shown.filter(scene => stamps.has(scene.id)).length;
      const progress = collected ? `<small>${escapeHTML(t("stamps", { n: collected, max: shown.length }))}</small>` : "";
      const illustration = posesFor(places.get(journey.places[0])[0])[journey.pose];
      const lead = !words.length && groups.length === journey.places.length
        ? `<p>${escapeHTML(t(journey.id + "Lead"))}</p>` : "";
      chapters.push(`<section class="travel-chapter" id="trip-${journey.id}" aria-labelledby="heading-${journey.id}">
        <header class="chapter-heading">
          <img src="${illustration.image}" alt="" loading="lazy" width="56" height="56">
          <div><h3 id="heading-${journey.id}">${escapeHTML(chapterName)}${progress}</h3>${lead}</div>
        </header>
        <div class="stage-grid" data-places="${groups.length}">${groups.map(placeSpread).join("")}</div>
      </section>`);
    }
    byId("visibleCount").textContent = t("counts", { p: placeCount, s: sceneCount });
    byId("clearSearch").hidden = !searchField.value;
    byId("noResults").hidden = placeCount > 0;
    byId("stageCards").hidden = !placeCount;
    byId("stageCards").innerHTML = chapters.join("");
    byId("stageCards").querySelectorAll(".card-art img").forEach(updatePreview);
  }
  function placeSpread(group) {
    const first = group[0];
    const primary = unfinishedScene(group) || leastRecent(group);
    const place = escapeHTML(placeName(first)), region = escapeHTML(cityName(first.city));
    const density = densityFor(first);
    const sameLevel = group.every(scene => densityFor(scene) === density);
    const sharedLevel = sameLevel ? escapeHTML(t("difficulty", { level: t(density) })) : "";
    const meta = [city === "전체" ? region : "", sharedLevel].filter(Boolean).join(" · ");
    const scenes = group.map(scene => {
      const name = escapeHTML(sceneName(scene));
      const level = escapeHTML(t("difficulty", { level: t(densityFor(scene)) }));
      const count = foundCount(scene.id);
      const inProgress = count > 0 && !solved(scene.id);
      const status = inProgress ? t("progress", { n: count }) : stamps.has(scene.id) ? t("foundState") : "";
      const mark = status ? `<span class="stamp-mark">${icon(inProgress ? "circle" : "check")}${escapeHTML(status)}</span>` : "";
      const recorded = hasFieldNote(scene);
      const subject = escapeHTML(fieldDetail(scene)[0]);
      const subjectHint = `${escapeHTML(fieldT(recorded ? "notes" : "lookFor"))} · ${subject}`;
      const primaryScene = scene === primary;
      const frame = scene.previewFrame;
      return `<a class="plate-scene ${primaryScene ? "stage-card" : "scene-choice"}" href="#play/${scene.id}" data-stage="${scene.id}" ${primaryScene ? `data-place="${scene.placeId}"` : ""}
        aria-label="${place}, ${region} · ${name} · ${level}${status ? " · " + escapeHTML(status) : ""} · ${subjectHint}">
        <span class="card-art" style="--preview-tint:${scene.previewTint};--frame-origin:${frame.x}% ${frame.y}%;--frame-scale:${frame.scale}"><img src="${artworkUrl(scene, true)}" alt="" width="640" height="427" loading="lazy" draggable="false">${mark}</span>
        <span class="scene-caption">${name}</span>
        <span class="scene-subject" title="${subjectHint}">${icon(recorded ? "book" : "search")}<span>${subject}</span></span>
        ${sameLevel ? "" : `<small class="scene-level">${level}</small>`}
      </a>`;
    }).join("");
    return `<article class="place-card" aria-labelledby="place-${first.placeId}">
      <header class="card-labels"><h4 id="place-${first.placeId}">${place}</h4>${meta ? `<small class="card-meta">${meta}</small>` : ""}</header>
      <div class="scene-pair">${scenes}</div>
    </article>`;
  }

  function updatePreview(image) {
    if (image instanceof HTMLImageElement) image.classList.toggle("is-ready", image.complete && image.naturalWidth > 0);
  }
  byId("stageCards").addEventListener("load", event => updatePreview(event.target), true);
  byId("stageCards").addEventListener("error", event => updatePreview(event.target), true);

  function drawGallery() {
    const region = byId("regionSelect"), topic = byId("themeSelect");
    region.replaceChildren(new Option(t("allRegions"), "전체"),
      ...["서울", ...cities.filter(c => c !== "서울")].map(c => new Option(cityName(c), c)));
    topic.replaceChildren(new Option(t("allThemes"), ""),
      ...journeys.map(group => new Option(t(group.id), group.id)));
    region.value = city;
    topic.value = theme;
    byId("selectedRegion").textContent = region.selectedOptions[0].text;
    byId("selectedTheme").textContent = topic.selectedOptions[0].text;
    region.closest("label").classList.toggle("is-active", city !== "전체");
    topic.closest("label").classList.toggle("is-active", Boolean(theme));
    for (const link of gallery.querySelectorAll(".skip, .nav-item.active")) link.href = catalogHash();
    const stampCount = t("stamps", { n: stamps.size, max: stages.length });
    const albumButton = byId("albumButton");
    byId("albumCount").hidden = !stamps.size;
    byId("albumCount").textContent = `${stamps.size}/${stages.length}`;
    const journalLabel = `${t("journal")} · ${stampCount} · ${fieldT("notes")} ${new Intl.NumberFormat(locale).format(fieldNotes.size)}`;
    albumButton.setAttribute("aria-label", journalLabel);
    albumButton.title = journalLabel;
    displayCover();
    drawResults();
  }

  function captionCover(scene) {
    const href = "#play/" + scene.id;
    byId("quickStart").href = href;
    byId("coverArt").href = href;
    const art = byId("heroLandscape");
    art.alt = sceneAlt(scene);
    art.style.objectPosition = `${clamp(scene.previewFrame.x,26,74)}% ${scene.id === "palace" ? 0 : scene.previewFrame.y}%`;
    byId("featurePlace").textContent = `${cityName(scene.city)} · ${placeName(scene)}`;
    byId("atlasTitle").textContent = sceneName(scene);
    const sheets = coverScenes();
    const format = new Intl.NumberFormat(locale);
    byId("featureRegion").textContent = theme && city === "전체" ? t(theme) : cityName(scene.city);
    byId("featurePosition").textContent = format.format(sheets.indexOf(scene) + 1) + " / " + format.format(sheets.length);
    const resume = unfinishedScene();
    byId("resumeGame").hidden = !resume || resume === scene;
    if (resume && resume !== scene) {
      byId("resumeLabel").textContent = t("resume", { place: placeName(resume), n: foundCount(resume.id) });
      byId("resumeScene").textContent = sceneName(resume);
    }
    byId("quickLabel").textContent = foundCount(scene.id) && !solved(scene.id)
      ? t("continuePlay") + " · " + format.format(foundCount(scene.id)) + "/" + format.format(5)
      : t("quick");
    byId("coverDetail").innerHTML = fieldThumbnail(scene);
    byId("featureField").setAttribute("aria-label", t("detailLabel") + " · " + fieldDetail(scene)[0]);
    byId("coverDetailLabel").textContent = fieldT(hasFieldNote(scene) ? "notes" : "lookFor");
    byId("coverSubject").textContent = fieldDetail(scene)[0];
    const poses = posesFor(scene), labels = poseLabels(scene);
    byId("poseCaption").textContent = t("poses");
    byId("galleryGuide").querySelectorAll("img").forEach((image, index) => {
      image.src = poses[index].image;
      image.alt = labels[index];
    });
  }

  async function displayCover() {
    const scene = featuredScene;
    const current = byId("heroLandscape");
    if (!displayedFeature) {
      current.src = artworkUrl(scene);
      displayedFeature = scene;
    }
    if (displayedFeature === scene) {
      captionCover(scene);
      pendingFeature = null;
      return;
    }
    if (pendingFeature === scene) return;
    pendingFeature = scene;
    const next = new Image();
    next.src = artworkUrl(scene);
    try {
      await next.decode();
    } catch {
      next.src = artworkUrl(scene, true);
      try { await next.decode(); }
      catch {
        if (pendingFeature === scene) pendingFeature = null;
        return;
      }
    }
    if (pendingFeature !== scene || featuredScene !== scene) return;
    pendingFeature = null;
    displayedFeature = scene;
    current.src = next.src;
    captionCover(scene);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.getAnimations().forEach(animation => animation.cancel());
      current.animate([{ opacity: 0.7 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
    }
  }

  function turnCover(step) {
    const sheets = coverScenes();
    featuredScene = sheets[(sheets.indexOf(featuredScene) + step + sheets.length) % sheets.length];
    displayCover();
  }
  searchField.addEventListener("input", drawResults);
  byId("clearSearch").addEventListener("click", () => {
    searchField.value = "";
    drawResults();
    searchField.focus();
  });
  byId("resetSearch").addEventListener("click", () => {
    searchField.value = "";
    city = "전체";
    theme = "";
    history.replaceState(null, "", "#locations");
    refreshFeatured();
    drawGallery();
    searchField.focus();
  });
  byId("filters").addEventListener("change", e => {
    city = byId("regionSelect").value;
    theme = byId("themeSelect").value;
    if (!coverScenes().length) {
      if (e.target.id === "regionSelect") theme = "";
      else city = "전체";
    }
    refreshFeatured();
    history.replaceState(null, "", catalogHash());
    drawGallery();
    if (byId("locations").getBoundingClientRect().top < 0) byId("locations").scrollIntoView();
  });
  for (const link of gallery.querySelectorAll(".skip, .nav-item.active")) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || location.hash !== link.hash) return;
      event.preventDefault();
      focusCatalog();
    });
  }
  byId("stageCards").addEventListener("click", e => {
    const button = e.target.closest("[data-stage]");
    if (!button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    visit(button.dataset.stage, button);
  });
  function nextUnvisited(from) {
    if (!stamps.has(companion(from).id)) return companion(from);
    const remaining = orderedScenes.filter(s => !stamps.has(s.id));
    if (!remaining.length) return null;
    const trip = journeyFor(from);
    return remaining.find(scene => trip.places.includes(scene.placeId)) || remaining[0];
  }
  function openCover(e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    window.HorokFeedback?.trackMenu("quick_start");
    visit(displayedFeature.id, byId("quickStart"));
  }
  const coverArt = byId("coverArt");
  // Reserve space for the actual translation, including the full row of five poses.
  const coverParts = [...gallery.querySelectorAll(".masthead, .feature-slip, #galleryGuide")];
  const coverSize = new ResizeObserver(() => {
    if (gallery.hidden) return;
    const height = coverParts.reduce((sum, part) => sum + part.offsetHeight, 0);
    coverArt.parentElement.style.setProperty("--cover-copy", height + "px");
  });
  coverParts.forEach(part => coverSize.observe(part));
  let swipeStart = null, swiped = false;
  coverArt.addEventListener("dragstart", event => event.preventDefault());
  coverArt.addEventListener("pointerdown", event => {
    swiped = false;
    if (!event.isPrimary || event.button !== 0) { swipeStart = null; return; }
    swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    coverArt.setPointerCapture(event.pointerId);
  });
  coverArt.addEventListener("pointercancel", () => { swipeStart = null; });
  coverArt.addEventListener("pointerup", event => {
    if (event.pointerId !== swipeStart?.id) return;
    const dx = event.clientX - swipeStart.x, dy = event.clientY - swipeStart.y;
    swipeStart = null;
    swiped = Math.abs(dx) > 10 || Math.abs(dy) > 10;
    if (Math.abs(dx) > 42 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      window.HorokFeedback?.trackMenu("scene_swap");
      turnCover((dx < 0 ? 1 : -1) * (document.dir === "rtl" ? -1 : 1));
    }
  });
  coverArt.addEventListener("click", event => {
    if (swiped && event.detail) event.preventDefault();
    else openCover(event);
  });
  byId("quickStart").addEventListener("click", openCover);
  document.querySelector(".feature-pager").addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = (event.key === "ArrowRight") !== (document.dir === "rtl");
    byId(next ? "swapFeature" : "prevFeature").click();
  });
  byId("prevFeature").addEventListener("click", () => turnCover(-1));
  byId("swapFeature").addEventListener("click", () => turnCover(1));
  byId("resumeGame").addEventListener("click", e => {
    const resume = unfinishedScene();
    if (resume) visit(resume.id, e.currentTarget);
  });
  byId("sceneSwap").addEventListener("click", () => visit(companion(stage).id));
  function visit(id, origin = null) {
    const chosen = stageById(id);
    if (!chosen) return;
    if (origin && !gallery.hidden) {
      const selector = origin.id ? "#" + origin.id : `#stageCards [data-stage="${id}"]`;
      galleryOrigin = { selector, y: window.scrollY, hash: origin.dataset.stage ? catalogHash() : location.hash || "#map" };
    }
    if (solved(id)) {
      rounds[id] = { turn: rounds[id].turn + 1, found: [] };
      save();
    }
    if (dialog.open) dialog.close();
    const hash = "#play/" + id;
    if (location.hash === hash) showPlay(chosen);
    else location.hash = hash;
  }
  function goHome() {
    if (dialog.open) dialog.close();
    if (location.hash.startsWith("#play/")) location.hash = galleryOrigin?.hash || "#map";
    else showGallery();
  }
  function route() {
    const id = location.hash.startsWith("#play/") ? location.hash.slice(6) : "";
    const chosen = stageById(id);
    if (chosen) showPlay(chosen);
    else {
      if (location.hash === "#seoul") { city = "서울"; theme = ""; }
      const catalog = location.hash === "#locations" || location.hash.startsWith("#locations?");
      if (catalog) {
        const params = new URLSearchParams(location.hash.split("?")[1] || "");
        const region = params.get("city"), topic = params.get("theme");
        city = cities.includes(region) ? region : "전체";
        theme = journeys.some(group => group.id === topic) ? topic : "";
        if (!coverScenes().length) theme = "";
      }
      const returnToLink = stage && galleryOrigin;
      showGallery();
      if (catalog && !returnToLink) focusCatalog();
    }
  }
  function focusCatalog() {
    byId("locations").focus({ preventScroll: true });
    byId("locations").scrollIntoView({block:"start"});
  }
  window.addEventListener("hashchange", route);
  byId("playBack").addEventListener("click", goHome);

  function showGallery() {
    const old = stage;
    stage = null;
    clearScene();
    stopScore();
    if (dialog.open) dialog.close();
    if (document.fullscreenElement === app) document.exitFullscreen().catch(() => {});
    setFocusMode(false);
    document.body.classList.remove("view-playing");
    play.hidden = true;
    gallery.hidden = false;
    document.title = galleryTitle();
    if (!featuredScene || (old && solved(old.id)) || !coverScenes().includes(featuredScene)) refreshFeatured();
    drawGallery();
    if (old) {
      const origin = galleryOrigin && gallery.querySelector(galleryOrigin.selector);
      const fallback = byId("stageCards").querySelector(`[data-place="${old.placeId}"]`) || byId("quickStart");
      (origin && !origin.hidden ? origin : fallback).focus({ preventScroll: true });
      if (galleryOrigin) window.scrollTo(0, galleryOrigin.y);
      galleryOrigin = null;
    }
  }
  function clearScene() {
    byId("fieldReceipt").hidden = true;
    missedInRow = 0;
    byId("zoomDrawer").open = false;
    clearHint();
    clearTimeout(missTimer);
    clearTimeout(messageTimer);
    activeMessage = null;
    byId("playMessage").textContent = "";
    pointers.clear();
    cursor = null;
    dragged = false;
    selected = null;
    targets = [];
    markers.replaceChildren();
    poseLayer.replaceChildren();
    propLayer.replaceChildren();
  }
  function showPlay(item) {
    if (dialog.open) dialog.close();
    closePlayOptions();
    stopScore();
    clearScene();
    stage = item;
    lastStage = item.id;
    viewedAt[item.id] = Date.now();
    rounds[item.id] ||= { turn: 0, found: [] };
    save();
    gallery.hidden = true;
    play.hidden = false;
    document.body.classList.add("view-playing");
    byId("sceneSwap").hidden = places.get(item.placeId).length < 2;
    landscape.src = artworkUrl(item);
    viewport.tabIndex = 0;
    const poses = posesFor(item);
    checklist.innerHTML = poses.map(p => `<button type="button" class="pose-chip" data-pose="${p.id}">${poseImprint(p)}<span class="pose-name"></span></button>`).join("");
    updateSceneText(item);
    renderHabitat();
    updateCamera(true);
    const count = foundCount(item.id);
    if (solved(item.id)) message("solvedMsg", 4200);
    else if (count) message(() => t("resumeMsg", { n: count }), 3800);
    else message("startMsg", 2400);
    viewport.focus({ preventScroll: true });
  }
  function updateSceneText(item) {
    updateFieldControl(item);
    if (!byId("fieldReceipt").hidden) showFieldReceipt(item);
    byId("zoomToggle").setAttribute("aria-label", t("zoom"));
    byId("zoomToggle").title = t("zoom");
    const place = placeName(item), name = sceneName(item), city = cityName(item.city);
    document.title = `${place} · ${name} · ${t("brand")}`;
    byId("playPlace").textContent = place;
    byId("playSceneName").textContent = name;
    byId("playRegion").textContent = city;
    byId("playLocaleName").textContent = translations.locales[locale];
    byId("playOptions").setAttribute("aria-label", t("nav"));
    byId("playOptions").title = t("nav");
    labelButton(byId("playHelp"), t("help"));
    landscape.alt = sceneAlt(item);
    viewport.setAttribute("aria-label", t("viewport", { city, place }));
    const swapTitle = t("swapTitle", { name: sceneName(companion(item)) });
    byId("sceneSwap").title = swapTitle;
    byId("sceneSwap").setAttribute("aria-label", swapTitle);
    const labels = poseLabels(item);
    [...checklist.children].forEach((chip, i) => {
      chip.querySelector(".pose-name").textContent = labels[i];
      chip.title = labels[i];
    });
    fitPoseLabels();
  }
  function fitPoseLabels() {
    if (!stage) return;
    checklist.classList.remove("icons-only");
    // If names need more than two lines, keep all five pictures legible.
    // The guide and the clue still give the full name in the player's language.
    if ([...checklist.querySelectorAll(".pose-name")].some(label =>
      label.clientHeight && label.scrollHeight > label.clientHeight + 1
    )) checklist.classList.add("icons-only");
  }
  window.addEventListener("resize", fitPoseLabels);
  function sprite(layer, art, spot, height, className) {
    const img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    img.className = className;
    img.src = art.image;
    const width = height * art.aspect;
    const left = spot.x - width * art.ax;
    const top = spot.y - height * art.ay;
    Object.assign(img.style, { left: left + "px", top: top + "px", width: width + "px", height: height + "px" });
    layer.append(img);
    return { img, left, top, width, height };
  }
  const hasFound = id => rounds[stage.id].found.includes(id);
  function renderHabitat() {
    const busy = densityFor(stage) === "busy";
    densitySelect.value = busy ? "busy" : "normal";
    propLayer.replaceChildren();
    if (busy) {
      for (const spot of stage.props) {
        const placed = sprite(propLayer, props[spot.type], spot, spot.h, "scene-prop");
        placed.img.dataset.prop = spot.type;
      }
    }
    poseLayer.replaceChildren();
    const groundSpots = stage.spots.length;
    const rotation = (rounds[stage.id].turn + stages.indexOf(stage)) % groundSpots;
    targets = posesFor(stage).map((pose, index) => {
      const spot = stage.spots[(index + rotation) % groundSpots];
      const placed = sprite(poseLayer, pose, spot, spot.h * (busy ? 1 : 1.10), "scene-pose");
      placed.img.dataset.pose = pose.id;
      const mask = Uint8Array.from(atob(pose.mask), char => char.charCodeAt(0));
      return { pose, index, mask, spot, ...placed };
    });
    refreshProgress();
  }
  function hintTarget() {
    return targets.find(t => t.pose.id === selected && !hasFound(selected)) || targets.find(t => !hasFound(t.pose.id));
  }
  function refreshProgress() {
    const count = foundCount(stage.id);
    const complete = solved(stage.id);
    if (selected && hasFound(selected)) selected = null;
    const active = hintTarget()?.pose.id;
    byId("poseCount").textContent = `${count} / ${targets.length}`;
    const guideButton = byId("guideButton");
    const guideLabel = complete ? `${t("read")} · ${sceneName(stage)}` : poseTitle(stage);
    guideButton.dataset.complete = String(complete);
    guideButton.setAttribute("aria-label", guideLabel);
    guideButton.title = guideLabel;
    guideButton.querySelector("small").textContent = t(complete ? "read" : "foundPoses");
    guideButton.querySelector("use").setAttribute("href", complete ? "#i-mail" : "#i-book");
    const labels = poseLabels(stage);
    for (const [i, button] of [...checklist.children].entries()) {
      const id = button.dataset.pose;
      const found = hasFound(id);
      button.dataset.found = String(found);
      button.setAttribute("aria-pressed", String(id === active));
      button.setAttribute("aria-label", labels[i] + " · " + t(found ? "foundState" : "selectHint"));
      button.querySelector(".pose-state").hidden = !found;
    }
    markers.querySelectorAll(".found-marker").forEach(element => element.remove());
    for (const t of targets) {
      t.img.dataset.found = String(hasFound(t.pose.id));
      if (hasFound(t.pose.id)) foundMark(t);
    }
    const clueButton = byId("clueButton");
    const showArea = !complete && shownHint === active;
    labelButton(clueButton, t(complete ? "read" : showArea ? "range" : "hint"));
    clueButton.querySelector("use").setAttribute("href", complete ? "#i-mail" : showArea ? "#i-fit" : "#i-bulb");
    if (showArea) clueButton.setAttribute("aria-describedby", "clueText");
    else clueButton.removeAttribute("aria-describedby");
  }
  function clearHint() {
    clearTimeout(hintTimer);
    shownHint = null;
    byId("clueNote").hidden = true;
    byId("cluePose").textContent = "";
    byId("clueDetail").textContent = "";
    markers.querySelector(".hint-marker")?.remove();
  }
  function updateClueNote() {
    const target = targets.find(item => item.pose.id === shownHint);
    if (!target) return;
    const note = byId("clueNote");
    note.hidden = false;
    note.classList.toggle("above", targetCenter(target).y * scale + offset.y > viewHeight / 2);
    byId("cluePortrait").src = target.pose.image;
    byId("cluePose").textContent = poseLabels(stage)[target.index];
    byId("clueDetail").textContent = spotHint(stage, target.spot);
    byId("clueText").scrollTop = 0;
  }
  byId("closeClue").addEventListener("click", () => {
    clearHint();
    refreshProgress();
    byId("clueButton").focus({ preventScroll: true });
  });
  checklist.addEventListener("click", e => {
    const chip = e.target.closest("button[data-pose]");
    if (!chip) return;
    const target = targets.find(t => t.pose.id === chip.dataset.pose);
    clearHint();
    if (hasFound(target.pose.id)) {
      message(() => t("already", { pose: poseLabels(stage)[target.index] }), 2600);
    } else {
      selected = target.pose.id;
      shownHint = selected;
      byId("fieldReceipt").hidden = true;
      message(() => "");
      updateClueNote();
    }
    refreshProgress();
  });
  densitySelect.addEventListener("change", () => {
    if (!stage) return;
    densityPreference = densityValue(densitySelect.value);
    save();
    clearHint();
    renderHabitat();
    message(densityPreference === "busy" ? "busyMsg" : "normalMsg", 3400);
  });
  window.addEventListener("storage", e => {
    if (e.key !== key) return;
    const latest = readStorage(key);
    validStamps(latest).forEach(id => stamps.add(id));
    mergeFieldNotes(latest?.fieldNotes);
    mergeRounds(latest?.rounds);
    mergeVisits(latest?.viewedAt);
    densityPreference = densityValue(latest?.density);
    if (latest) sound = latest.sound === true;
    updateSound();
    if (stage) { clearHint(); renderHabitat(); updateFieldControl(stage); }
    else drawGallery();
  });
  function message(value, duration = 0) {
    clearTimeout(messageTimer);
    const status = byId("playMessage");
    activeMessage = typeof value === "function" ? value : () => t(value);
    status.textContent = activeMessage();
    if (duration) messageTimer = setTimeout(() => { activeMessage = null; status.textContent = ""; }, duration);
  }
  function labelButton(button, label) {
    const text = button.querySelector("[data-label], span:not(.icon)");
    if (text) text.textContent = label;
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  const optionsToggle = byId("playOptions");
  const optionsPanel = byId("sceneOptions");
  function closePlayOptions(restoreFocus = false) {
    if (optionsToggle.getAttribute("aria-expanded") !== "true") return;
    optionsToggle.setAttribute("aria-expanded", "false");
    if (restoreFocus) optionsToggle.focus({ preventScroll: true });
  }
  optionsToggle.addEventListener("click", () => {
    optionsToggle.setAttribute("aria-expanded", String(optionsToggle.getAttribute("aria-expanded") !== "true"));
  });
  document.addEventListener("pointerdown", e => {
    if (!optionsPanel.contains(e.target) && !optionsToggle.contains(e.target)) closePlayOptions();
  });
  document.addEventListener("focusin", e => {
    if (!optionsPanel.contains(e.target) && e.target !== optionsToggle) closePlayOptions();
  });
  play.addEventListener("keydown", e => {
    if (e.key !== "Escape" || optionsToggle.getAttribute("aria-expanded") !== "true") return;
    e.stopPropagation();
    closePlayOptions(true);
  });
  byId("fullscreenButton").addEventListener("click", () => closePlayOptions(true));
  optionsPanel.querySelector(".feedback-open")?.addEventListener("click", () => closePlayOptions(true), { capture: true });

  let redrawDialog;
  function openDialog(title, content) {
    byId("modalTitle").textContent = title;
    byId("modalContent").innerHTML = content;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    byId("modalContent").scrollTop = 0;
    byId("modalClose").focus();
  }
  byId("modalClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => { stopScore(); if (!dialog.open) redrawDialog = null; });
  function poseImprint(pose, found = false) {
    return `<span class="pose-imprint" aria-hidden="true"><img src="${pose.image}" alt=""><span class="pose-state"${found ? "" : " hidden"}>${icon("check")}</span></span>`;
  }
  function fieldThumbnail(scene, wide = false, full = false) {
    const [x,y,w,h] = window.HOROK_FIELD_NOTES[scene.id].box;
    const side = Math.min(height, Math.max(w,h,80) * (wide ? 2.6 : 1.25));
    const cropX = clamp(x + w/2 - side/2, 0, width - side);
    const cropY = clamp(y + h/2 - side/2, 0, height - side);
    return `<svg class="field-fragment" viewBox="${cropX} ${cropY} ${side} ${side}" aria-hidden="true" focusable="false"><image href="${artworkUrl(scene, !full)}" width="${width}" height="${height}" preserveAspectRatio="none"/></svg>`;
  }
  function updateFieldControl(scene) {
    const control = byId("fieldGuide");
    const recorded = hasFieldNote(scene);
    labelButton(control, fieldT("explore"));
    const label = fieldT(recorded ? "notes" : "lookFor") + " · " + fieldDetail(scene)[0];
    control.setAttribute("aria-label", label);
    control.title = label;
    control.dataset.recorded = String(recorded);
    byId("closeField").setAttribute("aria-label", t("close"));
  }
  function fieldView(scene) {
    const [label, note] = fieldDetail(scene);
    const recorded = hasFieldNote(scene);
    const control = !stage ? action("field-start",t("quick"),true)
      : recorded ? action("close",t("backScene"),true) : action("field-nearby",fieldT("approach"),true);
    redrawDialog = () => fieldView(scene);
    openDialog(fieldT(recorded ? "notes" : "lookFor"),
      `<div class="field-study" data-field-scene="${scene.id}">${fieldThumbnail(scene, !recorded, true)}<div><small>${escapeHTML(placeName(scene))} · ${escapeHTML(sceneName(scene))}</small><h3>${escapeHTML(label)}</h3><p>${escapeHTML(recorded ? note : fieldT("how"))}</p></div></div><div class="modal-actions">${recorded ? action("notes",t("journal")) : ""}${control}</div>`);
  }
  function showFieldReceipt(scene) {
    const [label,note] = fieldDetail(scene);
    byId("fieldReceipt").hidden = false;
    byId("fieldReceiptArt").innerHTML = fieldThumbnail(scene, false, true);
    const copy = byId("fieldReceiptCopy");
    copy.querySelector("small").textContent = fieldT("saved");
    copy.querySelector("strong").textContent = label;
    copy.querySelector("p").textContent = note;
  }
  function exploreFieldArea() {
    const [x,y,w,h] = window.HOROK_FIELD_NOTES[stage.id].box;
    dialog.close();
    clearHint();
    byId("fieldReceipt").hidden = true;
    viewport.focus({preventScroll:true});
    cursor = { x: x+w/2, y: y+h/2 };
    scale = clamp(Math.min(viewWidth / Math.max(380,w*2.5), viewHeight / Math.max(300,h*2.5)),fit,cover*2);
    offset = { x:viewWidth/2-cursor.x*scale, y:viewHeight/2-cursor.y*scale };
    paint();
    mark("observation",cursor,Math.max(w,h)+56);
    message(() => fieldT("lookFor") + " · " + fieldDetail(stage)[0],3600);
    refreshProgress();
  }
  byId("fieldGuide").addEventListener("click", () => fieldView(stage));
  byId("featureField").addEventListener("click", () => fieldView(displayedFeature));
  byId("closeField").addEventListener("click", () => {
    byId("fieldReceipt").hidden = true;
    viewport.focus({preventScroll:true});
  });
  function poseGuide(scene, interactive = false) {
    const labels = poseLabels(scene);
    return `<ul class="pose-guide-list">${posesFor(scene).map((pose, i) => {
      const found = interactive && hasFound(pose.id);
      const illustration = `${poseImprint(pose, found)}<span>${escapeHTML(labels[i])}</span>`;
      if (!interactive) return `<li>${illustration}</li>`;
      const state = found ? "foundState" : "selectHint";
      const label = escapeHTML(labels[i] + " · " + t(state));
      const chosen = !found && pose.id === hintTarget()?.pose.id;
      return `<li><button type="button" data-guide-pose="${pose.id}" data-found="${found}" aria-pressed="${chosen}" aria-label="${label}">${illustration}</button></li>`;
    }).join("")}</ul>`;
  }
  function guide() {
    redrawDialog = guide;
    const scene = stage || displayedFeature;
    const enter = stage ? action("close", t("backScene"), true)
      : action("guide-start", byId("quickLabel").textContent, true);
    openDialog(poseTitle(scene), `${poseGuide(scene, Boolean(stage))}<p>${escapeHTML(t("guideText"))}</p><div class="modal-actions">${enter}</div>`);
  }
  byId("guideButton").addEventListener("click", () => {
    if (solved(stage.id)) postcard(stage);
    else guide();
  });
  byId("galleryGuide").addEventListener("click", guide);
  byId("coverGuide").addEventListener("click", guide);
  function help() {
    redrawDialog = help;
    const instructions = ["help1", "help2", "help3"].map(key => `<li>${escapeHTML(t(key))}</li>`).join("");
    openDialog(t("help"), `${poseGuide(stage || displayedFeature)}<ol class="play-instructions">${instructions}</ol><p>${escapeHTML(fieldT("guideHelp"))}</p><div class="modal-actions">${action("close", t(stage ? "backScene" : "ok"), true)}</div>`);
  }
  byId("helpButton").addEventListener("click", help);
  byId("playHelp").addEventListener("click", () => {
    closePlayOptions(true);
    help();
  });
  function journalNote(scene, showPlace) {
    const [label, note] = fieldDetail(scene);
    const origin = showPlace ? `<small>${escapeHTML(placeName(scene))} · ${escapeHTML(sceneName(scene))}</small>` : "";
    return `<figure class="journal-detail" data-note-for="${scene.id}">
      ${fieldThumbnail(scene)}
      <figcaption>${origin}<strong>${escapeHTML(label)}</strong><p>${escapeHTML(note)}</p></figcaption></figure>`;
  }
  function journalScene(item, collected) {
    const state = collected ? t("read") : t("progress", { n: foundCount(item.id) });
    return `<button class="album-entry" type="button" data-album="${item.id}" data-found="${collected}">
      <span class="album-image"><img class="album-thumb" loading="lazy" src="${artworkUrl(item, true)}" alt="">
      ${collected ? '<svg class="album-seal" viewBox="0 0 40 40" aria-hidden="true"><use href="#i-journal-stamp"/></svg>' : ""}</span>
      <span class="album-name"><small>${escapeHTML(placeName(item))}</small>${escapeHTML(sceneName(item))}</span>
      <span class="album-state">${escapeHTML(state)}</span>
    </button>`;
  }
  function journalStart(notes) {
    const item = stage || displayedFeature;
    const detail = notes ? fieldThumbnail(item) : `<img src="${artworkUrl(item, true)}" alt="">`;
    const subject = notes ? fieldDetail(item)[0] : sceneName(item);
    const enter = stage ? 'data-action="close"' : `data-start="${item.id}"`;
    const writer = notes ? window.PLACE_POSES.suncheon[2] : window.PLACE_POSES.hybe[1];
    return `<div class="journal-empty">
      <div class="journal-intro"><img src="${writer.image}" alt="">
        <p>${escapeHTML(notes ? fieldT("guideHelp") : t("emptyPostcards"))}</p></div>
      <button type="button" class="journal-start" ${enter}>
        ${detail}
        <span><small>${escapeHTML(placeName(item))}</small><strong>${escapeHTML(subject)}</strong>
        <span>${escapeHTML(stage ? t("backScene") : t("quick"))}</span></span>
      </button></div>`;
  }
  function album(section = !stamps.size && fieldNotes.size ? "notes" : "postcards") {
    redrawDialog = () => album(section);
    const number = new Intl.NumberFormat(locale);
    const tab = (id, label, count) => `<button type="button" data-collection="${id}" aria-pressed="${section === id}" aria-controls="journalPages">
      <span>${escapeHTML(label)}</span><bdi>${number.format(count)} / ${number.format(stages.length)}</bdi></button>`;
    const tabs = `<div class="journal-switch" role="group" aria-label="${escapeHTML(t("collection"))}">
      ${tab("postcards",t("postcards"),stamps.size)}${tab("notes",fieldT("notes"),fieldNotes.size)}</div>`;
    const notes = section === "notes";
    const groups = journeys.map(group => {
      const items = group.places.flatMap(id => places.get(id)).filter(item => notes ? hasFieldNote(item) : stamps.has(item.id));
      if (!items.length) return "";
      return `<section class="journal-group"><h3>${escapeHTML(t(group.id))}</h3>
        ${items.map(item => notes ? journalNote(item,true) : journalScene(item,true)).join("")}</section>`;
    }).join("");
    const pending = orderedScenes.filter(item => foundCount(item.id) && !solved(item.id))
      .sort((a,b) => viewedAt[b.id] - viewedAt[a.id]);
    const resume = !notes && pending.length ? `<section class="journal-group"><h3>${escapeHTML(t("continuePlay"))}</h3>
      ${pending.map(item => journalScene(item,false)).join("")}</section>` : "";
    const empty = !groups && !resume ? journalStart(notes) : "";
    openDialog(t("journal"), `${tabs}<div id="journalPages">${groups}${resume}${empty}</div>${previousAlbum()}
      <div class="journal-footer">${action("catalog",t("places"))}</div>`);
  }
  byId("albumButton").addEventListener("click", () => album());
  function postcard(item, occasion = "read") {
    const next = nextUnvisited(item);
    const celebrate = occasion !== "read";
    const trip = journeyFor(item);
    const leavesTrip = next && !trip.places.includes(next.placeId);
    let title = celebrate ? t("celebrate") : t("from", { place: placeName(item) });
    if (occasion === "collect") {
      if (!next) title = t("allCollected", { n: new Intl.NumberFormat(locale).format(stages.length) });
      else if (leavesTrip) title = t("tripComplete", { name: t(trip.id) });
    }
    redrawDialog = () => postcard(item, occasion);
    const seal = '<svg class="postcard-seal" viewBox="0 0 40 40" aria-hidden="true"><use href="#i-journal-stamp"/></svg>';
    let actions = "";
    if (next && (celebrate || next.placeId === item.placeId)) {
      const destination = leavesTrip ? t(journeyFor(next).id) + " · " + placeName(next)
        : next.placeId === item.placeId ? sceneName(next) : placeName(next);
      actions += `<a href="#play/${next.id}" data-action="next" data-next-scene="${next.id}" class="modal-action primary">${escapeHTML(t("next", { name: destination }))}</a>`;
    }
    if (!celebrate) actions += action("again", t("again"), !actions);
    actions += action("album", t(celebrate && !next ? "completeAlbum" : "journal"), !actions);
    actions += action("catalog", t("places"));
    const encore = stamps.size === stages.length && window.AudioContext ? action("encore", t("encore")) : "";
    const collection = t("stamps", { n: stamps.size, max: stages.length });
    const labels = poseLabels(item);
    const impressions = posesFor(item).map((pose, i) => `<li><img src="${pose.image}" alt="${escapeHTML(labels[i])}"></li>`).join("");
    const fieldNote = hasFieldNote(item) ? journalNote(item, false) : "";
    openDialog(title, `<figure class="postcard" data-postcard="${item.id}"><div class="postcard-picture"><img class="postcard-art" src="${artworkUrl(item)}" alt="">${seal}</div><figcaption class="postcard-text"><div class="postcard-meta"><strong>${escapeHTML(placeName(item))}</strong><small>${escapeHTML(collection)}</small></div><span class="postcard-scene">${escapeHTML(sceneName(item))}</span><p>${escapeHTML(sceneLetter(item))}</p><ul class="postcard-imprints" aria-label="${escapeHTML(poseTitle(item))}">${impressions}</ul>${fieldNote}</figcaption></figure>${encore}<div class="modal-actions postcard-actions">${actions}</div>`);
  }
  dialog.addEventListener("click", event => {
    const destination = event.target.closest("[data-next-scene]");
    if (destination) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      visit(destination.dataset.nextScene);
      return;
    }
    const button = event.target.closest("button");
    if (!button) {
      if (event.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
      }
      return;
    }
    if (button.dataset.guidePose) {
      const target = [...checklist.children].find(chip => chip.dataset.pose === button.dataset.guidePose);
      if (target) {
        dialog.close();
        target.focus({ preventScroll: true });
        target.click();
      }
      return;
    }
    if (button.dataset.collection) {
      album(button.dataset.collection);
      dialog.querySelector('[data-collection][aria-pressed="true"]').focus({preventScroll:true});
      return;
    }
    if (button.dataset.start) {
      visit(button.dataset.start, byId("albumButton"));
      return;
    }
    if (button.dataset.album) {
      const item = stageById(button.dataset.album);
      if (button.dataset.found === "true") postcard(item);
      else if (stage === item) dialog.close();
      else visit(item.id, byId("albumButton"));
      return;
    }
    switch (button.dataset.action) {
      case "guide-start": visit(displayedFeature.id, byId("quickStart")); break;
      case "field-nearby": exploreFieldArea(); break;
      case "field-start": visit(dialog.querySelector("[data-field-scene]").dataset.fieldScene, byId("featureField")); break;
      case "close": dialog.close(); break;
      case "notes": album("notes"); break;
      case "catalog": {
        dialog.close();
        galleryOrigin = null;
        if (location.hash === catalogHash()) focusCatalog();
        else location.hash = catalogHash();
        break;
      }
      case "again": visit(byId("modalContent").querySelector("[data-postcard]").dataset.postcard); break;
      case "album": album("postcards"); break;
      case "encore": playScore(true); break;
    }
  });

  function paint() {
    const constrain = (p, visible, full) => full <= visible ? (visible - full)/2 : clamp(p, visible - full, 0);
    offset.x = constrain(offset.x, viewWidth, width * scale);
    offset.y = constrain(offset.y, viewHeight, height * scale);
    canvas.style.transform = `translate(${offset.x}px,${offset.y}px) scale(${scale})`;
    byId("zoomValue").textContent = `${Math.round(100 * scale / cover)}%`;
    for (const button of play.querySelectorAll("[data-zoom]")) {
      button.disabled = (button.dataset.zoom === "in" && scale >= cover*3-.0001)
        || (button.dataset.zoom === "out" && scale <= fit+.0001);
    }
  }
  function world(p) { return { x: (p.x - offset.x)/scale, y: (p.y - offset.y)/scale }; }
  function updateCamera(reset) {
    if (!stage || !viewport.clientWidth || !viewport.clientHeight) return;
    const center = reset ? { x: width/2, y: height/2 } : world({ x: viewWidth/2, y: viewHeight/2 });
    const factor = reset ? 1 : scale / cover;
    const wasFit = !reset && Math.abs(scale-fit)<.0001 && fit < cover-.0001;
    viewWidth = viewport.clientWidth;
    viewHeight = viewport.clientHeight;
    fit = Math.min(viewWidth/width, viewHeight/height);
    cover = Math.max(viewWidth/width, viewHeight/height);
    scale = wasFit ? fit : clamp(factor * cover, fit, cover*3);
    offset = { x: viewWidth/2 - center.x*scale, y: viewHeight/2 - center.y*scale };
    paint();
  }
  new ResizeObserver(() => updateCamera(false)).observe(viewport);
  function changeZoom(value, anchor = { x:viewWidth/2, y:viewHeight/2 }, previousAnchor = anchor) {
    const fixed = world(previousAnchor);
    scale = clamp(value, fit, cover*3);
    offset = { x: anchor.x-fixed.x*scale, y: anchor.y-fixed.y*scale };
    paint();
  }
  const zoomDrawer = byId("zoomDrawer");
  for (const event of ["pointerdown", "focusin"]) {
    document.addEventListener(event, e => {
      if (zoomDrawer.open && !zoomDrawer.contains(e.target)) zoomDrawer.open = false;
    });
  }
  zoomDrawer.addEventListener("keydown", e => {
    if (e.key === "Escape" && zoomDrawer.open) {
      e.preventDefault();
      e.stopPropagation();
      zoomDrawer.open = false;
      byId("zoomToggle").focus();
    }
  });
  play.querySelectorAll("[data-zoom]").forEach(button => button.addEventListener("click", () => {
    if (button.dataset.zoom === "fit") changeZoom(fit);
    else changeZoom(scale * (button.dataset.zoom === "in" ? 1.4 : 1/1.4));
  }));
  const local = e => {
    const r = viewport.getBoundingClientRect();
    return { x:e.clientX-r.left-viewport.clientLeft, y:e.clientY-r.top-viewport.clientTop };
  };
  viewport.addEventListener("wheel", e => {
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewHeight : 1);
    changeZoom(scale * Math.exp(-clamp(delta, -200, 200)*.0025), local(e));
  }, { passive:false });
  const pinch = () => {
    const [a,b] = pointers.values();
    return { distance: Math.max(1, Math.hypot(a.x-b.x, a.y-b.y)), center: {x:(a.x+b.x)/2, y:(a.y+b.y)/2} };
  };
  viewport.addEventListener("pointerdown", e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    const p = local(e);
    dragged = pointers.size > 0;
    pointers.set(e.pointerId, { ...p, origin:p });
    viewport.setPointerCapture(e.pointerId);
    cursor = null;
    markers.querySelector(".cursor-marker")?.remove();
  });
  viewport.addEventListener("pointermove", e => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const p = local(e);
    const prior = pointers.size === 2 ? pinch() : null;
    pointers.set(e.pointerId, { ...p, origin:old.origin });
    if (prior) {
      const pair = pinch();
      changeZoom(scale * pair.distance / prior.distance, pair.center, prior.center);
    } else {
      if (Math.hypot(p.x-old.origin.x,p.y-old.origin.y)>4) dragged = true;
      if (dragged) {
        offset.x += p.x-old.x;
        offset.y += p.y-old.y;
        paint();
      }
    }
  });
  viewport.addEventListener("pointerup", e => pointers.delete(e.pointerId));
  viewport.addEventListener("lostpointercapture", e => pointers.delete(e.pointerId));
  viewport.addEventListener("pointercancel", e => { pointers.delete(e.pointerId); dragged = true; });
  // A browser fling can swallow the next tap even though the scene pans by pointer events.
  viewport.addEventListener("touchmove", event => {
    if (dragged && event.cancelable) event.preventDefault();
  }, { passive: false });

  // Compact alpha masks keep hit testing on the illustrated pixels, including in an offline file.
  const maskSide = 48;
  function hitsPose(point, target) {
    const u = (point.x - target.left) / target.width;
    const v = (point.y - target.top) / target.height;
    const padding = Math.min(target.height * .12, (matchMedia("(pointer:coarse)").matches ? 5 : 2) / scale);
    const dx = padding / target.width, dy = padding / target.height;
    if (u < -dx || u > 1 + dx || v < -dy || v > 1 + dy) return false;
    const bits = target.mask;
    const startX = Math.max(0, Math.floor((u - dx) * maskSide));
    const endX = Math.min(maskSide - 1, Math.floor((u + dx) * maskSide));
    const startY = Math.max(0, Math.floor((v - dy) * maskSide));
    const endY = Math.min(maskSide - 1, Math.floor((v + dy) * maskSide));
    for (let row = startY; row <= endY; row++) {
      for (let col = startX; col <= endX; col++) {
        const bit = row * maskSide + col;
        if (bits[bit >> 3] & (128 >> (bit & 7))) return true;
      }
    }
    return false;
  }
  function targetCenter(target) {
    return { x: target.left + target.width * target.pose.hit[0], y: target.top + target.height * target.pose.hit[1] };
  }
  function mark(type, point, size, content="") {
    if (type !== "found") markers.querySelector("." + type + "-marker")?.remove();
    const element = document.createElement("span");
    element.className = "map-marker "+type+"-marker";
    Object.assign(element.style, { left:point.x+"px", top:point.y+"px", width:size+"px", height:size+"px" });
    element.innerHTML = content;
    markers.append(element);
    return element;
  }
  function foundMark(target) {
    const marker = mark("found", targetCenter(target), target.height * 1.35);
    marker.dataset.pose = target.pose.id;
  }
  let missedInRow = 0;
  function search(point) {
    if (!stage || !landscape.complete || !landscape.naturalWidth || targets.some(t => !t.img.complete || !t.img.naturalWidth)) {
      message("loading");
      return;
    }
    if (point.x<0 || point.y<0 || point.x>width || point.y>height) return;
    byId("fieldReceipt").hidden = true;
    const target = targets.find(t => hitsPose(point, t));
    if (!target) {
      const [x,y,w,h] = window.HOROK_FIELD_NOTES[stage.id].box;
      if (point.x >= x && point.x <= x+w && point.y >= y && point.y <= y+h) {
        missedInRow = 0;
        if (!hasFieldNote(stage)) {
          fieldNotes.add(stage.id);
          save();
          updateFieldControl(stage);
        }
        markers.querySelector(".observation-marker")?.remove();
        const focus = mark("detail", {x:x+w/2, y:y+h/2}, 0);
        focus.style.width = w + "px";
        focus.style.height = h + "px";
        setTimeout(() => focus.remove(), 1250);
        clearHint();
        refreshProgress();
        message(() => "");
        showFieldReceipt(stage);
        return;
      }
      if (solved(stage.id)) { message("finished", 3200); return; }
      mark("miss",point,Math.max(12,20/scale));
      clearTimeout(missTimer);
      missTimer = setTimeout(() => markers.querySelector(".miss-marker")?.remove(),600);
      missedInRow++;
      message(missedInRow === 2 ? () => fieldT("hintTip") : "miss", 4000);
      return;
    }
    missedInRow = 0;
    if (hasFound(target.pose.id)) {
      message(() => t("already", { pose: poseLabels(stage)[target.index] }), 2600);
      return;
    }
    const alreadyCollected = stamps.has(stage.id);
    rounds[stage.id].found.push(target.pose.id);
    if (solved(stage.id)) stamps.add(stage.id);
    save();
    clearHint();
    refreshProgress();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const imprint = checklist.children[target.index].querySelector(".pose-imprint");
      imprint.animate(
        [{ transform: "scale(1.12) rotate(-3deg)", opacity: .72 }, { transform: "scale(1) rotate(0)", opacity: 1 }],
        { duration: 160, easing: "ease-out" }
      );
    }
    message(() => t("foundMsg", { pose: poseLabels(stage)[target.index], n: foundCount(stage.id) }), 3300);
    if (sound) playScore(false);
    if (solved(stage.id)) postcard(stage, alreadyCollected ? "replay" : "collect");
  }
  viewport.addEventListener("click", e => {
    if (!dragged && !pointers.size && e.button === 0) search(world(local(e)));
  });
  byId("clueButton").addEventListener("click", () => {
    byId("fieldReceipt").hidden = true;
    markers.querySelector(".observation-marker")?.remove();
    if (solved(stage.id)) { postcard(stage); return; }
    const target = hintTarget();
    selected = target.pose.id;
    if (shownHint === selected) {
      const point = targetCenter(target);
      const area = { x:clamp(Math.round(point.x/185)*185,100,width-100), y:clamp(Math.round(point.y/135)*135,95,height-95) };
      const viewingScale = Math.min(scale,cover);
      scale = Math.max(viewingScale,fit);
      offset = {x:viewWidth/2-area.x*scale,y:viewHeight/2-area.y*scale};
      paint();
      mark("hint",area,296);
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => markers.querySelector(".hint-marker")?.remove(),8000);
    }
    shownHint = selected;
    clearTimeout(messageTimer);
    activeMessage = null;
    byId("playMessage").textContent = "";
    updateClueNote();
    refreshProgress();
  });
  viewport.addEventListener("keydown", e => {
    const steps = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if (e.key!==" " && e.key!=="Enter" && !steps[e.key]) return;
    e.preventDefault();
    cursor ||= world({x:viewWidth/2,y:viewHeight/2});
    if (!steps[e.key]) { search(cursor); return; }
    const [dx,dy] = steps[e.key];
    const stride = (e.shiftKey ? 5 : 28)/scale;
    cursor = {x:clamp(cursor.x+dx*stride,0,width),y:clamp(cursor.y+dy*stride,0,height)};
    const margin = Math.min(64,viewWidth/5,viewHeight/5);
    const sx = offset.x+cursor.x*scale, sy = offset.y+cursor.y*scale;
    offset.x += clamp(sx,margin,viewWidth-margin)-sx;
    offset.y += clamp(sy,margin,viewHeight-margin)-sy;
    paint();
    mark("cursor",cursor,24/scale,"+");
  });
  viewport.addEventListener("blur", () => { cursor = null; markers.querySelector(".cursor-marker")?.remove(); });

  function setFocusMode(value) {
    focusMode = value;
    app.classList.toggle("focus-mode", value);
    const full = Boolean(document.fullscreenElement || value);
    const button = byId("fullscreenButton");
    labelButton(button, t(full ? "exitFull" : "full"));
    button.setAttribute("aria-pressed",String(full));
  }
  document.addEventListener("fullscreenchange", () => setFocusMode(false));
  byId("fullscreenButton").addEventListener("click", async () => {
    if (document.fullscreenElement === app) { await document.exitFullscreen(); return; }
    if (focusMode) { setFocusMode(false); return; }
    if (app.requestFullscreen) {
      try { await app.requestFullscreen(); return; } catch { /* Embedded frames can restrict native fullscreen. */ }
    }
    setFocusMode(true);
  });
  window.addEventListener("keydown", e => { if (e.key==="Escape" && focusMode && !dialog.open) setFocusMode(false); });

  function stopScore() {
    for (const oscillator of sounding) { oscillator.disconnect(); oscillator.stop(); }
    sounding.clear();
  }
  function playScore(encore) {
    if (!window.AudioContext) return;
    stopScore();
    audioContext ||= new AudioContext();
    if (audioContext.state==="suspended") void audioContext.resume().catch(() => {});
    const motif = [[329.63,0,.28],[392,.34,.16],[440,.55,.45],[392,1.08,.32]];
    const notes = encore ? [...motif,[293.66,1.62,.24],[329.63,1.93,.18],[392,2.18,.36],[261.63,2.66,.74]] : [[659.25,0,.17],[880,.10,.21]];
    for (const [frequency,delay,duration] of notes) {
      const start = audioContext.currentTime + delay + .015;
      const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
      oscillator.type = encore ? "triangle" : "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(.06,start+.015);
      gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
      oscillator.connect(gain).connect(audioContext.destination);
      sounding.add(oscillator);
      oscillator.onended = () => { sounding.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(start);
      oscillator.stop(start+duration+.01);
    }
  }
  function updateSound() {
    const button = byId("soundButton");
    labelButton(button, t(sound ? "soundOff" : "soundOn"));
    button.setAttribute("aria-pressed",String(sound));
    button.querySelector("use")?.setAttribute("href",sound ? "#i-sound" : "#i-muted");
  }
  byId("soundButton").addEventListener("click", () => {
    sound = !sound;
    updateSound();
    save();
    if (sound) playScore(false); else stopScore();
  });
  setupLanguages();
  route();
})();


