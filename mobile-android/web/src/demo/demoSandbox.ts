import {
  addDaysToDateKey,
  AttendanceStatus,
  AssignmentSubmission,
  AuditLogEvent,
  ClassInchargeAssignment,
  ClassSection,
  ClassSectionConfig,
  CourseMaterial,
  CourseMaterialType,
  CoursePdfAccessMode,
  DailyTrendPoint,
  DEFAULT_ANNUAL_LEAVE_LIMIT,
  DEFAULT_RELATIVE_PASSWORD,
  DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
  FeeChallan,
  getTodayDateKey,
  GRADE_CATALOG,
  PasswordResetRequest,
  ProvisionedUser,
  SchoolAnnouncement,
  SchoolBankAccount,
  StudentLeaveRequest,
  StudentRecentDay,
  StudentRosterItem,
  StudentSubjectStat,
  StudentYearSummary,
  SubjectClass,
  TeacherAllocation,
  TeacherAttendanceRecord,
  TeacherCourseUploadStat,
  TeacherSubstitution,
  TimetableSlot,
  UserLeaveQuota,
  UserNotification,
  UserProfile,
  UserRole,
  WatchlistStudent,
  YearAnalyticsPayload,
} from '../types/markit';
import { extractDiaryFromLessonContent } from '../portal/lesson';

export type DemoRoleChoice = 'admin' | 'teacher' | 'student';

interface DemoUserRecord extends ProvisionedUser {
  password: string;
}

interface DemoStoredMaterial extends CourseMaterial {
  rawDataUrl?: string;
}

interface DemoSandboxState {
  schoolName: string;
  schoolCode: string;
  schoolPrefix: string;
  schoolLogo?: string;
  currentRole: DemoRoleChoice;
  currentUserId: string;
  annualLeaveLimit: number;
  teacherAnnualLeaveLimit: number;
  users: DemoUserRecord[];
  enabledSections: ClassSectionConfig[];
  classesByDate: Record<string, ClassSection[]>;
  timetableSlots: TimetableSlot[];
  subjectClasses: SubjectClass[];
  teacherAllocations: TeacherAllocation[];
  teacherAttendanceByDate: Record<string, TeacherAttendanceRecord[]>;
  teacherSubstitutions: TeacherSubstitution[];
  freePoolTeacherIds: string[];
  bankAccounts: SchoolBankAccount[];
  feeChallans: FeeChallan[];
  leaveRequests: StudentLeaveRequest[];
  passwordResetRequests: PasswordResetRequest[];
  announcements: SchoolAnnouncement[];
  courseMaterials: DemoStoredMaterial[];
  auditEvents: AuditLogEvent[];
  notifications: UserNotification[];
  watchlist: WatchlistStudent[];
}

// Strict zero-persistence RAM reference: vanished immediately on exit or tab reload.
let activeDemo: DemoSandboxState | null = null;

const DEMO_ADMIN_ID = 'demo-admin';
const DEMO_TEACHER_DEFAULT_ID = 'DT001';

const PAKISTANI_TEACHER_PROFILES = [
  { id: 'DT001', name: 'Sir Imran Farooq', subject: 'Mathematics', bio: 'Senior Mathematics & Analytical Problem Solving instructor.', details: 'Algebra, Geometry & Olympiad Math' },
  { id: 'DT002', name: 'Ms. Ayesha Siddiqui', subject: 'English', bio: 'English Literature, Grammar & Creative Writing lead.', details: 'Comprehension, Essays & Spoken English' },
  { id: 'DT003', name: 'Sir Bilal Mahmood', subject: 'Science', bio: 'Practical Science & Experimental Lab coordinator.', details: 'Physics, Chemistry & General Science' },
  { id: 'DT004', name: 'Ms. Sana Tariq', subject: 'Urdu', bio: 'Urdu Adab, Nazm & Composition specialist.', details: 'Urdu Grammar, Tashreeh & Insha' },
  { id: 'DT005', name: 'Sir Usman Qureshi', subject: 'Islamiat', bio: 'Islamic Studies, Seerah & Ethics mentor.', details: 'Quranic Studies, Hadith & Islamic History' },
  { id: 'DT006', name: 'Ms. Hira Malik', subject: 'Computer Science', bio: 'Programming fundamentals, logic & ICT educator.', details: 'Coding, Algorithms & Digital Literacy' },
  { id: 'DT007', name: 'Sir Hamza Chaudhry', subject: 'Pakistan Studies', bio: 'History, Geography & Civics faculty member.', details: 'Pakistani History, Constitution & Maps' },
  { id: 'DT008', name: 'Ms. Maryam Abbasi', subject: 'Physics', bio: 'Mechanics, Optics & Electricity instructor.', details: 'Numerical Physics & Lab Demonstrations' },
  { id: 'DT009', name: 'Sir Taimoor Khan', subject: 'Chemistry', bio: 'Organic, Inorganic & Practical Chemistry.', details: 'Chemical Equations, Molarity & Titration' },
  { id: 'DT010', name: 'Ms. Zainab Bukhari', subject: 'Biology', bio: 'Life Sciences, Anatomy & Botany specialist.', details: 'Cell Biology, Genetics & Diagrams' },
  { id: 'DT011', name: 'Sir Saad Niazi', subject: 'English Reading', bio: 'Early childhood phonics and fluency mentor.', details: 'Phonics, Storytelling & Vocabulary' },
  { id: 'DT012', name: 'Ms. Amna Sheikh', subject: 'General Knowledge', bio: 'Junior Wing discovery & activity coordinator.', details: 'Social Skills, Nature & Drawing' },
  { id: 'DT013', name: 'Sir Fahad Hashmi', subject: 'Mathematics', bio: 'Arithmetic, Fractions & Mensuration specialist.', details: 'Mental Math & Board Exam Prep' },
  { id: 'DT014', name: 'Ms. Khadija Dar', subject: 'Urdu', bio: 'Urdu Imla, Khushkhati & Story Writing.', details: 'Reading Fluency & Moral Stories' },
  { id: 'DT015', name: 'Sir Subhan Mirza', subject: 'Science', bio: 'Environmental & Earth Sciences faculty.', details: 'Everyday Science & Lab Projects' },
  { id: 'DT016', name: 'Ms. Noor Javed', subject: 'Arts & Calligraphy', bio: 'Co-curricular arts, substitution & support faculty.', details: 'Sketching, Urdu Calligraphy & Activity Support' },
];

const FIRST_NAMES_BOYS = [
  'Muhammad Ahsan', 'Hamza', 'Usman', 'Bilal', 'Saad', 'Taimoor', 'Daniyal', 'Fawad',
  'Huzaifa', 'Haris', 'Sufyan', 'Zayan', 'Rayan', 'Haider', 'Talha', 'Abdullah',
  'Umar', 'Hassan', 'Zain', 'Ibrahim', 'Yahya', 'Shahzaib', 'Muneeb', 'Arham',
];

const FIRST_NAMES_GIRLS = [
  'Fatima', 'Zainab', 'Ayesha', 'Hira', 'Maryam', 'Sana', 'Noor', 'Maham',
  'Aliza', 'Laiba', 'Iqra', 'Eman', 'Areesha', 'Minahil', 'Hafsa', 'Khadija',
  'Amna', 'Zoya', 'Mahnoor', 'Anum', 'Sawera', 'bushra', 'Hareem', 'dua',
];

const SURNAMES = [
  'Raza', 'Siddiqui', 'Qureshi', 'Malik', 'Chaudhry', 'Abbasi', 'Khan', 'Bukhari',
  'Niazi', 'Sheikh', 'Hashmi', 'Dar', 'Mirza', 'Javed', 'Mahmood', 'Tariq',
  'Farooq', 'Butt', 'Awan', 'Cheema', 'Gondal', 'Rana', 'Bajwa', 'Gilani',
];

const FATHER_PREFIXES = [
  'Tariq', 'Farooq', 'Salman', 'Kamran', 'Naveed', 'Shahid', 'Imran', 'Rashid',
  'Khalid', 'Waseem', 'Asim', 'Nadeem', 'Noman', 'Zafar', 'Irfan', 'Sajid',
  'Waheed', 'Junaid', 'Zahid', 'Arshad', 'Mansoor', 'Nasir', 'Shafiq', 'Anwar',
];

function capWord(s: string): string {
  const t = s.trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^(Sir|Ms\.|Mrs\.|Dr\.|Mr\.)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'MK').slice(0, 2).toUpperCase();
}

function getCurriculumForClass(className: string): string[] {
  if (className === 'PG' || className === 'Nursery') {
    return ['English Phonics', 'Numbers & Counting', 'Urdu Haroof'];
  }
  if (className === 'Prep') {
    return ['English', 'Mathematics', 'Urdu', 'Islamiat', 'General Knowledge', 'Drawing & Rhyme', 'Reading Practice'];
  }
  if (['Class 9', 'Class 10', 'Class 11', 'Class 12'].includes(className)) {
    return ['English', 'Mathematics', 'Urdu', 'Islamiat', 'Pakistan Studies', 'Physics', 'Chemistry'];
  }
  return ['English', 'Mathematics', 'Urdu', 'General Science', 'Islamiat', 'Social Studies', 'Computer Science'];
}

const DEMO_PERIOD_SLOTS = [
  { periodNumber: 1, startTime: '08:00', endTime: '08:40', durationMinutes: 40, isBreak: false },
  { periodNumber: 2, startTime: '08:40', endTime: '09:20', durationMinutes: 40, isBreak: false },
  { periodNumber: 3, startTime: '09:20', endTime: '10:00', durationMinutes: 40, isBreak: false },
  { periodNumber: 4, startTime: '10:00', endTime: '10:40', durationMinutes: 40, isBreak: false },
  { periodNumber: 5, startTime: '10:40', endTime: '11:20', durationMinutes: 40, isBreak: true },
  { periodNumber: 6, startTime: '11:20', endTime: '12:00', durationMinutes: 40, isBreak: false },
  { periodNumber: 7, startTime: '12:00', endTime: '12:40', durationMinutes: 40, isBreak: false },
  { periodNumber: 8, startTime: '12:40', endTime: '13:20', durationMinutes: 40, isBreak: false },
];

