package com.markit.campus.model

import java.time.LocalDate
import java.time.format.DateTimeFormatter

enum class UserRole {
    student,
    teacher,
    admin,
    superadmin
}

enum class AttendanceStatus {
    P,
    A,
    L
}

const val DEFAULT_ANNUAL_LEAVE_LIMIT = 12
const val DEFAULT_RELATIVE_PASSWORD = "academy123"

data class GradeCatalogEntry(
    val index: Int,
    val name: String,
    val code: String,
    val rangeStart: Int,
    val rangeEnd: Int,
    val nextGrade: String?
)

val GRADE_CATALOG = listOf(
    GradeCatalogEntry(0, "Nursery", "NUR", 1, 100, "Class 1"),
    GradeCatalogEntry(1, "Class 1", "C1", 101, 200, "Class 2"),
    GradeCatalogEntry(2, "Class 2", "C2", 201, 300, "Class 3"),
    GradeCatalogEntry(3, "Class 3", "C3", 301, 400, "Class 4"),
    GradeCatalogEntry(4, "Class 4", "C4", 401, 500, "Class 5"),
    GradeCatalogEntry(5, "Class 5", "C5", 501, 600, "Class 6"),
    GradeCatalogEntry(6, "Class 6", "C6", 601, 700, "Class 7"),
    GradeCatalogEntry(7, "Class 7", "C7", 701, 800, "Class 8"),
    GradeCatalogEntry(8, "Class 8", "C8", 801, 900, "Class 9"),
    GradeCatalogEntry(9, "Class 9", "C9", 901, 1000, "Class 10"),
    GradeCatalogEntry(10, "Class 10", "C10", 1001, 1100, "Class 11"),
    GradeCatalogEntry(11, "Class 11", "C11", 1101, 1200, "Class 12"),
    GradeCatalogEntry(12, "Class 12", "C12", 1201, 1300, null)
)

val LEAVE_ISSUE_REASONS = listOf(
    "Major Issue",
    "Sick Leave",
    "Urgent Leave",
    "Family Emergency",
    "Medical Appointment",
    "Bereavement",
    "Official School Duty",
    "Transport / Weather Issue",
    "Religious Observance",
    "Other"
)

data class LockedModuleItem(
    val id: String,
    val title: String,
    val subtitle: String,
    val audience: String,
    val description: String
)

val LOCKED_MODULES = listOf(
    LockedModuleItem(
        id = "transport",
        title = "Transport & Bus Tracking",
        subtitle = "Routes, stops & bus fee vouchers",
        audience = "all",
        description = "Campus transport routes and bus tracking are scheduled for a future milestone."
    ),
    LockedModuleItem(
        id = "library",
        title = "Digital Library",
        subtitle = "Book issue ledger & due dates",
        audience = "all",
        description = "Library catalog and student book borrowing ledger will be added in an upcoming release."
    )
)

data class UserProfile(
    val id: String = "",
    val role: UserRole = UserRole.student,
    val name: String = "",
    val nickname: String? = null,
    val email: String? = null,
    val schoolId: String? = null,
    val schoolName: String? = null,
    val schoolPrefix: String? = null,
    val schoolLogo: String? = null,
    val mustSetupProfile: Boolean = false,
    val bio: String? = null,
    val subjectDetails: String? = null,
    val title: String = "",
    val subtitle: String = "",
    val initials: String = "MK",
    val className: String? = null,
    val sectionCode: String? = null,
    val campusCode: String = "MK-01",
    val campusName: String = "MarkIt School Portal"
)

data class ProvisionedUser(
    val id: String,
    val role: UserRole,
    val name: String,
    val nickname: String? = null,
    val email: String? = null,
    val mustSetupProfile: Boolean? = false,
    val bio: String? = null,
    val subjectDetails: String? = null,
    val className: String,
    val sectionCode: String,
    val subject: String? = null,
    val guardianName: String? = null,
    val guardianContact: String? = null,
    val hasPassword: Boolean = false,
    val isActive: Boolean? = true,
    val feePortalLocked: Boolean? = false,
    val feeLockReason: String? = null,
    val assignedPassword: String? = null,
    val previousIds: List<String> = emptyList(),
    val promotedAt: String? = null
)

data class AdminOtpChallenge(
    val email: String,
    val schoolId: String,
    val schoolName: String,
    val maskedEmail: String,
    val deliveredLive: Boolean = false
)

