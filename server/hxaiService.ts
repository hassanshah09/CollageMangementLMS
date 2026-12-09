import crypto from 'node:crypto';
import {
  type Content,
  type FunctionDeclaration,
  GoogleGenAI,
  Type,
} from '@google/genai';
import {
  type HxAIChatMessage,
  type HxAIDocumentExport,
  type HxAIPendingAction,
  type HxAISummaryMetric,
  type HxAITablePayload,
  type HxAITeacherAnalysisResult,
  type HxAITeacherQuizResult,
} from '../src/types/markit.ts';
import { type MarkItStore, type StoredUserRecord } from './store.ts';

const HXAI_MODEL = 'gemini-4-hydrogen';

let sharedAiClient: GoogleGenAI | null = null;
let sharedAiKey = '';

function getAiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('Gemini API key is not configured on the server.');
  }
  if (!sharedAiClient || sharedAiKey !== apiKey) {
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    sharedAiKey = apiKey;
  }
  return sharedAiClient;
}

function getSafeUserDisplayName(u: StoredUserRecord): string {
  return u.nickname ? `${u.name || u.id} (${u.nickname})` : u.name || u.id;
}

function isProfileIncomplete(u: StoredUserRecord, store: MarkItStore): boolean {
  if (u.mustSetupProfile) return true;
  if (!u.name || u.name.trim().length < 2 || u.name === u.id) return true;
  const fields = store.getCustomProfileFields().filter(
    (f) => f.isRequired && (f.targetRole === 'all' || f.targetRole === u.role)
  );
  for (const f of fields) {
    const ans = u.customAnswers?.[f.id];
    if (!ans || !String(ans.value || '').trim()) return true;
  }
  return false;
}

function getMissingFieldsForUser(u: StoredUserRecord, store: MarkItStore): string[] {
  const missing: string[] = [];
  if (u.mustSetupProfile) missing.push('First-Login Profile Setup');
  if (!u.name || u.name.trim().length < 2 || u.name === u.id) missing.push('Full Name');
  if (u.role === 'student' && !u.guardianName) missing.push('Guardian Name');
  const fields = store.getCustomProfileFields().filter(
    (f) => f.isRequired && (f.targetRole === 'all' || f.targetRole === u.role)
  );
  for (const f of fields) {
    const ans = u.customAnswers?.[f.id];
    if (!ans || !String(ans.value || '').trim()) missing.push(f.label);
  }
  return missing;
}

// ==================== ADMIN TOOL DECLARATIONS & EXECUTION ====================

const ADMIN_TOOLS: FunctionDeclaration[] = [
  {
    name: 'get_school_overview',
    description:
      'Get real school-wide overview for the current school: student count, teacher count, active classes, incomplete profile count, fee challan summary, and leave queue.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        dateKey: {
          type: Type.STRING,
          description: 'Optional YYYY-MM-DD date key. Defaults to today.',
        },
      },
    },
  },
  {
    name: 'get_attendance_report',
    description:
      'Get student and teacher attendance reports: daily summary, absent students list, poor attendance students below threshold percentage, class comparison, or monthly trend.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reportType: {
          type: Type.STRING,
          description:
            'One of: daily_summary, absent_students, poor_attendance, class_comparison, monthly_trend, teacher_attendance',
        },
        dateKey: {
          type: Type.STRING,
          description: 'Optional YYYY-MM-DD date key for daily_summary, absent_students, or teacher_attendance.',
        },
        className: {
          type: Type.STRING,
          description: 'Optional class/grade filter such as "Class 5" or "Nursery".',
        },
        thresholdPercent: {
          type: Type.NUMBER,
          description: 'Threshold percentage for poor_attendance (default 75).',
        },
      },
    },
  },
  {
    name: 'get_teacher_report',
    description:
      'Get teacher directory summary, assigned classes, assigned subjects, uploaded course/assignment counts, and teacher attendance rate. Never includes passwords.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        teacherQuery: {
          type: Type.STRING,
          description: 'Optional teacher ID, name, or nickname filter.',
        },
        dateKey: {
          type: Type.STRING,
          description: 'Optional YYYY-MM-DD date key.',
        },
      },
    },
  },
  {
    name: 'get_student_report',
    description:
      'Get student details, attendance stats, assignment submission status, leave quota, or list students with incomplete profiles.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        studentQuery: {
          type: Type.STRING,
          description: 'Optional student ID, name, or nickname.',
        },
        className: {
          type: Type.STRING,
          description: 'Optional class/grade filter.',
        },
        onlyIncompleteProfiles: {
          type: Type.BOOLEAN,
          description: 'If true, returns only students whose profiles or required fields are incomplete.',
        },
      },
    },
  },
  {
    name: 'get_class_summary',
    description:
      'Get class-by-class totals, enrolled student counts, class incharges, daily attendance status, and subject counts.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        className: {
          type: Type.STRING,
          description: 'Optional class/grade filter.',
        },
        dateKey: {
          type: Type.STRING,
          description: 'Optional YYYY-MM-DD date key.',
        },
      },
    },
  },
  {
    name: 'get_academic_materials',
    description:
      'Get uploaded courses, syllabus materials, assignments, quiz deadlines, and student submission/grading counts.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        className: {
          type: Type.STRING,
          description: 'Optional class/grade filter.',
        },
        onlyAssignments: {
          type: Type.BOOLEAN,
          description: 'If true, only return assignments/quizzes with submission counts.',
        },
      },
    },
  },
  {
    name: 'propose_school_action',
    description:
      'Propose a state-modifying operation for Admin confirmation before executing. Never modifies data immediately; returns a confirmation prompt to the user.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        actionType: {
          type: Type.STRING,
          description:
            'One of: mark_attendance, create_announcement, send_class_reminder, resolve_leave',
        },
        title: {
          type: Type.STRING,
          description: 'Short clear title of the proposed action.',
        },
        summary: {
          type: Type.STRING,
          description: 'Clear summary of what will happen when the Admin confirms.',
        },
        classIdOrCode: {
          type: Type.STRING,
          description: 'Class ID or code (for mark_attendance or send_class_reminder).',
        },
        studentId: {
          type: Type.STRING,
          description: 'Student ID (for mark_attendance).',
        },
        attendanceStatus: {
          type: Type.STRING,
          description: 'P, A, or L (for mark_attendance).',
        },
        dateKey: {
          type: Type.STRING,
          description: 'YYYY-MM-DD date key.',
        },
        announcementTitle: {
          type: Type.STRING,
          description: 'Announcement headline (for create_announcement).',
        },
        announcementMessage: {
          type: Type.STRING,
          description: 'Announcement body text (for create_announcement).',
        },
        targetAudience: {
          type: Type.STRING,
          description: 'all, teachers, or students (for create_announcement).',
        },
        leaveRequestId: {
          type: Type.STRING,
          description: 'Leave request ID (for resolve_leave).',
        },
        leaveDecision: {
          type: Type.STRING,
          description: 'Approved or Rejected (for resolve_leave).',
        },
      },
      required: ['actionType', 'title', 'summary'],
    },
  },
  {
    name: 'generate_markit_document',
    description:
      'Generate a structured, downloadable MarkIt institutional document (exportable by the user as PDF, Word .doc, Excel .xlsx, or PNG) strictly from real MarkIt school records (attendance reports, class rosters, fee/leave summaries, notices, academic overviews). NEVER use for general outside knowledge or student assignment solutions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Document title, e.g. "Class 5 Monthly Attendance Report".',
        },
        subtitle: {
          type: Type.STRING,
          description: 'Optional subtitle such as school term, class, or date range.',
        },
        documentType: {
          type: Type.STRING,
          description: 'Category label e.g. "Attendance Report", "Academic Summary", "Admin Notice".',
        },
        sections: {
          type: Type.ARRAY,
          description: 'Structured narrative sections (headings, body text, optional bullet list).',
          items: {
            type: Type.OBJECT,
            properties: {
              heading: { type: Type.STRING },
              body: { type: Type.STRING },
              bullets: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['heading'],
          },
        },
        tableTitle: {
          type: Type.STRING,
          description: 'Optional table title if tabular rows are included.',
        },
        tableColumns: {
          type: Type.ARRAY,
          description: 'Optional column headers for table / Excel export.',
          items: { type: Type.STRING },
        },
        tableRowsJson: {
          type: Type.STRING,
          description: 'Optional JSON string representing array of rows (Array<Array<string|number>>) matching tableColumns.',
        },
        fileName: {
          type: Type.STRING,
          description: 'Clean filename base without extension.',
        },
      },
      required: ['title', 'sections'],
    },
  },
];

