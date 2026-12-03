// Yuketang API client for the service worker (fault tolerant).
// Auth model (docs/活规格.md section 2): cookies via credentials:'include',
// bearer token captured from the Set-Auth response header (page side or our own
// responses). NOTE: the service worker cannot read page localStorage, hence the
// MAIN-world hook forwards Set-Auth tokens to us (MSG.AUTH_TOKEN).
import { BASE_URL, ENDPOINTS, HEADERS_H5, HEADERS_WEB } from '../shared/constants.js';
import { getSession, setSession } from '../shared/storage.js';
import { recordError } from './error-log.js';

// Timeout + exponential backoff retry. Keeps a flaky network or a sleeping
// service worker from turning into a hard failure.
async function fetchWithRetry(url, init, { retries = 2, timeoutMs = 15000 } = {}) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      return resp;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastErr || new Error('fetch failed');
}

export async function yktFetch(path, { method = 'GET', headers = {}, body, useBearer = false, timeoutMs = 15000, retries = 2, silent = false } = {}) {
  const token = await getSession('bearerToken');
  const finalHeaders = { ...headers };
  if (useBearer && token) finalHeaders.Authorization = `Bearer ${token}`;

  let resp;
  try {
    resp = await fetchWithRetry(
      BASE_URL + path,
      {
        method,
        headers: finalHeaders,
        credentials: 'include',
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      { retries, timeoutMs }
    );
  } catch (err) {
    if (!silent) await recordError('api', `请求失败 ${method} ${path}`, String(err));
    return { status: 0, json: null, ok: false, error: String(err) };
  }

  // Token refresh: the server hands out a new bearer on Set-Auth.
  const setAuth = resp.headers.get('Set-Auth');
  if (setAuth) await setSession({ bearerToken: setAuth });

  let json = null;
  try {
    json = await resp.json();
  } catch (_) {
    /* non-json response */
  }

  if (!resp.ok) {
    // silent: a plain not-logged-in 401 must not spam the error log every time a
    // popup opens (getStatus probes courseList). Only real failures get logged.
    const authMiss = resp.status === 401 || resp.status === 403;
    if (!silent && !authMiss) {
      await recordError('api', `HTTP ${resp.status} ${method} ${path}`, JSON.stringify(json || '').slice(0, 300));
    }
  }
  return { status: resp.status, json, ok: resp.ok && !!json && json.code === 0 };
}

export const api = {
  courseList: (opts = {}) => yktFetch(ENDPOINTS.courseList, { headers: HEADERS_WEB, ...opts }),
  onLesson: () => yktFetch(ENDPOINTS.onLesson, { headers: HEADERS_WEB }),
  // BUGFIX: ENDPOINTS.homeworkList is still unverified (docs/活规格.md §9). A bare
  // undefined path made every poll fetch BASE_URL+"undefined" -> "获取作业列表失败".
  // Guard it so an unconfigured endpoint is a no-op instead of an error storm.
  homeworkList: () =>
    ENDPOINTS.homeworkList
      ? yktFetch(ENDPOINTS.homeworkList, { headers: HEADERS_WEB, retries: 0 })
      : Promise.resolve({ status: 0, json: null, ok: false, error: 'homework endpoint unverified', unsupported: true }),
  activePresentation: (lessonId) =>
    yktFetch(`${ENDPOINTS.presentationActive}?lessonId=${encodeURIComponent(lessonId)}`, {
      headers: HEADERS_WEB,
      retries: 1,
    }),
  problemDetail: (problemId) => yktFetch(`${ENDPOINTS.problemDetail}?problemId=${encodeURIComponent(problemId)}`, { headers: HEADERS_H5, useBearer: true, retries: 0 }),
  // Rain Classroom "attendance" IS entering the classroom: this endpoint is what
  // the official web client calls on page open. Body carries the same `source`
  // fingerprint as the classroom URL (?source=), see reference/lazytool.
  lessonCheckin: (lessonId, classroomId, source = 5) =>
    yktFetch(ENDPOINTS.lessonCheckin, {
      method: 'POST',
      headers: HEADERS_H5,
      useBearer: true,
      body: {
        source: Number(source) || 5,
        lessonId,
        ...(classroomId ? { classroomId } : {}),
      },
    }),
  // ---- video study progress (刷课) ----
  videoHeartbeat: (heartbeats) =>
    fetch(`${BASE_URL}${ENDPOINTS.videoHeartbeat}`, {
      method: 'POST',
      headers: { ...HEADERS_WEB, 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ heart_data: heartbeats }),
    }).then(async (r) => ({ status: r.status, ok: r.ok, json: await r.json().catch(() => null) })),
  videoProgress: ({ userId, cid, classroomId, cardsId, vUrl, slide, videoType = 'ykt_cards' }) => {
    const q = new URLSearchParams({
      user_id: String(userId || ''),
      cid: String(cid || ''),
      video_type: videoType,
      classroom_id: String(classroomId || ''),
      cards_id: String(cardsId || ''),
      v_url: String(vUrl || ''),
      slide: String(slide || ''),
    });
    return yktFetch(`${ENDPOINTS.videoProgress}?${q.toString()}`, { headers: HEADERS_WEB, retries: 1 });
  },
  // dt is the server-side "answered at" anchor; helper-auto converts problemId to
  // a number because the server rejects string ids with a generic error.
  answerProblem: (problem, result, dt = Date.now()) =>
    yktFetch(ENDPOINTS.problemAnswer, {
      method: 'POST',
      headers: HEADERS_H5,
      useBearer: true,
      body: {
        problemId: Number(problem.problemId) || problem.problemId,
        problemType: Number(problem.problemType) || problem.problemType,
        dt,
        result,
      },
    }),
  retryProblem: (problem, result, dt = Date.now()) =>
    yktFetch(ENDPOINTS.problemRetry, {
      method: 'POST',
      headers: HEADERS_H5,
      useBearer: true,
      body: { problems: [{ problemId: Number(problem.problemId) || problem.problemId, problemType: Number(problem.problemType) || problem.problemType, dt, result }] },
    }),
};