data class SchoolAnnouncement(
    val id: String,
    val title: String,
    val message: String,
    val imageUrl: String? = null,
    val targetAudience: String = "all", // "all" | "teachers" | "students"
    val showAsPopup: Boolean = true,
    val schoolName: String? = null,
    val schoolLogo: String? = null,
    val createdAt: String = "",
    val createdByName: String = "Principal",
    val acknowledgedBy: List<String> = emptyList()
)

fun formatSchoolUserId(schoolNameOrPrefix: String, role: UserRole, numberValue: Int): String {
    val letters = schoolNameOrPrefix.filter { it.isLetter() }
    val initial = letters.firstOrNull()?.uppercaseChar() ?: 'M'
    val roleTag = when (role) {
        UserRole.teacher -> 'T'
        UserRole.admin -> 'A'
        UserRole.superadmin -> 'H'
        else -> 'S'
    }
    val num = numberValue.coerceAtLeast(1)
    val padded = if (num < 1000) num.toString().padStart(3, '0') else num.toString()
    return "$initial$roleTag$padded"
}

data class IssuedCredential(
    val id: String,
    val name: String,
    val className: String,
    val password: String,
    val role: UserRole = UserRole.student
)

data class SubjectClass(
    val id: String,
    val className: String,
    val sectionCode: String,
    val subjectName: String,
    val teacherId: String,
    val teacherName: String,
    val teacherInitials: String = "MK",
    val teacherBio: String? = null,
    val teacherSubjectDetails: String? = null,
    val schedule: String = "",
    val room: String = "",
    val enrolledCount: Int = 0,
    val targetStudentIds: List<String>? = null,
    val isSubstitution: Boolean = false,
    val substituteForTeacherId: String? = null,
    val substituteForTeacherName: String? = null,
    val substituteTeacherId: String? = null,
    val substituteTeacherName: String? = null,
    val substitutionEndDate: String? = null,
    val substitutionDays: Int? = null
)

data class ClassSectionConfig(
    val code: String = "",
    val gradeCode: String = "",
    val gradeName: String = "",
    val sectionLetter: String = "A",
    val label: String = "",
    val maxCapacity: Int = 100,
    val active: Boolean = true,
    val teacherId: String = "",
    val teacherName: String? = null,
    val enrolledCount: Int? = 0
)

data class TimetableSlot(
    val id: String = "",
    val className: String = "",
    val sectionCode: String = "",
    val periodNumber: Int = 1,
    val isBreak: Boolean = false,
    val subjectName: String = "",
    val teacherId: String = "",
    val teacherName: String? = null,
    val startTime: String = "",
    val endTime: String = "",
    val durationMinutes: Int = 40,
    val room: String = "",
    val isSubstitution: Boolean = false,
    val substituteForTeacherId: String? = null,
    val substituteForTeacherName: String? = null,
    val substituteTeacherId: String? = null,
    val substituteTeacherName: String? = null,
    val substitutionEndDate: String? = null
)

data class PhotoOriginalMeta(
    val mimeType: String = "image/jpeg",
    val width: Int = 0,
    val height: Int = 0,
    val fileName: String = ""
)

data class CourseMaterial(
    val id: String = "",
    val subjectClassId: String = "",
    val className: String = "",
    val sectionCode: String = "",
    val subjectName: String = "",
    val teacherId: String = "",
    val teacherName: String = "",
    val title: String = "",
    val chapterOrTopic: String? = null,
    val description: String? = null,
    val materialType: String = "voice", // "voice" | "photo" | "link"
    val externalUrl: String? = null,
    val hasPdf: Boolean = false,
    val pdfFileName: String? = null,
    val pdfSizeBytes: Long? = null,
    val pdfAccessMode: String = "open_and_download", // "open_only" | "open_and_download"
    val photoOriginalMeta: PhotoOriginalMeta? = null,
    val targetStudentIds: List<String>? = null,
    val uploadDateKey: String = "",
    val createdAt: String = "",
    val createdAtMs: Long = 0L,
    val isSubstitution: Boolean = false,
    val substituteForTeacherId: String? = null,
    val substituteForTeacherName: String? = null
)