function createFreshDemoState(): DemoSandboxState {
  const today = getTodayDateKey();
  const studentsPerClass = 32; // 15 classes x 32 = 480 Pakistani students

  const users: DemoUserRecord[] = [
    {
      id: DEMO_ADMIN_ID,
      role: 'admin',
      name: 'Principal Tariq Mahmood',
      nickname: 'Principal Tariq',
      bio: 'Sandbox Demo Principal managing all 15 grades, faculty, fees, and academics.',
      className: 'Administration',
      sectionCode: 'ADMIN',
      hasPassword: true,
      isActive: true,
      assignedPassword: 'Locked (Demo)',
      password: '',
    },
  ];

  // Add 16 Pakistani teachers
  PAKISTANI_TEACHER_PROFILES.forEach((tp, idx) => {
    const grade = GRADE_CATALOG[idx] || null;
    users.push({
      id: tp.id,
      role: 'teacher',
      name: tp.name,
      nickname: tp.name,
      bio: tp.bio,
      subjectDetails: tp.details,
      className: 'Faculty',
      sectionCode: grade ? `${grade.code}-A` : 'POOL',
      subject: tp.subject,
      hasPassword: true,
      isActive: true,
      mustSetupProfile: false,
      assignedPassword: DEFAULT_RELATIVE_PASSWORD,
      password: DEFAULT_RELATIVE_PASSWORD,
    });
  });

  // Add 32 Pakistani students in every single grade (15 grades -> 480 students)
  let seq = 1;
  let defaultDemoStudentId = 'DS001';

  for (let gIdx = 0; gIdx < GRADE_CATALOG.length; gIdx++) {
    const grade = GRADE_CATALOG[gIdx];
    const secCode = `${grade.code}-A`;

    for (let sIdx = 0; sIdx < studentsPerClass; sIdx++) {
      const id = `DS${String(seq).padStart(3, '0')}`;
      const isGirl = (seq + gIdx) % 2 === 1;
      const firstPool = isGirl ? FIRST_NAMES_GIRLS : FIRST_NAMES_BOYS;
      const firstName = capWord(firstPool[(sIdx * 3 + gIdx * 5) % firstPool.length]);
      const surname = SURNAMES[(sIdx * 7 + gIdx * 2 + 1) % SURNAMES.length];
      const fullName = `${firstName} ${surname}`;
      const fatherFirst = FATHER_PREFIXES[(seq * 5 + sIdx) % FATHER_PREFIXES.length];
      const fatherName = `${fatherFirst} ${surname}`;
      const phone = `+92 3${(seq % 4)}${String(10 + ((seq * 13) % 89)).padStart(2, '0')} ${String(1000000 + ((seq * 7919) % 8999999)).slice(0, 7)}`;

      if (grade.name === 'Class 5' && sIdx === 0) {
        defaultDemoStudentId = id;
      }

      users.push({
        id,
        role: 'student',
        name: fullName,
        nickname: firstName,
        bio: `${grade.name} student at Crescent Beacon Grammar School (Demo).`,
        className: grade.name,
        sectionCode: secCode,
        guardianName: fatherName,
        guardianContact: phone,
        hasPassword: true,
        isActive: sIdx < 28,
        mustSetupProfile: sIdx >= 28,
        assignedPassword: DEFAULT_RELATIVE_PASSWORD,
        password: DEFAULT_RELATIVE_PASSWORD,
      });
      seq++;
    }
  }

  // Enabled Sections (1-to-1 class incharges)
  const enabledSections: ClassSectionConfig[] = GRADE_CATALOG.map((grade, gIdx) => {
    const teacher = PAKISTANI_TEACHER_PROFILES[gIdx] || PAKISTANI_TEACHER_PROFILES[0];
    return {
      code: `${grade.code}-A`,
      gradeCode: grade.code,
      gradeName: grade.name,
      sectionLetter: 'A',
      label: `${grade.code}-A`,
      maxCapacity: 100,
      active: true,
      teacherId: teacher.id,
      teacherName: teacher.name,
      enrolledCount: studentsPerClass,
    };
  });

  // Build Timetable & Subject Classes conflict-free across 15 grades & 16 teachers
  const timetableSlots: TimetableSlot[] = [];
  const subjectClasses: SubjectClass[] = [];
  const teacherPeriodBusy = new Set<string>();
  const teacherSubjectCounts = new Map<string, number>();

  for (let gIdx = 0; gIdx < GRADE_CATALOG.length; gIdx++) {
    const grade = GRADE_CATALOG[gIdx];
    const secCode = `${grade.code}-A`;
    const curriculum = getCurriculumForClass(grade.name);
    const incharge = PAKISTANI_TEACHER_PROFILES[gIdx] || PAKISTANI_TEACHER_PROFILES[0];

    let curIdx = 0;
    for (const ps of DEMO_PERIOD_SLOTS) {
      if (ps.isBreak) {
        timetableSlots.push({
          id: `tt-${grade.code}-brk`,
          className: grade.name,
          sectionCode: secCode,
          periodNumber: ps.periodNumber,
          isBreak: true,
          subjectName: 'Break / Recess',
          teacherId: '',
          teacherName: 'School Break',
          startTime: ps.startTime,
          endTime: ps.endTime,
          durationMinutes: ps.durationMinutes,
          room: 'Campus Courtyard',
        });
        continue;
      }

      if (curIdx >= curriculum.length) continue;
      const subjectName = curriculum[curIdx++];

      // Pick least-loaded conflict-free teacher (incharge gets period 1)
      let picked = incharge;
      if (curIdx > 1 || teacherPeriodBusy.has(`${incharge.id}::${ps.periodNumber}`)) {
        const sortedTeachers = PAKISTANI_TEACHER_PROFILES.slice()
          .filter((t) => !teacherPeriodBusy.has(`${t.id}::${ps.periodNumber}`))
          .sort((a, b) => (teacherSubjectCounts.get(a.id) || 0) - (teacherSubjectCounts.get(b.id) || 0));
        picked = sortedTeachers[0] || incharge;
      }

      teacherPeriodBusy.add(`${picked.id}::${ps.periodNumber}`);
      teacherSubjectCounts.set(picked.id, (teacherSubjectCounts.get(picked.id) || 0) + 1);

      timetableSlots.push({
        id: `tt-${grade.code}-p${ps.periodNumber}`,
        className: grade.name,
        sectionCode: secCode,
        periodNumber: ps.periodNumber,
        isBreak: false,
        subjectName,
        teacherId: picked.id,
        teacherName: picked.name,
        startTime: ps.startTime,
        endTime: ps.endTime,
        durationMinutes: ps.durationMinutes,
        room: `Room ${101 + gIdx}`,
      });

      subjectClasses.push({
        id: `subj-${grade.code}-${curIdx}`,
        className: grade.name,
        sectionCode: secCode,
        subjectName,
        teacherId: picked.id,
        teacherName: picked.name,
        teacherInitials: getInitials(picked.name),
        teacherBio: picked.bio,
        teacherSubjectDetails: picked.details,
        schedule: `Period ${ps.periodNumber} · ${ps.startTime}–${ps.endTime}`,
        room: `Room ${101 + gIdx}`,
        enrolledCount: studentsPerClass,
      });
    }
  }

  // Build Attendance History across Today + 4 prior school days
  const classesByDate: Record<string, ClassSection[]> = {};
  const historyOffsets = [-4, -3, -2, -1, 0];

  for (const offset of historyOffsets) {
    const dk = offset === 0 ? today : addDaysToDateKey(today, offset);
    classesByDate[dk] = GRADE_CATALOG.map((grade, gIdx) => {
      const secCode = `${grade.code}-A`;
      const incharge = PAKISTANI_TEACHER_PROFILES[gIdx] || PAKISTANI_TEACHER_PROFILES[0];
      const classStudents = users.filter((u) => u.role === 'student' && u.className === grade.name);
      const isPendingToday = offset === 0 && gIdx >= 11; // 11 marked today, 4 pending today for realistic Admin view

      const roster: StudentRosterItem[] = classStudents.map((st, idx) => {
        let status: AttendanceStatus = 'P';
        let leaveReason: string | undefined;
        if ((idx + Math.abs(offset) + gIdx) % 19 === 0) {
          status = 'A';
        } else if ((idx + Math.abs(offset) * 3 + gIdx) % 29 === 0) {
          status = 'L';
          leaveReason = 'Family Event';
        }
        return {
          id: st.id,
          roll: String(idx + 1).padStart(2, '0'),
          rollCode: st.id,
          name: st.name,
          nickname: st.nickname,
          guardianName: st.guardianName || 'Guardian',
          initials: getInitials(st.name),
          status,
          leaveReason,
        };
      });

      const group: 'g8' | 'g9' | 'g10' = gIdx < 5 ? 'g8' : gIdx < 10 ? 'g9' : 'g10';
      return {
        id: secCode,
        code: secCode,
        gradeCode: grade.code,
        sectionLetter: 'A',
        maxCapacity: 100,
        dateKey: dk,
        gradeGroup: group,
        gradeLabel: grade.name,
        sectionLabel: `${grade.name} · Section A`,
        subject: incharge.subject,
        room: `Room ${101 + gIdx}`,
        period: 'Morning Assembly',
        timeRange: '08:00 – 08:40 AM',
        submittedTime: isPendingToday ? undefined : '08:25 AM',
        submittedAtMs: isPendingToday ? undefined : Date.now() - Math.abs(offset) * 86_400_000,
        teacherId: incharge.id,
        teacherName: incharge.name,
        teacherCode: incharge.id,
        totalStudents: roster.length,
        status: isPendingToday ? 'pending' : 'marked',
        lateCount: roster.filter((r) => r.status === 'A').length,
        students: roster,
      };
    });
  }

  // Teacher Attendance Records
  const teacherAttToday: TeacherAttendanceRecord[] = PAKISTANI_TEACHER_PROFILES.slice(0, 14).map((tp, idx) => ({
    id: `tatt-${today}-${tp.id}`,
    teacherId: tp.id,
    teacherName: tp.name,
    teacherInitials: getInitials(tp.name),
    dateKey: today,
    status: idx === 12 ? 'Late' : 'Present',
    checkInTime: idx === 12 ? '08:18 AM' : '07:45 AM',
    isLate: idx === 12,
    markedBy: 'self',
    markedAt: idx === 12 ? '08:18 AM' : '07:45 AM',
    markedAtMs: Date.now() - 3_600_000,
  }));

  const teacherAllocations: TeacherAllocation[] = PAKISTANI_TEACHER_PROFILES.map((tp, idx) => {
    const grade = GRADE_CATALOG[idx];
    return {
      teacherId: tp.id,
      name: tp.name,
      initials: getInitials(tp.name),
      subject: tp.subject,
      wing: idx < 5 ? 'Junior Wing' : idx < 10 ? 'Middle Wing' : 'Senior Wing',
      assignedSectionCodes: grade ? [`${grade.code}-A`] : [],
    };
  });

  // Payment Banks & Fee Challans
  const bankAccounts: SchoolBankAccount[] = [
    {
      id: 'demo-bank-1',
      provider: 'easypaisa',
      bankName: 'Easypaisa Merchant Account',
      accountTitle: 'Crescent Beacon Grammar School',
      accountNumber: '0345-8812390',
      isActive: true,
    },
    {
      id: 'demo-bank-2',
      provider: 'jazzcash',
      bankName: 'JazzCash School Collections',
      accountTitle: 'Crescent Beacon Grammar School',
      accountNumber: '0301-9945120',
      isActive: true,
    },
    {
      id: 'demo-bank-3',
      provider: 'meezan',
      bankName: 'Meezan Bank Ltd (Islami Banking)',
      accountTitle: 'Crescent Beacon Trust',
      accountNumber: '0214-0104928172',
      iban: 'PK48MEZN0002140104928172',
      isActive: true,
    },
  ];

  const sampleFeeStudents = users.filter((u) => u.role === 'student').filter((_, idx) => idx % 24 === 0).slice(0, 12);
  const feeChallans: FeeChallan[] = sampleFeeStudents.map((st, idx) => {
    const tuition = 5500 + (idx % 4) * 500;
    const exam = idx % 3 === 0 ? 800 : 0;
    const baseAmount = tuition + exam;
    const scholarshipPercent = idx === 0 ? 10 : 0;
    const scholarshipAmount = Math.round((baseAmount * scholarshipPercent) / 100);
    const netAmount = baseAmount - scholarshipAmount;
    const status = idx % 3 === 0 ? 'Paid' : idx % 3 === 1 ? 'PendingVerification' : 'Unpaid';
    return {
      id: `demo-fee-${idx + 1}`,
      challanNo: `CH-${new Date().getFullYear()}-${String(101 + idx)}`,
      studentId: st.id,
      studentName: st.name,
      guardianName: st.guardianName || 'Guardian',
      className: st.className,
      sectionCode: st.sectionCode,
      title: 'Monthly Tuition & Lab Fee',
      monthLabel: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      issueDate: addDaysToDateKey(today, -10),
      dueDate: addDaysToDateKey(today, 5),
      tuitionFee: tuition,
      examFee: exam,
      otherFee: 0,
      lateFine: 0,
      baseAmount,
      scholarshipPercent,
      scholarshipAmount,
      scholarshipReason: scholarshipPercent > 0 ? 'Merit Top-3 Position Holder' : undefined,
      netAmount,
      status,
      autoLockOnOverdue: true,
      paidAt: status === 'Paid' ? addDaysToDateKey(today, -2) : undefined,
      paymentBankName: status !== 'Unpaid' ? 'Easypaisa Merchant Account' : undefined,
      paymentReference: status !== 'Unpaid' ? `TRX-${884210 + idx}` : undefined,
      createdAt: addDaysToDateKey(today, -10),
    };
  });

  // Ensure default student always has at least one Unpaid & one Paid challan to explore cleanly
  const defaultStu = users.find((u) => u.id === defaultDemoStudentId);
  if (defaultStu && !feeChallans.some((f) => f.studentId === defaultStu.id)) {
    feeChallans.unshift({
      id: 'demo-fee-default',
      challanNo: `CH-${new Date().getFullYear()}-001`,
      studentId: defaultStu.id,
      studentName: defaultStu.name,
      guardianName: defaultStu.guardianName || 'Guardian',
      className: defaultStu.className,
      sectionCode: defaultStu.sectionCode,
      title: 'Monthly Tuition Fee',
      monthLabel: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      issueDate: addDaysToDateKey(today, -5),
      dueDate: addDaysToDateKey(today, 7),
      tuitionFee: 6500,
      examFee: 0,
      otherFee: 500,
      lateFine: 0,
      baseAmount: 7000,
      scholarshipPercent: 10,
      scholarshipAmount: 700,
      scholarshipReason: 'Academic Honor Roll',
      netAmount: 6300,
      status: 'Unpaid',
      autoLockOnOverdue: true,
      createdAt: addDaysToDateKey(today, -5),
    });
  }

  // Course Materials
  const c5Math = subjectClasses.find((s) => s.className === 'Class 5' && s.subjectName === 'Mathematics') || subjectClasses[0];
  const c5Eng = subjectClasses.find((s) => s.className === 'Class 5' && s.subjectName === 'English') || subjectClasses[1];
  const pgEng = subjectClasses.find((s) => s.className === 'PG') || subjectClasses[0];

  const courseMaterials: DemoStoredMaterial[] = [
    {
      id: 'demo-crs-1',
      subjectClassId: c5Math.id,
      className: c5Math.className,
      sectionCode: c5Math.sectionCode,
      subjectName: c5Math.subjectName,
      teacherId: c5Math.teacherId,
      teacherName: c5Math.teacherName,
      title: 'Unit 4: Fractions, LCM & Word Problems',
      chapterOrTopic: 'Chapter 4 · Practice Sheet',
      description: 'Read all solved examples before tomorrow morning period.',
      textContent:
        '1) Simplify 18/24 to lowest terms -> 3/4.\n2) Find LCM of 12 and 18 -> 36.\n3) Word Problem: Bilal read 2/5 of his Urdu book on Monday and 1/5 on Tuesday. Total read = 3/5.',
      materialType: 'notes',
      hasPdf: false,
      pdfAccessMode: 'open_and_download',
      uploadDateKey: today,
      createdAt: '09:15 AM',
      createdAtMs: Date.now() - 1_800_000,
    },
    {
      id: 'demo-crs-2',
      subjectClassId: c5Eng.id,
      className: c5Eng.className,
      sectionCode: c5Eng.sectionCode,
      subjectName: c5Eng.subjectName,
      teacherId: c5Eng.teacherId,
      teacherName: c5Eng.teacherName,
      title: 'Active & Passive Voice Grammar Guide',
      chapterOrTopic: 'Grammar Module 2',
      description: 'Reference article and solved exercises.',
      materialType: 'link',
      externalUrl: 'https://learnenglish.britishcouncil.org/grammar/english-grammar-reference/active-and-passive-voice',
      hasPdf: false,
      pdfAccessMode: 'open_and_download',
      uploadDateKey: today,
      createdAt: '10:05 AM',
      createdAtMs: Date.now() - 900_000,
    },
    {
      id: 'demo-crs-3',
      subjectClassId: pgEng.id,
      className: pgEng.className,
      sectionCode: pgEng.sectionCode,
      subjectName: pgEng.subjectName,
      teacherId: pgEng.teacherId,
      teacherName: pgEng.teacherName,
      title: 'Phonics Trace & Sound Chart (A–M)',
      chapterOrTopic: 'Early Reading Week 3',
      textContent: 'Parents please revise letter sounds A through M at home for 10 minutes.',
      materialType: 'notes',
      hasPdf: false,
      pdfAccessMode: 'open_and_download',
      uploadDateKey: today,
      createdAt: '08:40 AM',
      createdAtMs: Date.now() - 2_400_000,
    },
  ];

  // Sample Leave Requests
  const stuA = users.find((u) => u.id === defaultDemoStudentId) || users[20];
  const stuB = users.find((u) => u.role === 'student' && u.className === 'Class 8') || users[25];
  const leaveRequests: StudentLeaveRequest[] = [
    {
      id: 'demo-lr-1',
      applicantRole: 'student',
      studentId: stuA.id,
      studentName: stuA.name,
      gradeSection: stuA.className,
      type: 'Family',
      fromDate: addDaysToDateKey(today, 1),
      toDate: addDaysToDateKey(today, 1),
      days: 1,
      reason: 'Attending cousin wedding ceremony in Lahore.',
      submittedAt: '10:20 AM',
      status: 'Pending',
    },
    {
      id: 'demo-lr-2',
      applicantRole: 'student',
      studentId: stuB.id,
      studentName: stuB.name,
      gradeSection: stuB.className,
      type: 'Sick',
      fromDate: today,
      toDate: today,
      days: 1,
      reason: 'Seasonal fever and doctor advised rest.',
      submittedAt: '07:50 AM',
      status: 'Pending',
    },
  ];

  // Sample Announcements
  const announcements: SchoolAnnouncement[] = [
    {
      id: 'demo-ann-1',
      title: 'Parent-Teacher Meeting & Monthly Progress Review',
      message: 'Dear Parents & Faculty, PTM for PG to Class 12 will be held this Saturday from 09:00 AM to 01:00 PM in respective classrooms.',
      targetAudience: 'all',
      showAsPopup: false,
      createdBy: DEMO_ADMIN_ID,
      createdByName: 'Principal Tariq Mahmood',
      createdAt: today,
      createdAtMs: Date.now() - 7_200_000,
      schoolName: 'Crescent Beacon Grammar School (Demo)',
      acknowledgedBy: [],
    },
  ];

  const passwordResetRequests: PasswordResetRequest[] = [
    {
      id: 'demo-pr-1',
      userId: stuB.id,
      userName: stuB.name,
      userRole: 'student',
      className: stuB.className,
      source: 'login_side',
      reason: 'Forgot custom password (Demo Sample Request)',
      status: 'Pending',
      requestedAt: '09:30 AM',
    },
  ];

  const watchlist: WatchlistStudent[] = [
    {
      id: stuB.id,
      name: stuB.name,
      gradeSection: `${stuB.className} · ${stuB.sectionCode}`,
      consecutiveDays: 3,
      lastPresent: addDaysToDateKey(today, -3),
      guardianContact: stuB.guardianContact || '+92 300 4129876',
      notified: false,
    },
  ];

  const auditEvents: AuditLogEvent[] = [
    {
      id: 'demo-aud-1',
      category: 'roster',
      badgeLabel: 'Demo Sandbox',
      timestamp: '08:00 AM',
      dateLabel: today,
      title: 'RAM-Only Sandbox Loaded',
      target: '15 Grades · 480 Students',
      actor: 'Sandbox Engine',
      changeSummary: 'Loaded 32 Pakistani students per grade across PG to Class 12 cleanly in memory',
      reason: 'Zero database or localStorage persistence active',
      acknowledged: false,
    },
  ];

  return {
    schoolName: 'Crescent Beacon Grammar School (Demo)',
    schoolCode: 'CBGS-DEMO',
    schoolPrefix: 'D',
    currentRole: 'admin',
    currentUserId: DEMO_ADMIN_ID,
    annualLeaveLimit: DEFAULT_ANNUAL_LEAVE_LIMIT,
    teacherAnnualLeaveLimit: DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
    users,
    enabledSections,
    classesByDate,
    timetableSlots,
    subjectClasses,
    teacherAllocations,
    teacherAttendanceByDate: { [today]: teacherAttToday },
    teacherSubstitutions: [],
    freePoolTeacherIds: ['DT016'],
    bankAccounts,
    feeChallans,
    leaveRequests,
    passwordResetRequests,
    announcements,
    courseMaterials,
    auditEvents,
    notifications: [],
    watchlist,
  };
}

