import { HttpError } from '../../middlewares/error.js';
import { ClassSession, Enrollment } from '../../models/learning.js';
import { oid } from '../../utils/http.js';

export const classRoom = (id: string) => `class:${id}`;

/** Chỉ giáo viên của lớp hoặc học viên đã đăng ký khóa (và chưa bị kick) được vào. */
export async function classAccess(classId: string | undefined, userId: string) {
  const session = await ClassSession.findById(oid(classId));
  if (!session) throw new HttpError(404, 'Class not found');
  const isTeacher = String(session.teacherId) === userId;
  if (!isTeacher) {
    if (session.bannedIds.some((b) => String(b) === userId)) {
      throw new HttpError(403, 'Removed from class', 'BANNED');
    }
    if (!(await Enrollment.exists({ userId, courseId: session.courseId }))) {
      throw new HttpError(403, 'Not enrolled', 'NOT_ENROLLED');
    }
  }
  return { session, isTeacher, muted: session.mutedIds.some((m) => String(m) === userId) };
}
