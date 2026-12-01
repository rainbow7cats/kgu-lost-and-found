"use strict";

const sharedBoard = (() => {
  const { supabaseUrl, supabasePublishableKey } = kguSharedConfig;
  const baseUrl = supabaseUrl.trim().replace(/\/$/, "");
  const browserKey = supabasePublishableKey.trim();
  const enabled = Boolean(location.protocol !== "file:" && baseUrl && browserKey);
  const pageSize = 200;
  const restHeaders = { apikey: browserKey };
  if (browserKey.startsWith("eyJ")) restHeaders.Authorization = "Bearer " + browserKey;

  function publicPost(record) {
    const { photo_path, ...post } = record;
    if (photo_path) {
      post.photo_url = baseUrl + "/storage/v1/object/public/kgu-lost-photos/" + encodeURIComponent(photo_path);
      post.photo_alt = post.item_name + " 사진";
    }
    return { ...post, manageable: true };
  }

  async function load() {
    const posts = [];
    for (let offset = 0; ; offset += pageSize) {
      const query = new URLSearchParams({
        select: "id,type,item_name,category,place,time,storage,storage_detail,description,photo_path,contact,lat,lng,status,created_at",
        order: "created_at.desc,id.desc",
        limit: String(pageSize),
        offset: String(offset),
      });
      const response = await fetch(baseUrl + "/rest/v1/kgu_posts?" + query, {
        headers: restHeaders,
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error("공유 목록을 불러올 수 없어요.");
      const rows = await response.json();
      posts.push(...rows.map(publicPost));
      if (rows.length < pageSize) return posts;
    }
  }

  async function mutate(payload) {
    const response = await fetch(baseUrl + "/functions/v1/kgu-posts", {
      method: "POST",
      headers: { apikey: browserKey, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || "공유 저장소에서 작업을 처리할 수 없어요."), { status: response.status });
    return data.post ? publicPost(data.post) : null;
  }

  return { enabled, load, mutate };
})();