data class TeacherCourseUploadStat(
    val teacherId: String = "",
    val teacherName: String = "",
    val teacherInitials: String = "MK",
    val assignedSubjectsCount: Int = 0,
    val assignedClasses: List<String> = emptyList(),
    val uploadsOnSelectedDate: Int = 0,
    val pdfsOnSelectedDate: Int = 0,
    val linksOnSelectedDate: Int = 0,
    val totalUploads: Int = 0,
    val lastUploadAt: String? = null
)

data class SchoolBankAccount(
    val id: String = "",
    val provider: String = "easypaisa", // easypaisa | jazzcash | ubl | meezan | nbp | other
    val bankName: String = "",
    val accountTitle: String = "",
    val accountNumber: String = "",
    val iban: String? = null,
    val branchCode: String? = null,
    val isActive: Boolean = true
)

data class FeeChallan(
    val id: String = "",
    val challanNo: String = "",
    val studentId: String = "",
    val studentName: String = "",
    val guardianName: String = "",
    val className: String = "",
    val sectionCode: String = "",
    val title: String = "",
    val monthLabel: String = "",
    val issueDate: String = "",
    val dueDate: String = "",
    val tuitionFee: Double = 0.0,
    val examFee: Double = 0.0,
    val otherFee: Double = 0.0,
    val lateFine: Double = 0.0,
    val fixedLateFine: Double? = null,
    val dailyFineRate: Double? = null,
    val graceDays: Int? = null,
    val daysLate: Int? = null,
    val accumulatedLateFine: Double? = null,
    val baseAmount: Double = 0.0,
    val scholarshipPercent: Double = 0.0,
    val scholarshipAmount: Double = 0.0,
    val scholarshipReason: String? = null,
    val netAmount: Double = 0.0,
    val status: String = "Unpaid", // Unpaid | PendingVerification | Paid | Overdue
    val autoLockOnOverdue: Boolean = true,
    val paidAt: String? = null,
    val paymentBankProvider: String? = null,
    val paymentBankName: String? = null,
    val paymentReference: String? = null,
    val paymentDate: String? = null,
    val paidAmount: Double? = null,
    val verifiedBy: String? = null,
    val verifiedAt: String? = null,
    val rejectionReason: String? = null,
    val createdAt: String = ""
)

data class TeacherAttendanceRecord(
    val id: String = "",
    val teacherId: String = "",
    val teacherName: String = "",
    val teacherInitials: String = "MK",
    val dateKey: String = "",
    val status: String = "Present", // Present | Late | Leave | Absent
    val checkInTime: String? = null,
    val isLate: Boolean = false,
    val lateNotified: Boolean? = false,
    val note: String? = null,
    val markedBy: String = "self",
    val markedAt: String = "",
    val markedAtMs: Long = 0L,
    val acceptedLeaveLocked: Boolean? = false
)

data class TeacherSubstitution(
    val id: String = "",
    val permanentTeacherId: String = "",
    val permanentTeacherName: String = "",
    val substituteTeacherId: String = "",
    val substituteTeacherName: String = "",
    val classId: String? = null,
    val classCode: String? = null,
    val gradeLabel: String? = null,
    val subjectClassIds: List<String> = emptyList(),
    val subjectNames: List<String> = emptyList(),
    val startDate: String = "",
    val endDate: String = "",
    val durationDays: Int = 1,
    val reason: String? = null,
    val status: String = "active", // active | completed | cancelled
    val createdAt: String = "",
    val createdAtMs: Long = 0L,
    val endedAt: String? = null,
    val endedReason: String? = null
)

data class ClassInchargeAssignment(
    val gradeCode: String,
    val gradeName: String,
    val teacherId: String,
    val teacherName: String,
    val teacherInitials: String = "MK",
    val totalStudents: Int = 0
)

data class PasswordResetRequest(
    val id: String,
    val userId: String,
    val userName: String,
    val userRole: UserRole,
    val className: String,
    val source: String, // "login_side" | "inner_side"
    val reason: String? = null,
    val status: String, // "Pending" | "Approved" | "Rejected"
    val requestedAt: String,
    val resolvedAt: String? = null,
    val resolvedBy: String? = null,
    val issuedPassword: String? = null
)

