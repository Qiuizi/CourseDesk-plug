// 刷课：视频学习进度上报（"正常观看"节奏）。
//
// Rain Classroom records study progress through a video-log heartbeat: the web
// client POSTs a batch of playback events (loadstart -> loadeddata -> play ->
// playing -> heartbeat...) to /video-log/heartbeat/. Progress per slide can be
// queried from /video-log/get_video_watch_progress.
//
// The event builder below is a pure function ported from the event sequence used
// by the reference implementation (reference/FkRain/new.ps1:703-768) so it can be
// unit tested (tests/study.test.mjs).
import { HEADERS_H5, ENDPOINTS } from '../shared/constants.js';
import { api, yktFetch } from './api-client.js';
import { recordError } from './error-log.js';
import { notifyAll } from './notifier.js';
import { getSession, getSettings, setSession } from '../shared/storage.js';

/**
 * Build a realistic playback event sequence.
 * @param p { userId, courseId, classroomId, lessonId, videoId, duration, intervalSec, startTs? }
 */
export function buildHeartbeatEvents(p) {
  const start = p.startTs || Date.now();
  const events = [];
  const seq = { n: 1 };
  const pg = `${p.videoId}_${start}`;

  const add = (et, cp, offsetMs) => {
    events.push({
      ts: String(start + offsetMs),
      i: 20,
      et,
      p: 'web',
      t: 'ykt_playback',
      u: p.userId,
      c: p.courseId,
      classroomid: p.classroomId,
      lob: 'ykt',
      v: p.videoId,
      fp: 0,
      tp: 0,
      d: 0,
      pg,
      n: 'ali-cdn.xuetangx.com',
      lesson_id: p.lessonId,
      source: 'ks',
      sp: 1,
      sq: seq.n++,
      cp: Math.round(cp * 1000) / 1000,
    });
  };

  // Opening sequence (same shape/timing as a real player start)
  add('loadstart', 0, 0);
  add('loadeddata', 0, 600);
  add('play', 0, 900);
  add('playing', 0, 920);
  add('waiting', 0, 1100);
  add('playing', 0, 1400);

  const interval = Math.max(5, Number(p.intervalSec) || 15);
  let current = interval;
  let offset = 2000;
  while (current <= p.duration) {
    add('heartbeat', Math.min(current, p.duration), offset);
    current += interval;
    offset += interval * 1000;
  }
  // Always finish at the video duration, even when it is shorter than one
  // heartbeat interval (otherwise a short clip never reports any progress).
  const beats = events.filter((e) => e.et === 'heartbeat');
  if (beats.length === 0 || beats[beats.length - 1].cp < p.duration) {
    add('heartbeat', p.duration, offset);
  }

  return events;
}

/**
 * Extract playable videos from a presentation payload.
 * Videos live in slides[].shapes[] with a playurl; file_type 1 == video.
 * Field names are not officially documented -> defensive, TODO(verify).
 */