interface AdminToolExecutionBundle {
  result: Record<string, unknown>;
  table?: HxAITablePayload;
  documentExport?: HxAIDocumentExport;
  summaryMetrics?: HxAISummaryMetric[];
  pendingAction?: HxAIPendingAction;
}

function executeAdminTool(
  toolName: string,
  args: Record<string, unknown>,
  store: MarkItStore,
  defaultDateKey: string
): AdminToolExecutionBundle {
  const dateKey =
    typeof args.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.dateKey)
      ? args.dateKey
      : defaultDateKey;
  const users = store.getUsers();
  const students = users.filter((u) => u.role === 'student');
  const teachers = users.filter((u) => u.role === 'teacher');

  if (toolName === 'get_school_overview') {
    const classes = store.getClassesForDate(dateKey);
    const marked = classes.filter((c) => c.status === 'marked');
    const pending = classes.filter((c) => c.status !== 'marked');
    const incompleteStudents = students.filter((s) => isProfileIncomplete(s, store));
    const incompleteTeachers = teachers.filter((t) => isProfileIncomplete(t, store));
    const ws = store.getWorkspaceForUser(
      users.find((u) => u.role === 'admin') || users[0],
      dateKey,
      undefined,
      { includeYearAnalytics: false }
    );
    const pendingLeaves = (ws.leaveRequests || []).filter((l) => l.status === 'Pending').length;
    const unpaidChallans = (ws.feeChallans || []).filter((f) => f.status !== 'Paid').length;

    const summaryMetrics: HxAISummaryMetric[] = [
      { label: 'Total Students', value: students.length, tone: 'neutral' },
      { label: 'Total Teachers', value: teachers.length, tone: 'neutral' },
      { label: 'Classes Marked', value: `${marked.length} / ${classes.length}`, tone: 'success' },
      { label: 'Incomplete Profiles', value: incompleteStudents.length + incompleteTeachers.length, tone: incompleteStudents.length > 0 ? 'warning' : 'success' },
    ];

    const byGradeMap = new Map<string, { students: number; incomplete: number; markedClasses: number; totalClasses: number }>();
    for (const st of students) {
      const g = st.className || 'Unassigned';
      const entry = byGradeMap.get(g) || { students: 0, incomplete: 0, markedClasses: 0, totalClasses: 0 };
      entry.students++;
      if (isProfileIncomplete(st, store)) entry.incomplete++;
      byGradeMap.set(g, entry);
    }
    for (const c of classes) {
      const g = c.gradeLabel || c.code;
      const entry = byGradeMap.get(g) || { students: 0, incomplete: 0, markedClasses: 0, totalClasses: 0 };
      entry.totalClasses++;
      if (c.status === 'marked') entry.markedClasses++;
      byGradeMap.set(g, entry);
    }

    const rows = Array.from(byGradeMap.entries()).map(([grade, info]) => [
      grade,
      info.students,
      info.incomplete,
      info.totalClasses,
      info.markedClasses,
    ]);

    const table: HxAITablePayload = {
      title: `School Class-Wise Enrollment & Status (${dateKey})`,
      sheetName: 'School Overview',
      fileName: `HxAI-School-Overview-${dateKey}.xlsx`,
      columns: ['Class / Grade', 'Students', 'Incomplete Profiles', 'Sections', 'Roll Calls Done'],
      rows,
    };

    return {
      summaryMetrics,
      table,
      result: {
        dateKey,
        totalStudents: students.length,
        totalTeachers: teachers.length,
        totalClasses: classes.length,
        markedClasses: marked.length,
        pendingClasses: pending.length,
        incompleteStudentProfiles: incompleteStudents.length,
        incompleteTeacherProfiles: incompleteTeachers.length,
        pendingLeaveRequests: pendingLeaves,
        unpaidFeeChallans: unpaidChallans,
        gradeBreakdown: rows,
      },
    };
  }

  if (toolName === 'get_attendance_report') {
    const reportType = String(args.reportType || 'daily_summary');
    const classFilter = typeof args.className === 'string' ? args.className.trim().toLowerCase() : '';
    const classes = store.getClassesForDate(dateKey).filter(
      (c) =>
        !classFilter ||
        c.gradeLabel.toLowerCase().includes(classFilter) ||
        c.code.toLowerCase().includes(classFilter)
    );

    if (reportType === 'absent_students') {
      const absentRows: Array<Array<string | number>> = [];
      for (const c of classes) {
        if (c.status !== 'marked') continue;
        for (const s of c.students) {
          if (s.status === 'A' || s.status === 'L') {
            absentRows.push([
              s.id,
              s.name,
              c.gradeLabel,
              s.status === 'A' ? 'Absent' : 'Leave',
              s.leaveReason || s.remark || '—',
              c.teacherName,
            ]);
          }
        }
      }
      const table: HxAITablePayload = {
        title: `Absent & Leave Students (${dateKey})`,
        sheetName: 'Absent Students',
        fileName: `HxAI-Absent-Students-${dateKey}.xlsx`,
        columns: ['Student ID', 'Student Name', 'Class', 'Status', 'Reason / Note', 'Class Teacher'],
        rows: absentRows,
      };
      return {
        summaryMetrics: [
          { label: 'Date', value: dateKey },
          { label: 'Absent / Leave Count', value: absentRows.length, tone: absentRows.length > 0 ? 'warning' : 'success' },
          { label: 'Marked Classes', value: classes.filter((c) => c.status === 'marked').length },
        ],
        table,
        result: {
          dateKey,
          count: absentRows.length,
          students: absentRows.slice(0, 60),
        },
      };
    }

    if (reportType === 'poor_attendance') {
      const threshold = Number(args.thresholdPercent) || 75;
      const ya = store.getYearAnalytics();
      const poor = ya.students
        .filter((s) => (!classFilter || s.className.toLowerCase().includes(classFilter)) && s.totalMarkedDays > 0 && s.attendanceRate < threshold)
        .sort((a, b) => a.attendanceRate - b.attendanceRate);
      const rows = poor.map((s) => [
        s.studentId,
        s.studentName,
        s.className,
        s.presentDays,
        s.absentDays,
        s.leaveDays,
        `${s.attendanceRate.toFixed(1)}%`,
      ]);
      const table: HxAITablePayload = {
        title: `Students Below ${threshold}% Attendance (${ya.year})`,
        sheetName: 'Poor Attendance',
        fileName: `HxAI-Poor-Attendance-${ya.year}.xlsx`,
        columns: ['Student ID', 'Name', 'Class', 'Present', 'Absent', 'Leave', 'Attendance %'],
        rows,
      };
      return {
        summaryMetrics: [
          { label: 'Threshold', value: `< ${threshold}%` },
          { label: 'Flagged Students', value: poor.length, tone: poor.length > 0 ? 'danger' : 'success' },
          { label: 'School Avg Rate', value: `${ya.overallRate.toFixed(1)}%` },
        ],
        table,
        result: {
          year: ya.year,
          threshold,
          flaggedCount: poor.length,
          students: rows.slice(0, 60),
        },
      };
    }

    if (reportType === 'monthly_trend') {
      const ya = store.getYearAnalytics();
      const rows = ya.monthlyCatalog.map((m) => [
        m.label,
        m.present,
        m.absent,
        m.leave,
        `${m.rate.toFixed(1)}%`,
      ]);
      const table: HxAITablePayload = {
        title: `Monthly Attendance Breakdown (${ya.year})`,
        sheetName: 'Monthly Trend',
        fileName: `HxAI-Monthly-Attendance-${ya.year}.xlsx`,
        columns: ['Month', 'Present Marks', 'Absent Marks', 'Leave Marks', 'Attendance %'],
        rows,
      };
      return {
        summaryMetrics: [
          { label: 'Year', value: ya.year },
          { label: 'Overall Present', value: ya.overallPresent, tone: 'success' },
          { label: 'Overall Absent', value: ya.overallAbsent, tone: 'danger' },
          { label: 'Annual Rate', value: `${ya.overallRate.toFixed(1)}%` },
        ],
        table,
        result: {
          year: ya.year,
          overallRate: ya.overallRate,
          monthlyCatalog: ya.monthlyCatalog,
        },
      };
    }

    if (reportType === 'teacher_attendance') {
      const tAtt = store.getTeacherAttendanceForDate(dateKey);
      const rows = tAtt.map((r) => [
        r.teacherId,
        r.teacherName,
        r.status,
        r.checkInTime || '—',
        r.isLate ? 'Yes' : 'No',
        r.note || '—',
      ]);
      const presentCnt = tAtt.filter((r) => r.status === 'Present' || r.status === 'Late').length;
      const table: HxAITablePayload = {
        title: `Teacher Attendance Report (${dateKey})`,
        sheetName: 'Teacher Attendance',
        fileName: `HxAI-Teacher-Attendance-${dateKey}.xlsx`,
        columns: ['Teacher ID', 'Name', 'Status', 'Check-In', 'Late', 'Note'],
        rows,
      };
      return {
        summaryMetrics: [
          { label: 'Date', value: dateKey },
          { label: 'Total Faculty', value: teachers.length },
          { label: 'Present / Late', value: presentCnt, tone: 'success' },
          { label: 'Recorded Entries', value: tAtt.length },
        ],
        table,
        result: {
          dateKey,
          totalTeachers: teachers.length,
          presentCount: presentCnt,
          records: rows.slice(0, 60),
        },
      };
    }

    // daily_summary or class_comparison
    let totalP = 0;
    let totalA = 0;
    let totalL = 0;
    const rows = classes.map((c) => {
      const p = c.students.filter((s) => s.status === 'P').length;
      const a = c.students.filter((s) => s.status === 'A').length;
      const l = c.students.filter((s) => s.status === 'L').length;
      if (c.status === 'marked') {
        totalP += p;
        totalA += a;
        totalL += l;
      }
      const rate = c.totalStudents > 0 && c.status === 'marked' ? `${((p / c.totalStudents) * 100).toFixed(1)}%` : 'Pending';
      return [
        c.gradeLabel,
        c.teacherName,
        c.status === 'marked' ? 'Marked' : 'Pending',
        c.totalStudents,
        c.status === 'marked' ? p : 0,
        c.status === 'marked' ? a : 0,
        c.status === 'marked' ? l : 0,
        rate,
      ];
    });
    const totalMarkedStudents = totalP + totalA + totalL;
    const overallPct = totalMarkedStudents > 0 ? `${((totalP / totalMarkedStudents) * 100).toFixed(1)}%` : '—';
    const table: HxAITablePayload = {
      title: `Class Attendance Summary (${dateKey})`,
      sheetName: 'Attendance Summary',
      fileName: `HxAI-Attendance-${dateKey}.xlsx`,
      columns: ['Class', 'Incharge', 'Roll Call', 'Students', 'Present', 'Absent', 'Leave', 'Rate %'],
      rows,
    };
    return {
      summaryMetrics: [
        { label: 'Date', value: dateKey },
        { label: 'Present', value: totalP, tone: 'success' },
        { label: 'Absent', value: totalA, tone: totalA > 0 ? 'danger' : 'neutral' },
        { label: 'Rate', value: overallPct, tone: 'neutral' },
      ],
      table,
      result: {
        dateKey,
        classesTotal: classes.length,
        classesMarked: classes.filter((c) => c.status === 'marked').length,
        present: totalP,
        absent: totalA,
        leave: totalL,
        rate: overallPct,
        classes: rows,
      },
    };
  }

  if (toolName === 'get_teacher_report') {
    const query = typeof args.teacherQuery === 'string' ? args.teacherQuery.trim().toLowerCase() : '';
    const stats = store.computeTeacherCourseStats(dateKey);
    const ws = store.getWorkspaceForUser(
      users.find((u) => u.role === 'admin') || users[0],
      dateKey,
      undefined,
      { includeYearAnalytics: false }
    );
    const subjects = ws.subjectClasses || [];
    const filteredTeachers = teachers.filter(
      (t) =>
        !query ||
        t.id.toLowerCase().includes(query) ||
        t.name.toLowerCase().includes(query) ||
        (t.nickname && t.nickname.toLowerCase().includes(query))
    );

    const rows = filteredTeachers.map((t) => {
      const st = stats.find((x) => x.teacherId.toLowerCase() === t.id.toLowerCase());
      const mySubjs = subjects
        .filter((s) => s.teacherId.toLowerCase() === t.id.toLowerCase())
        .map((s) => `${s.className} (${s.subjectName})`);
      return [
        t.id,
        getSafeUserDisplayName(t),
        t.subjectDetails || t.subject || 'Faculty',
        mySubjs.length > 0 ? mySubjs.join('; ') : 'None assigned',
        st?.totalUploads ?? 0,
        st?.uploadsOnSelectedDate ?? 0,
        isProfileIncomplete(t, store) ? 'Incomplete' : 'Complete',
      ];
    });

    const table: HxAITablePayload = {
      title: `Teacher Directory & Course Activity Report`,
      sheetName: 'Teachers Report',
      fileName: `HxAI-Teachers-Report-${dateKey}.xlsx`,
      columns: ['Teacher ID', 'Name', 'Specialty', 'Assigned Subjects', 'Total Uploads', 'Today Uploads', 'Profile Status'],
      rows,
    };

    return {
      summaryMetrics: [
        { label: 'Matched Teachers', value: filteredTeachers.length },
        { label: 'Total Course Uploads', value: stats.reduce((s, x) => s + x.totalUploads, 0) },
      ],
      table,
      result: {
        teacherCount: filteredTeachers.length,
        teachers: rows.slice(0, 60),
      },
    };
  }

  if (toolName === 'get_student_report') {
    const query = typeof args.studentQuery === 'string' ? args.studentQuery.trim().toLowerCase() : '';
    const classFilter = typeof args.className === 'string' ? args.className.trim().toLowerCase() : '';
    const onlyIncomplete = Boolean(args.onlyIncompleteProfiles);
    const ya = store.getYearAnalytics();
    const ws = store.getWorkspaceForUser(
      users.find((u) => u.role === 'admin') || users[0],
      dateKey,
      undefined,
      { includeYearAnalytics: false }
    );
    const materials = ws.courseMaterials || [];

    const matched = students.filter((st) => {
      const classOk = !classFilter || (st.className || '').toLowerCase().includes(classFilter);
      const qOk =
        !query ||
        st.id.toLowerCase().includes(query) ||
        st.name.toLowerCase().includes(query) ||
        (st.nickname && st.nickname.toLowerCase().includes(query));
      const incOk = !onlyIncomplete || isProfileIncomplete(st, store);
      return classOk && qOk && incOk;
    });

    const rows = matched.map((st) => {
      const y = ya.students.find((s) => s.studentId.toLowerCase() === st.id.toLowerCase());
      const missing = getMissingFieldsForUser(st, store);
      let subCount = 0;
      let gradedSum = 0;
      let gradedMax = 0;
      for (const m of materials) {
        if (!m.isAssignment) continue;
        const sub = (m.submissions || []).find((x) => x.studentId.toLowerCase() === st.id.toLowerCase());
        if (sub) {
          subCount++;
          if (sub.status === 'Graded' && typeof sub.marksObtained === 'number') {
            gradedSum += sub.marksObtained;
            gradedMax += sub.totalMarks || m.maxMarks || 10;
          }
        }
      }
      return [
        st.id,
        getSafeUserDisplayName(st),
        st.className || '—',
        y ? `${y.attendanceRate.toFixed(1)}%` : '—',
        subCount,
        gradedMax > 0 ? `${gradedSum}/${gradedMax}` : '—',
        missing.length === 0 ? 'Complete' : `Missing: ${missing.join(', ')}`,
      ];
    });

    const table: HxAITablePayload = {
      title: onlyIncomplete ? 'Students with Incomplete Profiles' : 'Student Academic & Attendance Report',
      sheetName: onlyIncomplete ? 'Incomplete Profiles' : 'Student Report',
      fileName: `HxAI-Students-${onlyIncomplete ? 'Incomplete-' : ''}${dateKey}.xlsx`,
      columns: ['Student ID', 'Name', 'Class', 'Attendance %', 'Assignments Turned In', 'Graded Marks', 'Profile Status'],
      rows,
    };

    return {
      summaryMetrics: [
        { label: 'Matched Students', value: matched.length },
        {
          label: 'Incomplete Profiles',
          value: matched.filter((s) => isProfileIncomplete(s, store)).length,
          tone: matched.some((s) => isProfileIncomplete(s, store)) ? 'warning' : 'success',
        },
      ],
      table,
      result: {
        matchedCount: matched.length,
        students: rows.slice(0, 60),
      },
    };
  }

  if (toolName === 'get_class_summary') {
    const classFilter = typeof args.className === 'string' ? args.className.trim().toLowerCase() : '';
    const classes = store.getClassesForDate(dateKey).filter(
      (c) =>
        !classFilter ||
        c.gradeLabel.toLowerCase().includes(classFilter) ||
        c.code.toLowerCase().includes(classFilter)
    );
    const ya = store.getYearAnalytics();
    const rows = classes.map((c) => {
      const yClass = ya.byClass.find((yc) => yc.gradeName.toLowerCase() === c.gradeLabel.toLowerCase() || yc.gradeCode === c.code);
      const p = c.students.filter((s) => s.status === 'P').length;
      return [
        c.gradeLabel,
        c.code,
        c.teacherName,
        c.totalStudents,
        c.status === 'marked' ? `${p}/${c.totalStudents}` : 'Pending',
        yClass ? `${yClass.attendanceRate.toFixed(1)}%` : '—',
      ];
    });
    const table: HxAITablePayload = {
      title: `Class Summary & Roster Overview (${dateKey})`,
      sheetName: 'Class Summary',
      fileName: `HxAI-Class-Summary-${dateKey}.xlsx`,
      columns: ['Class', 'Code', 'Incharge', 'Enrolled', 'Today Present', 'Year Rate %'],
      rows,
    };
    return {
      summaryMetrics: [
        { label: 'Classes Listed', value: classes.length },
        { label: 'Total Enrolled', value: classes.reduce((s, c) => s + c.totalStudents, 0) },
      ],
      table,
      result: {
        dateKey,
        classes: rows,
      },
    };
  }

  if (toolName === 'get_academic_materials') {
    const classFilter = typeof args.className === 'string' ? args.className.trim().toLowerCase() : '';
    const onlyAssignments = Boolean(args.onlyAssignments);
    const ws = store.getWorkspaceForUser(
      users.find((u) => u.role === 'admin') || users[0],
      dateKey,
      undefined,
      { includeYearAnalytics: false }
    );
    const mats = (ws.courseMaterials || []).filter((m) => {
      const classOk = !classFilter || m.className.toLowerCase().includes(classFilter);
      const typeOk = !onlyAssignments || Boolean(m.isAssignment);
      return classOk && typeOk;
    });

    const rows = mats.map((m) => {
      const subs = m.submissions || [];
      const graded = subs.filter((s) => s.status === 'Graded').length;
      return [
        m.className,
        m.subjectName,
        m.isAssignment ? (m.materialType === 'quiz' ? 'Quiz' : 'Assignment') : m.materialType.toUpperCase(),
        m.title,
        m.teacherName,
        m.assignmentDeadline || m.uploadDateKey,
        m.isAssignment ? `${subs.length} (${graded} graded)` : 'Study Material',
      ];
    });

    const table: HxAITablePayload = {
      title: onlyAssignments ? 'Assignments & Submissions Overview' : 'Courses & Academic Materials',
      sheetName: 'Academics',
      fileName: `HxAI-Academics-${dateKey}.xlsx`,
      columns: ['Class', 'Subject', 'Type', 'Title', 'Teacher', 'Date / Deadline', 'Submissions'],
      rows,
    };

    return {
      summaryMetrics: [
        { label: 'Total Items', value: mats.length },
        { label: 'Assignments / Quizzes', value: mats.filter((m) => m.isAssignment).length },
      ],
      table,
      result: {
        count: mats.length,
        materials: rows.slice(0, 60),
      },
    };
  }

  if (toolName === 'propose_school_action') {
    const actionTypeRaw = String(args.actionType || 'create_announcement');
    const actionType: HxAIPendingAction['actionType'] =
      actionTypeRaw === 'mark_attendance' ||
      actionTypeRaw === 'create_announcement' ||
      actionTypeRaw === 'send_class_reminder' ||
      actionTypeRaw === 'resolve_leave'
        ? actionTypeRaw
        : 'create_announcement';

    const impactDetails: string[] = [];
    if (actionType === 'mark_attendance') {
      impactDetails.push(`Class: ${args.classIdOrCode || 'Specified class'}`);
      impactDetails.push(`Student ID: ${args.studentId || 'Specified student'}`);
      impactDetails.push(`New Status: ${args.attendanceStatus || 'P'} on ${dateKey}`);
    } else if (actionType === 'create_announcement') {
      impactDetails.push(`Headline: ${args.announcementTitle || args.title || 'School Notice'}`);
      impactDetails.push(`Audience: ${args.targetAudience || 'all'}`);
    } else if (actionType === 'send_class_reminder') {
      impactDetails.push(`Target: ${args.classIdOrCode ? `Class ${args.classIdOrCode}` : 'All pending classes'} on ${dateKey}`);
    } else if (actionType === 'resolve_leave') {
      impactDetails.push(`Leave ID: ${args.leaveRequestId || '—'}`);
      impactDetails.push(`Decision: ${args.leaveDecision || 'Approved'}`);
    }

    const pendingAction: HxAIPendingAction = {
      id: `hxact-${crypto.randomBytes(4).toString('hex')}`,
      actionType,
      title: String(args.title || 'Confirm School Operation'),
      summary: String(args.summary || 'Please confirm this operation before applying changes.'),
      impactDetails,
      payload: {
        ...args,
        dateKey,
      },
      status: 'pending',
    };

    return {
      pendingAction,
      result: {
        confirmationRequired: true,
        pendingActionId: pendingAction.id,
        message: 'Action staged for Admin confirmation. Do not claim it is executed yet; ask the Admin to click Confirm.',
      },
    };
  }

  if (toolName === 'generate_markit_document') {
    const title = String(args.title || 'MarkIt Official Document').trim();
    const subtitle = typeof args.subtitle === 'string' ? args.subtitle.trim() : undefined;
    const documentType = typeof args.documentType === 'string' ? args.documentType.trim() : 'MarkIt Report';
    const rawSections = Array.isArray(args.sections) ? args.sections : [];
    const sections = rawSections
      .filter((s) => s && typeof s === 'object')
      .map((s: any) => ({
        heading: String(s.heading || 'Section').trim(),
        body: typeof s.body === 'string' ? s.body.trim() : undefined,
        bullets: Array.isArray(s.bullets) ? s.bullets.map((b: unknown) => String(b)) : undefined,
      }));

    let table: HxAITablePayload | undefined;
    if (Array.isArray(args.tableColumns) && args.tableColumns.length > 0) {
      let parsedRows: Array<Array<string | number>> = [];
      if (typeof args.tableRowsJson === 'string' && args.tableRowsJson.trim()) {
        try {
          const raw = JSON.parse(args.tableRowsJson);
          if (Array.isArray(raw)) {
            parsedRows = raw.map((r) =>
              Array.isArray(r) ? r.map((c) => (typeof c === 'number' ? c : String(c ?? ''))) : [String(r ?? '')]
            );
          }
        } catch {
          parsedRows = [];
        }
      }
      table = {
        title: String(args.tableTitle || title),
        subtitle,
        sheetName: documentType.slice(0, 31),
        fileName: typeof args.fileName === 'string' ? args.fileName : undefined,
        columns: args.tableColumns.map((c) => String(c)),
        rows: parsedRows,
      };
    }

    const doc: HxAIDocumentExport = {
      title,
      subtitle,
      documentType,
      sections,
      table,
      fileName: typeof args.fileName === 'string' ? args.fileName : undefined,
      generatedAt: dateKey,
    };

    return {
      table,
      documentExport: doc,
      result: {
        ok: true,
        message: 'Document prepared for immediate PDF, Word (.doc), Excel (.xlsx), and PNG export in the chat UI.',
        title,
      },
    };
  }

  return {
    result: { error: `Unknown tool: ${toolName}` },
  };
}

