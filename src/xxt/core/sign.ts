// 签到执行。策略（HugMiRai/chaoxingsign 实测同款思路）：
//   1. 拉活动详情，拿教师指定位置 / 签到码；
//   2. stuSignajax 统一提交（普通签到忽略位置参数也能过，位置签到必须带）；
//   3. 失败 → 补 preSign 再试一次；
//   4. 仍失败 → 转人工通知（二维码 enc 十秒一变、滑块、拍照等不支持自动）。
import { API, LIMITS } from '../shared/constants';
import { logError, logInfo, logWarn } from '../shared/log';
import { getActiveInfo } from './api';
import type { Config } from '../shared/types';
import type { ActiveItem, SignOutcome } from '../shared/types';

export async function executeSign(active: ActiveItem, cfg: Config, uidHint: string): Promise<SignOutcome> {
  let info;
  try {
    info = await getActiveInfo(active.id);
  } catch (err) {
    await logWarn(`签到[${active.title}] 详情获取失败，仍尝试直接签`, { err: String(err) });
    info = undefined;
  }

  // 位置参数：教师指定位置优先，否则用户默认位置
  const params = new URLSearchParams({
    activeId: active.id,
    address: info?.locationText || cfg.locationText,
    latitude: info?.locationLatitude || cfg.latitude,
    longitude: info?.locationLongitude || cfg.longitude,
    fid: '0',
    appType: '15',
    ifTiJiao: '1',
  });
  if (info?.signcode) params.set('code', info.signcode);

  const first = await postSign(params);
  if (first === 'success') {
    await logInfo(`签到成功[${active.courseName}] ${active.title}`);
    return { ok: true, kind: 'success', detail: active.title };
  }

  // 兜底：补 preSign 再试（部分账号签到前必须预签到）
  const uid = uidHint || info?.uid || '';
  if (uid) {
    try {
      await fetch(API.preSign({ courseId: active.courseId, classId: active.classId, activeId: active.id, uid }), {
        credentials: 'include',
      });
      const retry = await postSign(params);
      if (retry === 'success') {
        await logInfo(`签到成功(preSign 兜底)[${active.courseName}] ${active.title}`);
        return { ok: true, kind: 'success', detail: active.title };
      }
    } catch (err) {
      await logWarn(`签到[${active.title}] preSign 兜底异常`, { err: String(err) });
    }
  }

  await logWarn(`签到失败[${active.courseName}] ${active.title}`, { resp: first.slice(0, 200) });
  return { ok: false, kind: 'failed', detail: first.slice(0, 120) };
}

async function postSign(params: URLSearchParams): Promise<string> {
  try {
    const resp = await fetch(API.sign, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: params.toString(),
    });
    return (await resp.text()).trim();
  } catch (err) {
    return `network-error: ${String(err).slice(0, 100)}`;
  }
}

/** 识别需要人工处理的签到类型提示（二维码/滑块/拍照）——由响应内容粗判 */
export function looksManual(resp: string): boolean {
  return /二维码|滑块|验证|拍照|人脸|频繁|refuse/i.test(resp);
}

export const SIGN_MANUAL_HINT =
  '检测到需人工处理的签到（二维码/滑块/拍照/验证）。请手动完成，插件不会代签。';
