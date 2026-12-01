"use strict";

const lostAndFoundData = (() => {
  const posts = [
    {
      id: "found-01", type: "found", item_name: "핸드폰", category: "전자기기",
      place: "중앙도서관", time: "2026-11-30T15:20:00+09:00",
      storage: "도서관 안내데스크", storage_detail: "1층 출입구 옆",
      status: "찾는 중", created_at: "2026-11-30T15:40:00+09:00",
    },
    {
      id: "found-02", type: "found", item_name: "학생증", category: "카드·신분증",
      place: "학생회관", time: "2026-11-30T13:10:00+09:00",
      storage: "학생지원팀", storage_detail: "1층 방문 접수 창구",
      status: "찾는 중", created_at: "2026-11-30T13:35:00+09:00",
    },
    {
      id: "found-03", type: "found", item_name: "우산", category: "생활용품",
      place: "제1강의동", time: "2026-11-30T11:25:00+09:00",
      storage: "강의동 안내데스크", storage_detail: "1층 로비",
      status: "찾는 중", created_at: "2026-11-30T11:50:00+09:00",
    },
    {
      id: "found-04", type: "found", item_name: "이어폰", category: "전자기기",
      place: "중앙도서관", time: "2026-11-29T16:05:00+09:00",
      storage: "도서관 안내데스크", storage_detail: "1층 출입구 옆",
      status: "찾는 중", created_at: "2026-11-29T16:30:00+09:00",
    },
    {
      id: "found-05", type: "found", item_name: "지갑", category: "패션·소지품",
      place: "체육관", time: "2026-11-28T17:15:00+09:00",
      storage: "체육관 안내실", storage_detail: "정문 오른쪽",
      status: "해결됨", created_at: "2026-11-28T17:45:00+09:00",
    },
    {
      id: "found-06", type: "found", item_name: "책", category: "도서·문구",
      place: "제2강의동", time: "2026-11-27T14:20:00+09:00",
      storage: "강의동 안내데스크", storage_detail: "1층 로비",
      status: "찾는 중", created_at: "2026-11-27T14:55:00+09:00",
    },
    {
      id: "found-07", type: "found", item_name: "충전기", category: "전자기기",
      place: "제1강의동", time: "2026-11-26T12:40:00+09:00",
      storage: "강의동 안내데스크", storage_detail: "1층 로비",
      status: "해결됨", created_at: "2026-11-26T13:20:00+09:00",
    },
    {
      id: "found-08", type: "found", item_name: "열쇠", category: "생활용품",
      place: "학생회관", time: "2026-11-25T10:10:00+09:00",
      storage: "학생지원팀", storage_detail: "1층 방문 접수 창구",
      status: "찾는 중", created_at: "2026-11-25T10:30:00+09:00",
    },
    {
      id: "lost-01", type: "lost", item_name: "연보라색 무선 이어폰", category: "전자기기",
      place: "중앙도서관", time: "2026-11-30T14:00:00+09:00",
      description: "연보라색 무선 이어폰 케이스에 작은 노란 별 스티커가 붙어 있어요. 열람실 자리 주변에서 잃어버린 것 같아요.",
      contact: { type: "link", value: "https://example.invalid/lost/earbuds" },
      photo_url: "assets/earbuds.jpg", photo_alt: "노란 별 스티커가 붙은 연보라색 이어폰 케이스",
      status: "찾는 중", created_at: "2026-11-30T17:20:00+09:00",
    },
    {
      id: "lost-02", type: "lost", item_name: "투명 우산", category: "생활용품",
      place: "제1강의동", time: "2026-11-30T10:30:00+09:00",
      description: "남색 곡선 손잡이와 남색 테두리가 있는 투명 우산이에요. 로비 우산꽂이에 두고 온 것 같아요.",
      contact: { type: "email", value: "umbrella@example.invalid" },
      photo_url: "assets/umbrella.jpg", photo_alt: "남색 곡선 손잡이가 달린 투명 우산",
      status: "찾는 중", created_at: "2026-11-30T12:15:00+09:00",
    },
    {
      id: "lost-03", type: "lost", item_name: "크림색 텀블러", category: "생활용품",
      place: "학생회관", time: "2026-11-28T13:00:00+09:00",
      description: "크림색 몸통에 하늘색 뚜껑이 있고, 앞면에 작은 구름 스티커가 붙어 있어요.",
      contact: { type: "phone", value: "000-0000-0000" },
      photo_url: "assets/tumbler.jpg", photo_alt: "하늘색 뚜껑과 구름 스티커가 있는 크림색 텀블러",
      status: "해결됨", created_at: "2026-11-28T15:40:00+09:00",
    },
    {
      id: "lost-04", type: "lost", item_name: "초록색 스프링 노트", category: "도서·문구",
      place: "제2강의동", time: "2026-11-27T11:20:00+09:00",
      description: "검은색 스프링과 베이지색 고무줄이 달린 짙은 초록색 A5 노트예요. 강의실 뒷줄 책상에 두고 온 것 같아요.",
      contact: { type: "place", value: "제2강의동 1층 로비 안내데스크" },
      photo_url: "assets/notebook.jpg", photo_alt: "베이지색 고무줄이 달린 초록색 스프링 노트",
      status: "찾는 중", created_at: "2026-11-27T12:45:00+09:00",
    },
  ];

  const foundItems = {
    "핸드폰": "전자기기",
    "지갑": "패션·소지품",
    "카드": "카드·신분증",
    "학생증": "카드·신분증",
    "이어폰": "전자기기",
    "노트북·태블릿": "전자기기",
    "충전기": "전자기기",
    "열쇠": "생활용품",
    "가방": "패션·소지품",
    "우산": "생활용품",
    "옷": "패션·소지품",
    "책": "도서·문구",
    "기타": "기타",
  };
  const places = [...new Set(posts.map((post) => post.place))];
  const storageLocations = [...new Set(posts.filter((post) => post.type === "found").map((post) => post.storage))];
  const categories = [...new Set(Object.values(foundItems))];
  const contactTypes = ["link", "email", "phone", "place"];
  const campusPlaces = {
    "중앙도서관": [37.3017, 127.0328],
    "학생회관": [37.2988, 127.0357],
    "제1강의동": [37.3012, 127.0391],
    "제2강의동": [37.3005, 127.0295],
    "체육관": [37.3042, 127.0367],
  };
  posts.forEach((post, index) => {
    const [lat, lng] = campusPlaces[post.place];
    post.lat = lat + Math.floor(index / 4) * 0.00048;
    post.lng = lng + (index % 4) * 0.00054;
  });
  const mapBounds = { south: 37.29, north: 37.31, west: 127.02, east: 127.05 };
  let sharedPosts = [];
  let sharedVersion = 0;
  const storagePrefix = "kgu-lost-and-found:v2:";
  const newestFirst = (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at);
  const passwordPattern = /^[0-9]{4}$/;

  function readRecord(key) {
    try {
      const record = JSON.parse(localStorage.getItem(key));
      return record?.post?.id && record.credential ? record : null;
    } catch {
      return null;
    }
  }

  function localPosts() {
    const result = [];
    try {
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (!key?.startsWith(storagePrefix)) continue;
        const record = readRecord(key);
        if (record) result.push({ ...record.post, manageable: true });
      }
    } catch {
      // Keep the example board available when the browser blocks storage.
    }
    return result.sort(newestFirst);
  }

  function writeRecord(key, record) {
    try {
      localStorage.setItem(key, JSON.stringify(record));
    } catch (error) {
      if (error.name === "QuotaExceededError") {
        throw new Error("브라우저 저장 공간이 부족해요. 사진을 빼거나 작성한 글을 정리한 뒤 다시 시도해 주세요.");
      }
      throw new Error("브라우저에서 글을 저장할 수 없어요. 저장소 설정을 확인해 주세요.");
    }
  }

  async function hashPassword(password, salt) {
    if (!passwordPattern.test(password)) throw new Error("비밀번호를 숫자 4자리로 입력해 주세요.");
    if (!globalThis.crypto?.subtle) {
      throw new Error("이 브라우저에서 비밀번호를 처리할 수 없어요. 최신 Chrome에서 index.html을 열어 주세요.");
    }
    const key = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: new Uint8Array(salt), iterations: 100_000 },
      key, 256,
    );
    return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  function postFields(input) {
    const { type, place, time } = input;
    if (type !== "found" && type !== "lost") throw new Error("글 종류를 선택해 주세요.");
    if (!places.includes(place)) throw new Error("장소를 선택해 주세요.");
    if (!Number.isFinite(Date.parse(time))) throw new Error("날짜와 시간을 입력해 주세요.");
    const { lat, lng } = input;
    const hasPosition = Number.isFinite(lat) && Number.isFinite(lng)
      && lat >= mapBounds.south && lat <= mapBounds.north && lng >= mapBounds.west && lng <= mapBounds.east;
    if (!hasPosition && sharedBoard.enabled) throw new Error("캠퍼스 지도에서 물건의 위치를 선택해 주세요.");
    const common = { type, place, time, status: "찾는 중" };
    if (hasPosition) Object.assign(common, { lat, lng });

    if (type === "found") {
      if (!Object.hasOwn(foundItems, input.item)) throw new Error("물건 이름을 목록에서 골라 주세요.");
      if (!storageLocations.includes(input.storage)) throw new Error("보관처를 선택해 주세요.");
      const itemName = input.item === "기타" ? (input.other_item ?? "").trim() : input.item;
      if (!itemName || itemName.length > 30) throw new Error("물건 이름을 30자 이내로 입력해 주세요.");
      return {
        ...common,
        item_name: itemName, category: foundItems[input.item],
        storage: input.storage, storage_detail: (input.storage_detail ?? "").trim(),
      };
    }

    const itemName = (input.item_name ?? "").trim();
    if (!itemName || itemName.length > 60) throw new Error("물건 이름을 60자 이내로 입력해 주세요.");
    if (!categories.includes(input.category)) throw new Error("카테고리를 선택해 주세요.");
    const post = { ...common, item_name: itemName, category: input.category, description: (input.description ?? "").trim() };
    if (input.photo_url) {
      post.photo_url = input.photo_url;
      post.photo_alt = itemName + " 사진";
    }
    if (input.contact_type) {
      if (!contactTypes.includes(input.contact_type)) throw new Error("연락 방법을 다시 선택해 주세요.");
      const value = (input.contact_value ?? "").trim();
      if (!value || value.length > 200) throw new Error("연락 방법에 맞는 값을 200자 이내로 입력해 주세요.");
      post.contact = { type: input.contact_type, value };
    }
    return post;
  }

  async function verifyPassword(id, password) {
    const key = storagePrefix + id;
    const record = readRecord(key);
    if (!record) throw new Error("이 브라우저에서 관리할 수 있는 글을 찾지 못했어요.");
    const { salt, hash } = record.credential;
    if (await hashPassword(password, salt) !== hash) throw new Error("비밀번호가 일치하지 않아요.");
    const current = readRecord(key);
    if (!current || current.credential.hash !== hash) throw new Error("글을 다시 불러와 주세요.");
    return { key, record: current };
  }

  return {
    catalog: { foundItems, places, storageLocations, categories, mapBounds, campusPlaces },
    shared: sharedBoard.enabled,
    async refresh() {
      if (!sharedBoard.enabled) return;
      const version = sharedVersion;
      const result = await sharedBoard.load();
      if (version !== sharedVersion) return false;
      const changed = result.length !== sharedPosts.length || result.some((post, index) =>
        post.id !== sharedPosts[index].id || post.status !== sharedPosts[index].status
      );
      if (changed) sharedPosts = result;
      return changed;
    },
    getPosts(type) {
      const ownPosts = sharedBoard.enabled ? sharedPosts : localPosts();
      const allPosts = [...ownPosts, ...posts.slice().sort(newestFirst)];
      return allPosts.filter((post) => !type || post.type === type);
    },
    getPost(id) {
      if (sharedBoard.enabled) return sharedPosts.find((post) => post.id === id) ?? posts.find((post) => post.id === id);
      const record = readRecord(storagePrefix + id);
      return record ? { ...record.post, manageable: true } : posts.find((post) => post.id === id);
    },
    async createPost(input, password) {
      const fields = postFields(input);
      if (sharedBoard.enabled) {
        const { photo_url: photo, ...post } = fields;
        if (input.type === "found") post.item = input.item;
        const saved = await sharedBoard.mutate({ action: "create", post, password, photo });
        sharedVersion++;
        sharedPosts = [saved, ...sharedPosts.filter(({ id }) => id !== saved.id)];
        return saved;
      }
      const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await hashPassword(password, salt);
      const post = { ...fields, id: crypto.randomUUID(), created_at: new Date().toISOString() };
      writeRecord(storagePrefix + post.id, { post, credential: { salt, hash } });
      return { ...post, manageable: true };
    },
    async resolvePost(id, password) {
      if (sharedBoard.enabled) {
        const post = await sharedBoard.mutate({ action: "resolve", id, password });
        sharedVersion++;
        sharedPosts = sharedPosts.map((entry) => entry.id === id ? post : entry);
        return;
      }
      const { key, record } = await verifyPassword(id, password);
      record.post.status = "해결됨";
      writeRecord(key, record);
    },
    async deletePost(id, password) {
      if (sharedBoard.enabled) {
        await sharedBoard.mutate({ action: "delete", id, password });
        sharedVersion++;
        sharedPosts = sharedPosts.filter((post) => post.id !== id);
        return;
      }
      const { key } = await verifyPassword(id, password);
      localStorage.removeItem(key);
    },
  };
})();