// ==================== TEACHER ASSIGNMENT ANALYSIS ====================

function tokenizeForSimilarity(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function computeLexicalOverlap(
  targetText: string,
  sources: Array<{ label: string; text: string }>
): {
  maxSimilarityPct: number;
  matches: Array<{ sourceLabel: string; similarityPct: number; sharedPhrases: string[] }>;
} {
  const targetTokens = tokenizeForSimilarity(targetText);
  if (targetTokens.length < 4 || sources.length === 0) {
    return { maxSimilarityPct: 0, matches: [] };
  }

  const targetShingles = new Set<string>();
  for (let i = 0; i <= targetTokens.length - 4; i++) {
    targetShingles.add(targetTokens.slice(i, i + 4).join(' '));
  }

  const matches: Array<{ sourceLabel: string; similarityPct: number; sharedPhrases: string[] }> = [];
  let maxSimilarityPct = 0;

  for (const src of sources) {
    const srcTokens = tokenizeForSimilarity(src.text);
    if (srcTokens.length < 4) continue;
    const sharedPhrases: string[] = [];
    let matchedCount = 0;
    const seen = new Set<string>();
    for (let i = 0; i <= srcTokens.length - 4; i++) {
      const sh = srcTokens.slice(i, i + 4).join(' ');
      if (targetShingles.has(sh) && !seen.has(sh)) {
        seen.add(sh);
        matchedCount++;
        if (sharedPhrases.length < 4) sharedPhrases.push(sh);
      }
    }
    if (matchedCount > 0) {
      const pct = Math.min(100, Math.round((matchedCount / Math.max(1, targetShingles.size)) * 100));
      if (pct > maxSimilarityPct) maxSimilarityPct = pct;
      matches.push({ sourceLabel: src.label, similarityPct: pct, sharedPhrases });
    }
  }

  matches.sort((a, b) => b.similarityPct - a.similarityPct);
  return { maxSimilarityPct, matches: matches.slice(0, 5) };
}

export async function runTeacherAssignmentAnalysis(params: {
  store: MarkItStore;
  teacher: StoredUserRecord;
  mode: 'assignment_check' | 'plagiarism_check' | 'ai_detection';
  materialId?: string;
  studentId?: string;
  customText?: string;
}): Promise<HxAITeacherAnalysisResult> {
  const { store, teacher, mode } = params;
  const ws = store.getWorkspaceForUser(teacher, undefined, undefined, { includeYearAnalytics: false });
  const teacherMats = ws.courseMaterials || [];

  let assignmentTitle = 'Custom Submission Draft';
  let studentName = 'Manual Review Text';
  let studentId = '';
  let contentToAnalyze = (params.customText || '').trim();
  const comparisonSources: Array<{ label: string; text: string }> = [];

  if (params.materialId) {
    const mat = teacherMats.find((m) => m.id === params.materialId);
    if (!mat) {
      throw new Error('Assignment not found or not assigned to your classes.');
    }
    assignmentTitle = `${mat.className} · ${mat.subjectName} — ${mat.title}`;

    if (params.studentId) {
      const sub = (mat.submissions || []).find(
        (s) => s.studentId.toLowerCase() === params.studentId!.trim().toLowerCase()
      );
      if (!sub) {
        throw new Error('Student submission not found in this assignment.');
      }
      studentName = sub.studentName;
      studentId = sub.studentId;
      if (!contentToAnalyze) {
        contentToAnalyze = [sub.submissionText || '', sub.fileName ? `Submitted File: ${sub.fileName}` : '']
          .filter(Boolean)
          .join('\n')
          .trim();
      }
    }

    for (const other of mat.submissions || []) {
      if (studentId && other.studentId.toLowerCase() === studentId.toLowerCase()) continue;
      if (other.submissionText && other.submissionText.trim().length > 10) {
        comparisonSources.push({
          label: `Peer Submission by ${other.studentName} (${other.studentId})`,
          text: other.submissionText,
        });
      }
    }
    if (mat.description || mat.textContent) {
      comparisonSources.push({
        label: `Teacher Material: ${mat.title}`,
        text: `${mat.description || ''}\n${mat.textContent || ''}`.trim(),
      });
    }
  }

  if (!contentToAnalyze || contentToAnalyze.length < 15) {
    throw new Error(
      'Not enough submission text available to analyze. Select a submission with text or paste the assignment content.'
    );
  }

  const ai = getAiClient();

  const lexicalStats =
    mode === 'plagiarism_check'
      ? computeLexicalOverlap(contentToAnalyze, comparisonSources)
      : null;

  const systemInstruction = `You are HxAI Teacher Assignment Reviewer inside the MarkIt School & College Management System.
You are strictly evaluating ONLY the provided student assignment text for the teacher's authorized assignment.
Return ONLY valid JSON matching the requested schema.
Do NOT invent peer submissions or external URLs.
${
  mode === 'plagiarism_check'
    ? 'Explicitly note in disclaimer that similarity percentage indicates overlapping phrasing with available comparison sources and does not automatically prove plagiarism.'
    : mode === 'ai_detection'
    ? 'Explicitly note in disclaimer that AI pattern detection estimates writing style indicators for manual review and cannot definitively prove authorship.'
    : 'Evaluate grammar, spelling, structure, clarity, missing sections, and constructive feedback suggestions.'
}`;

  const promptPayload = {
    mode,
    assignmentTitle,
    studentName,
    studentId,
    submissionText: contentToAnalyze.slice(0, 12000),
    ...(lexicalStats
      ? {
          localComparisonSourceCount: comparisonSources.length,
          localLexicalOverlapStats: lexicalStats,
          comparisonExcerpts: comparisonSources.slice(0, 6).map((s) => ({
            label: s.label,
            excerpt: s.text.slice(0, 800),
          })),
        }
      : {}),
  };

  const response = await ai.models.generateContent({
    model: HXAI_MODEL,
    contents: [
      {
        role: 'user',
        parts: [{ text: JSON.stringify(promptPayload) }],
      },
    ],
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          scoreLabel: { type: Type.STRING },
          scoreValue: { type: Type.NUMBER },
          summary: { type: Type.STRING },
          disclaimer: { type: Type.STRING },
          findings: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                detail: { type: Type.STRING },
                severity: { type: Type.STRING },
                excerpt: { type: Type.STRING },
              },
              required: ['title', 'detail'],
            },
          },
          highlightedPassages: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                excerpt: { type: Type.STRING },
                note: { type: Type.STRING },
                sourceRef: { type: Type.STRING },
              },
              required: ['excerpt', 'note'],
            },
          },
          suggestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['scoreLabel', 'scoreValue', 'summary', 'findings', 'suggestions'],
      },
    },
  });

  const rawText = response.text || '{}';
  const parsed = JSON.parse(rawText) as Partial<HxAITeacherAnalysisResult>;

  const mandatoryDisclaimer =
    mode === 'plagiarism_check'
      ? parsed.disclaimer ||
        'Similarity percentage reflects textual overlap with available comparison sources and does not automatically prove plagiarism.'
      : mode === 'ai_detection'
      ? parsed.disclaimer ||
        'AI likelihood estimates stylistic writing indicators for manual teacher review and cannot prove authorship.'
      : parsed.disclaimer;

  return {
    mode,
    assignmentTitle,
    studentName,
    studentId,
    scoreLabel:
      parsed.scoreLabel ||
      (mode === 'assignment_check'
        ? 'Writing Quality Score'
        : mode === 'plagiarism_check'
        ? 'Suspected Similarity'
        : 'Estimated AI Likelihood'),
    scoreValue: Math.max(
      0,
      Math.min(
        100,
        Math.round(
          typeof parsed.scoreValue === 'number'
            ? parsed.scoreValue
            : lexicalStats?.maxSimilarityPct ?? 0
        )
      )
    ),
    summary: parsed.summary || 'Analysis completed.',
    disclaimer: mandatoryDisclaimer,
    findings: Array.isArray(parsed.findings) ? parsed.findings.slice(0, 8) : [],
    highlightedPassages: Array.isArray(parsed.highlightedPassages)
      ? parsed.highlightedPassages.slice(0, 6)
      : [],
    suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.slice(0, 6) : [],
  };
}