data class UserLeaveQuota(
    val year: Int = LocalDate.now().year,
    val limit: Int = DEFAULT_ANNUAL_LEAVE_LIMIT,
    val usedDays: Int = 0,
    val remainingDays: Int = DEFAULT_ANNUAL_LEAVE_LIMIT,
    val approvedCount: Int = 0,
    val pendingCount: Int = 0,
    val rejectedCount: Int = 0
)

data class MonthlyCatalogPoint(
    val monthKey: String,
    val label: String,
    val present: Int = 0,
    val absent: Int = 0,
    val leave: Int = 0,
    val rate: Double = 0.0
)

data class StudentYearSummary(
    val studentId: String,
    val studentName: String,
    val nickname: String? = null,
    val className: String,
    val classInchargeName: String = "Class Teacher",
    val presentDays: Int = 0,
    val absentDays: Int = 0,
    val leaveDays: Int = 0,
    val totalMarkedDays: Int = 0,
    val attendanceRate: Double = 100.0,
    val leaveRequestsSent: Int = 0,
    val leaveApproved: Int = 0,
    val leaveRejected: Int = 0,
    val leavePending: Int = 0,
    val leaveDaysUsed: Int = 0,
    val annualLeaveLimit: Int = DEFAULT_ANNUAL_LEAVE_LIMIT,
    val remainingLeaves: Int = DEFAULT_ANNUAL_LEAVE_LIMIT,
    val monthlyCatalog: List<MonthlyCatalogPoint> = emptyList(),
    val recentDays: List<StudentRecentDay> = emptyList()
)

data class ClassYearSummary(
    val gradeCode: String,
    val gradeName: String,
    val classInchargeName: String = "Unassigned",
    val totalStudents: Int = 0,
    val presentMarks: Int = 0,
    val absentMarks: Int = 0,
    val leaveMarks: Int = 0,
    val totalMarks: Int = 0,
    val attendanceRate: Double = 100.0
)

data class YearAnalyticsPayload(
    val year: Int = LocalDate.now().year,
    val availableYears: List<Int> = emptyList(),
    val annualLeaveLimit: Int = DEFAULT_ANNUAL_LEAVE_LIMIT,
    val overallPresent: Int = 0,
    val overallAbsent: Int = 0,
    val overallLeave: Int = 0,
    val overallRate: Double = 100.0,
    val monthlyCatalog: List<MonthlyCatalogPoint> = emptyList(),
    val byClass: List<ClassYearSummary> = emptyList(),
    val students: List<StudentYearSummary> = emptyList()
)

data class UserNotification(
    val id: String,
    val targetUserId: String,
    val title: String,
    val message: String,
    val type: String,
    val createdAt: String,
    val read: Boolean
)

data class StudentRosterItem(
    val id: String,
    val roll: String,
    val rollCode: String,
    val name: String,
    val nickname: String? = null,
    val guardianName: String,
    val initials: String,
    val status: AttendanceStatus = AttendanceStatus.P,
    val remark: String? = null,
    val leaveReason: String? = null,
    val acceptedLeaveLocked: Boolean? = false
)

data class ClassSection(
    val id: String,
    val code: String,
    val dateKey: String? = null,
    val gradeGroup: String = "g8",
    val gradeLabel: String,
    val sectionLabel: String,
    val subject: String,
    val room: String,
    val period: String,
    val timeRange: String,
    val submittedTime: String? = null,
    val submittedAtMs: Long? = null,
    val lastSyncedAt: String? = null,
    val teacherId: String,
    val teacherName: String,
    val teacherCode: String,
    val totalStudents: Int,
    val status: String, // "marked" | "pending" | "upcoming"
    val overdueMinutes: Int? = null,
    val newlyAssigned: Boolean = false,
    val lateCount: Int = 0,
    val students: List<StudentRosterItem> = emptyList(),
    val isSubstitutionClass: Boolean = false,
    val substituteForTeacherId: String? = null,
    val substituteForTeacherName: String? = null,
    val substitutedToTeacherId: String? = null,
    val substitutedToTeacherName: String? = null,
    val substitutionEndDate: String? = null,
    val substitutionDays: Int? = null,
    val substitutionId: String? = null
)

data class DailyTrendPoint(
    val dateKey: String,
    val day: String,
    val rate: Double,
    val markedClasses: Int,
    val totalClasses: Int
)

data class StudentRecentDay(
    val id: String,
    val dateKey: String,
    val dayNumber: String,
    val subject: String,
    val dateLabel: String,
    val teacher: String,
    val period: String,
    val status: String, // "Present" | "Absent" | "Leave" | "Late"
    val note: String? = null
)