function getDemo(): DemoSandboxState {
  if (!activeDemo) {
    activeDemo = createFreshDemoState();
  }
  return activeDemo;
}

export function startDemoRole(role: DemoRoleChoice): { user: UserProfile; workspace: Record<string, unknown> } {
  const demo = createFreshDemoState();
  activeDemo = demo;
  return switchDemoRole(role);
}

export function switchDemoRole(role: DemoRoleChoice): { user: UserProfile; workspace: Record<string, unknown> } {
  const demo = getDemo();
  demo.currentRole = role;
  if (role === 'admin') {
    demo.currentUserId = DEMO_ADMIN_ID;
  } else if (role === 'teacher') {
    const tch = demo.users.find((u) => u.id === DEMO_TEACHER_DEFAULT_ID) || demo.users.find((u) => u.role === 'teacher');
    demo.currentUserId = tch ? tch.id : DEMO_ADMIN_ID;
  } else {
    const stu =
      demo.users.find((u) => u.role === 'student' && u.className === 'Class 5') ||
      demo.users.find((u) => u.role === 'student');
    demo.currentUserId = stu ? stu.id : DEMO_ADMIN_ID;
  }
  return buildDemoWorkspacePayload(getTodayDateKey(), new Date().getFullYear());
}

export function resetDemoSandbox(): void {
  activeDemo = null;
}

export function isDemoSandboxActive(): boolean {
  return activeDemo !== null;
}

function buildUserProfile(u: DemoUserRecord, demo: DemoSandboxState): UserProfile {
  return {
    id: u.id,
    role: u.role,
    name: u.name,
    nickname: u.nickname,
    bio: u.bio,
    subjectDetails: u.subjectDetails,
    title:
      u.role === 'admin'
        ? 'Demo Principal'
        : u.role === 'teacher'
        ? 'Demo Faculty'
        : 'Demo Student',
    subtitle: `${demo.schoolName} · Practice Mode`,
    initials: getInitials(u.nickname || u.name),
    className: u.className,
    sectionCode: u.sectionCode,
    campusCode: demo.schoolCode,
    campusName: demo.schoolName,
    schoolId: 'demo-sandbox-school',
    schoolName: demo.schoolName,
    schoolPrefix: demo.schoolPrefix,
    schoolLogo: demo.schoolLogo,
    mustSetupProfile: Boolean(u.mustSetupProfile),
  };
}

function getDemoClassesForDate(demo: DemoSandboxState, dateKey: string): ClassSection[] {
  if (demo.classesByDate[dateKey]) return demo.classesByDate[dateKey];
  const base = demo.classesByDate[getTodayDateKey()] || [];
  const cloned: ClassSection[] = base.map((c) => ({
    ...c,
    dateKey,
    status: 'pending',
    submittedTime: undefined,
    submittedAtMs: undefined,
    students: c.students.map((st) => ({ ...st, status: 'P', leaveReason: undefined })),
  }));
  demo.classesByDate[dateKey] = cloned;
  return cloned;
}

function computeDemoDailyTrend(demo: DemoSandboxState): DailyTrendPoint[] {
  const keys = Object.keys(demo.classesByDate).sort().slice(-7);
  return keys.map((dk) => {
    const clsList = demo.classesByDate[dk] || [];
    const totalStudents = clsList.reduce((sum, c) => sum + c.students.length, 0);
    const presentStudents = clsList.reduce(
      (sum, c) => sum + c.students.filter((s) => s.status === 'P').length,
      0
    );
    const markedClasses = clsList.filter((c) => c.status === 'marked').length;
    const rate = totalStudents > 0 ? Math.round((presentStudents / totalStudents) * 100) : 0;
    const dt = new Date(`${dk}T12:00:00`);
    const day = Number.isNaN(dt.getTime()) ? dk.slice(5) : dt.toLocaleDateString('en-US', { weekday: 'short' });
    return { dateKey: dk, day, rate, markedClasses, totalClasses: clsList.length };
  });
}

function buildStudentSummary(stu: DemoUserRecord, demo: DemoSandboxState): StudentYearSummary {
  const keys = Object.keys(demo.classesByDate).sort();
  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;
  const recentDays: StudentRecentDay[] = [];

  for (const dk of keys.slice(-7).reverse()) {
    const cls = (demo.classesByDate[dk] || []).find((c) => c.gradeLabel === stu.className);
    const item = cls?.students.find((s) => s.id.toLowerCase() === stu.id.toLowerCase());
    if (item) {
      if (item.status === 'P') presentDays++;
      else if (item.status === 'A') absentDays++;
      else leaveDays++;
      recentDays.push({
        id: `dr-${dk}-${stu.id}`,
        dateKey: dk,
        dayNumber: dk.slice(-2),
        subject: cls?.subject || 'Morning Attendance',
        dateLabel: dk,
        teacher: cls?.teacherName || 'Class Teacher',
        period: cls?.period || 'Morning',
        status: item.status === 'P' ? 'Present' : item.status === 'A' ? 'Absent' : 'Leave',
        note: item.leaveReason,
      });
    }
  }

  const totalMarkedDays = presentDays + absentDays + leaveDays;
  const attendanceRate = totalMarkedDays > 0 ? Math.round((presentDays / totalMarkedDays) * 100) : 100;
  const myLeaves = demo.leaveRequests.filter((l) => l.studentId.toLowerCase() === stu.id.toLowerCase());
  const used = myLeaves.filter((l) => l.status === 'Approved').reduce((a, b) => a + b.days, 0);
  const incharge = demo.enabledSections.find((s) => s.gradeName === stu.className);

  const curMonth = new Date().toISOString().slice(0, 7);
  return {
    studentId: stu.id,
    studentName: stu.name,
    nickname: stu.nickname,
    className: stu.className,
    classInchargeName: incharge?.teacherName || 'Class Teacher',
    presentDays,
    absentDays,
    leaveDays,
    totalMarkedDays,
    attendanceRate,
    leaveRequestsSent: myLeaves.length,
    leaveApproved: myLeaves.filter((l) => l.status === 'Approved').length,
    leaveRejected: myLeaves.filter((l) => l.status === 'Rejected').length,
    leavePending: myLeaves.filter((l) => l.status === 'Pending').length,
    leaveDaysUsed: used,
    annualLeaveLimit: demo.annualLeaveLimit,
    remainingLeaves: Math.max(0, demo.annualLeaveLimit - used),
    monthlyCatalog: [
      {
        monthKey: curMonth,
        label: new Date().toLocaleString('en-US', { month: 'short' }),
        present: presentDays,
        absent: absentDays,
        leave: leaveDays,
        rate: attendanceRate,
      },
    ],
    recentDays,
  };
}