export async function runTeacherQuizBuilder(params: {
  store: MarkItStore;
  teacher: StoredUserRecord;
  subjectId?: string;
  materialIds?: string[];
  instruction: string;
}): Promise<HxAITeacherQuizResult> {
  const { store, teacher, instruction } = params;
  const cleanInst = instruction.trim();
  if (cleanInst.length < 4) {
    throw new Error('Please describe what quiz or course outline assessment you want HxAI to build.');
  }

  const ws = store.getWorkspaceForUser(teacher, undefined, undefined, { includeYearAnalytics: false });
  const teacherSubjects = ws.subjectClasses || [];
  const teacherMats = ws.courseMaterials || [];

  const targetSubject =
    (params.subjectId && teacherSubjects.find((s) => s.id === params.subjectId)) ||
    teacherSubjects[0] ||
    null;

  const selectedIds = new Set((params.materialIds || []).filter(Boolean));
  let relevantMats = teacherMats;
  if (selectedIds.size > 0) {
    relevantMats = teacherMats.filter((m) => selectedIds.has(m.id));
  } else if (targetSubject) {
    relevantMats = teacherMats.filter(
      (m) =>
        m.subjectClassId === targetSubject.id ||
        (m.className === targetSubject.className && m.subjectName === targetSubject.subjectName)
    );
  }

  if (relevantMats.length === 0 && teacherMats.length > 0) {
    relevantMats = teacherMats.slice(0, 10);
  }

  const materialContext = relevantMats.slice(0, 15).map((m) => ({
    id: m.id,
    className: m.className,
    subjectName: m.subjectName,
    type: m.isAssignment ? (m.materialType === 'quiz' ? 'Previous Quiz' : 'Assignment') : m.materialType,
    title: m.title,
    chapterOrTopic: m.chapterOrTopic || '',
    description: m.description || '',
    textContent: (m.textContent || '').slice(0, 2500),
    attachmentName: m.pdfFileName || '',
    uploadDate: m.uploadDateKey,
  }));

  const ai = getAiClient();
  const sysInstruction = `You are HxAI Teacher Quiz & Course Outline Builder strictly inside the MarkIt School & College Management System.
Teacher: ${teacher.name} (${teacher.id}).
STRICT BOUNDARIES:
1. Analyze ONLY the teacher's assigned MarkIt classes/subjects and uploaded course materials/outlines/topics taught provided below.
2. NEVER provide general outside non-academic info, coding help, or unrelated content. If the teacher instruction asks for something completely unrelated to building a classroom quiz, worksheet, or syllabus outline for their MarkIt subject, set title to "Out-of-Scope Request" and explain politely in coveredTopicsSummary.
3. Build high-quality questions aligned to what students have actually covered in the uploaded materials/course outlines (if materials exist, reference those exact chapters/topics; if none are uploaded yet, base it on the teacher's MarkIt subject & instruction and note that no uploaded files were attached yet).
4. Include clear Question Types (MCQ, Short Answer, Long Question, Fill in the Blank, or True/False), options for MCQs, model Answer Key, and marks allocation.`;

  const promptPayload = {
    teacherName: teacher.name,
    selectedSubject: targetSubject
      ? {
          className: targetSubject.className,
          subjectName: targetSubject.subjectName,
          schedule: targetSubject.schedule,
        }
      : {
          className: teacher.className || 'Assigned Class',
          subjectName: teacher.subject || 'Subject',
        },
    allAssignedSubjects: teacherSubjects.map((s) => `${s.className} - ${s.subjectName}`),
    uploadedMaterialsCount: materialContext.length,
    uploadedMaterials: materialContext,
    teacherInstruction: cleanInst.slice(0, 2000),
  };

  const response = await ai.models.generateContent({
    model: HXAI_MODEL,
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(promptPayload) }] }],
    config: {
      systemInstruction: sysInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          className: { type: Type.STRING },
          subjectName: { type: Type.STRING },
          coveredTopicsSummary: { type: Type.STRING },
          outlineAlignment: { type: Type.STRING },
          totalMarks: { type: Type.NUMBER },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                number: { type: Type.NUMBER },
                type: { type: Type.STRING },
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                answer: { type: Type.STRING },
                marks: { type: Type.NUMBER },
              },
              required: ['number', 'type', 'question', 'answer', 'marks'],
            },
          },
        },
        required: [
          'title',
          'className',
          'subjectName',
          'coveredTopicsSummary',
          'outlineAlignment',
          'totalMarks',
          'questions',
        ],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as Partial<HxAITeacherQuizResult>;
  const safeClass = parsed.className || targetSubject?.className || 'Class';
  const safeSubject = parsed.subjectName || targetSubject?.subjectName || teacher.subject || 'Subject';
  const safeTitle = parsed.title || `${safeSubject} Quiz (${safeClass})`;
  const questions = (Array.isArray(parsed.questions) ? parsed.questions : []).slice(0, 40).map((q, idx) => ({
    number: Number(q.number) || idx + 1,
    type: (
      ['MCQ', 'Short Answer', 'Long Question', 'Fill in the Blank', 'True/False'].includes(String(q.type))
        ? q.type
        : 'Short Answer'
    ) as HxAITeacherQuizResult['questions'][number]['type'],
    question: String(q.question || ''),
    options: Array.isArray(q.options) ? q.options.map((o) => String(o)) : undefined,
    answer: String(q.answer || ''),
    marks: Number(q.marks) > 0 ? Number(q.marks) : 1,
  }));

  const computedMarks =
    Number(parsed.totalMarks) > 0
      ? Number(parsed.totalMarks)
      : questions.reduce((sum, q) => sum + q.marks, 0);

  const documentExport: HxAIDocumentExport = {
    title: safeTitle,
    subtitle: `${safeClass} · ${safeSubject} · Total Marks: ${computedMarks}`,
    documentType: 'Teacher Quiz & Outline Assessment',
    generatedBy: teacher.name,
    generatedAt: new Date().toISOString().slice(0, 10),
    fileName: `HxAI-Quiz-${safeClass}-${safeSubject}`.replace(/\s+/g, '-'),
    sections: [
      {
        heading: 'Topics Covered Analysis',
        body: parsed.coveredTopicsSummary || 'Generated from uploaded course materials and teacher instructions.',
      },
      {
        heading: 'Course Outline Alignment',
        body: parsed.outlineAlignment || 'Aligned with assigned syllabus objectives.',
      },
      {
        heading: 'Questions Paper',
        bullets: questions.map((q) => {
          const optText =
            q.options && q.options.length > 0 ? ` [Options: ${q.options.join(' | ')}]` : '';
          return `Q${q.number} (${q.type}, ${q.marks}m): ${q.question}${optText}`;
        }),
      },
    ],
    table: {
      title: 'Answer Key & Marking Scheme',
      sheetName: 'Quiz Answer Key',
      columns: ['Q#', 'Type', 'Question', 'Marks', 'Model Answer'],
      rows: questions.map((q) => [q.number, q.type, q.question, q.marks, q.answer]),
    },
  };

  return {
    title: safeTitle,
    className: safeClass,
    subjectName: safeSubject,
    coveredTopicsSummary: parsed.coveredTopicsSummary || '',
    outlineAlignment: parsed.outlineAlignment || '',
    totalMarks: computedMarks,
    questions,
    documentExport,
  };
}