data class StudentSubjectStat(
    val subject: String,
    val teacher: String,
    val attended: Int,
    val total: Int,
    val percentage: Double,
    val room: String,
    val schedule: String
)

data class StudentLeaveRequest(
    val id: String,
    val applicantRole: String? = "student",
    val studentId: String,
    val studentName: String,
    val gradeSection: String,
    val type: String, // "Sick" | "Family" | "Other"
    val fromDate: String,
    val toDate: String,
    val days: Int,
    val reason: String,
    val attachmentName: String? = null,
    val submittedAt: String,
    val status: String, // "Pending" | "Approved" | "Rejected" | "Acknowledged"
    val reviewedBy: String? = null,
    val reviewedAt: String? = null,
    val autoMarkedPresent: Boolean? = null,
    val annualUsedAfter: Int? = null,
    val annualLimit: Int? = null,
    val coverTeacherId: String? = null,
    val coverTeacherName: String? = null
)

data class TeacherAllocation(
    val teacherId: String,
    val name: String,
    val initials: String,
    val subject: String,
    val wing: String,
    val assignedSectionCodes: List<String> = emptyList()
)

data class AuditLogEvent(
    val id: String,
    val category: String, // "leave" | "edit" | "roster" | "promotion"
    val badgeLabel: String,
    val secondaryBadge: String? = null,
    val timestamp: String,
    val dateLabel: String,
    val title: String,
    val target: String,
    val actor: String,
    val changeSummary: String,
    val fromValue: String? = null,
    val toValue: String? = null,
    val reason: String,
    val acknowledged: Boolean
)

data class WatchlistStudent(
    val id: String,
    val name: String,
    val gradeSection: String,
    val consecutiveDays: Int,
    val lastPresent: String,
    val guardianContact: String,
    val notified: Boolean
)

data class PushAlertPayload(
    val id: String? = null,
    val title: String,
    val body: String,
    val tag: String? = null,
    val targetRole: String? = null,
    val targetUserIds: List<String>? = null
)

data class SuperAdminTotals(
    val totalSchools: Int = 0,
    val activeSchools: Int = 0,
    val lockedSchools: Int = 0,
    val expiredSchools: Int = 0,
    val totalTeachers: Int = 0,
    val totalStudents: Int = 0
)

data class SchoolTenantRecord(
    val id: String = "",
    val code: String = "",
    val name: String = "",
    val principalName: String = "",
    val adminId: String = "",
    val adminEmail: String? = null,
    val adminPhone: String? = null,
    val planType: String = "yearly",
    val startsAt: String = "",
    val expiresAt: String? = null,
    val isLocked: Boolean = false,
    val lockReason: String? = null,
    val maxStudents: Int = 0,
    val maxTeachers: Int = 0,
    val teacherCount: Int = 0,
    val studentCount: Int = 0,
    val activeSessions: Int = 0
)

data class SuperAdminOverview(
    val totals: SuperAdminTotals = SuperAdminTotals(),
    val schools: List<SchoolTenantRecord> = emptyList()
)

data class ExamRoom(
    val id: String = "",
    val roomName: String = "",
    val roomType: String = "classroom", // "classroom" | "hall"
    val rowsCount: Int = 4,
    val seatsPerRow: Int = 6,
    val customTotalCapacity: Int? = null
)

data class ExamSeatAllocation(
    val id: String = "",
    val roomId: String = "",
    val roomName: String = "",
    val rowLabel: String = "Row A",
    val seatNumber: Int = 1,
    val className: String = "",
    val studentId: String = "",
    val studentName: String = ""
)

data class ExamDateSheetEntry(
    val id: String = "",
    val dateKey: String = "",
    val startTime: String = "09:00 AM",
    val endTime: String = "12:00 PM",
    val className: String = "",
    val subjectName: String = "",
    val roomId: String = "",
    val roomName: String = "",
    val invigilatorTeacherId: String? = null,
    val invigilatorTeacherName: String? = null
)

data class ExamCycle(
    val id: String = "",
    val title: String = "",
    val startDate: String = "",
    val endDate: String = "",
    val defaultStartTime: String = "09:00 AM",
    val defaultEndTime: String = "12:00 PM",
    val status: String = "Published",
    val dateSheet: List<ExamDateSheetEntry> = emptyList(),
    val seatingPlan: List<ExamSeatAllocation> = emptyList()
)