function buildDemoYearAnalytics(demo: DemoSandboxState, year: number): YearAnalyticsPayload {
  const keys = Object.keys(demo.classesByDate);
  let overallPresent = 0;
  let overallAbsent = 0;
  let overallLeave = 0;

  const byClass = GRADE_CATALOG.map((g) => {
    let p = 0;
    let a = 0;
    let l = 0;
    for (const dk of keys) {
      const cls = (demo.classesByDate[dk] || []).find((c) => c.gradeLabel === g.name);
      if (!cls) continue;
      for (const st of cls.students) {
        if (st.status === 'P') p++;
        else if (st.status === 'A') a++;
        else l++;
      }
    }
    overallPresent += p;
    overallAbsent += a;
    overallLeave += l;
    const totalMarks = p + a + l;
    const sec = demo.enabledSections.find((s) => s.gradeName === g.name);
    return {
      gradeCode: g.code,
      gradeName: g.name,
      classInchargeName: sec?.teacherName || 'Unassigned',
      totalStudents: demo.users.filter((u) => u.role === 'student' && u.className === g.name).length,
      presentMarks: p,
      absentMarks: a,
      leaveMarks: l,
      totalMarks,
      attendanceRate: totalMarks > 0 ? Math.round((p / totalMarks) * 100) : 0,
    };
  });

  const totalAll = overallPresent + overallAbsent + overallLeave;
  const overallRate = totalAll > 0 ? Math.round((overallPresent / totalAll) * 100) : 0;
  const stuSummaries = demo.users
    .filter((u) => u.role === 'student')
    .slice(0, 60)
    .map((stu) => buildStudentSummary(stu, demo));

  const todayKey = new Date().toISOString().slice(0, 10);
  const currentMonthPrefix = todayKey.slice(0, 7);
  const tDates = Object.keys(demo.teacherAttendanceByDate || {}).filter((d) =>
    d.startsWith(`${year}-`)
  ).sort((a, b) => b.localeCompare(a));

  const teacherSummaries = demo.users
    .filter((u) => u.role === 'teacher')
    .map((teacher) => {
      const tid = teacher.id.toLowerCase();
      let present = 0;
      let late = 0;
      let absent = 0;
      let leave = 0;
      let cmPresent = 0;
      let cmAbsent = 0;
      let cmLeave = 0;
      const recentDays: { dateKey: string; dateLabel: string; status: string; note?: string }[] = [];
      for (const dk of tDates) {
        const rec = (demo.teacherAttendanceByDate[dk] || []).find(
          (r) => r.teacherId.toLowerCase() === tid
        );
        if (!rec) continue;
        const isCurMonth = dk.startsWith(currentMonthPrefix);
        if (rec.status === 'Present') {
          present++;
          if (isCurMonth) cmPresent++;
        } else if (rec.status === 'Late') {
          late++;
          if (isCurMonth) cmPresent++;
        } else if (rec.status === 'Absent') {
          absent++;
          if (isCurMonth) cmAbsent++;
        } else if (rec.status === 'Leave') {
          leave++;
          if (isCurMonth) cmLeave++;
        }
        recentDays.push({
          dateKey: dk,
          dateLabel: dk === todayKey ? 'Today' : dk,
          status: rec.status,
          note: rec.note || (rec.checkInTime ? `Checked in at ${rec.checkInTime}` : undefined),
        });
      }
      const attended = present + late;
      const total = attended + absent + leave;
      const rate = total > 0 ? Number(((attended / total) * 100).toFixed(1)) : 0;
      const todayRec = (demo.teacherAttendanceByDate[todayKey] || []).find(
        (r) => r.teacherId.toLowerCase() === tid
      );
      return {
        teacherId: teacher.id,
        teacherName: teacher.name,
        email: teacher.email || '',
        phone: (teacher as { contactNumber?: string }).contactNumber || '',
        qualification: (teacher as { qualification?: string }).qualification || '',
        presentDays: attended,
        lateDays: late,
        absentDays: absent,
        leaveDays: leave,
        totalMarkedDays: total,
        attendanceRate: rate,
        currentMonthPresent: cmPresent,
        currentMonthAbsent: cmAbsent,
        currentMonthLeave: cmLeave,
        todayStatus: todayRec?.status || 'Unmarked',
        todayCheckInTime: todayRec?.checkInTime,
        monthlyCatalog: [
          {
            monthKey: currentMonthPrefix,
            label: new Date().toLocaleString('en-US', { month: 'short' }),
            present: cmPresent,
            absent: cmAbsent,
            leave: cmLeave,
            rate:
              cmPresent + cmAbsent + cmLeave > 0
                ? Number(((cmPresent / (cmPresent + cmAbsent + cmLeave)) * 100).toFixed(1))
                : 0,
          },
        ],
        recentDays,
      };
    });

  return {
    year,
    availableYears: [year],
    annualLeaveLimit: demo.annualLeaveLimit,
    overallPresent,
    overallAbsent,
    overallLeave,
    overallRate,
    monthlyCatalog: [
      {
        monthKey: new Date().toISOString().slice(0, 7),
        label: new Date().toLocaleString('en-US', { month: 'short' }),
        present: overallPresent,
        absent: overallAbsent,
        leave: overallLeave,
        rate: overallRate,
      },
    ],
    byClass,
    students: stuSummaries,
    teachers: teacherSummaries,
  };
}

function buildDemoWorkspacePayload(dateKey: string, year: number): { user: UserProfile; workspace: Record<string, unknown> } {
  const demo = getDemo();
  const me = demo.users.find((u) => u.id.toLowerCase() === demo.currentUserId.toLowerCase()) || demo.users[0];
  const user = buildUserProfile(me, demo);
  const allClasses = getDemoClassesForDate(demo, dateKey);
  const availableDates = Object.keys(demo.classesByDate).sort().reverse();
  const teacherAtt = demo.teacherAttendanceByDate[dateKey] || [];
  const cleanMaterials: CourseMaterial[] = demo.courseMaterials.map(({ rawDataUrl: _drop, ...m }) => m);

  let visibleClasses = allClasses;
  let visibleSubjects = demo.subjectClasses;
  let visibleTimetable = demo.timetableSlots;
  let visibleMaterials = cleanMaterials;
  let visibleFees = demo.feeChallans;
  let visibleLeaves = demo.leaveRequests;

  if (me.role === 'teacher') {
    const idLower = me.id.toLowerCase();
    visibleClasses = allClasses.filter((c) => c.teacherId.toLowerCase() === idLower);
    visibleSubjects = demo.subjectClasses.filter((s) => s.teacherId.toLowerCase() === idLower);
    visibleTimetable = demo.timetableSlots.filter((t) => !t.isBreak && t.teacherId.toLowerCase() === idLower);
    const mySubjIds = new Set(visibleSubjects.map((s) => s.id));
    visibleMaterials = cleanMaterials.filter(
      (m) => m.teacherId.toLowerCase() === idLower || mySubjIds.has(m.subjectClassId)
    );
    const myClassNames = new Set(visibleClasses.map((c) => c.gradeLabel));
    visibleLeaves = demo.leaveRequests.filter(
      (l) => l.studentId.toLowerCase() === idLower || myClassNames.has(l.gradeSection)
    );
  } else if (me.role === 'student') {
    const idLower = me.id.toLowerCase();
    visibleClasses = allClasses.filter((c) => c.gradeLabel === me.className);
    visibleSubjects = demo.subjectClasses.filter((s) => s.className === me.className);
    visibleTimetable = demo.timetableSlots.filter((t) => t.className === me.className);
    visibleMaterials = cleanMaterials.filter(
      (m) =>
        m.className === me.className &&
        (!m.targetStudentIds?.length || m.targetStudentIds.some((id) => id.toLowerCase() === idLower))
    );
    visibleFees = demo.feeChallans.filter((f) => f.studentId.toLowerCase() === idLower);
    visibleLeaves = demo.leaveRequests.filter((l) => l.studentId.toLowerCase() === idLower);
  }

  const classIncharges: ClassInchargeAssignment[] = demo.enabledSections.map((sec) => ({
    gradeCode: sec.gradeCode,
    gradeName: sec.gradeName,
    teacherId: sec.teacherId,
    teacherName: sec.teacherName || 'Unassigned',
    teacherInitials: getInitials(sec.teacherName || 'T'),
    totalStudents: demo.users.filter((u) => u.role === 'student' && u.className === sec.gradeName).length,
  }));

  const studentYearSummary = me.role === 'student' ? buildStudentSummary(me, demo) : null;
  const studentRecentDays = studentYearSummary ? studentYearSummary.recentDays : [];
  const studentSubjects: StudentSubjectStat[] =
    me.role === 'student'
      ? visibleSubjects.map((sc, i) => ({
          subject: sc.subjectName,
          teacher: sc.teacherName,
          attended: 18 - (i % 3),
          total: 20,
          percentage: Math.round(((18 - (i % 3)) / 20) * 100),
          room: sc.room,
          schedule: sc.schedule,
        }))
      : [];

  const studentLeaveQuota: UserLeaveQuota | null =
    me.role === 'student'
      ? {
          year,
          limit: demo.annualLeaveLimit,
          usedDays: studentYearSummary?.leaveDaysUsed || 0,
          remainingDays: studentYearSummary?.remainingLeaves || demo.annualLeaveLimit,
          approvedCount: studentYearSummary?.leaveApproved || 0,
          pendingCount: studentYearSummary?.leavePending || 0,
          rejectedCount: studentYearSummary?.leaveRejected || 0,
        }
      : null;

  const teacherLeaveQuota: UserLeaveQuota | null =
    me.role === 'teacher'
      ? {
          year,
          limit: demo.teacherAnnualLeaveLimit,
          usedDays: 0,
          remainingDays: demo.teacherAnnualLeaveLimit,
          approvedCount: 0,
          pendingCount: 0,
          rejectedCount: 0,
        }
      : null;

  const courseTeacherStats: TeacherCourseUploadStat[] =
    me.role === 'admin'
      ? demo.users
          .filter((u) => u.role === 'teacher')
          .map((t) => {
            const subjs = demo.subjectClasses.filter((sc) => sc.teacherId.toLowerCase() === t.id.toLowerCase());
            const mats = demo.courseMaterials.filter((m) => m.teacherId.toLowerCase() === t.id.toLowerCase());
            const onDate = mats.filter((m) => m.uploadDateKey === dateKey);
            return {
              teacherId: t.id,
              teacherName: t.name,
              teacherInitials: getInitials(t.name),
              assignedSubjectsCount: subjs.length,
              assignedClasses: Array.from(new Set(subjs.map((s) => s.className))),
              uploadsOnSelectedDate: onDate.length,
              pdfsOnSelectedDate: onDate.filter((m) => m.hasPdf).length,
              linksOnSelectedDate: onDate.filter((m) => m.materialType === 'link').length,
              totalUploads: mats.length,
              lastUploadAt: mats[0]?.createdAt,
            };
          })
      : [];

  const directoryForUser: ProvisionedUser[] =
    me.role === 'admin'
      ? demo.users
          .filter((u) => u.role !== 'admin')
          .map(({ password: _p, ...u }) => u)
      : [];

  return {
    user,
    workspace: {
      selectedDate: dateKey,
      availableDates,
      dailyTrend: computeDemoDailyTrend(demo),
      annualLeaveLimit: demo.annualLeaveLimit,
      teacherAnnualLeaveLimit: demo.teacherAnnualLeaveLimit,
      teacherLeaveQuota,
      teacherAttendance: teacherAtt,
      teacherSubstitutions: demo.teacherSubstitutions,
      freePoolTeacherIds: demo.freePoolTeacherIds,
      classes: visibleClasses,
      classIncharges,
      subjectClasses: visibleSubjects,
      enabledSections: demo.enabledSections,
      timetableSlots: visibleTimetable,
      bankAccounts: demo.bankAccounts,
      feeChallans: visibleFees,
      schoolLogo: demo.schoolLogo,
      platformLaunchDate: '2027-03-02',
      yearAnalytics: me.role === 'admin' ? buildDemoYearAnalytics(demo, year) : null,
      studentYearSummary,
      studentLeaveQuota,
      leaveRequests: visibleLeaves,
      passwordResetRequests: me.role === 'admin' ? demo.passwordResetRequests : [],
      teacherAllocations: me.role === 'admin' ? demo.teacherAllocations : [],
      auditEvents: me.role === 'admin' ? demo.auditEvents : [],
      watchlist: me.role === 'admin' ? demo.watchlist : [],
      directory: directoryForUser,
      notifications: demo.notifications.filter(
        (n) => n.targetUserId === 'ALL' || n.targetUserId.toLowerCase() === me.id.toLowerCase()
      ),
      announcements: demo.announcements.filter((a) => {
        if (me.role === 'admin') return true;
        if (a.targetAudience === 'all') return true;
        return a.targetAudience === (me.role === 'teacher' ? 'teachers' : 'students');
      }),
      studentRecentDays,
      studentSubjects,
      courseMaterials: visibleMaterials,
      courseTeacherStats,
      hxaiTeacherUsageLogs: [],
      schoolFirebaseConfig: null,
      hxaiAccess: {
        enabled: me.role !== 'student',
        globalEnabled: true,
        schoolOverrideMode: 'inherit',
        roleAllowed: me.role !== 'student',
        engineMode: 'auto',
        allowAdminUrlAnalysis: true,
        geminiConfigured: false,
        statusMessage: me.role !== 'student'
          ? 'HxAI Assistant is active in Live Demo mode.'
          : 'Student HxAI access is controlled by Super Admin.',
        futureModules: {
          studentAssistant: false,
          smartTimetable: false,
          advancedAnalytics: false,
        },
      },
    },
  };
}

function parseJsonBody(opts?: RequestInit): Record<string, any> {
  if (!opts || !opts.body) return {};
  try {
    return typeof opts.body === 'string' ? JSON.parse(opts.body) : {};
  } catch {
    return {};
  }
}

function okResp(data: unknown, status = 200) {
  return { ok: true, status, data, networkError: false };
}

function errResp(error: string, status = 400) {
  return { ok: false, status, data: { error }, networkError: false };
}

export function getDemoCourseMaterialBlob(id: string): { blob: Blob; fileName: string; mimeType: string } | null {
  const demo = getDemo();
  const mat = demo.courseMaterials.find((m) => m.id === id);
  if (!mat) return null;
  if (mat.rawDataUrl) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(mat.rawDataUrl);
    if (match) {
      const mimeType = match[1] || mat.attachmentMimeType || 'application/pdf';
      const bin = atob(match[2]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return {
        blob: new Blob([arr], { type: mimeType }),
        fileName: mat.pdfFileName || `demo-course-${id}`,
        mimeType,
      };
    }
  }
  const fallbackText = `${mat.title}\n${mat.subjectName} (${mat.className})\n\n${mat.textContent || mat.description || ''}`;
  return {
    blob: new Blob([fallbackText], { type: 'text/plain;charset=utf-8' }),
    fileName: mat.pdfFileName || `${mat.title.replace(/\s+/g, '_')}.txt`,
    mimeType: 'text/plain',
  };
}

