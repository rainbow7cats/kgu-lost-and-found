"use strict";

const { catalog, getPosts, getPost, createPost, resolvePost, deletePost, refresh, shared } = lostAndFoundData;
const tabs = [...document.querySelectorAll(".tab")];
const panel = document.querySelector("#post-panel");
const search = document.querySelector("#search");
const category = document.querySelector("#category");
const place = document.querySelector("#place");
const resetButton = document.querySelector("#reset-filters");
const list = document.querySelector("#post-list");
const emptyState = document.querySelector("#empty-state");
const listTitle = document.querySelector("#list-title");
const resultCount = document.querySelector("#result-count");
const template = document.querySelector("#post-template");
const detail = document.querySelector("#post-detail");
const detailFields = document.querySelector("#detail-fields");
const detailPhoto = document.querySelector("#detail-photo");
const pickupNote = document.querySelector("#pickup-note");
const newPostButton = document.querySelector("#new-post");
const editor = document.querySelector("#post-editor");
const editorForm = document.querySelector("#editor-form");
const editorKind = document.querySelector("#editor-kind");
const foundItem = document.querySelector("#found-item");
const otherItemField = document.querySelector("#other-item-field");
const contactSelect = document.querySelector("#post-contact");
const contactInput = document.querySelector("#contact-value");
const manager = document.querySelector("#post-manager");
const managerForm = document.querySelector("#manager-form");
const postActions = document.querySelector("#post-actions");
const listViewButton = document.querySelector("#list-view");
const mapViewButton = document.querySelector("#map-view");
const mapPanel = document.querySelector("#map-panel");
const mapCard = document.querySelector("#map-card");
const mapDetailButton = document.querySelector("#map-post-detail");
const pickerToggle = document.querySelector("#toggle-picker");
const pickerPanel = document.querySelector("#picker-panel");
const pickerSelection = document.querySelector("#picker-selection");
const sharedStatus = document.querySelector("#shared-status");
const typeLabels = { found: "주웠어요", lost: "찾아요" };
const contactLabels = { link: "링크", email: "이메일", phone: "전화번호", place: "교내 장소" };
const contactFields = {
  link: { inputType: "url", placeholder: "https://example.invalid/contact" },
  email: { inputType: "email", placeholder: "lost@example.invalid" },
  phone: { inputType: "tel", placeholder: "000-0000-0000" },
  place: { inputType: "text", placeholder: "예: 제2강의동 1층 안내데스크" },
};
let activeType = "found";
let editorType = "found";
let detailPostId;
let managementAction;
let boardMap;
let pickerMap;
let mapPostId;
let pickedPosition;
let refreshing = false;

const timeFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit",
});
const detailTimeFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit",
});

function addFilterOptions(select, values) {
  const uniqueValues = [...new Set(values)].sort((a, b) => a.localeCompare(b, "ko"));
  for (const value of uniqueValues) {
    select.add(new Option(value, value));
  }
}

function normalizeSearch(value) {
  return value.normalize("NFC").toLocaleLowerCase("ko").trim();
}

function matchesFilters(post, words) {
  if ((category.value && post.category !== category.value) ||
      (place.value && post.place !== place.value)) {
    return false;
  }

  const searchable = [post.item_name, post.category, post.place];
  if (post.type === "lost") {
    searchable.push(post.description);
  }
  const text = normalizeSearch(searchable.join(" "));
  return words.every((word) => text.includes(word));
}

function dateElement(time, format) {
  const element = document.createElement("time");
  element.dateTime = time;
  element.textContent = format.format(new Date(time));
  return element;
}

function setStatus(element, status) {
  element.textContent = status;
  element.classList.toggle("status-resolved", status === "해결됨");
}

function createCard(post) {
  const card = template.content.cloneNode(true);
  card.querySelector(".post-card").dataset.id = post.id;
  card.querySelector(".card-category").textContent = post.category;
  card.querySelector(".card-title").textContent = post.item_name;
  card.querySelector(".card-place").textContent = post.place;
  card.querySelector("time").replaceWith(dateElement(post.time, timeFormat));
  setStatus(card.querySelector(".status"), post.status);
  return card;
}