data class ExamPaper(
    val id: String = "",
    val title: String = "",
    val className: String = "",
    val subjectName: String = "",
    val teacherId: String = "",
    val teacherName: String = "",
    val examDate: String = "",
    val totalMarks: Int = 100,
    val instructions: String? = null,
    val createdAt: String = ""
)

data class ExamResultRow(
    val studentId: String = "",
    val studentName: String = "",
    val obtainedMarks: Double = 0.0,
    val totalMarks: Double = 100.0,
    val grade: String = "A",
    val remarks: String? = null
)

data class ExamResultSubmission(
    val id: String = "",
    val examTitle: String = "",
    val className: String = "",
    val subjectName: String = "",
    val teacherId: String = "",
    val teacherName: String = "",
    val status: String = "PendingApproval", // PendingApproval | Approved | Rejected
    val rows: List<ExamResultRow> = emptyList(),
    val createdAt: String = ""
)

data class TeacherExamDuty(
    val entryId: String = "",
    val examTitle: String = "",
    val dateKey: String = "",
    val startTime: String = "",
    val endTime: String = "",
    val className: String = "",
    val subjectName: String = "",
    val roomName: String = ""
)

data class WorkspacePayload(
    val user: UserProfile = UserProfile(),
    val selectedDate: String = todayDateKey(),
    val availableDates: List<String> = emptyList(),
    val dailyTrend: List<DailyTrendPoint> = emptyList(),
    val annualLeaveLimit: Int = DEFAULT_ANNUAL_LEAVE_LIMIT,
    val teacherAnnualLeaveLimit: Int = DEFAULT_ANNUAL_LEAVE_LIMIT,
    val yearAnalytics: YearAnalyticsPayload? = null,
    val classes: List<ClassSection> = emptyList(),
    val classIncharges: List<ClassInchargeAssignment> = emptyList(),
    val enabledSections: List<ClassSectionConfig> = emptyList(),
    val timetableSlots: List<TimetableSlot> = emptyList(),
    val subjectClasses: List<SubjectClass> = emptyList(),
    val courseMaterials: List<CourseMaterial> = emptyList(),
    val courseTeacherStats: List<TeacherCourseUploadStat> = emptyList(),
    val bankAccounts: List<SchoolBankAccount> = emptyList(),
    val feeChallans: List<FeeChallan> = emptyList(),
    val teacherAttendance: List<TeacherAttendanceRecord> = emptyList(),
    val teacherSubstitutions: List<TeacherSubstitution> = emptyList(),
    val freePoolTeacherIds: List<String> = emptyList(),
    val leaveRequests: List<StudentLeaveRequest> = emptyList(),
    val passwordResetRequests: List<PasswordResetRequest> = emptyList(),
    val teacherAllocations: List<TeacherAllocation> = emptyList(),
    val auditEvents: List<AuditLogEvent> = emptyList(),
    val watchlist: List<WatchlistStudent> = emptyList(),
    val directory: List<ProvisionedUser> = emptyList(),
    val notifications: List<UserNotification> = emptyList(),
    val announcements: List<SchoolAnnouncement> = emptyList(),
    val studentRecentDays: List<StudentRecentDay> = emptyList(),
    val studentSubjects: List<StudentSubjectStat> = emptyList(),
    val studentYearSummary: StudentYearSummary? = null,
    val studentLeaveQuota: UserLeaveQuota? = null,
    val teacherLeaveQuota: UserLeaveQuota? = null,
    val broadcastSentAt: String? = null,
    val superAdminOverview: SuperAdminOverview? = null,
    val examRooms: List<ExamRoom> = emptyList(),
    val examCycles: List<ExamCycle> = emptyList(),
    val examPapers: List<ExamPaper> = emptyList(),
    val examResultSubmissions: List<ExamResultSubmission> = emptyList(),
    val teacherDuties: List<TeacherExamDuty> = emptyList(),
    val studentExamSeats: List<ExamSeatAllocation> = emptyList(),
    val studentExamResults: List<ExamResultSubmission> = emptyList()
)

fun todayDateKey(): String = LocalDate.now().format(DateTimeFormatter.ISO_LOCAL_DATE)