// ==================== CHAT ORCHESTRATION (ADMIN & TEACHER) ====================

export async function runHxAIChat(params: {
  store: MarkItStore;
  user: StoredUserRecord;
  schoolName: string;
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  dateKey?: string;
}): Promise<HxAIChatMessage> {
  const { store, user, schoolName, message } = params;
  const dateKey =
    params.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(params.dateKey)
      ? params.dateKey
      : new Date().toISOString().slice(0, 10);

  const ai = getAiClient();

  if (user.role === 'teacher') {
    const ws = store.getWorkspaceForUser(user, dateKey, undefined, { includeYearAnalytics: false });
    const mySubjects = (ws.subjectClasses || []).map((s) => ({
      id: s.id,
      className: s.className,
      subjectName: s.subjectName,
      enrolledCount: s.enrolledCount,
    }));
    const myMaterials = (ws.courseMaterials || []).map((m) => ({
      id: m.id,
      className: m.className,
      subjectName: m.subjectName,
      materialType: m.materialType,
      isAssignment: Boolean(m.isAssignment),
      title: m.title,
      chapterOrTopic: m.chapterOrTopic,
      deadline: m.assignmentDeadline,
      maxMarks: m.maxMarks,
      submissionsCount: (m.submissions || []).length,
      submissions: (m.submissions || []).map((s) => ({
        studentId: s.studentId,
        studentName: s.studentName,
        status: s.status,
        marksObtained: s.marksObtained,
        isLate: s.isLate,
        textSnippet: (s.submissionText || '').slice(0, 350),
      })),
    }));

    const teacherSysPrompt = `You are HxAI, the intelligent assistant of MarkIt School & College Management System (${schoolName}).
Current User Role: Teacher (${user.name}, ID: ${user.id}).
STRICT BOUNDARIES:
1. You may ONLY discuss this teacher's own assigned classes, uploaded course outlines/notes, assignments, and student submissions provided below.
2. You have NO access to school-wide Principal/Admin analytics, teacher salaries/records, other classes, passwords, or private school operations. Politely decline any Admin-level request.
3. NEVER provide general outside/internet knowledge, unrelated coding, or solve/write student assignments. For any off-topic or outside question, reply politely: "I'm HxAI, the AI assistant of MarkIt. I can only assist you with your assigned MarkIt classes, course outlines, quizzes, and assignment review."
4. Respond naturally in the same language the user used (English, Urdu, or Roman Urdu).
5. If the teacher asks to prepare a formatted PDF, Word (.doc), Excel (.xlsx), or PNG sheet/report/outline/quiz specifically for their authorized MarkIt subject data, call \`generate_markit_document\`.`;

    const teacherDocTool = ADMIN_TOOLS.filter((t) => t.name === 'generate_markit_document');
    const chatContents: Content[] = [
      ...(params.history || []).slice(-6).map((h) => ({
        role: h.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: h.text }],
      })),
      { role: 'user', parts: [{ text: `${message}\n\n[AUTHORIZED_DATA]: ${JSON.stringify({ mySubjects, myMaterials })}` }] },
    ];

    let teacherTable: HxAITablePayload | undefined;
    let teacherDoc: HxAIDocumentExport | undefined;
    let teacherText = '';

    for (let round = 0; round < 2; round++) {
      const resp = await ai.models.generateContent({
        model: HXAI_MODEL,
        contents: chatContents,
        config: {
          systemInstruction: teacherSysPrompt,
          tools: [{ functionDeclarations: teacherDocTool }],
        },
      });
      const calls = resp.functionCalls;
      if (!calls || calls.length === 0) {
        teacherText = resp.text || '';
        break;
      }
      if (resp.candidates?.[0]?.content) chatContents.push(resp.candidates[0].content);
      const parts = calls.map((call) => {
        const bundle = executeAdminTool(
          call.name || '',
          (call.args as Record<string, unknown>) || {},
          store,
          dateKey
        );
        if (bundle.table) teacherTable = bundle.table;
        if (bundle.documentExport) teacherDoc = bundle.documentExport;
        return {
          functionResponse: {
            id: call.id,
            name: call.name || 'generate_markit_document',
            response: bundle.result,
          },
        };
      });
      chatContents.push({ role: 'user', parts });
    }

    if (!teacherText) {
      const resp = await ai.models.generateContent({
        model: HXAI_MODEL,
        contents: chatContents,
        config: { systemInstruction: teacherSysPrompt },
      });
      teacherText = resp.text || 'Prepared from your authorized MarkIt class records.';
    }

    return {
      id: `hx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      role: 'assistant',
      text: teacherText,
      createdAt: new Date().toISOString(),
      table: teacherTable,
      documentExport: teacherDoc,
    };
  }

  if (user.role === 'student') {
    const ws = store.getWorkspaceForUser(user, dateKey, undefined, { includeYearAnalytics: false });
    const studentContext = {
      studentName: getSafeUserDisplayName(user),
      className: user.className,
      sectionCode: user.sectionCode,
      subjects: (ws.studentSubjects || []).map((s) => ({
        subject: s.subject,
        teacher: s.teacher,
        attendancePct: s.percentage,
      })),
      assignments: (ws.courseMaterials || [])
        .filter((m) => m.isAssignment)
        .map((m) => ({
          title: m.title,
          subject: m.subjectName,
          deadline: m.assignmentDeadline,
          maxMarks: m.maxMarks,
        })),
    };

    const studentSysPrompt = `You are HxAI Student Assistant inside MarkIt (${schoolName}).
STRICT BOUNDARIES:
1. You may ONLY help this student (${user.name}) inspect their own subjects, attendance percentages, and upcoming assignment deadlines listed below.
2. NEVER write, complete, or solve homework or assignment answers for the student! If they ask you to solve/write an assignment or ask outside world questions, decline politely stating HxAI only provides MarkIt portal status and cannot do assignments or outside topics.
3. Never share other students' data or admin info. Match the user's language (English, Urdu, or Roman Urdu).
DATA: ${JSON.stringify(studentContext)}`;

    const resp = await ai.models.generateContent({
      model: HXAI_MODEL,
      contents: [{ role: 'user', parts: [{ text: message }] }],
      config: { systemInstruction: studentSysPrompt },
    });

    return {
      id: `hx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      role: 'assistant',
      text: resp.text || 'I can only help with your MarkIt classes and assignments.',
      createdAt: new Date().toISOString(),
    };
  }

  // ADMIN / PRINCIPAL FULL ASSISTANT WITH MULTI-STEP TOOL CALLING
  const adminSysPrompt = `You are HxAI, the exclusive Intelligent School Assistant for the Principal / Admin of "${schoolName}" inside the MarkIt School & College Management System.
Current Date: ${dateKey}. Admin: ${user.name} (${user.id}).

CRITICAL RULES:
1. STRICT APPLICATION BOUNDARY: You are NOT a general-purpose internet chatbot. NEVER answer general world trivia, weather, politics, unrelated coding, or solve homework/assignments. If the user asks anything outside "${schoolName}" and MarkIt school operations, politely refuse with:
   "I'm HxAI, the AI assistant of MarkIt. I can only assist you with information, records, and operations available within this school management system." (localized into Urdu or Roman Urdu if the user wrote in Urdu/Roman Urdu).
2. REAL DATA ONLY: Always call one or more of your MarkIt tools before answering data questions. Never fabricate student names, attendance counts, or grades. If the database returns 0 records, state that honestly.
3. DOCUMENT GENERATION (PDF / Word / Excel / PNG): Whenever the Admin asks to create, generate, or export a report, document, sheet, PDF, Word doc, Excel, or PNG image for school records, first fetch the real data using the MarkIt tools, then call \`generate_markit_document\` with structured sections and table data so the UI provides one-click PDF, Word (.doc), Excel (.xlsx), and PNG downloads!
4. PRIVACY: Never mention or output passwords, hashes, OTPs, or secrets.
5. MULTILINGUAL: Automatically detect if the user wrote in English, Urdu script, or Roman Urdu, and reply cleanly in the same language!
6. CONFIRMATION GATE: Whenever the user asks to perform a state-changing or sensitive operation (mark attendance, post announcement, remind class teachers, approve/reject leave), you MUST call \`propose_school_action\` and explain what will happen so the Admin can review and click Confirm. Never claim an action is already saved before confirmation.`;

  const contents: Content[] = [
    ...(params.history || []).slice(-6).map((h) => ({
      role: h.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [{ text: h.text }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ];

  let latestTable: HxAITablePayload | undefined;
  let latestDocumentExport: HxAIDocumentExport | undefined;
  let latestMetrics: HxAISummaryMetric[] | undefined;
  let latestPendingAction: HxAIPendingAction | undefined;
  let finalResponseText = '';

  for (let round = 0; round < 4; round++) {
    const response = await ai.models.generateContent({
      model: HXAI_MODEL,
      contents,
      config: {
        systemInstruction: adminSysPrompt,
        tools: [{ functionDeclarations: ADMIN_TOOLS }],
      },
    });

    const modelContent = response.candidates?.[0]?.content;
    const calls = response.functionCalls;

    if (!calls || calls.length === 0) {
      finalResponseText = response.text || '';
      break;
    }

    if (modelContent) {
      contents.push(modelContent);
    }

    const functionResponseParts = calls.map((call) => {
      const bundle = executeAdminTool(
        call.name || '',
        (call.args as Record<string, unknown>) || {},
        store,
        dateKey
      );
      if (bundle.table) latestTable = bundle.table;
      if (bundle.documentExport) latestDocumentExport = bundle.documentExport;
      if (bundle.summaryMetrics) latestMetrics = bundle.summaryMetrics;
      if (bundle.pendingAction) latestPendingAction = bundle.pendingAction;
      return {
        functionResponse: {
          id: call.id,
          name: call.name || 'tool',
          response: bundle.result,
        },
      };
    });

    contents.push({
      role: 'user',
      parts: functionResponseParts,
    });
  }

  if (!finalResponseText) {
    const finalResp = await ai.models.generateContent({
      model: HXAI_MODEL,
      contents,
      config: { systemInstruction: adminSysPrompt },
    });
    finalResponseText = finalResp.text || 'Report retrieved from MarkIt records.';
  }

  return {
    id: `hx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    role: 'assistant',
    text: finalResponseText,
    createdAt: new Date().toISOString(),
    summaryMetrics: latestMetrics,
    table: latestTable,
    documentExport: latestDocumentExport,
    pendingAction: latestPendingAction,
    isRefusal:
      finalResponseText.includes('only assist you with information') ||
      finalResponseText.includes('sirf MarkIt') ||
      finalResponseText.includes('صرف MarkIt'),
  };
}

export function executeConfirmedHxAIAction(params: {
  store: MarkItStore;
  admin: StoredUserRecord;
  actionType: HxAIPendingAction['actionType'];
  payload: Record<string, unknown>;
  defaultDateKey: string;
}): { ok: boolean; summary: string } {
  const { store, admin, actionType, payload, defaultDateKey } = params;
  const dateKey =
    typeof payload.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.dateKey)
      ? payload.dateKey
      : defaultDateKey;

  if (actionType === 'mark_attendance') {
    const studentId = String(payload.studentId || '').trim();
    const statusRaw = String(payload.attendanceStatus || 'P').toUpperCase();
    const status = statusRaw === 'A' || statusRaw === 'L' ? statusRaw : 'P';
    const classes = store.getClassesForDate(dateKey);
    const cls = classes.find((c) => {
      const codeMatch =
        payload.classIdOrCode &&
        (c.id.toLowerCase() === String(payload.classIdOrCode).toLowerCase() ||
          c.code.toLowerCase() === String(payload.classIdOrCode).toLowerCase() ||
          c.gradeLabel.toLowerCase() === String(payload.classIdOrCode).toLowerCase());
      const stuMatch = studentId && c.students.some((s) => s.id.toLowerCase() === studentId.toLowerCase());
      return Boolean(stuMatch || codeMatch);
    });
    if (!cls || !studentId) {
      throw new Error('Could not locate the specified class or student ID for attendance update.');
    }
    const res = store.updateLiveAttendance({
      classId: cls.id,
      studentId,
      status,
      actorId: admin.id,
      actorName: `${admin.name} (via HxAI)`,
      remark: 'HxAI Admin Confirmation',
      dateKey,
    });
    if (!res) throw new Error('Attendance update failed for this student.');
    return {
      ok: true,
      summary: `Marked ${studentId} as ${status} in ${cls.gradeLabel} for ${dateKey}.`,
    };
  }

  if (actionType === 'create_announcement') {
    const title = String(payload.announcementTitle || payload.title || 'School Notice').trim();
    const message = String(payload.announcementMessage || payload.summary || '').trim();
    if (message.length < 3) {
      throw new Error('Announcement message must be at least 3 characters.');
    }
    const audRaw = String(payload.targetAudience || 'all');
    const targetAudience =
      audRaw === 'teachers' || audRaw === 'students' ? audRaw : 'all';
    const created = store.createAnnouncement({
      title,
      message,
      targetAudience,
      showAsPopup: true,
      actorId: admin.id,
      actorName: `${admin.name} (via HxAI)`,
    });
    if ('error' in created) {
      throw new Error(created.error);
    }
    return {
      ok: true,
      summary: `Published announcement "${created.announcement.title}" to ${targetAudience}.`,
    };
  }

  if (actionType === 'send_class_reminder') {
    const classCodeOrId = String(payload.classIdOrCode || '').trim();
    if (classCodeOrId) {
      const classes = store.getClassesForDate(dateKey);
      const cls = classes.find(
        (c) =>
          c.id.toLowerCase() === classCodeOrId.toLowerCase() ||
          c.code.toLowerCase() === classCodeOrId.toLowerCase() ||
          c.gradeLabel.toLowerCase() === classCodeOrId.toLowerCase()
      );
      if (!cls) throw new Error(`Class "${classCodeOrId}" not found.`);
      store.nudgeTeacher(cls.id, `${admin.name} (via HxAI)`, dateKey);
      return {
        ok: true,
        summary: `Sent attendance reminder to ${cls.teacherName} for ${cls.gradeLabel}.`,
      };
    }
    store.broadcastReminder(`${admin.name} (via HxAI)`, dateKey);
    return {
      ok: true,
      summary: `Broadcast attendance reminder to all pending class teachers for ${dateKey}.`,
    };
  }

  if (actionType === 'resolve_leave') {
    const leaveId = String(payload.leaveRequestId || '').trim();
    const decision = String(payload.leaveDecision || 'Approved') === 'Rejected' ? 'Rejected' : 'Approved';
    if (!leaveId) throw new Error('Leave request ID is required.');
    const updated = store.updateLeaveStatus(leaveId, decision, admin.id, `${admin.name} (via HxAI)`);
    if (!updated) throw new Error('Leave request not found.');
    return {
      ok: true,
      summary: `Leave request ${leaveId} marked as ${decision}.`,
    };
  }

  throw new Error(`Unsupported HxAI action type: ${actionType}`);
}
