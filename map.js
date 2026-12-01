"use strict";

const campusMap = (() => {
  const { mapBounds, campusPlaces } = lostAndFoundData.catalog;
  // Keep room for positions outside the campus center without crowding the buildings.
  const mapScale = [0.055, 0.18, 0.82, 0.945];
  const longitude = [mapBounds.west, 127.029, 127.0396, mapBounds.east];
  const latitude = [mapBounds.south, 37.2985, 37.3045, mapBounds.north];

  function project(value, from, to) {
    const limited = Math.max(from[0], Math.min(from.at(-1), value));
    const segment = from.findIndex((point) => point >= limited) - 1;
    const index = Math.max(0, segment);
    const fraction = (limited - from[index]) / (from[index + 1] - from[index]);
    return to[index] + fraction * (to[index + 1] - to[index]);
  }

  function positionOf(lat, lng) {
    return {
      x: project(lng, longitude, mapScale),
      y: 1 - project(lat, latitude, mapScale),
    };
  }

  function setPosition(element, { x, y }) {
    element.style.left = x * 100 + "%";
    element.style.top = y * 100 + "%";
  }

  function drawCampus(surface, choose) {
    for (const feature of ["grounds", "route-main", "route-branch", "field", "grove-north", "grove-south"]) {
      const shape = document.createElement("span");
      shape.className = "campus-feature " + feature;
      shape.setAttribute("aria-hidden", "true");
      surface.append(shape);
    }

    for (const [name, [lat, lng]] of Object.entries(campusPlaces)) {
      const building = document.createElement(choose ? "button" : "span");
      building.className = "campus-building";
      const label = document.createElement("span");
      label.className = "campus-building-label";
      label.textContent = name;
      building.append(label);
      setPosition(building, positionOf(lat, lng));
      if (choose) {
        building.type = "button";
        building.addEventListener("click", (event) => {
          event.stopPropagation();
          choose(lat, lng);
        });
      }
      surface.append(building);
    }
  }

  function marker(post, click) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "map-point";
    button.classList.add("point-" + post.type);
    button.dataset.postId = post.id;
    const type = post.type === "found" ? "주웠어요" : "찾아요";
    button.setAttribute("aria-label", post.item_name + " · " + post.place + " · " + type);
    button.title = post.item_name;
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      click(post.id);
    });
    return button;
  }

  function mount(element, { onPost, onPick }) {
    const surface = document.createElement("div");
    surface.className = "schematic-map";
    if (onPick) surface.classList.add("map-pickable");
    const markers = document.createElement("div");
    markers.className = "map-markers";
    drawCampus(surface, onPick ? choose : null);
    surface.append(markers);
    element.append(surface);

    let posts = [];
    let selection;
    let selectedId;

    function paint() {
      const { clientWidth: width, clientHeight: height } = surface;
      if (!width || !height) return;
      const focusedId = document.activeElement?.dataset.postId;
      markers.replaceChildren();
      if (selection) {
        const dot = document.createElement("span");
        dot.className = "map-selection";
        dot.setAttribute("aria-hidden", "true");
        setPosition(dot, positionOf(selection.lat, selection.lng));
        markers.append(dot);
      }

      const occupied = [];
      const surfaceBox = surface.getBoundingClientRect();
      const labels = [...surface.querySelectorAll(".campus-building-label")].map((label) => {
        const box = label.getBoundingClientRect();
        return {
          left: box.left - surfaceBox.left - 10, right: box.right - surfaceBox.left + 10,
          top: box.top - surfaceBox.top - 10, bottom: box.bottom - surfaceBox.top + 10,
        };
      });
      for (const post of posts) {
        const savedPosition = Number.isFinite(post.lat) && Number.isFinite(post.lng)
          ? [post.lat, post.lng]
          : campusPlaces[post.place];
        if (!savedPosition) continue;
        const node = marker(post, selectPost);
        const position = positionOf(...savedPosition);
        const point = separatePins(position.x * width, position.y * height, width, height, occupied, labels);
        occupied.push(point);
        setPosition(node, { x: point.x / width, y: point.y / height });
        node.setAttribute("aria-pressed", post.id === selectedId);
        markers.append(node);
        if (post.id === focusedId) node.focus({ preventScroll: true });
      }
    }

    function selectPost(id) {
      selectedId = id;
      for (const node of markers.querySelectorAll(".map-point")) {
        node.setAttribute("aria-pressed", node.dataset.postId === id);
      }
      onPost(id);
    }

    function choose(lat, lng) {
      selection = { lat, lng };
      onPick(selection);
      paint();
    }

    if (onPick) {
      surface.addEventListener("click", (event) => {
        const rect = surface.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        choose(project(1 - y, mapScale, latitude), project(x, mapScale, longitude));
      });
    }

    const resize = new ResizeObserver(paint);
    resize.observe(surface);

    return {
      setPosts(entries) {
        posts = entries;
        paint();
      },
      clearSelection() {
        selection = undefined;
        paint();
      },
    };
  }

  function separatePins(x, y, width, height, occupied, labels) {
    const spacing = 31;
    const margin = 16;
    const keepInside = (value, limit) => Math.max(margin, Math.min(limit - margin, value));
    const candidate = (offsetX, offsetY) => ({ x: keepInside(x + offsetX, width), y: keepInside(y + offsetY, height) });
    const open = (point) => occupied.every((other) => Math.hypot(other.x - point.x, other.y - point.y) >= spacing - 1)
      && labels.every((box) => point.x < box.left || point.x > box.right || point.y < box.top || point.y > box.bottom);
    const base = candidate(0, 0);
    if (open(base)) return base;

    const directions = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];
    for (const distance of [spacing, spacing * 2]) {
      for (const [horizontal, vertical] of directions) {
        const point = candidate(horizontal * distance, vertical * distance);
        if (open(point)) return point;
      }
    }
    return base;
  }

  return { mount };
})();