function renderList() {
  const words = normalizeSearch(search.value).split(/\s+/).filter(Boolean);
  const allPosts = getPosts();
  const posts = allPosts.filter((post) => post.type === activeType && matchesFilters(post, words));
  for (const tab of tabs) {
    const count = allPosts.filter((post) => post.type === tab.dataset.type).length;
    tab.querySelector(".tab-count").textContent = count;
  }
  listTitle.textContent = activeType === "found" ? "주운 물건" : "잃어버린 물건";
  resultCount.textContent = `${posts.length}건`;
  resetButton.hidden = !(search.value || category.value || place.value);
  list.replaceChildren(...posts.map(createCard));
  emptyState.hidden = posts.length !== 0;
  if (!mapPanel.hidden) {
    boardMap?.setPosts(allPosts.filter((post) => post.status === "찾는 중"));
    renderMapCard();
  }
}

function selectTab(nextTab) {
  activeType = nextTab.dataset.type;
  for (const tab of tabs) {
    const selected = tab === nextTab;
    tab.setAttribute("aria-selected", selected);
    tab.tabIndex = selected ? 0 : -1;
  }
  panel.setAttribute("aria-labelledby", nextTab.id);
  showView("list");
}

function clearFilters() {
  search.value = "";
  category.value = "";
  place.value = "";
}

function resetFilters() {
  clearFilters();
  renderList();
  search.focus();
}

function addDetailField(label, value, className = "") {
  const row = document.createElement("div");
  const term = document.createElement("dt");
  const description = document.createElement("dd");
  term.textContent = label;
  description.append(value);
  row.className = className;
  row.append(term, description);
  detailFields.append(row);
}

function addContactDetail(contact) {
  const kind = document.createElement("span");
  kind.className = "contact-kind";
  kind.textContent = contactLabels[contact.type];

  const value = document.createElement("span");
  value.textContent = contact.value;
  const contactMethod = document.createDocumentFragment();
  contactMethod.append(kind, value);
  addDetailField("연락 방법", contactMethod, "contact-field");
}

function showDetail(post) {
  detailPostId = post.id;
  const isFound = post.type === "found";
  const type = document.querySelector("#detail-type");
  type.textContent = typeLabels[post.type];
  type.classList.toggle("type-lost", !isFound);
  document.querySelector("#detail-title").textContent = post.item_name;
  setStatus(document.querySelector("#detail-status"), post.status);
  detailPhoto.replaceChildren();
  detailFields.replaceChildren();
  if (!isFound && post.photo_url) {
    const photo = document.createElement("img");
    photo.src = post.photo_url;
    photo.alt = post.photo_alt;
    detailPhoto.append(photo);
  }

  addDetailField(isFound ? "발견 장소" : "잃어버린 장소", post.place);
  addDetailField(isFound ? "발견 시간" : "잃어버린 시간", dateElement(post.time, detailTimeFormat));
  if (isFound) {
    addDetailField("보관처", post.storage, "storage-field");
    if (post.storage_detail) addDetailField("보관처 상세 위치", post.storage_detail);
  } else {
    addDetailField("카테고리", post.category);
    if (post.description) addDetailField("특징 설명", post.description);
    if (post.contact) addContactDetail(post.contact);
    addDetailField("등록 시간", dateElement(post.created_at, detailTimeFormat));
  }
  pickupNote.hidden = !isFound || post.status === "해결됨";
  postActions.hidden = !post.manageable;
  document.querySelector("#resolve-post").hidden = post.status === "해결됨";
  if (!detail.open) detail.showModal();
  detail.scrollTop = 0;
}

for (const tab of tabs) {
  tab.addEventListener("click", () => selectTab(tab));
}

document.querySelector(".tabs").addEventListener("keydown", (event) => {
  const focusedIndex = tabs.indexOf(event.target);
  if (focusedIndex === -1) return;

  const nextIndexes = {
    ArrowLeft: (focusedIndex - 1 + tabs.length) % tabs.length,
    ArrowRight: (focusedIndex + 1) % tabs.length,
    Home: 0,
    End: tabs.length - 1,
  };
  if (!Object.hasOwn(nextIndexes, event.key)) return;

  event.preventDefault();
  const nextTab = tabs[nextIndexes[event.key]];
  selectTab(nextTab);
  nextTab.focus();
});

addFilterOptions(category, catalog.categories);
addFilterOptions(place, catalog.places);
search.addEventListener("input", renderList);
category.addEventListener("change", renderList);
place.addEventListener("change", renderList);
resetButton.addEventListener("click", resetFilters);
list.addEventListener("click", (event) => {
  const card = event.target.closest(".post-card");
  if (!card) return;
  const post = getPost(card.dataset.id);
  if (post) showDetail(post);
  else renderList();
});

