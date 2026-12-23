import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { signInWithPopup } from 'firebase/auth';
import {
  auth,
  db,
  getCustomSchoolFirebase,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../firebase';
import {
  AuditLogEvent,
  ClassSection,
  PasswordResetRequest,
  ProvisionedUser,
  type SchoolFirebaseConfig,
  StudentLeaveRequest,
  TeacherAllocation,
  UserNotification,
} from '../types/markit';

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const DATE_KEY_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function sanitizeId(raw: string, fallback = 'item'): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned && ID_PATTERN.test(cleaned) ? cleaned : fallback;
}

function clampStr(raw: string | undefined | null, maxLen: number, fallback = ''): string {
  const val = (raw ?? fallback).trim();
  if (!val) return fallback.slice(0, maxLen);
  return val.slice(0, maxLen);
}

export function isFirebaseAdminActive(): boolean {
  return Boolean(auth.currentUser && auth.currentUser.emailVerified);
}

export async function ensureAdminMemberDoc() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const path = `admins/${user.uid}`;
  try {
    const ref = doc(db, 'admins', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: clampStr(user.email, 160, 'admin@markit.local'),
        name: clampStr(user.displayName, 120, 'Campus Admin & Principal'),
        role: 'admin',
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncClassAttendanceToFirestore(dateKey: string, cls: ClassSection) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !DATE_KEY_PATTERN.test(dateKey)) return;

  const safeClassId = sanitizeId(cls.id, 'cls');
  const dayPath = `attendance_days/${dateKey}`;
  const recordPath = `attendance_days/${dateKey}/records/${safeClassId}`;

  try {
    const presentCount = cls.students.filter((s) => s.status === 'P').length;
    const absentCount = cls.students.filter((s) => s.status === 'A').length;
    const leaveCount = cls.students.filter((s) => s.status === 'L').length;

    await setDoc(
      doc(db, 'attendance_days', dateKey),
      {
        dateKey,
        submittedCount: cls.status === 'marked' ? 1 : 0,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    const payload: Record<string, unknown> = {
      dateKey,
      classId: safeClassId,
      code: sanitizeId(cls.code, 'CLS').slice(0, 16),
      gradeLabel: clampStr(cls.gradeLabel, 64, 'Class'),
      teacherId: sanitizeId(cls.teacherId, 'teacher'),
      teacherName: clampStr(cls.teacherName, 120, 'Faculty'),
      status: cls.status,
      presentCount,
      absentCount,
      leaveCount,
      totalCount: cls.students.length,
      updatedAt: serverTimestamp(),
    };
    if (cls.submittedTime) payload.submittedTime = clampStr(cls.submittedTime, 40);
    if (cls.lastSyncedAt) payload.lastSyncedAt = clampStr(cls.lastSyncedAt, 40);

    await setDoc(doc(db, 'attendance_days', dateKey, 'records', safeClassId), payload);

    const batch = writeBatch(db);
    cls.students.slice(0, 100).forEach((stu) => {
      const safeSid = sanitizeId(stu.id, 'stu');
      const sDoc: Record<string, unknown> = {
        studentId: safeSid,
        name: clampStr(stu.name, 120, 'Student'),
        status: stu.status,
        updatedAt: serverTimestamp(),
      };
      if (stu.remark) sDoc.remark = clampStr(stu.remark, 240);
      if (stu.leaveReason) sDoc.leaveReason = clampStr(stu.leaveReason, 120);
      batch.set(
        doc(db, 'attendance_days', dateKey, 'records', safeClassId, 'students', safeSid),
        sDoc
      );
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${dayPath} -> ${recordPath}`);
  }
}

export async function syncNotificationToFirestore(notif: UserNotification) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeId = sanitizeId(notif.id, `NTF_${Date.now()}`);
  const path = `notifications/${safeId}`;
  try {
    await setDoc(doc(db, 'notifications', safeId), {
      id: safeId,
      targetUserId: sanitizeId(notif.targetUserId, 'ALL'),
      title: clampStr(notif.title, 120, 'Alert'),
      message: clampStr(notif.message, 400, 'Notification'),
      type: notif.type,
      read: Boolean(notif.read),
      createdAt: clampStr(notif.createdAt, 64, 'Now'),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function markFirestoreNotificationRead(notifId: string) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeId = sanitizeId(notifId);
  const path = `notifications/${safeId}`;
  try {
    await updateDoc(doc(db, 'notifications', safeId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal if notification was server-only
  }
}

export async function syncDirectoryUserToFirestore(u: ProvisionedUser) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || u.role === 'admin') return;
  const safeId = sanitizeId(u.id);
  const path = `directory/${safeId}`;
  try {
    const publicPayload: Record<string, unknown> = {
      id: safeId,
      role: u.role,
      name: clampStr(u.name, 120, safeId),
      className: clampStr(u.className, 64, 'Nursery'),
      sectionCode: clampStr(u.sectionCode, 32, 'NUR-A'),
      hasPassword: Boolean(u.hasPassword),
      ownerUid: user.uid,
      updatedAt: serverTimestamp(),
    };
    if (u.subject) publicPayload.subject = clampStr(u.subject, 80);

    await setDoc(doc(db, 'directory', safeId), publicPayload);

    if (u.guardianName || u.guardianContact) {
      const privatePayload: Record<string, unknown> = {
        ownerUid: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (u.guardianName) privatePayload.guardianName = clampStr(u.guardianName, 120);
      if (u.guardianContact) privatePayload.guardianContact = clampStr(u.guardianContact, 40);
      await setDoc(doc(db, 'directory', safeId, 'private', 'contact'), privatePayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncAuditLogToFirestore(evt: AuditLogEvent) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeId = sanitizeId(evt.id);
  const path = `audit_logs/${safeId}`;
  try {
    const ref = doc(db, 'audit_logs', safeId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const prevAck = Boolean(snap.data()?.acknowledged);
      if (!prevAck && evt.acknowledged) {
        await updateDoc(ref, { acknowledged: true });
      }
      return;
    }
    await setDoc(ref, {
      id: safeId,
      category: evt.category,
      badgeLabel: clampStr(evt.badgeLabel, 64, 'Log'),
      title: clampStr(evt.title, 120, 'Update'),
      target: clampStr(evt.target, 160, 'Campus'),
      actor: clampStr(evt.actor, 160, 'User'),
      changeSummary: clampStr(evt.changeSummary, 200, 'Synced'),
      reason: clampStr(evt.reason, 300, 'Live update'),
      acknowledged: Boolean(evt.acknowledged),
      timestamp: clampStr(evt.timestamp, 40, 'Now'),
      dateLabel: clampStr(evt.dateLabel, 64, 'Today'),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncLeaveRequestToFirestore(lr: StudentLeaveRequest) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeId = sanitizeId(lr.id);
  const path = `leave_requests/${safeId}`;
  try {
    await setDoc(doc(db, 'leave_requests', safeId), {
      id: safeId,
      studentId: sanitizeId(lr.studentId),
      studentName: clampStr(lr.studentName, 120, 'Student'),
      gradeSection: clampStr(lr.gradeSection, 80, 'Class'),
      type: lr.type,
      fromDate: clampStr(lr.fromDate, 32, 'Today'),
      toDate: clampStr(lr.toDate, 32, 'Today'),
      days: Math.max(1, Math.min(365, Number(lr.days) || 1)),
      reason: clampStr(lr.reason, 500, 'Leave request'),
      status: lr.status,
      ownerUid: user.uid,
      submittedAt: clampStr(lr.submittedAt, 64, 'Today'),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncTeacherAllocationToFirestore(alloc: TeacherAllocation) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeId = sanitizeId(alloc.teacherId);
  const path = `teacher_allocations/${safeId}`;
  try {
    await setDoc(doc(db, 'teacher_allocations', safeId), {
      teacherId: safeId,
      name: clampStr(alloc.name, 120, safeId),
      initials: clampStr(alloc.initials, 8, 'TR'),
      subject: clampStr(alloc.subject, 80, 'General'),
      wing: clampStr(alloc.wing, 80, 'Campus'),
      assignedSectionCodes: alloc.assignedSectionCodes.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncPasswordResetRequestToFirestore(reqItem: PasswordResetRequest) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeId = sanitizeId(reqItem.id);
  const path = `password_reset_requests/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      id: safeId,
      userId: sanitizeId(reqItem.userId),
      userName: clampStr(reqItem.userName, 120, 'User'),
      userRole: reqItem.userRole,
      className: clampStr(reqItem.className, 64, 'Campus'),
      source: reqItem.source,
      status: reqItem.status,
      requestedAt: clampStr(reqItem.requestedAt, 64, 'Today'),
      updatedAt: serverTimestamp(),
    };
    if (reqItem.reason) payload.reason = clampStr(reqItem.reason, 300);
    if (reqItem.resolvedAt) payload.resolvedAt = clampStr(reqItem.resolvedAt, 64);
    await setDoc(doc(db, 'password_reset_requests', safeId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncInitialClassesToFirestore(classes: ClassSection[], dateKey: string) {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const path = 'classes';
  try {
    const batch = writeBatch(db);
    classes.forEach((cls) => {
      const safeId = sanitizeId(cls.id);
      batch.set(doc(db, 'classes', safeId), {
        id: safeId,
        code: sanitizeId(cls.code).slice(0, 16),
        gradeLabel: clampStr(cls.gradeLabel, 64, 'Class'),
        sectionLabel: clampStr(cls.sectionLabel, 120, cls.gradeLabel),
        subject: clampStr(cls.subject, 80, 'Core'),
        room: clampStr(cls.room, 40, 'Room 101'),
        period: clampStr(cls.period, 40, 'Period 1'),
        timeRange: clampStr(cls.timeRange, 40, '08:00 - 08:45'),
        teacherId: sanitizeId(cls.teacherId, 'teacher014'),
        teacherName: clampStr(cls.teacherName, 120, 'Faculty'),
        totalStudents: Number(cls.totalStudents) || 0,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();

    for (const cls of classes) {
      await syncClassAttendanceToFirestore(dateKey, cls);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncWorkspaceSnapshotToFirestore(params: {
  dateKey: string;
  classes: ClassSection[];
  leaveRequests: StudentLeaveRequest[];
  auditLogs: AuditLogEvent[];
  teacherAllocations: TeacherAllocation[];
  passwordResetRequests: PasswordResetRequest[];
  notifications: UserNotification[];
  promptLogin?: boolean;
}): Promise<{ email: string; syncedClasses: number; syncedLeaves: number }> {
  if ((!auth.currentUser || !auth.currentUser.emailVerified) && params.promptLogin !== false) {
    await signInWithPopup(auth, googleProvider);
  }
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified Google Admin sign-in is required to sync with Cloud Firestore.');
  }

  await ensureAdminMemberDoc();
  await syncInitialClassesToFirestore(params.classes, params.dateKey);

  for (const alloc of params.teacherAllocations.slice(0, 60)) {
    await syncTeacherAllocationToFirestore(alloc);
  }
  for (const lr of params.leaveRequests.slice(0, 40)) {
    await syncLeaveRequestToFirestore(lr);
  }
  for (const pr of params.passwordResetRequests.slice(0, 25)) {
    await syncPasswordResetRequestToFirestore(pr);
  }
  for (const evt of params.auditLogs.slice(0, 25)) {
    await syncAuditLogToFirestore(evt);
  }
  for (const n of params.notifications.slice(0, 25)) {
    await syncNotificationToFirestore(n);
  }

  return {
    email: user.email || '',
    syncedClasses: params.classes.length,
    syncedLeaves: Math.min(40, params.leaveRequests.length),
  };
}

let autoSyncRunning = false;
export async function autoSyncActiveWorkspaceToFirestore(params: {
  schoolId?: string;
  schoolName?: string;
  schoolCode?: string;
  schoolFirebaseConfig?: SchoolFirebaseConfig | null;
  dateKey: string;
  classes: ClassSection[];
  leaveRequests: StudentLeaveRequest[];
  auditLogs: AuditLogEvent[];
  teacherAllocations: TeacherAllocation[];
  passwordResetRequests: PasswordResetRequest[];
  notifications: UserNotification[];
}) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (autoSyncRunning) return;

  // If this school has its own Firebase configured, store that school's data exclusively in its own Firebase!
  const customCfg = params.schoolFirebaseConfig;
  if (customCfg?.enabled && customCfg.projectId?.trim()) {
    if (!customCfg.apiKey?.trim() || !customCfg.appId?.trim() || !params.schoolId) {
      return;
    }
    autoSyncRunning = true;
    try {
      const handle = await getCustomSchoolFirebase(params.schoolId, customCfg);
      if (!handle.auth.currentUser || !handle.auth.currentUser.emailVerified) {
        return;
      }
      await syncWorkspaceToCustomSchoolFirestore({
        schoolId: params.schoolId,
        schoolName: params.schoolName || 'School Campus',
        schoolCode: params.schoolCode || 'MK',
        cfg: customCfg,
        dateKey: params.dateKey,
        classes: params.classes,
        leaveRequests: params.leaveRequests,
        auditLogs: params.auditLogs,
        teacherAllocations: params.teacherAllocations,
        passwordResetRequests: params.passwordResetRequests,
        notifications: params.notifications,
      });
    } catch {
      // keep background sync silent if popup/rules session expired
    } finally {
      autoSyncRunning = false;
    }
    return;
  }

  if (!isFirebaseAdminActive()) return;
  autoSyncRunning = true;
  try {
    const reachable = await testFirestoreConnection();
    if (!reachable) return;
    await syncWorkspaceSnapshotToFirestore({ ...params, promptLogin: false });
  } catch {
    // keep background sync silent if popup/rules session expired
  } finally {
    autoSyncRunning = false;
  }
}

export function subscribeFirestoreDailyAttendance(
  dateKey: string,
  onDayChange: (records: Array<{ classId: string; status: string; presentCount: number; absentCount: number; leaveCount: number }>) => void
): () => void {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !DATE_KEY_PATTERN.test(dateKey)) {
    return () => {};
  }
  const path = `attendance_days/${dateKey}/records`;
  return onSnapshot(
    collection(db, 'attendance_days', dateKey, 'records'),
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          classId: String(data.classId || d.id),
          status: String(data.status || 'pending'),
          presentCount: Number(data.presentCount || 0),
          absentCount: Number(data.absentCount || 0),
          leaveCount: Number(data.leaveCount || 0),
        };
      });
      onDayChange(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function parseFirebaseSnippetInput(rawText: string): Partial<SchoolFirebaseConfig> {
  const txt = (rawText || '').trim();
  const extract = (key: string): string => {
    const re = new RegExp(`["']?${key}["']?\\s*[:=]\\s*["']([^"']+)["']`, 'i');
    const m = re.exec(txt);
    return m?.[1]?.trim() || '';
  };
  const projectId = extract('projectId');
  const apiKey = extract('apiKey');
  const appId = extract('appId');
  const authDomain = extract('authDomain');
  const storageBucket = extract('storageBucket');
  const measurementId = extract('measurementId');
  const firestoreDatabaseId = extract('firestoreDatabaseId') || extract('databaseId');
  return {
    ...(projectId ? { projectId } : {}),
    ...(apiKey ? { apiKey } : {}),
    ...(appId ? { appId } : {}),
    ...(authDomain ? { authDomain } : {}),
    ...(storageBucket ? { storageBucket } : {}),
    ...(measurementId ? { measurementId } : {}),
    ...(firestoreDatabaseId ? { firestoreDatabaseId } : {}),
  };
}

export function buildSuggestedSchoolFirestoreRules(ownerEmail?: string): string {
  const emailGuard =
    ownerEmail && ownerEmail.trim()
      ? ` && request.auth.token.email == '${ownerEmail.trim().toLowerCase()}'`
      : '';
  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /markit_campuses/{schoolId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.token.email_verified == true${emailGuard};
    }
  }
}`;
}

export async function testCustomSchoolFirestoreConnection(
  schoolId: string,
  cfg: SchoolFirebaseConfig
): Promise<{ ok: true; email: string; projectId: string } | { ok: false; error: string }> {
  try {
    const handle = await getCustomSchoolFirebase(schoolId, cfg);
    if (!handle.auth.currentUser || !handle.auth.currentUser.emailVerified) {
      await signInWithPopup(handle.auth, handle.googleProvider);
    }
    const user = handle.auth.currentUser;
    if (!user || !user.emailVerified) {
      return { ok: false, error: 'Verified Google sign-in is required on your school Firebase project.' };
    }
    const safeSchool = sanitizeId(schoolId, 'school');
    const connRef = doc(handle.db, 'markit_campuses', safeSchool, 'meta', 'connection');
    await setDoc(
      connRef,
      {
        schoolId: safeSchool,
        projectId: cfg.projectId.trim(),
        verifiedEmail: user.email || cfg.ownerEmail || '',
        checkedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await getDocFromServer(connRef);
    return {
      ok: true,
      email: user.email || cfg.ownerEmail || '',
      projectId: cfg.projectId.trim(),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: msg.includes('permission') || msg.includes('PERMISSION_DENIED')
        ? 'Permission denied on your Firebase project. Publish the Firestore Security Rules shown below and verify with your Gmail.'
        : msg,
    };
  }
}

export async function syncWorkspaceToCustomSchoolFirestore(params: {
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  cfg: SchoolFirebaseConfig;
  dateKey: string;
  classes: ClassSection[];
  leaveRequests: StudentLeaveRequest[];
  auditLogs: AuditLogEvent[];
  teacherAllocations: TeacherAllocation[];
  passwordResetRequests: PasswordResetRequest[];
  notifications: UserNotification[];
}): Promise<{ email: string; syncedClasses: number; syncedLeaves: number; projectId: string }> {
  const handle = await getCustomSchoolFirebase(params.schoolId, params.cfg);
  if (!handle.auth.currentUser || !handle.auth.currentUser.emailVerified) {
    await signInWithPopup(handle.auth, handle.googleProvider);
  }
  const user = handle.auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified Google sign-in on the school Gmail is required to sync.');
  }

  const safeSchool = sanitizeId(params.schoolId, 'school');
  const totalStudents = params.classes.reduce((sum, c) => sum + (c.totalStudents || c.students.length), 0);

  await setDoc(
    doc(handle.db, 'markit_campuses', safeSchool, 'meta', 'campus'),
    {
      schoolId: safeSchool,
      schoolName: clampStr(params.schoolName, 140, 'School Campus'),
      schoolCode: clampStr(params.schoolCode, 32, 'MK'),
      projectId: params.cfg.projectId.trim(),
      ownerEmail: clampStr(user.email || params.cfg.ownerEmail, 160, ''),
      dateKey: DATE_KEY_PATTERN.test(params.dateKey) ? params.dateKey : 'today',
      classesCount: params.classes.length,
      teacherCount: params.teacherAllocations.length,
      totalStudents,
      syncedAt: serverTimestamp(),
    },
    { merge: true }
  );

  // Sync classes & daily attendance directly to school's own Firestore (chunked under 400 writes per batch)
  const batch = writeBatch(handle.db);
  let batchOps = 0;
  for (const cls of params.classes.slice(0, 120)) {
    const safeCid = sanitizeId(cls.id, 'cls');
    batch.set(
      doc(handle.db, 'markit_campuses', safeSchool, 'classes', safeCid),
      {
        id: safeCid,
        code: sanitizeId(cls.code, 'CLS').slice(0, 16),
        gradeLabel: clampStr(cls.gradeLabel, 64, 'Class'),
        sectionLabel: clampStr(cls.sectionLabel, 120, cls.gradeLabel),
        subject: clampStr(cls.subject, 80, 'Core'),
        teacherId: sanitizeId(cls.teacherId, 'teacher'),
        teacherName: clampStr(cls.teacherName, 120, 'Faculty'),
        totalStudents: Number(cls.totalStudents) || cls.students.length,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    batchOps++;

    const safeDay = DATE_KEY_PATTERN.test(params.dateKey) ? params.dateKey : 'latest';
    const presentCount = cls.students.filter((s) => s.status === 'P').length;
    const absentCount = cls.students.filter((s) => s.status === 'A').length;
    const leaveCount = cls.students.filter((s) => s.status === 'L').length;
    batch.set(
      doc(handle.db, 'markit_campuses', safeSchool, 'attendance', `${safeDay}_${safeCid}`),
      {
        dateKey: safeDay,
        classId: safeCid,
        gradeLabel: clampStr(cls.gradeLabel, 64, 'Class'),
        status: cls.status,
        presentCount,
        absentCount,
        leaveCount,
        totalCount: cls.students.length,
        students: cls.students.slice(0, 150).map((s) => ({
          id: sanitizeId(s.id, 'stu'),
          name: clampStr(s.name, 100, 'Student'),
          status: s.status,
          ...(s.remark ? { remark: clampStr(s.remark, 120) } : {}),
        })),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    batchOps++;
    if (batchOps >= 360) break;
  }

  for (const alloc of params.teacherAllocations.slice(0, 60)) {
    if (batchOps >= 420) break;
    const safeTid = sanitizeId(alloc.teacherId, 'teacher');
    batch.set(
      doc(handle.db, 'markit_campuses', safeSchool, 'teacher_allocations', safeTid),
      {
        teacherId: safeTid,
        name: clampStr(alloc.name, 120, safeTid),
        subject: clampStr(alloc.subject, 80, 'General'),
        wing: clampStr(alloc.wing, 80, 'Campus'),
        assignedSectionCodes: alloc.assignedSectionCodes.slice(0, 20),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    batchOps++;
  }

  for (const lr of params.leaveRequests.slice(0, 40)) {
    if (batchOps >= 470) break;
    const safeLid = sanitizeId(lr.id, 'lv');
    batch.set(
      doc(handle.db, 'markit_campuses', safeSchool, 'leave_requests', safeLid),
      {
        id: safeLid,
        studentId: sanitizeId(lr.studentId, 'stu'),
        studentName: clampStr(lr.studentName, 120, 'Student'),
        type: lr.type,
        fromDate: clampStr(lr.fromDate, 32, ''),
        toDate: clampStr(lr.toDate, 32, ''),
        days: Number(lr.days) || 1,
        status: lr.status,
        reason: clampStr(lr.reason, 400, ''),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    batchOps++;
  }

  await batch.commit();

  return {
    email: user.email || params.cfg.ownerEmail || '',
    syncedClasses: params.classes.length,
    syncedLeaves: Math.min(40, params.leaveRequests.length),
    projectId: params.cfg.projectId.trim(),
  };
}