export function extractVideos(presentationJson) {
  const out = [];
  const slides = presentationJson?.data?.slides || [];
  slides.forEach((slide, slideIndex) => {
    const shapes = slide?.shapes || slide?.shapelist || [];
    shapes.forEach((shape, shapeIndex) => {
      const playUrl = shape?.playurl || shape?.playUrl || shape?.video_url || shape?.url;
      if (!playUrl) return;
      const rawType = shape?.file_type ?? shape?.fileType;
      const duration = Number(shape?.duration ?? shape?.video_length ?? shape?.length ?? 0);
      let isVideo;
      if (rawType !== undefined && rawType !== null && rawType !== '') {
        isVideo = Number(rawType) === 1; // file_type 1 == video
      } else {
        // No type field: fall back to the URL extension / known duration.
        isVideo = /\.(mp4|m4s|webm|mov)(\?|$)/i.test(playUrl) || duration > 0;
      }
      if (!isVideo) return;
      out.push({
        slideIndex: slideIndex + 1,
        shapeIndex,
        playUrl,
        duration,
        videoId: String(shape?.id ?? shape?.objectid ?? `${slideIndex + 1}_${shapeIndex}`),
        title: shape?.name || slide?.title || `slide-${slideIndex + 1}`,
      });
    });
  });
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getIdentity() {
  const id = (await getSession('yktIdentity')) || {};
  return id;
}

/**
 * Report progress for one video. Pacing:
 *  - normal: sleep between batches like a real viewer (interval seconds)
 *  - fast:   send everything quickly (higher risk of looking abnormal)
 */
async function reportVideoProgress(ctx) {
  const settings = await getSettings();
  const events = buildHeartbeatEvents({
    userId: ctx.userId,
    courseId: ctx.courseId,
    classroomId: ctx.classroomId,
    lessonId: ctx.lessonId,
    videoId: ctx.videoId,
    duration: Math.max(1, Math.round(ctx.duration || 1)),
    intervalSec: settings.studyIntervalSec || 15,
  });

  const batchSize = Math.max(1, settings.studyBatchSize || 50);
  const paceDelay = settings.studyPace === 'fast' ? 200 : Math.min(3000, (settings.studyIntervalSec || 15) * 100);

  for (let i = 0; i < events.length; i += batchSize) {
    const chunk = events.slice(i, i + batchSize);
    const resp = await api.videoHeartbeat(chunk);
    if (!resp.ok) {
      await recordError('study', `心跳上报失败 http=${resp.status}`, JSON.stringify(resp.json || {}).slice(0, 300));
      return { ok: false, sent: i, total: events.length };
    }
    if (i + batchSize < events.length) await sleep(paceDelay);
  }
  await setSession({ studyLast: { videoId: ctx.videoId, at: Date.now(), lessonId: ctx.lessonId } });
  return { ok: true, sent: events.length };
}

/**
 * Full flow for one lesson: fetch presentation -> pick videos -> report progress.
 */
export async function runLessonStudy(lesson, { userId } = {}) {
  const settings = await getSettings();
  if (!settings.studyEnabled) return { ok: false, reason: '刷课未开启（设置页开启）' };

  const identity = await getIdentity();
  const uid = userId || identity.userId;
  if (!uid) {
    await recordError('study', '缺少 user_id（页面 Cookie 未捕获），无法上报进度');
    return { ok: false, reason: '缺少 user_id：请打开一次雨课堂页面' };
  }
  if (!lesson.presentationId) {
    await recordError('study', `缺少 presentationId，无法拉取课件（lesson ${lesson.lessonId}）`);
    return { ok: false, reason: '缺少 presentationId' };
  }

  const payload = await yktFetch(
    `${ENDPOINTS.presentationFetch}?presentation_id=${encodeURIComponent(lesson.presentationId)}`,
    { headers: HEADERS_H5, useBearer: true }
  );
  if (!payload || !payload.json || !payload.json.data) {
    await recordError('study', '课件数据拉取失败', JSON.stringify(payload?.json || {}).slice(0, 200));
    return { ok: false, reason: '课件数据拉取失败' };
  }

  const videos = extractVideos(payload.json);
  if (!videos.length) {
    await notifyAll('未发现视频', `${lesson.courseName || lesson.lessonId} 的课件里没有可上报的视频`, 'info');
    return { ok: true, videos: 0 };
  }

  let done = 0;
  for (const v of videos) {
    if (!v.duration) continue; // unknown length -> cannot pace safely
    const r = await reportVideoProgress({
      userId: uid,
      courseId: lesson.courseId,
      classroomId: lesson.classroomId,
      lessonId: lesson.lessonId,
      videoId: v.videoId,
      duration: v.duration,
    });
    if (r.ok) done++;
  }
  await notifyAll('刷课完成', `${lesson.courseName || ''}：上报 ${done}/${videos.length} 个视频`, 'info');
  return { ok: true, videos: videos.length, done };
}