export async function handleDemoApiRequest(
  rawPath: string,
  opts: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: any; networkError: boolean }> {
  const demo = getDemo();
  const method = (opts.method || 'GET').toUpperCase();
  const [pathname, queryStr = ''] = rawPath.split('?');
  const qs = new URLSearchParams(queryStr);
  const body = parseJsonBody(opts);
  const me = demo.users.find((u) => u.id.toLowerCase() === demo.currentUserId.toLowerCase()) || demo.users[0];

  // 1. Workspace & Analytics
  if (method === 'GET' && pathname === '/api/workspace') {
    const dk = qs.get('dateKey') || getTodayDateKey();
    const yr = Number(qs.get('year')) || new Date().getFullYear();
    return okResp(buildDemoWorkspacePayload(dk, yr));
  }
  if (method === 'GET' && pathname === '/api/admin/analytics/year') {
    const yr = Number(qs.get('year')) || new Date().getFullYear();
    return okResp(buildDemoYearAnalytics(demo, yr));
  }

  // 2. Demo Admin Protection & Password Reset Sandbox Routing
  if (pathname === '/api/admin/factory-reset') {
    return errResp('Demo protection: Factory Reset is blocked in Demo Mode. Click Reset Demo in the top banner instead.', 403);
  }
  if (pathname === '/api/auth/change-password' || pathname === '/api/auth/update-profile') {
    if (me.role === 'admin' && (body.newPassword || pathname === '/api/auth/change-password')) {
      return errResp('Demo protection: Changing the Demo Principal password is locked so every visitor can explore freely.', 403);
    }
    const prevName = me.name;
    const cleanName = body.name !== undefined ? String(body.name).trim() : '';
    if (cleanName.length >= 2 && cleanName !== me.name) {
      me.name = cleanName;
      if (
        body.nickname === undefined ||
        (me.nickname &&
          me.nickname.trim().toLowerCase() === prevName.trim().toLowerCase() &&
          String(body.nickname).trim().toLowerCase() === prevName.trim().toLowerCase())
      ) {
        me.nickname = undefined;
      }
      // Sync demo allocations, classes & course materials so rosters/admin update live
      const uidLower = me.id.toLowerCase();
      if (me.role === 'teacher') {
        const alloc = demo.teacherAllocations.find((t) => t.teacherId.toLowerCase() === uidLower);
        if (alloc) {
          alloc.name = me.name;
          alloc.initials = me.name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((p) => p[0]?.toUpperCase() || '')
            .join('');
        }
        demo.subjectClasses.forEach((sc) => {
          if (sc.teacherId.toLowerCase() === uidLower) sc.teacherName = me.name;
        });
        demo.courseMaterials.forEach((m) => {
          if (m.teacherId.toLowerCase() === uidLower) m.teacherName = me.name;
        });
      } else if (me.role === 'student') {
        Object.values(demo.classesByDate).forEach((clsList) => {
          clsList.forEach((cls) => {
            cls.students.forEach((st) => {
              if (st.id.toLowerCase() === uidLower) st.name = me.name;
            });
          });
        });
      }
    }
    if (body.nickname !== undefined) {
      const cleanNick = String(body.nickname).trim();
      const unchangedDup =
        cleanName &&
        cleanName !== prevName &&
        cleanNick.toLowerCase() === prevName.trim().toLowerCase();
      me.nickname = unchangedDup
        ? undefined
        : cleanNick && cleanNick.toLowerCase() !== me.name.trim().toLowerCase()
        ? cleanNick
        : undefined;
    }
    if (body.bio !== undefined) me.bio = String(body.bio).trim() || undefined;
    if (body.subjectDetails !== undefined && me.role === 'teacher') {
      me.subjectDetails = String(body.subjectDetails).trim() || undefined;
    }
    if (body.newPassword && me.role !== 'admin') {
      me.password = String(body.newPassword).trim();
      me.assignedPassword = me.password;
      me.isActive = true;
      me.mustSetupProfile = false;
    }
    return okResp(buildDemoWorkspacePayload(getTodayDateKey(), new Date().getFullYear()));
  }

  if (pathname === '/api/auth/forgot-password' && method === 'POST') {
    const targetId = String(body.userId || me.id || '').trim();
    const target = demo.users.find((u) => u.id.toLowerCase() === targetId.toLowerCase());
    if (target?.role === 'admin') {
      return errResp('Demo protection: Demo Principal password resets are locked in Practice Mode.', 403);
    }
    const reqItem: PasswordResetRequest = {
      id: `demo-pr-${Date.now()}`,
      userId: target?.id || targetId || me.id,
      userName: target?.name || targetId || me.name,
      userRole: (target?.role || me.role) as UserRole,
      className: target?.className || me.className || 'Campus',
      source: body.source === 'inner_side' ? 'inner_side' : 'login_side',
      reason: String(body.reason || 'Demo Password Reset Request').trim(),
      status: 'Pending',
      requestedAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    };
    demo.passwordResetRequests.unshift(reqItem);
    demo.notifications.unshift({
      id: `dn-${Date.now()}`,
      targetUserId: DEMO_ADMIN_ID,
      title: 'Demo Password Reset Request',
      message: `${reqItem.userName} (${reqItem.userId}) requested a password reset inside Practice Mode.`,
      type: 'password_reset',
      createdAt: 'Just now',
      read: false,
    });
    return okResp({ ok: true, request: reqItem });
  }

  if (pathname === '/api/auth/forgot-status' && method === 'GET') {
    const uid = String(qs.get('userId') || '').toLowerCase();
    const found = demo.passwordResetRequests.find((r) => r.userId.toLowerCase() === uid);
    return okResp(
      found
        ? {
            found: true,
            status: found.status,
            hint: `Status: ${found.status}${found.issuedPassword ? ` (Temp password: ${found.issuedPassword})` : ''}`,
          }
        : { found: false }
    );
  }

  if (pathname.startsWith('/api/admin/password-resets/') && pathname.endsWith('/resolve')) {
    const reqId = decodeURIComponent(pathname.split('/')[4] || '');
    const req = demo.passwordResetRequests.find((r) => r.id === reqId);
    if (!req) return errResp('Reset request not found', 404);
    const target = demo.users.find((u) => u.id.toLowerCase() === req.userId.toLowerCase());
    if (target?.role === 'admin') {
      return errResp('Demo protection: Admin password cannot be changed.', 403);
    }
    if (body.action === 'approve') {
      const issued = String(body.newPassword || DEFAULT_RELATIVE_PASSWORD).trim();
      if (target) {
        target.password = issued;
        target.assignedPassword = issued;
      }
      req.status = 'Approved';
      req.issuedPassword = issued;
      req.resolvedAt = 'Just now';
      req.resolvedBy = me.name;
      return okResp({ ok: true, issuedPassword: issued });
    }
    req.status = 'Rejected';
    req.resolvedAt = 'Just now';
    req.resolvedBy = me.name;
    return okResp({ ok: true });
  }

  // First login setup (teacher & student)
  if (pathname === '/api/auth/first-login-setup' || pathname === '/api/student/complete-first-login') {
    const nick = String(body.nickname || '').trim();
    const fullNameInput = String(body.fullName || '').trim();
    const pwd = String(body.newPassword || '').trim();
    if (nick.length < 2 && fullNameInput.length < 2) return errResp('Name/nickname must be at least 2 characters');
    if (pwd.length < 6) return errResp('Password must be at least 6 characters');
    if (me.role !== 'admin') {
      const nextPrimaryName = fullNameInput.length >= 2 ? fullNameInput : nick;
      if (nextPrimaryName.length >= 2) {
        me.name = nextPrimaryName;
      }
      me.nickname =
        nick && nick.toLowerCase() !== me.name.trim().toLowerCase() ? nick : undefined;
      me.password = pwd;
      me.assignedPassword = pwd;
      me.isActive = true;
      me.mustSetupProfile = false;
    }
    return okResp(buildDemoWorkspacePayload(getTodayDateKey(), new Date().getFullYear()));
  }

  // 3. Attendance Marking
  if (pathname === '/api/teacher/attendance/batch' && method === 'POST') {
    const dk = String(body.dateKey || getTodayDateKey());
    const classes = getDemoClassesForDate(demo, dk);
    const cls = classes.find((c) => c.id === body.classId);
    if (!cls) return errResp('Class not found', 404);
    cls.students.forEach((s) => {
      s.status = (body.status || 'P') as AttendanceStatus;
      if (s.status !== 'L') s.leaveReason = undefined;
    });
    return okResp({ ok: true });
  }

  if (pathname === '/api/teacher/attendance/student' && method === 'POST') {
    const dk = String(body.dateKey || getTodayDateKey());
    const classes = getDemoClassesForDate(demo, dk);
    const cls = classes.find((c) => c.id === body.classId);
    const st = cls?.students.find((s) => s.id === body.studentId);
    if (!st) return errResp('Student not found in class', 404);
    st.status = (body.status || 'P') as AttendanceStatus;
    st.leaveReason = body.leaveReason;
    return okResp({ ok: true });
  }

  if (pathname === '/api/teacher/attendance/submit' && method === 'POST') {
    const dk = String(body.dateKey || getTodayDateKey());
    const classes = getDemoClassesForDate(demo, dk);
    const cls = classes.find((c) => c.id === body.classId);
    if (cls) {
      cls.status = 'marked';
      cls.submittedTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      cls.submittedAtMs = Date.now();
    }
    return okResp({ ok: true });
  }

  if (pathname === '/api/teacher/self-attendance' && method === 'POST') {
    const dk = String(body.dateKey || getTodayDateKey());
    const list = (demo.teacherAttendanceByDate[dk] = demo.teacherAttendanceByDate[dk] || []);
    const existing = list.find((r) => r.teacherId.toLowerCase() === me.id.toLowerCase());
    const timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    if (existing) {
      existing.status = body.status || 'Present';
      existing.isLate = body.status === 'Late';
      existing.note = body.note;
      existing.markedAt = timeStr;
    } else {
      list.push({
        id: `tatt-${dk}-${me.id}`,
        teacherId: me.id,
        teacherName: me.name,
        teacherInitials: getInitials(me.name),
        dateKey: dk,
        status: body.status || 'Present',
        checkInTime: timeStr,
        isLate: body.status === 'Late',
        note: body.note,
        markedBy: 'self',
        markedAt: timeStr,
        markedAtMs: Date.now(),
      });
    }
    return okResp({ ok: true, endedSubstitutions: [] });
  }

  if (pathname === '/api/auth/device-lock-status' && method === 'GET') {
    return okResp({ locked: false, attempts: 0, maxAttempts: 5, lockHours: 24 });
  }

  if (pathname === '/api/admin/teacher-attendance-all' && method === 'POST') {
    const dk = String(body.dateKey || getTodayDateKey());
    const list = (demo.teacherAttendanceByDate[dk] = demo.teacherAttendanceByDate[dk] || []);
    const teachers = demo.users.filter((u) => u.role === 'teacher' && u.isActive !== false);
    const st: 'Present' | 'Late' | 'Absent' =
      body.status === 'Late' || body.status === 'Absent' ? body.status : 'Present';
    const timeStr = String(
      body.clientLocalTime || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    );
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    let updatedCount = 0;
    for (const tch of teachers) {
      const existing = list.find((r) => r.teacherId.toLowerCase() === tch.id.toLowerCase());
      if (existing?.acceptedLeaveLocked) continue;
      if (existing) {
        existing.status = st;
        existing.isLate = st === 'Late';
        existing.checkInTime = timeStr;
        existing.markedBy = 'admin';
        existing.markedAt = nowIso;
        existing.markedAtMs = nowMs;
      } else {
        list.push({
          id: `tatt-${dk}-${tch.id}`,
          teacherId: tch.id,
          teacherName: tch.name,
          teacherInitials: getInitials(tch.name),
          dateKey: dk,
          status: st,
          isLate: st === 'Late',
          checkInTime: timeStr,
          markedBy: 'admin',
          markedAt: nowIso,
          markedAtMs: nowMs,
        });
      }
      updatedCount += 1;
    }
    return okResp({ ok: true, updatedCount });
  }

  if (pathname === '/api/admin/teacher-attendance' && method === 'POST') {
    const dk = String(body.dateKey || getTodayDateKey());
    const list = (demo.teacherAttendanceByDate[dk] = demo.teacherAttendanceByDate[dk] || []);
    const tch = demo.users.find((u) => u.id.toLowerCase() === String(body.teacherId || '').toLowerCase());
    if (!tch) return errResp('Teacher not found', 404);
    const existing = list.find((r) => r.teacherId.toLowerCase() === tch.id.toLowerCase());
    const timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    if (existing) {
      existing.status = body.status;
      existing.isLate = body.status === 'Late';
      existing.markedBy = 'admin';
    } else {
      list.push({
        id: `tatt-${dk}-${tch.id}`,
        teacherId: tch.id,
        teacherName: tch.name,
        teacherInitials: getInitials(tch.name),
        dateKey: dk,
        status: body.status,
        isLate: body.status === 'Late',
        markedBy: 'admin',
        markedAt: timeStr,
        markedAtMs: Date.now(),
      });
    }
    return okResp({ ok: true });
  }

  if (pathname.startsWith('/api/admin/teacher-late-alert')) {
    return okResp({ ok: true });
  }

  // 4. Leaves
  if (pathname === '/api/student/leaves' || pathname === '/api/teacher/leaves') {
    const lr: StudentLeaveRequest = {
      id: `demo-lr-${Date.now()}`,
      applicantRole: me.role === 'teacher' ? 'teacher' : 'student',
      studentId: me.id,
      studentName: me.name,
      gradeSection: me.role === 'teacher' ? 'Faculty' : me.className || 'Class',
      type: body.type || 'Sick',
      fromDate: body.fromDate || getTodayDateKey(),
      toDate: body.toDate || body.fromDate || getTodayDateKey(),
      days: 1,
      reason: String(body.reason || '').trim(),
      submittedAt: 'Just now',
      status: 'Pending',
    };
    demo.leaveRequests.unshift(lr);
    return okResp({ ok: true, leave: lr });
  }

  if (pathname.startsWith('/api/leaves/') && pathname.endsWith('/status')) {
    const lrId = decodeURIComponent(pathname.split('/')[3] || '');
    const lr = demo.leaveRequests.find((l) => l.id === lrId);
    if (!lr) return errResp('Leave not found', 404);
    lr.status = body.status === 'Approved' ? 'Approved' : 'Rejected';
    lr.reviewedBy = me.name;
    lr.reviewedAt = 'Just now';
    if (lr.status === 'Approved') {
      const classes = getDemoClassesForDate(demo, lr.fromDate || getTodayDateKey());
      classes.forEach((c) => {
        const st = c.students.find((s) => s.id.toLowerCase() === lr.studentId.toLowerCase());
        if (st) {
          st.status = 'L';
          st.leaveReason = lr.type;
        }
      });
    }
    return okResp({ ok: true });
  }

  // 5. Users, Passwords & Class Management
  if (pathname === '/api/admin/users' && method === 'POST') {
    const role = body.role === 'teacher' ? 'teacher' : 'student';
    const className = role === 'teacher' ? 'Faculty' : String(body.className || 'Nursery');
    const grade = GRADE_CATALOG.find((g) => g.name === className) || GRADE_CATALOG[0];
    const usedIds = new Set(demo.users.map((u) => u.id.toLowerCase()));
    let nextSeq = demo.users.filter((u) => u.role === role).length + 1;
    const rawNum = String(body.id || '').replace(/\D+/g, '');
    if (rawNum) nextSeq = Number(rawNum);
    let newId = `D${role === 'teacher' ? 'T' : 'S'}${String(nextSeq).padStart(3, '0')}`;
    while (usedIds.has(newId.toLowerCase())) {
      nextSeq++;
      newId = `D${role === 'teacher' ? 'T' : 'S'}${String(nextSeq).padStart(3, '0')}`;
    }
    const pwd = String(body.password || DEFAULT_RELATIVE_PASSWORD).trim();
    const rec: DemoUserRecord = {
      id: newId,
      role,
      name: String(body.name || '').trim() || (role === 'teacher' ? `Demo Teacher ${nextSeq}` : `Demo Student ${nextSeq}`),
      className,
      sectionCode: role === 'teacher' ? 'POOL' : `${grade.code}-A`,
      hasPassword: true,
      isActive: true,
      mustSetupProfile: true,
      assignedPassword: pwd,
      password: pwd,
    };
    demo.users.push(rec);
    if (role === 'student') {
      Object.values(demo.classesByDate).forEach((clsList) => {
        const cls = clsList.find((c) => c.gradeLabel === className);
        if (cls) {
          cls.students.push({
            id: rec.id,
            roll: String(cls.students.length + 1).padStart(2, '0'),
            rollCode: rec.id,
            name: rec.name,
            guardianName: 'Guardian',
            initials: getInitials(rec.name),
            status: 'P',
          });
          cls.totalStudents = cls.students.length;
        }
      });
    }
    return okResp({ ok: true, user: rec, issuedPassword: pwd });
  }

  if (pathname === '/api/admin/users/bulk' && method === 'POST') {
    const role = body.role === 'teacher' ? 'teacher' : 'student';
    const className = role === 'teacher' ? 'Faculty' : String(body.className || 'Nursery');
    const count = Math.max(1, Math.min(200, Number(body.count || 10)));
    const pwd = String(body.password || DEFAULT_RELATIVE_PASSWORD).trim();
    const grade = GRADE_CATALOG.find((g) => g.name === className) || GRADE_CATALOG[0];
    const usedIds = new Set(demo.users.map((u) => u.id.toLowerCase()));
    let nextSeq = demo.users.filter((u) => u.role === role).length + 1;
    const created: DemoUserRecord[] = [];
    for (let i = 0; i < count; i++) {
      let id = `D${role === 'teacher' ? 'T' : 'S'}${String(nextSeq).padStart(3, '0')}`;
      while (usedIds.has(id.toLowerCase())) {
        nextSeq++;
        id = `D${role === 'teacher' ? 'T' : 'S'}${String(nextSeq).padStart(3, '0')}`;
      }
      usedIds.add(id.toLowerCase());
      const rec: DemoUserRecord = {
        id,
        role,
        name: role === 'teacher' ? `Teacher ${nextSeq}` : `Student ${nextSeq}`,
        className,
        sectionCode: role === 'teacher' ? 'POOL' : `${grade.code}-A`,
        hasPassword: true,
        isActive: false,
        mustSetupProfile: true,
        assignedPassword: pwd,
        password: pwd,
      };
      demo.users.push(rec);
      created.push(rec);
      nextSeq++;
    }
    return okResp({ ok: true, users: created, createdCount: created.length, issuedPassword: pwd });
  }

  if (pathname.startsWith('/api/admin/users/') && pathname.endsWith('/toggle-active')) {
    const uid = decodeURIComponent(pathname.split('/')[4] || '').toLowerCase();
    const u = demo.users.find((x) => x.id.toLowerCase() === uid && x.role !== 'admin');
    if (!u) return errResp('User not found', 404);
    const currentlyVerified = Boolean(u.isActive !== false && !u.mustSetupProfile);
    const resolved = !currentlyVerified;
    u.isActive = resolved;
    if (resolved) u.mustSetupProfile = false;
    return okResp({ ok: true, user: u });
  }

  if (
    pathname.startsWith('/api/admin/users/') &&
    ((method === 'DELETE' && pathname.split('/').length === 5) || pathname.endsWith('/delete'))
  ) {
    const uid = decodeURIComponent(pathname.split('/')[4] || '').toLowerCase();
    const target = demo.users.find((x) => x.id.toLowerCase() === uid);
    if (!target || target.role === 'admin') return errResp('Cannot delete Demo Admin', 403);
    demo.users = demo.users.filter((x) => x.id.toLowerCase() !== uid);
    Object.values(demo.classesByDate).forEach((clsList) => {
      clsList.forEach((c) => {
        c.students = c.students.filter((s) => s.id.toLowerCase() !== uid);
        c.totalStudents = c.students.length;
      });
    });
    return okResp({ ok: true });
  }

  if (pathname.startsWith('/api/admin/classes/') && pathname.endsWith('/purge')) {
    const clsName = decodeURIComponent(pathname.split('/')[4] || String(body.className || ''));
    const before = demo.users.length;
    const removedIds = new Set(
      demo.users.filter((u) => u.role === 'student' && u.className === clsName).map((u) => u.id.toLowerCase())
    );
    demo.users = demo.users.filter((u) => !removedIds.has(u.id.toLowerCase()));
    Object.values(demo.classesByDate).forEach((clsList) => {
      clsList.forEach((c) => {
        if (c.gradeLabel === clsName) {
          c.students = [];
          c.totalStudents = 0;
        }
      });
    });
    return okResp({ ok: true, deletedCount: before - demo.users.length });
  }

  if (pathname === '/api/admin/passwords/bulk' && method === 'POST') {
    const pwd = String(body.password || DEFAULT_RELATIVE_PASSWORD).trim();
    const scope = String(body.scope || 'all');
    let count = 0;
    demo.users.forEach((u) => {
      if (u.role === 'admin') return;
      const match =
        scope === 'all' ||
        (scope === 'students' && u.role === 'student') ||
        (scope === 'teachers' && u.role === 'teacher') ||
        (scope === 'class' && u.role === 'student' && u.className === body.className);
      if (match) {
        u.password = pwd;
        u.assignedPassword = pwd;
        count++;
      }
    });
    return okResp({ ok: true, updatedCount: count, password: pwd, targetLabel: scope });
  }

  if (pathname.startsWith('/api/admin/users/') && (pathname.endsWith('/reset-password') || pathname.endsWith('/reset-account'))) {
    const uid = decodeURIComponent(pathname.split('/')[4] || '').toLowerCase();
    const u = demo.users.find((x) => x.id.toLowerCase() === uid);
    if (!u || u.role === 'admin') return errResp('Demo protection: Admin credentials cannot be modified.', 403);
    const pwd = String(body.password || DEFAULT_RELATIVE_PASSWORD).trim();
    u.password = pwd;
    u.assignedPassword = pwd;
    if (pathname.endsWith('/reset-account')) {
      u.nickname = undefined;
      u.bio = undefined;
      u.mustSetupProfile = true;
    }
    return okResp({ ok: true, user: u, issuedPassword: pwd });
  }

  // 6. Subjects, Timetable & Auto-Assign
  if (pathname === '/api/admin/subjects' && method === 'POST') {
    const className = String(body.className || 'Nursery');
    const subjectName = String(body.subjectName || '').trim();
    const teacher = demo.users.find((u) => u.id.toLowerCase() === String(body.teacherId || '').toLowerCase() && u.role === 'teacher');
    if (!subjectName || !teacher) return errResp('Subject name and teacher are required');
    const grade = GRADE_CATALOG.find((g) => g.name === className) || GRADE_CATALOG[0];
    const enrolled = demo.users.filter((u) => u.role === 'student' && u.className === className).length;
    const item: SubjectClass = {
      id: `demo-subj-${Date.now()}`,
      className,
      sectionCode: `${grade.code}-A`,
      subjectName,
      teacherId: teacher.id,
      teacherName: teacher.name,
      teacherInitials: getInitials(teacher.name),
      teacherBio: teacher.bio,
      teacherSubjectDetails: teacher.subjectDetails,
      schedule: String(body.schedule || 'Mon–Fri'),
      room: String(body.room || 'Room 101'),
      enrolledCount: enrolled,
      targetStudentIds: Array.isArray(body.targetStudentIds) ? body.targetStudentIds : undefined,
    };
    demo.subjectClasses.push(item);
    return okResp({ ok: true, subjectClass: item, enrolledCount: enrolled });
  }

  if (pathname.startsWith('/api/admin/subjects/') && method === 'DELETE') {
    const sid = decodeURIComponent(pathname.split('/')[4] || '');
    demo.subjectClasses = demo.subjectClasses.filter((s) => s.id !== sid);
    return okResp({ ok: true });
  }

  if (pathname === '/api/admin/auto-assign-faculty' && method === 'POST') {
    const teachers = demo.users.filter((u) => u.role === 'teacher' && !demo.freePoolTeacherIds.includes(u.id));
    const totalTeachingPeriods = demo.timetableSlots.filter((t) => !t.isBreak && t.className === 'Class 1').length || 7;
    const maxLecturesPerTeacher = Math.max(1, totalTeachingPeriods - 1);
    const loadMap = new Map<string, number>();
    teachers.forEach((t) => loadMap.set(t.id, 0));
    const busySet = new Set<string>();
    let assignedSlots = 0;
    demo.timetableSlots.forEach((slot) => {
      if (slot.isBreak) return;
      const cand = teachers
        .filter((t) => !busySet.has(`${t.id}::${slot.periodNumber}`))
        .sort((a, b) => (loadMap.get(a.id) || 0) - (loadMap.get(b.id) || 0))[0];
      if (cand) {
        slot.teacherId = cand.id;
        slot.teacherName = cand.name;
        busySet.add(`${cand.id}::${slot.periodNumber}`);
        loadMap.set(cand.id, (loadMap.get(cand.id) || 0) + 1);
        assignedSlots++;
      }
    });
    return okResp({
      ok: true,
      assignedInchargesCount: demo.enabledSections.length,
      assignedPeriodSlotsCount: assignedSlots,
      maxLecturesPerTeacher,
      totalTeachingPeriods,
    });
  }

  if (pathname === '/api/admin/incharge' && method === 'POST') {
    const sec = demo.enabledSections.find(
      (s) => s.code === body.sectionCode || s.gradeCode === body.gradeCode
    );
    const tch = demo.users.find((u) => u.id.toLowerCase() === String(body.teacherId || '').toLowerCase() && u.role === 'teacher');
    if (!sec || !tch) return errResp('Section or Teacher not found', 404);
    demo.enabledSections.forEach((other) => {
      if (other.teacherId.toLowerCase() === tch.id.toLowerCase() && other.code !== sec.code) {
        other.teacherId = sec.teacherId;
        other.teacherName = sec.teacherName;
      }
    });
    sec.teacherId = tch.id;
    sec.teacherName = tch.name;
    return okResp({ ok: true, grade: { name: sec.gradeName }, section: { sectionLabel: sec.label } });
  }

  if (pathname === '/api/admin/teachers/free-pool' && method === 'POST') {
    const tid = String(body.teacherId || '');
    if (body.isFree) {
      if (!demo.freePoolTeacherIds.includes(tid)) demo.freePoolTeacherIds.push(tid);
    } else {
      demo.freePoolTeacherIds = demo.freePoolTeacherIds.filter((x) => x !== tid);
    }
    return okResp({ ok: true });
  }

  if (pathname === '/api/admin/timetable' && method === 'POST') {
    const slot: TimetableSlot = {
      id: body.id || `tt-${Date.now()}`,
      className: String(body.className || 'Nursery'),
      sectionCode: 'A',
      periodNumber: Number(body.periodNumber || 1),
      isBreak: Boolean(body.isBreak),
      subjectName: String(body.subjectName || 'Subject'),
      teacherId: String(body.teacherId || ''),
      teacherName: demo.users.find((u) => u.id === body.teacherId)?.name || body.teacherId || 'Staff',
      startTime: String(body.startTime || '08:00'),
      endTime: String(body.endTime || '08:40'),
      durationMinutes: 40,
      room: String(body.room || 'Room 101'),
    };
    const idx = demo.timetableSlots.findIndex((s) => s.id === slot.id);
    if (idx >= 0) demo.timetableSlots[idx] = slot;
    else demo.timetableSlots.push(slot);
    return okResp({ ok: true, slot });
  }

  if (pathname.startsWith('/api/admin/timetable/') && method === 'DELETE') {
    const tid = decodeURIComponent(pathname.split('/')[4] || '');
    demo.timetableSlots = demo.timetableSlots.filter((s) => s.id !== tid);
    return okResp({ ok: true });
  }

  // 7. Courses (RAM-only Notes / Links / Files / Diary)
  if (pathname === '/api/courses' && method === 'POST') {
    const subj = demo.subjectClasses.find((s) => s.id === body.subjectClassId);
    if (!subj) return errResp('Assigned subject not found', 404);
    const matTypeRaw = (body.materialType || 'pdf') as CourseMaterialType;
    const rawText = body.textContent ? String(body.textContent).trim() : undefined;
    const rawBullets = Array.isArray(body.voiceBullets)
      ? body.voiceBullets.map((b: unknown) => String(b || '').trim()).filter(Boolean)
      : undefined;
    const extracted =
      matTypeRaw === 'assignment'
        ? { hasDiary: false, diaryBullets: [] as string[], diaryText: '', lessonBullets: rawBullets || [], lessonText: rawText || '', isPureDiary: false }
        : extractDiaryFromLessonContent(rawText, rawBullets, matTypeRaw === 'diary');
    const finalMatType: CourseMaterialType =
      matTypeRaw === 'assignment'
        ? 'assignment'
        : extracted.isPureDiary
        ? 'diary'
        : matTypeRaw;
    const finalLessonBullets = extracted.isPureDiary ? [] : extracted.lessonBullets;
    const autoTitle =
      String(body.title || '').trim() ||
      (extracted.hasDiary && extracted.diaryBullets[0]
        ? `${subj.subjectName} Diary: ${extracted.diaryBullets[0].slice(0, 44)}`
        : '') ||
      (finalLessonBullets[0] ? `${subj.subjectName}: ${finalLessonBullets[0].slice(0, 48)}` : `${subj.subjectName} · Lesson`);

    const mat: DemoStoredMaterial = {
      id: `demo-crs-${Date.now()}`,
      subjectClassId: subj.id,
      className: subj.className,
      sectionCode: subj.sectionCode,
      subjectName: subj.subjectName,
      teacherId: me.id,
      teacherName: me.name,
      title: autoTitle,
      chapterOrTopic: body.chapterOrTopic,
      description: body.description,
      textContent: extracted.isPureDiary ? undefined : (extracted.lessonText || rawText),
      voiceBullets: finalLessonBullets.length > 0 ? finalLessonBullets : undefined,
      isVoiceLog: Boolean(body.isVoiceLog || finalMatType === 'voice_log' || extracted.hasDiary || finalLessonBullets.length > 0),
      hasDiary: extracted.hasDiary,
      diaryText: extracted.diaryText || undefined,
      diaryBullets: extracted.diaryBullets.length > 0 ? extracted.diaryBullets : undefined,
      materialType: finalMatType,
      externalUrl: body.externalUrl,
      hasPdf: Boolean(body.pdfDataUrl),
      pdfFileName: body.pdfFileName,
      pdfSizeBytes: body.pdfSizeBytes,
      attachmentMimeType: body.attachmentMimeType,
      pdfAccessMode: (body.pdfAccessMode || 'open_and_download') as CoursePdfAccessMode,
      uploadDateKey: String(body.uploadDateKey || getTodayDateKey()),
      createdAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      createdAtMs: Date.now(),
      rawDataUrl: body.pdfDataUrl,
      isAssignment: Boolean(body.isAssignment || finalMatType === 'assignment' || finalMatType === 'quiz'),
      assignmentDeadline: body.assignmentDeadline,
      allowLateSubmissions: body.allowLateSubmissions !== false,
      latePenaltyPercent: typeof body.latePenaltyPercent === 'number' ? body.latePenaltyPercent : 20,
      maxMarks: typeof body.maxMarks === 'number' && body.maxMarks > 0 ? body.maxMarks : 10,
      submissions: [],
    };
    demo.courseMaterials.unshift(mat);

    const enrolledStudents = demo.users.filter(
      (u) => u.role === 'student' && (!u.className || u.className === subj.className)
    );
    const lessonSummary = finalLessonBullets[0] || (!mat.hasDiary ? mat.title : '');
    const diarySummary = mat.diaryBullets?.[0] || mat.title;
    const hasLessonPart = finalMatType !== 'diary' && (finalLessonBullets.length > 0 || !mat.hasDiary);
    const notifTitle =
      finalMatType === 'assignment'
        ? `New Assignment: ${subj.subjectName}`
        : finalMatType === 'diary'
        ? `Today's Diary · ${subj.subjectName} (${subj.className})`
        : mat.hasDiary && hasLessonPart
        ? `Course & Today's Diary · ${subj.subjectName}`
        : `Class Course Update · ${subj.subjectName}`;
    const notifMsg =
      finalMatType === 'diary'
        ? `Today's Diary (${subj.subjectName}): ${diarySummary}. Uploaded by ${me.name} for parents & students.`
        : mat.hasDiary && hasLessonPart
        ? `Studied in class today: ${lessonSummary}. Today's Diary: ${diarySummary}. Uploaded by ${me.name}.`
        : `Studied in class today (${subj.subjectName}): ${lessonSummary || mat.title}. Uploaded by ${me.name}.`;
    for (const stu of enrolledStudents) {
      demo.notifications.unshift({
        id: `dn-crs-${Date.now()}-${stu.id}`,
        targetUserId: stu.id,
        title: notifTitle,
        message: notifMsg,
        type: 'announcement',
        createdAt: 'Just now',
        read: false,
      });
    }

    return okResp({ ok: true, material: mat, item: mat });
  }

  if (pathname.startsWith('/api/courses/') && pathname.endsWith('/submissions') && method === 'POST') {
    const cid = decodeURIComponent(pathname.split('/')[3] || '');
    const m = demo.courseMaterials.find((c) => c.id === cid);
    if (!m) return errResp('Assignment not found', 404);
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    let isLate = false;
    let penaltyApplied = 0;
    if (m.assignmentDeadline) {
      const deadlineMs = new Date(m.assignmentDeadline).getTime();
      if (!Number.isNaN(deadlineMs) && nowMs > deadlineMs) {
        if (!m.allowLateSubmissions) {
          return errResp('Submission deadline has passed. Late submissions not allowed.', 400);
        }
        isLate = true;
        const daysLate = Math.max(1, Math.ceil((nowMs - deadlineMs) / (1000 * 60 * 60 * 24)));
        const penaltyRate = m.latePenaltyPercent ?? 20;
        penaltyApplied = Math.min(100, daysLate * penaltyRate);
      }
    }
    if (!m.submissions) m.submissions = [];
    const subIdx = m.submissions.findIndex((s) => s.studentId.toLowerCase() === me.id.toLowerCase());
    const subId = subIdx >= 0 ? m.submissions[subIdx].id : `demo-sub-${Date.now()}`;
    const newSub: AssignmentSubmission = {
      id: subId,
      assignmentId: m.id,
      studentId: me.id,
      studentName: me.name,
      submittedAt: nowIso,
      fileUrl: body.fileUrl,
      fileName: body.fileName,
      submissionText: body.submissionText,
      totalMarks: m.maxMarks || 10,
      isLate,
      penaltyApplied,
      status: 'Submitted',
    };
    if (subIdx >= 0) m.submissions[subIdx] = newSub;
    else m.submissions.push(newSub);
    return okResp({ ok: true, submission: newSub });
  }

  if (pathname.startsWith('/api/courses/') && pathname.endsWith('/grade') && method === 'POST') {
    const cid = decodeURIComponent(pathname.split('/')[3] || '');
    const m = demo.courseMaterials.find((c) => c.id === cid);
    if (!m || !m.submissions) return errResp('Assignment not found', 404);
    const sub = m.submissions.find((s) => s.id === body.submissionId);
    if (!sub) return errResp('Submission not found', 404);
    sub.marksObtained = Math.max(0, Math.min(m.maxMarks || 100, Math.round(Number(body.marksObtained))));
    sub.status = 'Graded';
    if (body.teacherFeedback) {
      sub.submissionText = (sub.submissionText ? `${sub.submissionText}\n\n[Teacher Feedback]: ` : '[Teacher Feedback]: ') + body.teacherFeedback;
    }
    return okResp({ ok: true, submission: sub });
  }

  if (pathname.startsWith('/api/courses/') && method === 'DELETE') {
    const cid = decodeURIComponent(pathname.split('/')[3] || '');
    demo.courseMaterials = demo.courseMaterials.filter((m) => m.id !== cid);
    return okResp({ ok: true });
  }

  // 8. Fees, Banks, Announcements, Alerts
  if (pathname === '/api/admin/banks' && method === 'POST') {
    demo.bankAccounts.push({
      id: `demo-bank-${Date.now()}`,
      provider: body.provider || 'easypaisa',
      bankName: body.bankName || 'Easypaisa',
      accountTitle: body.accountTitle || 'School Account',
      accountNumber: body.accountNumber || '03000000000',
      iban: body.iban,
      isActive: true,
    });
    return okResp({ ok: true });
  }

  if (pathname.startsWith('/api/admin/banks/') && method === 'DELETE') {
    const bid = decodeURIComponent(pathname.split('/')[4] || '');
    demo.bankAccounts = demo.bankAccounts.filter((b) => b.id !== bid);
    return okResp({ ok: true });
  }

  if (pathname === '/api/admin/fees/launch' && method === 'POST') {
    const targets = demo.users.filter((u) => {
      if (u.role !== 'student') return false;
      if (body.scope === 'student') return u.id === body.studentId;
      if (body.scope === 'class') return u.className === body.className;
      if (body.scope === 'section') return u.className === body.className && u.sectionCode === body.sectionCode;
      return true;
    });
    const tuitionFee = Math.max(0, Math.round(Number(body.tuitionFee || 0)));
    const examFee = Math.max(0, Math.round(Number(body.examFee || 0)));
    const otherFee = Math.max(0, Math.round(Number(body.otherFee || 0)));
    const lateFine = Math.max(0, Math.round(Number(body.lateFine || 0)));
    const addAmount = tuitionFee + examFee + otherFee + lateFine;
    const monthLabel = String(body.monthLabel || getTodayDateKey().slice(0, 7)).trim();
    const issueDate = String(body.issueDate || getTodayDateKey());
    const dueDate = String(body.dueDate || addDaysToDateKey(issueDate, 10));
    const title = String(body.title || 'Tuition Fee').trim();
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    let createdCount = 0;
    let mergedCount = 0;

    targets.forEach((st, idx) => {
      const existing = demo.feeChallans.find(
        (c) =>
          c.studentId.toLowerCase() === st.id.toLowerCase() &&
          (c.monthLabel || '').trim().toLowerCase() === monthLabel.toLowerCase() &&
          c.status !== 'Paid'
      );
      const newEntry = {
        id: `fe-${nowMs}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        tuitionFee,
        examFee,
        otherFee,
        lateFine,
        amount: addAmount,
        issueDate,
        dueDate,
        addedAt: nowIso,
        addedAtMs: nowMs,
        addedBy: me.name,
      };
      if (existing) {
        const prevEntries =
          existing.entries && existing.entries.length > 0
            ? existing.entries
            : [
                {
                  id: `fe-init-${existing.id}`,
                  title: existing.title || 'Tuition Fee',
                  tuitionFee: Number(existing.tuitionFee || 0),
                  examFee: Number(existing.examFee || 0),
                  otherFee: Number(existing.otherFee || 0),
                  lateFine: Number(existing.lateFine || 0),
                  amount: Number(existing.baseAmount || 0),
                  issueDate: existing.issueDate,
                  dueDate: existing.dueDate,
                  addedAt: existing.createdAt || nowIso,
                  addedAtMs: nowMs - 1000,
                },
              ];
        existing.entries = [...prevEntries, newEntry];
        existing.tuitionFee = existing.entries.reduce((s, e) => s + (e.tuitionFee || 0), 0);
        existing.examFee = existing.entries.reduce((s, e) => s + (e.examFee || 0), 0);
        existing.otherFee = existing.entries.reduce((s, e) => s + (e.otherFee || 0), 0);
        existing.lateFine = existing.entries.reduce((s, e) => s + (e.lateFine || 0), 0);
        if (dueDate && (!existing.dueDate || dueDate > existing.dueDate)) existing.dueDate = dueDate;
        const uniqueTitles = Array.from(new Set(existing.entries.map((e) => e.title).filter(Boolean)));
        existing.title = uniqueTitles.slice(0, 2).join(' + ') + (uniqueTitles.length > 2 ? ` (+${uniqueTitles.length - 2})` : '');
        existing.baseAmount = existing.tuitionFee + existing.examFee + existing.otherFee + existing.lateFine;
        existing.scholarshipAmount = Math.round((existing.baseAmount * (existing.scholarshipPercent || 0)) / 100);
        existing.netAmount = Math.max(0, existing.baseAmount - existing.scholarshipAmount);
        mergedCount += 1;
      } else {
        demo.feeChallans.unshift({
          id: `demo-fee-${nowMs}-${idx}`,
          challanNo: `CH-${String(nowMs).slice(-4)}-${idx + 1}`,
          studentId: st.id,
          studentName: st.name,
          guardianName: st.guardianName || 'Guardian',
          className: st.className,
          sectionCode: st.sectionCode,
          title,
          monthLabel,
          issueDate,
          dueDate,
          tuitionFee,
          examFee,
          otherFee,
          lateFine,
          baseAmount: addAmount,
          scholarshipPercent: 0,
          scholarshipAmount: 0,
          netAmount: addAmount,
          status: 'Unpaid',
          autoLockOnOverdue: Boolean(body.autoLockOnOverdue),
          entries: [newEntry],
          createdAt: getTodayDateKey(),
        });
        createdCount += 1;
      }
    });
    return okResp({ ok: true, createdCount, mergedCount, totalAffected: createdCount + mergedCount });
  }

  if (pathname.startsWith('/api/admin/fees/') && method === 'PATCH') {
    const cid = decodeURIComponent(pathname.split('/')[4] || '');
    const ch = demo.feeChallans.find((c) => c.id === cid);
    if (!ch) return errResp('Challan not found', 404);
    if (body.removeEntryId) {
      const currentEntries =
        ch.entries && ch.entries.length > 0
          ? ch.entries
          : [
              {
                id: `fe-init-${ch.id}`,
                title: ch.title || 'Tuition Fee',
                tuitionFee: Number(ch.tuitionFee || 0),
                examFee: Number(ch.examFee || 0),
                otherFee: Number(ch.otherFee || 0),
                lateFine: Number(ch.lateFine || 0),
                amount: Number(ch.baseAmount || 0),
                issueDate: ch.issueDate,
                dueDate: ch.dueDate,
                addedAt: ch.createdAt,
              },
            ];
      const nextEntries = currentEntries.filter((e) => e.id !== body.removeEntryId);
      if (nextEntries.length === 0) {
        demo.feeChallans = demo.feeChallans.filter((c) => c.id !== cid);
        return okResp({ ok: true, deleted: true, id: cid });
      }
      ch.entries = nextEntries;
      ch.tuitionFee = nextEntries.reduce((s, e) => s + (e.tuitionFee || 0), 0);
      ch.examFee = nextEntries.reduce((s, e) => s + (e.examFee || 0), 0);
      ch.otherFee = nextEntries.reduce((s, e) => s + (e.otherFee || 0), 0);
      ch.lateFine = nextEntries.reduce((s, e) => s + (e.lateFine || 0), 0);
      const dueDates = nextEntries.map((e) => e.dueDate).filter(Boolean).sort();
      if (dueDates.length > 0) ch.dueDate = dueDates[dueDates.length - 1];
      const uniqueTitles = Array.from(new Set(nextEntries.map((e) => e.title).filter(Boolean)));
      ch.title = uniqueTitles.slice(0, 2).join(' + ') + (uniqueTitles.length > 2 ? ` (+${uniqueTitles.length - 2})` : '');
    } else {
      Object.assign(ch, body);
      if (Array.isArray(ch.entries) && ch.entries.length === 1) {
        const e0 = ch.entries[0];
        e0.title = ch.title;
        e0.issueDate = ch.issueDate;
        e0.dueDate = ch.dueDate;
        e0.tuitionFee = Number(ch.tuitionFee || 0);
        e0.examFee = Number(ch.examFee || 0);
        e0.otherFee = Number(ch.otherFee || 0);
        e0.lateFine = Number(ch.lateFine || 0);
        e0.amount = e0.tuitionFee + e0.examFee + e0.otherFee + e0.lateFine;
      }
    }
    ch.baseAmount = Number(ch.tuitionFee || 0) + Number(ch.examFee || 0) + Number(ch.otherFee || 0) + Number(ch.lateFine || 0);
    ch.scholarshipAmount = Math.round((ch.baseAmount * (ch.scholarshipPercent || 0)) / 100);
    ch.netAmount = Math.max(0, ch.baseAmount - ch.scholarshipAmount);
    return okResp({ ok: true, challan: ch });
  }

  if (pathname.startsWith('/api/admin/fees/') && method === 'DELETE') {
    const cid = decodeURIComponent(pathname.split('/')[4] || '');
    const before = demo.feeChallans.length;
    demo.feeChallans = demo.feeChallans.filter((c) => c.id !== cid);
    if (demo.feeChallans.length === before) return errResp('Challan not found', 404);
    return okResp({ ok: true, id: cid });
  }

  if (pathname.startsWith('/api/admin/fees/') && pathname.endsWith('/verify-proof')) {
    const cid = decodeURIComponent(pathname.split('/')[4] || '');
    const ch = demo.feeChallans.find((c) => c.id === cid);
    if (!ch) return errResp('Challan not found', 404);
    if (body.action === 'verify') {
      ch.status = 'Paid';
      ch.verifiedBy = me.name;
      ch.verifiedAt = getTodayDateKey();
    } else {
      ch.status = 'Unpaid';
      ch.rejectionReason = body.rejectionReason;
    }
    return okResp({ ok: true, challan: ch });
  }

  if (pathname.startsWith('/api/student/fees/') && pathname.endsWith('/submit-proof')) {
    const cid = decodeURIComponent(pathname.split('/')[4] || '');
    const ch = demo.feeChallans.find((c) => c.id === cid);
    if (!ch) return errResp('Challan not found', 404);
    ch.status = 'PendingVerification';
    ch.paymentReference = body.paymentReference;
    ch.paymentBankName = 'Demo Bank';
    return okResp({ ok: true, challan: ch });
  }

  if (pathname === '/api/admin/announcements' && method === 'POST') {
    demo.announcements.unshift({
      id: `demo-ann-${Date.now()}`,
      title: String(body.title || 'Announcement'),
      message: String(body.message || ''),
      imageUrl: body.imageUrl,
      category: body.category || 'general',
      targetAudience: body.targetAudience || 'all',
      targetClassName: body.targetClassName,
      targetSectionCode: body.targetSectionCode,
      targetUserIds: body.targetUserIds,
      tourDate: body.tourDate,
      tourDestination: body.tourDestination,
      tourFee: body.tourFee,
      formFields: body.formFields,
      formDeadline: body.formDeadline,
      showAsPopup: body.showAsPopup !== false,
      createdBy: me.id,
      createdByName: me.name,
      createdAt: getTodayDateKey(),
      createdAtMs: Date.now(),
      schoolName: demo.schoolName,
      acknowledgedBy: [],
    });
    return okResp({ ok: true });
  }

  if (/^\/api\/forms\/[^/]+\/submit$/.test(pathname) && method === 'POST') {
    return okResp({
      ok: true,
      submission: {
        id: `demo-sub-${Date.now()}`,
        announcementId: pathname.split('/')[3],
        userId: me.id,
        userName: me.name,
        userRole: me.role === 'teacher' ? 'teacher' : 'student',
        answers: body.answers || {},
        files: body.files || {},
        createdAt: getTodayDateKey(),
        createdAtMs: Date.now(),
      },
    });
  }

  if (pathname === '/api/admin/teacher-attendance-window' && method === 'POST') {
    return okResp({
      ok: true,
      teacherAttendanceWindow: {
        startTime: body.startTime || '08:00',
        endTime: body.endTime || '09:00',
        reminderEnabled: body.reminderEnabled !== false,
      },
    });
  }

  if (pathname === '/api/admin/teacher-attendance-remind' && method === 'POST') {
    return okResp({ ok: true, notifiedCount: demo.users.filter((u) => u.role === 'teacher').length });
  }

  if (pathname === '/api/admin/auto-fee-config' && method === 'POST') {
    return okResp({ ok: true, autoFeeConfig: body });
  }

  if (pathname === '/api/admin/auto-salary-config' && method === 'POST') {
    return okResp({ ok: true, autoSalaryConfig: body });
  }

  if (pathname === '/api/admin/salaries/set' && method === 'POST') {
    if (body.teacherId) {
      const t = demo.users.find((u) => u.id.toLowerCase() === String(body.teacherId).toLowerCase());
      if (t) (t as ProvisionedUser).monthlySalary = Number(body.amount) || 0;
    }
    return okResp({ ok: true, defaultTeacherSalary: Number(body.defaultSalary) || 35000 });
  }

  if (pathname === '/api/admin/salaries/pay' && method === 'POST') {
    return okResp({ ok: true, record: { teacherId: body.teacherId, monthKey: body.monthKey, status: 'paid', amount: Number(body.amount) || 35000 } });
  }

  if (pathname === '/api/admin/salaries/pay-all' && method === 'POST') {
    return okResp({ ok: true, paidCount: demo.users.filter((u) => u.role === 'teacher').length, totalAmount: 0 });
  }

  if (pathname === '/api/admin/sections/create' && method === 'POST') {
    const cleanLetter = String(body.sectionLetter || 'D').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
    const gradeCode = String(body.gradeCode || 'PG').trim().toUpperCase();
    const label = `${gradeCode}-${cleanLetter}`;
    return okResp({
      ok: true,
      section: {
        code: label,
        gradeCode,
        gradeName: gradeCode,
        sectionLetter: cleanLetter,
        label: cleanLetter,
        maxCapacity: Number(body.maxCapacity) || 50,
        active: true,
        teacherId: '',
        teacherName: 'Unassigned',
        enrolledCount: 0,
      },
    });
  }

  if (pathname === '/api/head/campuses') {
    return okResp({ ok: true, multiCampusEnabled: false, maxCampuses: 5, branches: [] });
  }

  if (pathname.startsWith('/api/admin/announcements/') && method === 'DELETE') {
    const aid = decodeURIComponent(pathname.split('/')[4] || '');
    demo.announcements = demo.announcements.filter((a) => a.id !== aid);
    return okResp({ ok: true });
  }

  if (pathname === '/api/admin/school-logo' && method === 'POST') {
    demo.schoolLogo = body.logoUrl || undefined;
    return okResp({ ok: true, schoolLogo: demo.schoolLogo });
  }

  if (pathname.startsWith('/api/notifications')) {
    demo.notifications.forEach((n) => (n.read = true));
    return okResp({ ok: true });
  }

  if (pathname === '/api/hxai/status') {
    return okResp({
      hxaiAccess: {
        enabled: me.role !== 'student',
        globalEnabled: true,
        schoolOverrideMode: 'inherit',
        roleAllowed: me.role !== 'student',
        engineMode: 'auto',
        allowAdminUrlAnalysis: true,
        geminiConfigured: false,
        statusMessage: me.role !== 'student'
          ? 'HxAI Assistant is active in Live Demo mode.'
          : 'Student HxAI access is controlled by Super Admin.',
        futureModules: {
          studentAssistant: false,
          smartTimetable: false,
          advancedAnalytics: false,
        },
      },
    });
  }

  if (pathname === '/api/admin/cloud-db-config' || pathname === '/api/admin/cloud-db-synced') {
    return errResp('Own Cloud Database setup is disabled in Live School Demo (Practice Mode).', 403);
  }

  if (pathname === '/api/hxai/chat' && method === 'POST') {
    const prompt = String(body?.message || '').trim();
    const totalStudents = demo.users.filter((u) => u.role === 'student').length;
    const totalTeachers = demo.users.filter((u) => u.role === 'teacher').length;
    const pendingChallans = demo.feeChallans.filter((c) => c.status !== 'Paid').length;
    const activeSections = demo.enabledSections.length;
    return okResp({
      ok: true,
      message: {
        id: `hxai-demo-${Date.now()}`,
        role: 'assistant',
        text: `Demo Campus Summary for "${prompt.slice(0, 80)}":\n• Active Class Sections: ${activeSections} · Subjects: ${demo.subjectClasses.length}\n• Students: ${totalStudents} · Teachers: ${totalTeachers}\n• Unpaid / Pending Fee Challans: ${pendingChallans}\n\nSign in with a live school account to generate full PDF/Word/Excel reports and live AI grading.`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    });
  }

  if (pathname.startsWith('/api/hxai/')) {
    return errResp('Advanced HxAI actions require a live school account.', 403);
  }

  // Fallback success for benign notification/audit/broadcast clicks inside demo
  return okResp({ ok: true });
}