detail.addEventListener("close", () => {
  detailPhoto.replaceChildren();
  focusPost(detailPostId);
  detailPostId = undefined;
});

window.addEventListener("storage", renderList);

function focusPost(id) {
  if (!mapPanel.hidden) {
    (mapCard.hidden ? mapViewButton : mapDetailButton).focus();
    return;
  }
  const card = list.querySelector(`.post-card[data-id="${CSS.escape(id ?? "")}"]`);
  (card ?? newPostButton).focus();
}

function setFieldsetVisible(id, visible) {
  const fieldset = document.getElementById(id);
  fieldset.disabled = !visible;
  fieldset.hidden = !visible;
}

function toggleOtherItem() {
  const show = editorType === "found" && foundItem.value === "기타";
  otherItemField.hidden = !show;
  document.querySelector("#other-item").disabled = !show;
}

function updateContactField() {
  const contactType = contactSelect.value;
  const field = contactFields[contactType];
  document.querySelector("#contact-value-field").hidden = !field;
  contactInput.disabled = !field;
  contactInput.value = "";
  if (!field) return;

  document.querySelector("#contact-value-label").textContent = contactLabels[contactType];
  contactInput.type = field.inputType;
  contactInput.placeholder = field.placeholder;
}

function showFormError(form, message = "") {
  const error = form.querySelector(".form-error");
  error.textContent = message;
  error.hidden = !message;
  if (message) error.scrollIntoView({ block: "nearest" });
}

function openEditor() {
  editorForm.reset();
  editorKind.value = activeType;
  pickedPosition = undefined;
  pickerSelection.textContent = "";
  pickerMap?.clearSelection();
  pickerPanel.hidden = true;
  pickerToggle.setAttribute("aria-expanded", "false");
  pickerToggle.textContent = "지도에서 위치 선택";
  showFormError(editorForm);
  configureEditorType();
  editor.showModal();
  editor.scrollTop = 0;
}

function configureEditorType() {
  editorType = editorKind.value;
  const isFound = editorType === "found";
  setFieldsetVisible("found-fields", isFound);
  setFieldsetVisible("storage-fields", isFound);
  setFieldsetVisible("lost-name-fields", !isFound);
  setFieldsetVisible("lost-detail-fields", !isFound);
  toggleOtherItem();
  updateContactField();
  document.querySelector("#editor-title").textContent = typeLabels[editorType] + " 글쓰기";
  document.querySelector("#post-place-label").textContent = isFound ? "발견 장소" : "잃어버린 장소";
  document.querySelector("#post-time-label").textContent = isFound ? "발견 시간" : "잃어버린 시간 (대략)";
}

async function preparePhoto(file) {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type) || file.size > 10_000_000) {
    throw new Error("10MB 이하 JPEG, PNG, WebP 사진을 골라 주세요.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch {
    throw new Error("사진을 읽을 수 없어요. 다른 사진을 골라 주세요.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function bindDialogForm(dialog, form, submit) {
  const button = form.querySelector('[type="submit"]');
  const closeButton = dialog.querySelector(".detail-close");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;

    button.disabled = true;
    closeButton.disabled = true;
    form.setAttribute("aria-busy", "true");
    showFormError(form);
    try {
      await submit(new FormData(form));
    } catch (error) {
      showFormError(form, error.message);
    } finally {
      button.disabled = false;
      closeButton.disabled = false;
      form.removeAttribute("aria-busy");
    }
  });
  dialog.addEventListener("cancel", (event) => {
    if (button.disabled) event.preventDefault();
  });
  dialog.addEventListener("close", () => form.reset());
}

async function savePost(formData) {
  const { password, photo, ...fields } = Object.fromEntries(formData);
  if (shared && !pickedPosition) throw new Error("지도에서 위치를 선택해 주세요.");
  const input = { ...fields, ...pickedPosition, type: editorType, time: fields.time + ":00+09:00" };
  if (editorType === "lost" && photo?.size) input.photo_url = await preparePhoto(photo);
  const post = await createPost(input, password);
  clearFilters();
  selectTab(tabs.find((tab) => tab.dataset.type === post.type));
  editor.close();
  focusPost(post.id);
}

