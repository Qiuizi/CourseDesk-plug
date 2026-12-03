// Problem classification for differentiated handling (P3 answer engine will consume).
//
// Two data sources with very different semantics:
//  - classroom realtime problems arrive via WS `unlockproblem` carrying `limit`
//    (seconds; -1/0 means untimed) - these are the in-class quizzes
//  - homework / exam problems come from the exercise API family and carry
//    day-level deadlines - batch answering, no realtime pressure
//
// User-facing distinction requested:
//   1) in-class timed exercise   (5 min / 1 h / 2 h)
//   2) homework / exam           (deadline in days)
//   3) few-minute timed exercise (< 10 min)

const TIME_BUCKETS = {
  UNTIMED: 'untimed', // limit <= 0
  SHORT: 'short', // < 10 min: few-minute timed exercise
  MEDIUM: 'medium', // 10-60 min
  LONG: 'long', // >= 1 h
};

// Hard safety rules - deliberately NOT user-configurable.
const SAFETY = {
  // Exams are never auto-answered, even with every setting switched on.
  EXAM_NEVER_AUTO_ANSWER: true,
};

export const ITEM_KINDS = {
  QUIZ: 'quiz', // in-class quiz or hours-level exercise: DeepSeek may answer
  HOMEWORK: 'homework', // day-level deadline: batch answer allowed (soft-gated)
  EXAM: 'exam', // never auto-answer
};

export function classifyClassroomLimit(limitSec) {
  const n = Number(limitSec);
  if (!Number.isFinite(n) || n <= 0) {
    return { timed: false, bucket: TIME_BUCKETS.UNTIMED };
  }
  if (n < 600) return { timed: true, bucket: TIME_BUCKETS.SHORT };
  if (n < 3600) return { timed: true, bucket: TIME_BUCKETS.MEDIUM };
  return { timed: true, bucket: TIME_BUCKETS.LONG };
}


// Classify an item from the homework/exercise list API.
// The `type` field encoding is still unverified (docs/活规格.md section 9 capture
// gap), so several signals are checked. Callers must ALSO respect the soft gate
// (settings.homeworkAutoScope + in-class check) until the type field is confirmed.
//
// Policy (user requirement, 2026-10-14):
//   - exam                      -> NEVER auto-answer (hard rule), notify only
//   - homework with <= 12h left -> treated as an in-class quiz: DeepSeek may answer
//   - homework with day+ left   -> batch answer allowed, still soft-gated
//   - any homework/exam item is remind-first: never submitted on detection;
//     submission happens at T-20s before the deadline or after manual confirmation
export function classifyHomeworkItem(item = {}, now = Date.now()) {
  const type = String(item.type ?? item.exerciseType ?? '').toLowerCase();
  const isExam =
    SAFETY.EXAM_NEVER_AUTO_ANSWER && (/exam|考试/.test(type) || item.isExam === true);
  const deadline = Number(item.deadlineTs ?? item.ddl ?? item.deadline ?? 0);
  const hoursLeft = deadline > 0 ? (deadline - now) / 3600000 : Infinity;

  if (isExam) {
    return { kind: ITEM_KINDS.EXAM, autoAnswerAllowed: false, reason: '考试：永不自动作答（硬规则）' };
  }
  if (deadline > 0 && hoursLeft <= 12) {
    return {
      kind: ITEM_KINDS.QUIZ,
      autoAnswerAllowed: true,
      reason: `小时级截止（剩余 ${Math.max(0, hoursLeft).toFixed(1)} 小时），按随堂小测处理`,
    };
  }
  return { kind: ITEM_KINDS.HOMEWORK, autoAnswerAllowed: true, reason: '天级截止作业' };
}

// Remind-first submission policy for homework/exam items.
export const SUBMIT_POLICY = {
  // Never submit on detection. Submit at T-20s, or when the user confirms.
  SUBMIT_LEAD_SEC: 20,
  CONFIRM_REQUIRED: true,
};
