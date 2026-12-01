const bucket = "kgu-lost-photos";
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const maxBodyBytes = 2_015_000;
const maxPhotoBytes = 1_500_000;

class RequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function defaultKey(current: string, legacy: string): string {
  const bundled = Deno.env.get(current);
  return (bundled ? JSON.parse(bundled).default : "") || Deno.env.get(legacy) || "";
}

function setting() {
  const origin = Deno.env.get("KGU_SITE_ORIGIN") || "";
  const url = Deno.env.get("SUPABASE_URL") || "";
  const browserKeys = [
    defaultKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"),
    Deno.env.get("SUPABASE_ANON_KEY"),
  ].filter(Boolean);
  const adminKey = defaultKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  return { origin, url, browserKeys, adminKey };
}

async function readPayload(request: Request) {
  if (!request.body) throw new RequestError(400, "요청 내용이 비어 있어요.");
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBodyBytes) {
      await reader.cancel();
      throw new RequestError(413, "사진이 너무 커요. 더 작은 사진을 선택해 주세요.");
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    const data = JSON.parse(text + decoder.decode());
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw new RequestError(400, "요청 내용을 읽을 수 없어요.");
  }
}

function imageBytes(dataUrl: unknown) {
  const prefix = "data:image/jpeg;base64,";
  if (typeof dataUrl !== "string" || !dataUrl.startsWith(prefix)) {
    throw new RequestError(400, "JPEG 사진을 선택해 주세요.");
  }
  let data;
  try {
    data = Uint8Array.from(atob(dataUrl.slice(prefix.length)), (character) => character.charCodeAt(0));
  } catch {
    throw new RequestError(400, "사진을 읽을 수 없어요.");
  }
  if (data.byteLength > maxPhotoBytes) throw new RequestError(413, "사진이 너무 커요.");
  if (data[0] !== 255 || data[1] !== 216 || data[2] !== 255) {
    throw new RequestError(400, "JPEG 사진을 읽을 수 없어요.");
  }
  return data;
}

function client(url: string, key: string) {
  const headers: Record<string, string> = { apikey: key };
  if (!key.startsWith("sb_secret_")) headers.Authorization = "Bearer " + key;

  async function call(path: string, method: string, body?: BodyInit, contentType = "application/json") {
    return await fetch(url.replace(/\/$/, "") + path, {
      method,
      headers: { ...headers, "Content-Type": contentType },
      body,
      signal: AbortSignal.timeout(10000),
    });
  }

  async function rpc(name: string, data: unknown = {}) {
    const response = await call("/rest/v1/rpc/" + name, "POST", JSON.stringify(data));
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      if (error.code === "22023") throw new RequestError(400, error.message);
      if (["22P02", "22007", "22008", "23502", "23514"].includes(error.code)) {
        throw new RequestError(400, "입력한 값과 지도 위치를 확인해 주세요.");
      }
      throw new RequestError(503, "공유 저장소에 연결할 수 없어요.");
    }
    return await response.json();
  }

  async function removePhotos(paths: string[]) {
    const response = await call("/storage/v1/object/" + bucket, "DELETE", JSON.stringify({ prefixes: paths }));
    if (!response.ok) throw new Error("Storage removal failed");
  }

  return { call, rpc, removePhotos };
}

async function createPost(service: ReturnType<typeof client>, payload: Record<string, unknown>, password: string) {
  const { post, photo } = payload;
  if (!post || typeof post !== "object" || Array.isArray(post) || !("type" in post)) {
    throw new RequestError(400, "글 종류를 선택해 주세요.");
  }
  if (post.type !== "found" && post.type !== "lost") throw new RequestError(400, "글 종류를 선택해 주세요.");
  if (post.type === "found" && photo !== undefined) throw new RequestError(400, "주웠어요에는 사진을 넣을 수 없어요.");

  const id = crypto.randomUUID();
  const path = photo === undefined ? null : id + ".jpg";
  if (path) {
    const response = await service.call("/storage/v1/object/" + bucket + "/" + path, "POST", imageBytes(photo), "image/jpeg");
    if (!response.ok) throw new RequestError(503, "사진을 저장할 수 없어요.");
  }

  try {
    const saved = await service.rpc("kgu_create_post", { p_id: id, p_post: post, p_password: password, p_photo_path: path });
    return Array.isArray(saved) ? saved[0] : saved;
  } catch (error) {
    // A rejected input never created a row. A connection failure can have an unknown commit result.
    if (path && error instanceof RequestError && error.status === 400) {
      await service.removePhotos([path]).catch(() => {});
    }
    throw error;
  }
}

async function retryPhotoCleanup(service: ReturnType<typeof client>) {
  try {
    const paths = await service.rpc("kgu_pending_photos");
    if (Array.isArray(paths) && paths.length) {
      await service.removePhotos(paths);
      await service.rpc("kgu_finish_photo_cleanup", { p_paths: paths });
    }
  } catch {
    // Failed deletions stay queued for the next management request.
  }
}

Deno.serve(async (request: Request) => {
  const { origin, url, browserKeys, adminKey } = setting();
  const responseHeaders = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const respond = (value: unknown, status = 200) => Response.json(value, { status, headers: responseHeaders });
  if (!origin || !url || !browserKeys.length || !adminKey) {
    return respond({ error: "공유 서버 연결 설정이 필요해요." }, 503);
  }
  if (request.headers.get("Origin") !== origin) return respond({ error: "등록된 게시판 주소에서 이용해 주세요." }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: responseHeaders });
  if (request.method !== "POST") return respond({ error: "POST 요청을 사용해 주세요." }, 405);
  if (!browserKeys.includes(request.headers.get("apikey") ?? "")) return respond({ error: "게시판 연결 키를 확인해 주세요." }, 401);

  try {
    const payload = await readPayload(request);
    const { action, id, password } = payload;
    if (typeof password !== "string" || !/^[0-9]{4}$/.test(password)) {
      throw new RequestError(400, "비밀번호를 숫자 4자리로 입력해 주세요.");
    }

    const service = client(url, adminKey);
    if (action === "create") return respond({ post: await createPost(service, payload, password) }, 201);
    if ((action !== "resolve" && action !== "delete") || typeof id !== "string" || !uuidPattern.test(id)) {
      throw new RequestError(400, "관리할 글과 요청을 확인해 주세요.");
    }

    const result = await service.rpc("kgu_manage_post", { p_id: id, p_password: password, p_action: action });
    if (result.result === "resolved") return respond({ post: result.post });
    if (result.result === "deleted") {
      await retryPhotoCleanup(service);
      return respond({ deleted: true });
    }
    if (result.result === "missing") throw new RequestError(404, "이미 삭제되었거나 찾을 수 없는 글이에요.");
    if (result.result === "mismatch") throw new RequestError(403, "비밀번호가 일치하지 않아요.");
    if (result.result === "locked") throw new RequestError(429, "비밀번호 입력을 15분 뒤에 다시 시도해 주세요.");
    throw new RequestError(400, "비밀번호와 요청을 확인해 주세요.");
  } catch (error) {
    if (error instanceof RequestError) return respond({ error: error.message }, error.status);
    return respond({ error: "공유 저장소에 연결할 수 없어요. 목록을 확인한 뒤 다시 시도해 주세요." }, 503);
  }
});