function openManager(action) {
  managementAction = action;
  const deleting = action === "delete";
  managerForm.reset();
  showFormError(managerForm);
  document.querySelector("#manager-title").textContent = deleting ? "글 삭제" : "해결 처리";
  document.querySelector("#manager-note").textContent = deleting
    ? "비밀번호를 확인하면 글이 삭제됩니다."
    : "비밀번호를 확인하면 글 상태가 해결됨으로 바뀝니다.";
  const submitButton = managerForm.querySelector('[type="submit"]');
  submitButton.textContent = deleting ? "삭제" : "해결 처리";
  submitButton.classList.toggle("action-danger", deleting);
  manager.showModal();
  manager.scrollTop = 0;
  document.querySelector("#manager-password").focus();
}

async function managePost(formData) {
  const id = detailPostId;
  const password = formData.get("password");
  const deleting = managementAction === "delete";
  if (deleting) await deletePost(id, password);
  else await resolvePost(id, password);

  renderList();
  manager.close();
  const updated = getPost(id);
  if (updated) {
    showDetail(updated);
    detail.querySelector(".detail-close").focus();
  } else {
    detail.close();
  }
}

for (const name of Object.keys(catalog.foundItems)) foundItem.add(new Option(name, name));
addFilterOptions(document.querySelector("#post-category"), catalog.categories);
addFilterOptions(document.querySelector("#post-place"), catalog.places);
addFilterOptions(document.querySelector("#post-storage"), catalog.storageLocations);
foundItem.addEventListener("change", toggleOtherItem);
contactSelect.addEventListener("change", updateContactField);
newPostButton.addEventListener("click", openEditor);
editorKind.addEventListener("change", configureEditorType);
newPostButton.hidden = false;
postActions.addEventListener("click", (event) => {
  const action = event.target.closest("button")?.dataset.action;
  if (action) openManager(action);
});
bindDialogForm(editor, editorForm, savePost);
bindDialogForm(manager, managerForm, managePost);

function renderMapCard() {
  const post = mapPostId && getPost(mapPostId);
  mapCard.hidden = !post || post.status !== "찾는 중";
  if (mapCard.hidden) return;
  document.querySelector("#map-post-title").textContent = post.item_name;
  document.querySelector("#map-post-place").textContent = post.place;
  document.querySelector("#map-post-time").replaceChildren(dateElement(post.time, timeFormat));
}

function showView(view) {
  const showMap = view === "map";
  panel.hidden = showMap;
  document.querySelector("#post-tabs").hidden = showMap;
  mapPanel.hidden = !showMap;
  mapViewButton.setAttribute("aria-pressed", showMap);
  listViewButton.setAttribute("aria-pressed", !showMap);

  if (showMap && !boardMap) {
    boardMap = campusMap.mount(document.querySelector("#board-map"), {
      onPost(id) {
        mapPostId = id;
        renderMapCard();
        mapCard.scrollIntoView({ block: "nearest" });
      },
    });
  }
  renderList();
}

function togglePicker() {
  const expanded = pickerPanel.hidden;
  pickerPanel.hidden = !expanded;
  pickerToggle.setAttribute("aria-expanded", expanded);
  pickerToggle.textContent = expanded ? "지도 접기" : pickedPosition ? "지도 위치 다시 선택" : "지도에서 위치 선택";
  if (!expanded) return;

  if (!pickerMap) {
    pickerMap = campusMap.mount(document.querySelector("#picker-map"), {
      onPick(position) {
        pickedPosition = position;
        pickerSelection.textContent = "위치를 선택했어요.";
      },
    });
  }
}

async function refreshShared() {
  if (refreshing || document.hidden) return;
  refreshing = true;
  try {
    const changed = await refresh();
    sharedStatus.hidden = true;
    if (changed) renderList();
  } catch {
    sharedStatus.textContent = "공유 글을 불러오지 못했어요. 연결을 확인하면 다시 불러옵니다.";
    sharedStatus.hidden = false;
  } finally {
    refreshing = false;
  }
}

listViewButton.addEventListener("click", () => showView("list"));
mapViewButton.addEventListener("click", () => showView("map"));
mapDetailButton.addEventListener("click", () => {
  const post = getPost(mapPostId);
  if (post) showDetail(post);
});
pickerToggle.addEventListener("click", togglePicker);
showView("map");

if (shared) {
  document.querySelector("#board-storage-note").textContent = "공유 글은 게시판을 여는 사람에게 보입니다. 작성할 때는 가상 정보를 사용해 주세요.";
  sharedStatus.textContent = "공유 글을 불러오는 중이에요.";
  sharedStatus.hidden = false;
  window.addEventListener("focus", refreshShared);
  document.addEventListener("visibilitychange", refreshShared);
  setInterval(refreshShared, 15000);
  refreshShared();
}
