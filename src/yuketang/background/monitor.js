// On-lesson monitor: poll the "classrooms currently in session" endpoint and
// notify when a new lesson starts. P4 will add auto-open of the classroom page.
import { BASE_URL } from '../shared/constants.js';
import { api } from './api-client.js';
import { notify, setBadge } from './notifier.js';
import { getSession, getSettings, setSession } from '../shared/storage.js';

// Open the classroom page in a new tab. Entering the page + WS handshake is
// what the server records as web-side attendance (docs/活规格.md section 6).
async function openClassroom(lessonId, source) {
  const url = `${BASE_URL}/lesson/fullscreen/v3/${lessonId}?source=${encodeURIComponent(source || '5')}`;
  try {
    await chrome.tabs.create({ url, active: true });
    return true;
  } catch (_) {
    return false; // e.g. no browser window available; notification is the fallback
  }
}

function extractItems(json) {
  if (!json || json.code !== 0) return [];
  const d = json.data || {};
  // Confirmed shape: data.onLessonClassrooms[] (reference/Yuketang-JS/src/utils/on-lesson.ts:28-40)
  // TODO(verify): capture real payload; helper-auto also checks onLessonClassroads/result/data
  const list = d.onLessonClassrooms || d.onLessonClassroads || d.result || (Array.isArray(d) ? d : []);
  return Array.isArray(list) ? list : [];
}

export async function pollOnLesson() {
  const settings = await getSettings();
  if (!settings.monitorEnabled) {
    setBadge('');
    return;
  }

  let items = [];
  const r = await api.onLesson();
  if (!r.ok || !r.json) {
    // BUGFIX: a transient failure / 401 must NOT wipe the last on-lesson state,
    // otherwise the list flickers empty and the next success re-notifies every
    // class as "new". Keep previous ids and just refresh login flag.
    const wasLoggedIn = (await getSession('loggedIn')) ?? null;
    if (r.status === 401 || r.status === 403) await setSession({ loggedIn: false });
    else if (wasLoggedIn === null) await setSession({ loggedIn: false });
    return;
  }
  await setSession({ loggedIn: true });
  items = extractItems(r.json);

  const seeded = await getSession('monitorSeeded');
  const prevIds = (await getSession('onLessonIds')) || [];
  const ids = items.map((i) => String(i.lessonId));

  if (seeded) {
    const fresh = items.filter((i) => !prevIds.includes(String(i.lessonId)));
    for (const item of fresh) {
      if (settings.notifyOnLesson) {
        notify('课程开始', `${item.courseName || ''} - ${item.classroomName || ''}`.replace(/^ - $/, ''));
      }
      if (settings.autoEnterClassroom && item.lessonId) {
        if (settings.checkinMode === 'api') {
          // Rain Classroom attendance == entering the classroom; this is the same
          // endpoint the web client calls (reference/lazytool). No tab needed.
          const r = await api.lessonCheckin(item.lessonId, item.classroomId, settings.checkinSource);
          if (r.ok) {
            notify('已签到（接口）', `${item.courseName || ''} 进入课堂成功`);
          } else {
            notify('接口签到失败', '已回退为打开课堂页面');
            await openClassroom(item.lessonId, settings.checkinSource);
          }
        } else {
          await openClassroom(item.lessonId, settings.checkinSource);
        }
      }
    }
  } else {
    await setSession({ monitorSeeded: true });
  }

  await setSession({ onLessonIds: ids, onLesson: items });
  setBadge(items.length > 0 ? String(items.length) : '');
}

export async function startMonitorLoop() {
  const settings = await getSettings();
  await chrome.alarms.create('ykt-poll', {
    periodInMinutes: Math.max(0.5, Number(settings.monitorIntervalMin) || 0.5),
  });
  await pollOnLesson();
}

