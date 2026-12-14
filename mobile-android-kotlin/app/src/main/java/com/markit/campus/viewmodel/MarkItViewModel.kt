package com.markit.campus.viewmodel

import android.app.Application
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.google.firebase.firestore.ListenerRegistration
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import com.markit.campus.BuildConfig
import com.markit.campus.data.FirebaseRepository
import com.markit.campus.data.LoginOutcome
import com.markit.campus.data.MarkItApiClient
import com.markit.campus.data.WsEvent
import com.markit.campus.fcm.MarkItNotificationHelper
import com.markit.campus.fcm.MarkItNotificationWorker
import com.markit.campus.model.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import java.io.File
import java.time.LocalDate
import java.util.Locale
import java.util.UUID
import java.util.concurrent.TimeUnit

data class OfflineQueueEntry(
    val id: String,
    val kind: String, // "markStudent" | "batchMark" | "submitClass" | "submitLeave" | "leaveStatus"
    val classId: String = "",
    val studentId: String = "",
    val status: String = "",
    val dateKey: String = "",
    val remark: String? = null,
    val leaveReason: String? = null,
    val leaveType: String = "",
    val fromDate: String = "",
    val toDate: String = "",
    val days: Int = 1,
    val reason: String = "",
    val leaveId: String = ""
)

data class MarkItUiState(
    val isSplashVisible: Boolean = true,
    val isLoading: Boolean = true,
    val isAuthenticated: Boolean = false,
    val adminSetupRequired: Boolean = false,
    val darkTheme: Boolean = false,
    val isOffline: Boolean = false,
    val pendingSyncCount: Int = 0,
    val wsConnected: Boolean = false,
    val serverUrl: String = BuildConfig.MARKIT_BASE_URL,
    val selectedDate: String = todayDateKey(),
    val selectedYear: Int = LocalDate.now().year,
    val availableDates: List<String> = listOf(todayDateKey()),
    val dailyTrend: List<DailyTrendPoint> = emptyList(),
    val annualLeaveLimit: Int = DEFAULT_ANNUAL_LEAVE_LIMIT,
    val teacherAnnualLeaveLimit: Int = DEFAULT_ANNUAL_LEAVE_LIMIT,
    val yearAnalytics: YearAnalyticsPayload? = null,
    val currentUser: UserProfile = UserProfile(),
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
    val adminOtpChallenge: AdminOtpChallenge? = null,
    val studentRecentDays: List<StudentRecentDay> = emptyList(),
    val studentSubjects: List<StudentSubjectStat> = emptyList(),
    val studentYearSummary: StudentYearSummary? = null,
    val studentLeaveQuota: UserLeaveQuota? = null,
    val teacherLeaveQuota: UserLeaveQuota? = null,
    val activeTeacherClassId: String? = null,
    val teacherReviewStage: Boolean = false,
    val latestIssuedCredential: IssuedCredential? = null,
    val lockedModuleModal: LockedModuleItem? = null,
    val forgotStatusMessage: String? = null,
    val superAdminOverview: SuperAdminOverview? = null,
    val examRooms: List<ExamRoom> = emptyList(),
    val examCycles: List<ExamCycle> = emptyList(),
    val examPapers: List<ExamPaper> = emptyList(),
    val examResultSubmissions: List<ExamResultSubmission> = emptyList(),
    val teacherDuties: List<TeacherExamDuty> = emptyList(),
    val studentExamSeats: List<ExamSeatAllocation> = emptyList(),
    val studentExamResults: List<ExamResultSubmission> = emptyList(),
    val toastMessage: String? = null,
    val errorMessage: String? = null
)

class MarkItViewModel(app: Application) : AndroidViewModel(app) {
    private val prefs = app.getSharedPreferences("markit_prefs", Context.MODE_PRIVATE)
    private val gson = Gson()
    private var apiClient = MarkItApiClient(
        prefs.getString("server_url", BuildConfig.MARKIT_BASE_URL) ?: BuildConfig.MARKIT_BASE_URL
    )
    private val firestoreRepo = FirebaseRepository(app)
    private var firestoreListener: ListenerRegistration? = null
    private val connectivityManager =
        app.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

    private val deviceId: String = prefs.getString("device_id", null) ?: run {
        val created = "and-${UUID.randomUUID()}"
        prefs.edit().putString("device_id", created).apply()
        created
    }

    private val _ui = MutableStateFlow(
        MarkItUiState(
            darkTheme = prefs.getBoolean("dark_theme", false),
            serverUrl = prefs.getString("server_url", BuildConfig.MARKIT_BASE_URL)
                ?: BuildConfig.MARKIT_BASE_URL,
            isOffline = !isNetworkCurrentlyAvailable(),
            pendingSyncCount = loadOfflineQueue().size
        )
    )
    val ui: StateFlow<MarkItUiState> = _ui.asStateFlow()

    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            val wasOffline = _ui.value.isOffline
            _ui.update { it.copy(isOffline = false) }
            if ((wasOffline || loadOfflineQueue().isNotEmpty()) && _ui.value.isAuthenticated) {
                flushOfflineQueueAndRefresh()
            }
        }

        override fun onLost(network: Network) {
            _ui.update { it.copy(isOffline = !isNetworkCurrentlyAvailable(), wsConnected = false) }
        }
    }

    init {
        runCatching {
            val req = NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            connectivityManager.registerNetworkCallback(req, networkCallback)
        }
        viewModelScope.launch {
            delay(7000)
            _ui.update { it.copy(isSplashVisible = false) }
        }
        bootstrap()
    }

    override fun onCleared() {
        super.onCleared()
        runCatching { connectivityManager.unregisterNetworkCallback(networkCallback) }
    }

    private fun isNetworkCurrentlyAvailable(): Boolean {
        val net = connectivityManager.activeNetwork ?: return false
        val caps = connectivityManager.getNetworkCapabilities(net) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    fun dismissSplash() {
        _ui.update { it.copy(isSplashVisible = false) }
    }

    private fun bootstrap() {
        viewModelScope.launch {
            val savedToken = prefs.getString("auth_token", null)
            val needsSetup = runCatching { apiClient.checkAuthStatus() }.getOrDefault(false)
            _ui.update { it.copy(adminSetupRequired = needsSetup) }

            if (!savedToken.isNullOrBlank()) {
                apiClient.authToken = savedToken
                val res = apiClient.fetchWorkspace(_ui.value.selectedDate, _ui.value.selectedYear)
                if (res.isSuccess) {
                    val payload = res.getOrThrow()
                    bindDeviceSession(payload.user.id)
                    saveCachedWorkspace(payload)
                    applyWorkspace(payload)
                    startLiveSync(savedToken, payload.selectedDate)
                    if (! _ui.value.isOffline && loadOfflineQueue().isNotEmpty()) {
                        flushOfflineQueueAndRefresh()
                    }
                } else {
                    val cached = loadCachedWorkspace()
                    if (cached != null) {
                        applyWorkspace(cached)
                        _ui.update {
                            it.copy(
                                isOffline = true,
                                toastMessage = "Offline mode: loaded cached attendance data"
                            )
                        }
                    } else {
                        prefs.edit().remove("auth_token").remove("active_user_id").apply()
                        apiClient.authToken = null
                    }
                }
            }
            _ui.update { it.copy(isLoading = false) }
        }
    }

    private fun saveCachedWorkspace(payload: WorkspacePayload) {
        runCatching {
            prefs.edit().putString("cached_workspace_json", gson.toJson(payload)).apply()
        }
    }

    private fun persistCurrentWorkspaceSnapshot() {
        val s = _ui.value
        if (!s.isAuthenticated) return
        saveCachedWorkspace(
            WorkspacePayload(
                selectedDate = s.selectedDate,
                availableDates = s.availableDates,
                dailyTrend = s.dailyTrend,
                annualLeaveLimit = s.annualLeaveLimit,
                teacherAnnualLeaveLimit = s.teacherAnnualLeaveLimit,
                yearAnalytics = s.yearAnalytics,
                user = s.currentUser,
                classes = s.classes,
                classIncharges = s.classIncharges,
                enabledSections = s.enabledSections,
                timetableSlots = s.timetableSlots,
                subjectClasses = s.subjectClasses,
                courseMaterials = s.courseMaterials,
                courseTeacherStats = s.courseTeacherStats,
                bankAccounts = s.bankAccounts,
                feeChallans = s.feeChallans,
                teacherAttendance = s.teacherAttendance,
                teacherSubstitutions = s.teacherSubstitutions,
                freePoolTeacherIds = s.freePoolTeacherIds,
                leaveRequests = s.leaveRequests,
                passwordResetRequests = s.passwordResetRequests,
                teacherAllocations = s.teacherAllocations,
                auditEvents = s.auditEvents,
                watchlist = s.watchlist,
                directory = s.directory,
                notifications = s.notifications,
                announcements = s.announcements,
                studentRecentDays = s.studentRecentDays,
                studentSubjects = s.studentSubjects,
                studentYearSummary = s.studentYearSummary,
                studentLeaveQuota = s.studentLeaveQuota,
                teacherLeaveQuota = s.teacherLeaveQuota,
                superAdminOverview = s.superAdminOverview,
                examRooms = s.examRooms,
                examCycles = s.examCycles,
                examPapers = s.examPapers,
                examResultSubmissions = s.examResultSubmissions,
                teacherDuties = s.teacherDuties,
                studentExamSeats = s.studentExamSeats,
                studentExamResults = s.studentExamResults
            )
        )
    }

    private fun loadCachedWorkspace(): WorkspacePayload? {
        val json = prefs.getString("cached_workspace_json", null) ?: return null
        return runCatching { gson.fromJson(json, WorkspacePayload::class.java) }.getOrNull()
    }

    private fun loadOfflineQueue(): MutableList<OfflineQueueEntry> {
        val json = prefs.getString("offline_queue_json", null) ?: return mutableListOf()
        val type = object : TypeToken<MutableList<OfflineQueueEntry>>() {}.type
        return runCatching { gson.fromJson<MutableList<OfflineQueueEntry>>(json, type) }
            .getOrElse { mutableListOf() }
    }

    private fun saveOfflineQueue(list: List<OfflineQueueEntry>) {
        prefs.edit().putString("offline_queue_json", gson.toJson(list)).apply()
        _ui.update { it.copy(pendingSyncCount = list.size) }
    }

    private fun enqueueOffline(entry: OfflineQueueEntry) {
        val current = loadOfflineQueue()
        current.add(entry)
        saveOfflineQueue(current)
    }

    private fun flushOfflineQueueAndRefresh() {
        val queue = loadOfflineQueue()
        if (queue.isEmpty()) {
            refreshWorkspace()
            return
        }
        viewModelScope.launch {
            var synced = 0
            val remaining = mutableListOf<OfflineQueueEntry>()
            val syncedClassIds = mutableSetOf<Pair<String, String>>()
            for (item in queue) {
                val res = when (item.kind) {
                    "markStudent" -> apiClient.updateStudentStatus(
                        classId = item.classId,
                        studentId = item.studentId,
                        status = runCatching { AttendanceStatus.valueOf(item.status) }.getOrDefault(AttendanceStatus.P),
                        dateKey = item.dateKey,
                        remark = item.remark,
                        leaveReason = item.leaveReason
                    )
                    "batchMark" -> apiClient.batchMarkClass(
                        classId = item.classId,
                        status = runCatching { AttendanceStatus.valueOf(item.status) }.getOrDefault(AttendanceStatus.P),
                        dateKey = item.dateKey
                    )
                    "submitClass" -> apiClient.submitClassAttendance(item.classId, item.dateKey)
                    "submitLeave" -> apiClient.submitLeaveRequest(
                        item.leaveType, item.fromDate, item.toDate, item.days, item.reason
                    )
                    "leaveStatus" -> apiClient.updateLeaveStatus(item.leaveId, item.status)
                    else -> Result.success(Unit)
                }
                if (res.isSuccess) {
                    synced++
                    if (item.classId.isNotBlank() && item.dateKey.isNotBlank()) {
                        syncedClassIds.add(item.dateKey to item.classId)
                    }
                } else {
                    remaining.add(item)
                }
            }
            for ((dateKey, classId) in syncedClassIds) {
                val cls = _ui.value.classes.find { it.id == classId }
                if (cls != null) {
                    viewModelScope.launch {
                        firestoreRepo.syncClassAttendance(dateKey, cls)
                    }
                }
            }
            saveOfflineQueue(remaining)
            if (synced > 0) {
                _ui.update { it.copy(toastMessage = "Back online: synced $synced offline changes to server & Firestore") }
            }
            refreshWorkspace()
        }
    }

    private fun bindDeviceSession(userId: String) {
        val prevUser = prefs.getString("active_user_id", null)
        if (!prevUser.equals(userId, ignoreCase = true)) {
            prefs.edit().remove("shown_bg_notif_ids").apply()
        }
        prefs.edit().putString("active_user_id", userId).apply()
        viewModelScope.launch {
            apiClient.registerDevice(deviceId)
        }
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()
        val req = PeriodicWorkRequestBuilder<MarkItNotificationWorker>(15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build()
        WorkManager.getInstance(getApplication()).enqueueUniquePeriodicWork(
            "markit_bg_notifications",
            ExistingPeriodicWorkPolicy.UPDATE,
            req
        )
    }

    fun updateServerUrl(newUrl: String) {
        val clean = newUrl.trim().trimEnd('/')
        if (clean.isBlank()) return
        prefs.edit().putString("server_url", clean).apply()
        apiClient = MarkItApiClient(clean)
        _ui.update { it.copy(serverUrl = clean, toastMessage = "Server address saved") }
        bootstrap()
    }

    fun toggleTheme() {
        val next = !_ui.value.darkTheme
        prefs.edit().putBoolean("dark_theme", next).apply()
        _ui.update { it.copy(darkTheme = next) }
    }

    fun clearToast() {
        _ui.update { it.copy(toastMessage = null, errorMessage = null) }
    }

    fun openLockedModule(item: LockedModuleItem) {
        _ui.update { it.copy(lockedModuleModal = item) }
    }

    fun dismissLockedModule() {
        _ui.update { it.copy(lockedModuleModal = null) }
    }

    fun login(userId: String, password: String) {
        viewModelScope.launch {
            _ui.update { it.copy(isLoading = true, errorMessage = null) }
            val result = apiClient.login(userId, password, deviceId)
            if (result.isSuccess) {
                when (val outcome = result.getOrThrow()) {
                    is LoginOutcome.OtpRequired -> {
                        _ui.update {
                            it.copy(
                                isLoading = false,
                                adminOtpChallenge = outcome.challenge,
                                toastMessage = "6-digit verification OTP sent to ${outcome.challenge.maskedEmail}"
                            )
                        }
                    }

                    is LoginOutcome.Authenticated -> {
                        val (token, user) = outcome.token to outcome.user
                        prefs.edit().putString("auth_token", token).apply()
                        bindDeviceSession(user.id)
                        val ws = apiClient.fetchWorkspace(_ui.value.selectedDate, _ui.value.selectedYear)
                        if (ws.isSuccess) {
                            val payload = ws.getOrThrow()
                            saveCachedWorkspace(payload)
                            applyWorkspace(payload)
                            startLiveSync(token, payload.selectedDate)
                        }
                        _ui.update { it.copy(isLoading = false, adminOtpChallenge = null) }
                    }
                }
            } else {
                _ui.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = result.exceptionOrNull()?.message ?: "Sign in failed"
                    )
                }
            }
        }
    }

    fun verifyAdminOtp(otp: String, newPassword: String, confirmPassword: String) {
        val challenge = _ui.value.adminOtpChallenge ?: return
        viewModelScope.launch {
            if (newPassword != confirmPassword) {
                _ui.update { it.copy(errorMessage = "New password and confirm password do not match.") }
                return@launch
            }
            _ui.update { it.copy(isLoading = true, errorMessage = null) }
            val result = apiClient.verifyAdminOtp(
                email = challenge.email,
                schoolId = challenge.schoolId,
                otp = otp.trim(),
                newPassword = newPassword,
                confirmPassword = confirmPassword,
                deviceId = deviceId
            )
            if (result.isSuccess) {
                val (token, user) = result.getOrThrow()
                prefs.edit().putString("auth_token", token).apply()
                bindDeviceSession(user.id)
                val ws = apiClient.fetchWorkspace(_ui.value.selectedDate, _ui.value.selectedYear)
                if (ws.isSuccess) {
                    val payload = ws.getOrThrow()
                    saveCachedWorkspace(payload)
                    applyWorkspace(payload)
                    startLiveSync(token, payload.selectedDate)
                }
                _ui.update {
                    it.copy(
                        isLoading = false,
                        adminOtpChallenge = null,
                        toastMessage = "Email verified & custom password saved!"
                    )
                }
            } else {
                _ui.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = result.exceptionOrNull()?.message ?: "OTP verification failed"
                    )
                }
            }
        }
    }

    fun resendAdminOtp() {
        val challenge = _ui.value.adminOtpChallenge ?: return
        viewModelScope.launch {
            val res = apiClient.resendAdminOtp(challenge.email, challenge.schoolId)
            _ui.update {
                it.copy(toastMessage = res.getOrNull() ?: res.exceptionOrNull()?.message ?: "Resend failed")
            }
        }
    }

    fun cancelAdminOtp() {
        _ui.update { it.copy(adminOtpChallenge = null, errorMessage = null) }
    }

    fun completeStudentFirstLogin(nickname: String, newPassword: String, confirmPassword: String) {
        viewModelScope.launch {
            val res = apiClient.completeStudentFirstLogin(nickname.trim(), newPassword, confirmPassword)
            if (res.isSuccess) {
                val updated = res.getOrThrow()
                _ui.update {
                    it.copy(
                        currentUser = updated,
                        toastMessage = "Welcome ${updated.nickname ?: updated.name}! Password synced with Admin."
                    )
                }
                refreshWorkspace()
            } else {
                _ui.update {
                    it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not save profile setup")
                }
            }
        }
    }

    fun createAnnouncement(
        title: String,
        message: String,
        imageUrl: String?,
        targetAudience: String,
        showAsPopup: Boolean
    ) {
        viewModelScope.launch {
            val res = apiClient.createAnnouncement(title.trim(), message.trim(), imageUrl, targetAudience, showAsPopup)
            if (res.isSuccess) {
                _ui.update { it.copy(toastMessage = "Announcement launched & notifications sent!") }
                refreshWorkspace()
            } else {
                _ui.update {
                    it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not publish announcement")
                }
            }
        }
    }

    fun acknowledgeAnnouncement(id: String) {
        val uid = _ui.value.currentUser.id
        _ui.update { state ->
            state.copy(
                announcements = state.announcements.map { ann ->
                    if (ann.id == id) ann.copy(acknowledgedBy = ann.acknowledgedBy + uid)
                    else ann
                }
            )
        }
        viewModelScope.launch {
            apiClient.acknowledgeAnnouncement(id)
        }
    }

    fun deleteAnnouncement(id: String) {
        viewModelScope.launch {
            val res = apiClient.deleteAnnouncement(id)
            if (res.isSuccess) {
                _ui.update { it.copy(toastMessage = "Announcement removed") }
                refreshWorkspace()
            }
        }
    }

    fun logout() {
        val prevDevice = deviceId
        viewModelScope.launch {
            apiClient.logout(prevDevice)
            apiClient.unregisterDevice(prevDevice)
        }
        WorkManager.getInstance(getApplication()).cancelUniqueWork("markit_bg_notifications")
        apiClient.disconnectWebSocket()
        firestoreListener?.remove()
        firestoreListener = null
        apiClient.authToken = null
        prefs.edit()
            .remove("auth_token")
            .remove("active_user_id")
            .remove("cached_workspace_json")
            .remove("shown_bg_notif_ids")
            .apply()
        _ui.update {
            MarkItUiState(
                isSplashVisible = false,
                isLoading = false,
                darkTheme = it.darkTheme,
                serverUrl = it.serverUrl,
                isOffline = it.isOffline,
                adminSetupRequired = it.adminSetupRequired
            )
        }
    }

    fun selectDate(dateKey: String) {
        _ui.update { it.copy(selectedDate = dateKey) }
        apiClient.sendWsDateUpdate(dateKey)
        refreshWorkspace(dateKey, _ui.value.selectedYear)
        attachFirestoreListener(dateKey)
    }

    fun setSelectedYear(year: Int) {
        _ui.update { it.copy(selectedYear = year) }
        refreshWorkspace(_ui.value.selectedDate, year)
    }

    fun refreshWorkspace(
        dateKey: String = _ui.value.selectedDate,
        year: Int = _ui.value.selectedYear
    ) {
        viewModelScope.launch {
            val res = apiClient.fetchWorkspace(dateKey, year)
            if (res.isSuccess) {
                val payload = res.getOrThrow()
                saveCachedWorkspace(payload)
                applyWorkspace(payload)
                _ui.update { it.copy(isOffline = false) }
            } else if (!isNetworkCurrentlyAvailable()) {
                _ui.update { it.copy(isOffline = true) }
            }
        }
    }

    private fun applyWorkspace(p: WorkspacePayload) {
        _ui.update {
            it.copy(
                isAuthenticated = true,
                selectedDate = p.selectedDate,
                availableDates = p.availableDates.ifEmpty { listOf(p.selectedDate) },
                dailyTrend = p.dailyTrend,
                annualLeaveLimit = p.annualLeaveLimit,
                teacherAnnualLeaveLimit = p.teacherAnnualLeaveLimit,
                yearAnalytics = p.yearAnalytics,
                currentUser = p.user,
                classes = p.classes,
                classIncharges = p.classIncharges,
                enabledSections = p.enabledSections,
                timetableSlots = p.timetableSlots,
                subjectClasses = p.subjectClasses,
                courseMaterials = p.courseMaterials,
                courseTeacherStats = p.courseTeacherStats,
                bankAccounts = p.bankAccounts,
                feeChallans = p.feeChallans,
                teacherAttendance = p.teacherAttendance,
                teacherSubstitutions = p.teacherSubstitutions,
                freePoolTeacherIds = p.freePoolTeacherIds,
                leaveRequests = p.leaveRequests,
                passwordResetRequests = p.passwordResetRequests,
                teacherAllocations = p.teacherAllocations,
                auditEvents = p.auditEvents,
                watchlist = p.watchlist,
                directory = p.directory,
                notifications = p.notifications,
                announcements = p.announcements,
                studentRecentDays = p.studentRecentDays,
                studentSubjects = p.studentSubjects,
                studentYearSummary = p.studentYearSummary,
                studentLeaveQuota = p.studentLeaveQuota,
                teacherLeaveQuota = p.teacherLeaveQuota,
                superAdminOverview = p.superAdminOverview ?: it.superAdminOverview,
                examRooms = p.examRooms,
                examCycles = p.examCycles,
                examPapers = p.examPapers,
                examResultSubmissions = p.examResultSubmissions,
                teacherDuties = p.teacherDuties,
                studentExamSeats = p.studentExamSeats,
                studentExamResults = p.studentExamResults
            )
        }
    }

    private fun startLiveSync(token: String, dateKey: String) {
        apiClient.connectWebSocket(token, dateKey) { event ->
            when (event) {
                is WsEvent.ConnectionChanged -> {
                    _ui.update { it.copy(wsConnected = event.connected) }
                }

                is WsEvent.Sync -> {
                    val user = _ui.value.currentUser
                    val alert = event.pushAlert
                    if (alert != null) {
                        val roleMatch = alert.targetRole == null || alert.targetRole == user.role.name
                        val userMatch = alert.targetUserIds.isNullOrEmpty() ||
                            alert.targetUserIds.any { it.equals(user.id, ignoreCase = true) }
                        if (roleMatch && userMatch) {
                            val isReminder = alert.title.contains("Reminder", ignoreCase = true)
                            val isAnnouncement = alert.title.contains("📢") || event.kind.contains("announcement", ignoreCase = true)
                            MarkItNotificationHelper.showPushNotification(
                                context = getApplication(),
                                title = alert.title,
                                body = alert.body,
                                isReminder = isReminder,
                                tag = alert.tag ?: alert.id ?: "sync_${System.currentTimeMillis()}",
                                isAnnouncement = isAnnouncement
                            )
                            _ui.update { it.copy(toastMessage = "${alert.title}: ${alert.body}") }
                        }
                    }
                    refreshWorkspace(_ui.value.selectedDate, _ui.value.selectedYear)
                }
            }
        }
        attachFirestoreListener(dateKey)
    }

    private fun attachFirestoreListener(dateKey: String) {
        firestoreListener?.remove()
        firestoreListener = firestoreRepo.listenDailyAttendance(dateKey) {
            refreshWorkspace(dateKey, _ui.value.selectedYear)
        }
    }

    // Teacher Roll Call Actions (Supports Offline Queue!)
    fun openTeacherRollCall(classId: String) {
        _ui.update { it.copy(activeTeacherClassId = classId, teacherReviewStage = false) }
    }

    fun closeTeacherRollCall() {
        _ui.update { it.copy(activeTeacherClassId = null, teacherReviewStage = false) }
    }

    fun setTeacherReviewStage(review: Boolean) {
        _ui.update { it.copy(teacherReviewStage = review) }
    }

    fun markStudent(
        classId: String,
        studentId: String,
        status: AttendanceStatus,
        remark: String? = null,
        leaveReason: String? = null
    ) {
        val dateKey = _ui.value.selectedDate
        val role = _ui.value.currentUser.role
        if (role == UserRole.teacher && dateKey < todayDateKey()) {
            _ui.update { it.copy(toastMessage = "Previous-day attendance ($dateKey) is locked.") }
            return
        }
        val targetStu = _ui.value.classes.find { it.id == classId }?.students?.find { it.id == studentId }
        if (role == UserRole.teacher && targetStu?.acceptedLeaveLocked == true) {
            _ui.update { it.copy(toastMessage = "${targetStu.name}'s leave is approved and locked for $dateKey.") }
            return
        }
        _ui.update { state ->
            state.copy(
                classes = state.classes.map { c ->
                    if (c.id != classId) c
                    else c.copy(
                        students = c.students.map { s ->
                            if (s.id != studentId || (role == UserRole.teacher && s.acceptedLeaveLocked == true)) s
                            else s.copy(status = status, remark = remark, leaveReason = leaveReason)
                        }
                    )
                }
            )
        }
        persistCurrentWorkspaceSnapshot()
        viewModelScope.launch {
            val res = apiClient.updateStudentStatus(classId, studentId, status, dateKey, remark, leaveReason)
            if (res.isFailure) {
                if (isNetworkCurrentlyAvailable()) {
                    _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not update attendance") }
                    refreshWorkspace(dateKey, _ui.value.selectedYear)
                } else {
                    enqueueOffline(
                        OfflineQueueEntry(
                            id = "q_${System.currentTimeMillis()}",
                            kind = "markStudent",
                            classId = classId,
                            studentId = studentId,
                            status = status.name,
                            dateKey = dateKey,
                            remark = remark,
                            leaveReason = leaveReason
                        )
                    )
                }
            }
        }
    }

    fun batchMark(classId: String, status: AttendanceStatus) {
        val dateKey = _ui.value.selectedDate
        val role = _ui.value.currentUser.role
        if (role == UserRole.teacher && dateKey < todayDateKey()) {
            _ui.update { it.copy(toastMessage = "Previous-day attendance ($dateKey) is locked.") }
            return
        }
        _ui.update { state ->
            state.copy(
                classes = state.classes.map { c ->
                    if (c.id != classId) c
                    else c.copy(
                        students = c.students.map { s ->
                            if (s.acceptedLeaveLocked == true) s else s.copy(status = status)
                        }
                    )
                }
            )
        }
        persistCurrentWorkspaceSnapshot()
        viewModelScope.launch {
            val res = apiClient.batchMarkClass(classId, status, dateKey)
            if (res.isFailure) {
                if (isNetworkCurrentlyAvailable()) {
                    _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Batch mark locked") }
                    refreshWorkspace(dateKey, _ui.value.selectedYear)
                } else {
                    enqueueOffline(
                        OfflineQueueEntry(
                            id = "q_${System.currentTimeMillis()}",
                            kind = "batchMark",
                            classId = classId,
                            status = status.name,
                            dateKey = dateKey
                        )
                    )
                }
            }
        }
    }

    fun submitClassAttendance(classId: String) {
        val dateKey = _ui.value.selectedDate
        val role = _ui.value.currentUser.role
        if (role == UserRole.teacher && dateKey < todayDateKey()) {
            _ui.update { it.copy(toastMessage = "Previous-day attendance ($dateKey) is locked and cannot be submitted.") }
            return
        }
        val cls = _ui.value.classes.find { it.id == classId }
        viewModelScope.launch {
            val res = apiClient.submitClassAttendance(classId, dateKey)
            if (res.isSuccess) {
                if (cls != null) firestoreRepo.syncClassAttendance(dateKey, cls.copy(status = "marked"))
                _ui.update {
                    it.copy(
                        activeTeacherClassId = null,
                        teacherReviewStage = false,
                        toastMessage = "Day-wise attendance submitted & Admin notified"
                    )
                }
                refreshWorkspace(dateKey, _ui.value.selectedYear)
            } else if (!isNetworkCurrentlyAvailable()) {
                enqueueOffline(
                    OfflineQueueEntry(
                        id = "q_${System.currentTimeMillis()}",
                        kind = "submitClass",
                        classId = classId,
                        dateKey = dateKey
                    )
                )
                _ui.update { state ->
                    state.copy(
                        activeTeacherClassId = null,
                        teacherReviewStage = false,
                        isOffline = true,
                        classes = state.classes.map { if (it.id == classId) it.copy(status = "marked") else it },
                        toastMessage = "Saved offline. Will auto-sync to Firestore & server when internet returns."
                    )
                }
                persistCurrentWorkspaceSnapshot()
                val updatedCls = _ui.value.classes.find { it.id == classId }
                if (updatedCls != null) {
                    viewModelScope.launch {
                        firestoreRepo.syncClassAttendance(dateKey, updatedCls)
                    }
                }
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Submit locked") }
            }
        }
    }

    // Admin Actions
    fun nudgeTeacher(classId: String) {
        val dateKey = _ui.value.selectedDate
        viewModelScope.launch {
            val res = apiClient.nudgeTeacher(classId, dateKey)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) "Reminder sent to Class Teacher"
                    else "Reminder failed"
                )
            }
        }
    }

    fun broadcastReminder() {
        val dateKey = _ui.value.selectedDate
        viewModelScope.launch {
            val res = apiClient.broadcastReminder(dateKey)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) "Reminder sent to all pending Class Teachers"
                    else "Broadcast failed"
                )
            }
        }
    }

    fun assignClassIncharge(gradeCode: String, teacherId: String) {
        viewModelScope.launch {
            val res = apiClient.assignClassIncharge(gradeCode, teacherId)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) "Class Teacher updated"
                    else res.exceptionOrNull()?.message ?: "Could not save"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun createSubjectClass(
        className: String,
        subjectName: String,
        teacherId: String,
        schedule: String?,
        room: String?,
        targetStudentIds: List<String>? = null
    ) {
        viewModelScope.launch {
            val res = apiClient.createSubjectClass(className, subjectName, teacherId, schedule, room, targetStudentIds)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) {
                        val sc = res.getOrThrow()
                        "${sc.subjectName} created for ${sc.className} (${sc.enrolledCount} students enrolled)"
                    } else {
                        res.exceptionOrNull()?.message ?: "Could not create subject"
                    }
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun deleteSubjectClass(subjectId: String) {
        viewModelScope.launch {
            val res = apiClient.deleteSubjectClass(subjectId)
            if (res.isSuccess) {
                _ui.update { it.copy(toastMessage = "Subject removed") }
                refreshWorkspace()
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Remove failed") }
            }
        }
    }

    fun setAnnualLeaveLimit(limit: Int) {
        viewModelScope.launch {
            val res = apiClient.setAnnualLeaveLimit(limit)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) "Student yearly leave limit set to ${res.getOrThrow()} days/year"
                    else res.exceptionOrNull()?.message ?: "Update failed"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun setTeacherAnnualLeaveLimit(limit: Int) {
        viewModelScope.launch {
            val res = apiClient.setTeacherAnnualLeaveLimit(limit)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) "Teacher yearly leave limit set to ${res.getOrThrow()} days/year"
                    else res.exceptionOrNull()?.message ?: "Update failed"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun toggleTeacherFreePool(teacherId: String, isFree: Boolean) {
        viewModelScope.launch {
            val res = apiClient.toggleTeacherFreePool(teacherId, isFree)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) {
                        if (isFree) "Teacher moved to Free / Reserve Pool" else "Teacher returned to Active Faculty"
                    } else res.exceptionOrNull()?.message ?: "Update failed"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun autoAssignFaculty() {
        viewModelScope.launch {
            val res = apiClient.autoAssignFaculty()
            _ui.update {
                it.copy(toastMessage = res.getOrNull() ?: res.exceptionOrNull()?.message ?: "Auto-assign failed")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun toggleClassSection(gradeCode: String, sectionLetter: String, active: Boolean) {
        viewModelScope.launch {
            val res = apiClient.toggleClassSection(gradeCode, sectionLetter, active)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) "Section updated" else res.exceptionOrNull()?.message ?: "Section update failed"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    // Courses Actions
    fun uploadCourseMaterial(
        subjectClassId: String,
        title: String,
        chapterOrTopic: String?,
        description: String?,
        materialType: String,
        externalUrl: String?,
        pdfDataUrl: String?,
        pdfFileName: String?,
        pdfSizeBytes: Long?,
        pdfAccessMode: String,
        targetStudentIds: List<String>? = null,
        onSuccess: () -> Unit = {}
    ) {
        viewModelScope.launch {
            val res = apiClient.uploadCourseMaterial(
                subjectClassId = subjectClassId,
                title = title,
                chapterOrTopic = chapterOrTopic,
                description = description,
                materialType = materialType,
                externalUrl = externalUrl,
                pdfDataUrl = pdfDataUrl,
                pdfFileName = pdfFileName,
                pdfSizeBytes = pdfSizeBytes,
                pdfAccessMode = pdfAccessMode,
                targetStudentIds = targetStudentIds
            )
            if (res.isSuccess) {
                _ui.update { it.copy(toastMessage = "Course uploaded & synced with students and Admin!") }
                refreshWorkspace()
                onSuccess()
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Upload failed") }
            }
        }
    }

    fun deleteCourseMaterial(materialId: String) {
        viewModelScope.launch {
            val res = apiClient.deleteCourseMaterial(materialId)
            _ui.update {
                it.copy(toastMessage = if (res.isSuccess) "Course material deleted" else res.exceptionOrNull()?.message ?: "Delete failed")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun openCourseLink(context: Context, rawUrl: String) {
        val trimmed = rawUrl.trim()
        if (trimmed.isBlank()) {
            _ui.update { it.copy(toastMessage = "No URL attached") }
            return
        }
        val safeUrl = if (trimmed.startsWith("http://", true) || trimmed.startsWith("https://", true)) trimmed else "https://$trimmed"
        runCatching {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(safeUrl)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
        }.onFailure {
            _ui.update { state -> state.copy(toastMessage = "Could not open link: ${it.message}") }
        }
    }

    fun openOrDownloadCoursePdf(context: Context, material: CourseMaterial, download: Boolean) {
        if (download && material.pdfAccessMode == "open_only" && _ui.value.currentUser.role == UserRole.student) {
            _ui.update { it.copy(toastMessage = "This PDF is set to Open Only by your teacher.") }
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(toastMessage = if (download) "Downloading PDF..." else "Opening PDF...") }
            val res = apiClient.downloadCoursePdfBytes(material.id, download)
            if (res.isSuccess) {
                val bytes = res.getOrThrow()
                val rawName = material.pdfFileName?.takeIf { it.isNotBlank() }
                    ?: "${material.subjectName}_${material.title}.pdf"
                val cleanName = rawName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
                val finalName = if (cleanName.endsWith(".pdf", true)) cleanName else "$cleanName.pdf"
                saveOrOpenBinaryFile(
                    context = context,
                    fileName = finalName,
                    mimeType = "application/pdf",
                    bytes = bytes,
                    saveToDownloads = download,
                    openDirectly = !download
                )
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not load PDF") }
            }
        }
    }

    // Timetable Actions
    fun upsertTimetableSlot(
        id: String? = null,
        className: String,
        sectionCode: String? = null,
        periodNumber: Int,
        isBreak: Boolean,
        subjectName: String,
        teacherId: String?,
        startTime: String,
        endTime: String,
        room: String?
    ) {
        viewModelScope.launch {
            val res = apiClient.upsertTimetableSlot(id, className, sectionCode, periodNumber, isBreak, subjectName, teacherId, startTime, endTime, room)
            _ui.update {
                it.copy(toastMessage = if (res.isSuccess) "Timetable period saved" else res.exceptionOrNull()?.message ?: "Timetable update failed")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun deleteTimetableSlot(slotId: String) {
        viewModelScope.launch {
            val res = apiClient.deleteTimetableSlot(slotId)
            if (res.isSuccess) refreshWorkspace()
            else _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not remove period") }
        }
    }

    // Fees & Banking Actions + Real PDF & PNG Voucher Generators
    fun upsertBankAccount(
        provider: String,
        bankName: String,
        accountTitle: String,
        accountNumber: String,
        iban: String? = null,
        branchCode: String? = null
    ) {
        viewModelScope.launch {
            val res = apiClient.upsertBankAccount(provider, bankName, accountTitle, accountNumber, iban, branchCode)
            _ui.update {
                it.copy(toastMessage = if (res.isSuccess) "Bank account saved" else res.exceptionOrNull()?.message ?: "Could not save bank")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun deleteBankAccount(bankId: String) {
        viewModelScope.launch {
            val res = apiClient.deleteBankAccount(bankId)
            if (res.isSuccess) refreshWorkspace()
            else _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not remove bank") }
        }
    }

    fun launchFees(
        scope: String,
        className: String? = null,
        studentId: String? = null,
        title: String,
        monthLabel: String,
        issueDate: String,
        dueDate: String,
        tuitionFee: Double,
        examFee: Double = 0.0,
        otherFee: Double = 0.0,
        lateFine: Double = 0.0,
        dailyFineRate: Double = 50.0,
        graceDays: Int = 5,
        autoLockOnOverdue: Boolean = true
    ) {
        viewModelScope.launch {
            val res = apiClient.launchFees(
                scope = scope,
                className = className,
                studentId = studentId,
                title = title,
                monthLabel = monthLabel,
                issueDate = issueDate,
                dueDate = dueDate,
                tuitionFee = tuitionFee,
                examFee = examFee,
                otherFee = otherFee,
                lateFine = lateFine,
                dailyFineRate = dailyFineRate,
                graceDays = graceDays,
                autoLockOnOverdue = autoLockOnOverdue
            )
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) "Launched ${res.getOrThrow()} fee challan(s)!"
                    else res.exceptionOrNull()?.message ?: "Fee launch failed"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun applyScholarshipToChallan(challanId: String, percent: Double, reason: String?) {
        viewModelScope.launch {
            val res = apiClient.updateFeeChallan(challanId, scholarshipPercent = percent, scholarshipReason = reason)
            _ui.update {
                it.copy(toastMessage = if (res.isSuccess) "Scholarship updated ($percent%)" else res.exceptionOrNull()?.message ?: "Update failed")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun verifyFeeProof(challanId: String, action: String, rejectionReason: String? = null) {
        viewModelScope.launch {
            val res = apiClient.verifyFeeProof(challanId, action, rejectionReason)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) {
                        if (action == "verify") "Fee verified & marked Paid!" else "TRX receipt rejected"
                    } else res.exceptionOrNull()?.message ?: "Action failed"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun setClassFeeLock(className: String, locked: Boolean, reason: String? = null) {
        viewModelScope.launch {
            val res = apiClient.setClassFeeLock(className, locked, reason)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) {
                        "$className portals ${if (locked) "locked" else "unlocked"} (${res.getOrThrow()} students)"
                    } else res.exceptionOrNull()?.message ?: "Lock action failed"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun submitStudentFeeProof(
        challanId: String,
        bankProvider: String,
        paymentReference: String,
        paidAmount: Double? = null
    ) {
        viewModelScope.launch {
            val res = apiClient.submitStudentFeeProof(challanId, bankProvider, paymentReference, paidAmount, todayDateKey())
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) "Payment TRX proof submitted for Principal verification!"
                    else res.exceptionOrNull()?.message ?: "Could not submit TRX proof"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    // Teacher Attendance, Substitutions & Teacher Leave Actions
    fun markTeacherSelfAttendance(status: String, note: String? = null) {
        val dateKey = _ui.value.selectedDate
        viewModelScope.launch {
            val res = apiClient.markTeacherSelfAttendance(status, dateKey, note)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) {
                        val ended = res.getOrThrow()
                        if (ended > 0) "Marked $status & ended $ended active substitution(s)!"
                        else "Your attendance marked $status for $dateKey"
                    } else res.exceptionOrNull()?.message ?: "Attendance check-in failed"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun adminMarkTeacherAttendance(teacherId: String, status: String, note: String? = null) {
        val dateKey = _ui.value.selectedDate
        viewModelScope.launch {
            val res = apiClient.adminMarkTeacherAttendance(teacherId, status, dateKey, note)
            _ui.update {
                it.copy(toastMessage = if (res.isSuccess) "Teacher marked $status" else res.exceptionOrNull()?.message ?: "Failed")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun sendTeacherLateAlert(teacherId: String, note: String? = null) {
        val dateKey = _ui.value.selectedDate
        viewModelScope.launch {
            val res = apiClient.sendTeacherLateAlert(teacherId, dateKey, note)
            _ui.update {
                it.copy(toastMessage = if (res.isSuccess) "Late teacher notification sent!" else res.exceptionOrNull()?.message ?: "Alert failed")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun createTeacherSubstitution(
        permanentTeacherId: String? = null,
        substituteTeacherId: String,
        durationDays: Int,
        reason: String? = null
    ) {
        val startDate = _ui.value.selectedDate
        viewModelScope.launch {
            val res = apiClient.createTeacherSubstitution(permanentTeacherId, substituteTeacherId, startDate, durationDays, reason)
            _ui.update {
                it.copy(toastMessage = if (res.isSuccess) "Substitute teacher assigned ($durationDays day(s))!" else res.exceptionOrNull()?.message ?: "Substitution failed")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun endTeacherSubstitution(subId: String) {
        viewModelScope.launch {
            val res = apiClient.endTeacherSubstitution(subId)
            _ui.update {
                it.copy(toastMessage = if (res.isSuccess) "Substitution completed & permanent class resumed!" else res.exceptionOrNull()?.message ?: "Could not end substitution")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun submitTeacherLeave(
        type: String,
        fromDate: String,
        toDate: String,
        days: Int,
        reason: String,
        coverTeacherId: String? = null
    ) {
        viewModelScope.launch {
            val res = apiClient.submitTeacherLeave(type, fromDate, toDate, days, reason, coverTeacherId)
            _ui.update {
                it.copy(toastMessage = if (res.isSuccess) "Teacher leave request sent to Admin!" else res.exceptionOrNull()?.message ?: "Leave request failed")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun downloadFeeChallanPng(context: Context, challan: FeeChallan) {
        viewModelScope.launch {
            runCatching {
                val bmp = renderFeeVoucherBitmap(challan)
                val out = ByteArrayOutputStream()
                bmp.compress(Bitmap.CompressFormat.PNG, 95, out)
                bmp.recycle()
                val safeNo = challan.challanNo.replace(Regex("[^a-zA-Z0-9_-]"), "_")
                saveOrOpenBinaryFile(
                    context = context,
                    fileName = "${safeNo}_Fee_Voucher.png",
                    mimeType = "image/png",
                    bytes = out.toByteArray(),
                    saveToDownloads = true,
                    openDirectly = false
                )
            }.onFailure {
                _ui.update { st -> st.copy(toastMessage = "PNG voucher error: ${it.message}") }
            }
        }
    }

    fun downloadFeeChallanPdf(context: Context, challan: FeeChallan) {
        viewModelScope.launch {
            runCatching {
                val bmp = renderFeeVoucherBitmap(challan)
                val doc = PdfDocument()
                val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
                val page = doc.startPage(pageInfo)
                page.canvas.drawBitmap(bmp, null, Rect(0, 0, 595, 842), Paint(Paint.FILTER_BITMAP_FLAG))
                doc.finishPage(page)
                bmp.recycle()
                val out = ByteArrayOutputStream()
                doc.writeTo(out)
                doc.close()
                val safeNo = challan.challanNo.replace(Regex("[^a-zA-Z0-9_-]"), "_")
                saveOrOpenBinaryFile(
                    context = context,
                    fileName = "${safeNo}_Fee_Voucher.pdf",
                    mimeType = "application/pdf",
                    bytes = out.toByteArray(),
                    saveToDownloads = true,
                    openDirectly = false
                )
            }.onFailure {
                _ui.update { st -> st.copy(toastMessage = "PDF voucher error: ${it.message}") }
            }
        }
    }

    private fun renderFeeVoucherBitmap(challan: FeeChallan): Bitmap {
        val w = 1080
        val h = 1528
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val schoolTitle = _ui.value.currentUser.schoolName?.takeIf { it.isNotBlank() } ?: "MarkIt School Portal"

        // White background + dark navy outer border
        c.drawColor(android.graphics.Color.WHITE)
        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#091D4A")
            style = Paint.Style.STROKE
            strokeWidth = 6f
        }
        c.drawRect(18f, 18f, (w - 18).toFloat(), (h - 18).toFloat(), borderPaint)

        // Navy Header
        val headerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#0A2463")
            style = Paint.Style.FILL
        }
        c.drawRect(18f, 18f, (w - 18).toFloat(), 210f, headerPaint)

        val goldPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#F59E0B")
            style = Paint.Style.FILL
        }
        c.drawRect(18f, 206f, (w - 18).toFloat(), 216f, goldPaint)

        val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.WHITE
            textSize = 36f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val subGoldPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#FDE68A")
            textSize = 20f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val subLightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#CBD5E1")
            textSize = 22f
        }

        c.drawText("OFFICIAL STUDENT FEE CHALLAN", 48f, 68f, subGoldPaint)
        c.drawText(schoolTitle, 48f, 120f, titlePaint)
        c.drawText("${challan.title} · Month: ${challan.monthLabel}", 48f, 165f, subLightPaint)

        // Challan No & Status Badge right-aligned
        val rightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#FEF08A")
            textSize = 26f
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            textAlign = Paint.Align.RIGHT
        }
        c.drawText(challan.challanNo, w - 48f, 75f, rightPaint)

        val badgeColor = when (challan.status) {
            "Paid" -> android.graphics.Color.parseColor("#065F46")
            "PendingVerification" -> android.graphics.Color.parseColor("#075985")
            else -> android.graphics.Color.parseColor("#991B1B")
        }
        val badgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = badgeColor }
        c.drawRoundRect(RectF(w - 290f, 100f, w - 48f, 152f), 12f, 12f, badgePaint)
        val badgeTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.WHITE
            textSize = 20f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
        }
        c.drawText(challan.status.uppercase(Locale.US), w - 169f, 134f, badgeTextPaint)

        // Student Details Box
        val boxBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = android.graphics.Color.parseColor("#F8FAFC") }
        val boxBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#CBD5E1")
            style = Paint.Style.STROKE
            strokeWidth = 2f
        }
        c.drawRoundRect(RectF(44f, 244f, w - 44f, 450f), 16f, 16f, boxBg)
        c.drawRoundRect(RectF(44f, 244f, w - 44f, 450f), 16f, 16f, boxBorder)

        val lblPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#64748B")
            textSize = 18f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val valPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#0F172A")
            textSize = 24f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val redValPaint = Paint(valPaint).apply { color = android.graphics.Color.parseColor("#B91C1C") }

        c.drawText("STUDENT NAME", 70f, 286f, lblPaint)
        c.drawText("STUDENT ID", 460f, 286f, lblPaint)
        c.drawText("CLASS", 760f, 286f, lblPaint)
        c.drawText(challan.studentName, 70f, 318f, valPaint)
        c.drawText(challan.studentId, 460f, 318f, valPaint)
        c.drawText("${challan.className} · ${challan.sectionCode}", 760f, 318f, valPaint)

        c.drawText("GUARDIAN", 70f, 376f, lblPaint)
        c.drawText("ISSUE DATE", 460f, 376f, lblPaint)
        c.drawText("DUE DATE", 760f, 376f, lblPaint)
        c.drawText(challan.guardianName.ifBlank { "Parent / Guardian" }, 70f, 408f, valPaint)
        c.drawText(challan.issueDate, 460f, 408f, valPaint)
        c.drawText(challan.dueDate, 760f, 408f, redValPaint)

        // Fee Particulars Header
        var y = 490f
        c.drawRoundRect(RectF(44f, y, w - 44f, y + 54f), 10f, 10f, headerPaint)
        val thLeft = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.WHITE
            textSize = 21f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val thRight = Paint(thLeft).apply { textAlign = Paint.Align.RIGHT }
        c.drawText("FEE PARTICULARS", 70f, y + 35f, thLeft)
        c.drawText("AMOUNT (PKR)", w - 70f, y + 35f, thRight)
        y += 58f

        val rows = mutableListOf("Monthly Tuition Fee" to "Rs. ${challan.tuitionFee.toInt()}")
        if (challan.examFee > 0) rows.add("Examination & Assessment Fee" to "Rs. ${challan.examFee.toInt()}")
        if (challan.otherFee > 0) rows.add("Other Charges" to "Rs. ${challan.otherFee.toInt()}")
        if (challan.lateFine > 0) rows.add("Late Fine (${challan.daysLate ?: 0}d overdue)" to "Rs. ${challan.lateFine.toInt()}")
        if (challan.scholarshipPercent > 0) {
            rows.add(
                "Scholarship Discount (${challan.scholarshipPercent.toInt()}%${challan.scholarshipReason?.let { " - $it" } ?: ""})" to
                    "- Rs. ${challan.scholarshipAmount.toInt()}"
            )
        }

        val rowText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#1E293B")
            textSize = 23f
        }
        val rowAmt = Paint(rowText).apply {
            textAlign = Paint.Align.RIGHT
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        rows.forEachIndexed { idx, (label, amt) ->
            val rBg = Paint().apply {
                color = if (idx % 2 == 0) android.graphics.Color.WHITE else android.graphics.Color.parseColor("#F8FAFC")
            }
            c.drawRect(44f, y, w - 44f, y + 54f, rBg)
            c.drawRect(44f, y, w - 44f, y + 54f, boxBorder)
            c.drawText(label, 70f, y + 35f, rowText)
            c.drawText(amt, w - 70f, y + 35f, rowAmt)
            y += 54f
        }

        // Net Payable Box
        y += 18f
        val netPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = android.graphics.Color.parseColor("#0A2463") }
        c.drawRoundRect(RectF(44f, y, w - 44f, y + 74f), 14f, 14f, netPaint)
        val netLabel = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#FDE68A")
            textSize = 26f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val netVal = Paint(netLabel).apply {
            color = android.graphics.Color.WHITE
            textSize = 32f
            textAlign = Paint.Align.RIGHT
        }
        c.drawText("NET PAYABLE AMOUNT", 70f, y + 48f, netLabel)
        c.drawText("PKR ${challan.netAmount.toInt()}", w - 70f, y + 50f, netVal)
        y += 105f

        // Payment Reference / Bank Details
        val activeBanks = _ui.value.bankAccounts.filter { it.isActive }
        if (activeBanks.isNotEmpty()) {
            c.drawText("AUTHORIZED PAYMENT CHANNELS", 48f, y, lblPaint)
            y += 16f
            activeBanks.take(4).forEach { bank ->
                c.drawRoundRect(RectF(44f, y, w - 44f, y + 64f), 12f, 12f, boxBg)
                c.drawRoundRect(RectF(44f, y, w - 44f, y + 64f), 12f, 12f, boxBorder)
                val bTitle = Paint(valPaint).apply { textSize = 21f }
                val bSub = Paint(rowText).apply {
                    textSize = 19f
                    color = android.graphics.Color.parseColor("#475569")
                }
                c.drawText("${bank.bankName} · ${bank.accountTitle}", 66f, y + 28f, bTitle)
                c.drawText("A/C: ${bank.accountNumber}${bank.iban?.let { " · IBAN: $it" } ?: ""}", 66f, y + 53f, bSub)
                y += 74f
            }
        }

        if (!challan.paymentReference.isNullOrBlank()) {
            y += 10f
            c.drawText(
                "Submitted TRX: ${challan.paymentReference} (${challan.paymentBankName ?: challan.paymentBankProvider ?: ""})",
                48f,
                y,
                rowText
            )
        }

        // Footer
        val footerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#64748B")
            textSize = 18f
            textAlign = Paint.Align.CENTER
        }
        c.drawText(
            "Generated by $schoolTitle · System Verified Challan · Keep receipt after payment",
            w / 2f,
            h - 46f,
            footerPaint
        )
        return bmp
    }

    private fun saveOrOpenBinaryFile(
        context: Context,
        fileName: String,
        mimeType: String,
        bytes: ByteArray,
        saveToDownloads: Boolean,
        openDirectly: Boolean
    ) {
        runCatching {
            val exportDir = File(context.cacheDir, "exports").apply { mkdirs() }
            val cacheFile = File(exportDir, fileName)
            cacheFile.writeBytes(bytes)

            var savedDownloads = false
            if (saveToDownloads && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                runCatching {
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                        put(MediaStore.Downloads.MIME_TYPE, mimeType)
                        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/MarkIt")
                        put(MediaStore.Downloads.IS_PENDING, 1)
                    }
                    val resolver = context.contentResolver
                    val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    if (uri != null) {
                        resolver.openOutputStream(uri)?.use { it.write(bytes) }
                        values.clear()
                        values.put(MediaStore.Downloads.IS_PENDING, 0)
                        resolver.update(uri, values, null, null)
                        savedDownloads = true
                    }
                }
            }

            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                cacheFile
            )
            if (openDirectly) {
                val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, mimeType)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(viewIntent)
            } else {
                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                    type = mimeType
                    putExtra(Intent.EXTRA_STREAM, uri)
                    putExtra(Intent.EXTRA_SUBJECT, fileName)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                val title = if (savedDownloads) "Saved to Downloads/MarkIt · Share or Open" else "Save / Share $fileName"
                context.startActivity(Intent.createChooser(shareIntent, title).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                if (savedDownloads) {
                    _ui.update { it.copy(toastMessage = "Saved to Downloads/MarkIt/$fileName") }
                }
            }
        }.onFailure {
            _ui.update { state -> state.copy(toastMessage = "File action failed: ${it.message}") }
        }
    }

    fun resolvePasswordReset(requestId: String, action: String, newPassword: String? = null) {
        viewModelScope.launch {
            val res = apiClient.resolvePasswordReset(requestId, action, newPassword)
            _ui.update {
                it.copy(
                    toastMessage = res.getOrNull() ?: res.exceptionOrNull()?.message ?: "Action failed"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun submitForgotPassword(userId: String, source: String, reason: String? = null) {
        viewModelScope.launch {
            val res = apiClient.submitForgotPassword(userId.trim(), source, reason)
            _ui.update {
                it.copy(
                    forgotStatusMessage = if (res.isSuccess) {
                        "Request sent to Admin! Once Admin approves, sign in with the new password."
                    } else {
                        res.exceptionOrNull()?.message ?: "Could not submit request"
                    }
                )
            }
        }
    }

    fun checkForgotStatus(userId: String) {
        viewModelScope.launch {
            val res = apiClient.checkForgotStatus(userId.trim())
            _ui.update {
                it.copy(
                    forgotStatusMessage = res.getOrNull() ?: res.exceptionOrNull()?.message ?: "Check failed"
                )
            }
        }
    }

    fun clearForgotStatus() {
        _ui.update { it.copy(forgotStatusMessage = null) }
    }

    fun updateProfile(
        name: String? = null,
        nickname: String? = null,
        bio: String? = null,
        subjectDetails: String? = null,
        newPassword: String? = null
    ) {
        viewModelScope.launch {
            val res = apiClient.updateProfile(name, nickname, bio, subjectDetails, newPassword)
            if (res.isSuccess) {
                val updatedUser = res.getOrThrow()
                _ui.update {
                    it.copy(
                        currentUser = updatedUser,
                        toastMessage = if (!newPassword.isNullOrBlank())
                            "Profile & new password saved! Old password is removed."
                        else "Profile updated"
                    )
                }
                refreshWorkspace()
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Profile update failed") }
            }
        }
    }

    fun provisionUser(
        id: String,
        role: UserRole,
        name: String,
        className: String,
        password: String?,
        subject: String?,
        guardianName: String?,
        guardianContact: String?
    ) {
        viewModelScope.launch {
            val res = apiClient.provisionUser(
                id, role, name, className, password, subject, guardianName, guardianContact
            )
            if (res.isSuccess) {
                val issued = res.getOrThrow()
                _ui.update {
                    it.copy(
                        latestIssuedCredential = issued,
                        toastMessage = "Added ${issued.id} (Password: ${issued.password})"
                    )
                }
                refreshWorkspace()
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not add user") }
            }
        }
    }

    fun dismissIssuedCredential() {
        _ui.update { it.copy(latestIssuedCredential = null) }
    }

    fun resetUserPassword(userId: String, customPassword: String? = null) {
        viewModelScope.launch {
            val res = apiClient.resetUserPassword(userId, customPassword)
            if (res.isSuccess) {
                val cred = res.getOrThrow()
                _ui.update {
                    it.copy(
                        latestIssuedCredential = cred,
                        toastMessage = "Password set for ${cred.id}: ${cred.password}"
                    )
                }
                refreshWorkspace()
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Reset failed") }
            }
        }
    }

    fun notifyWatchlistGuardian(studentId: String) {
        viewModelScope.launch {
            apiClient.notifyWatchlistGuardian(studentId)
            _ui.update { it.copy(toastMessage = "Parent notice sent for $studentId") }
            refreshWorkspace()
        }
    }

    fun shareStudentAttendanceCard(context: Context, present: Int, absent: Int, leave: Int, rate: Double) {
        val user = _ui.value.currentUser
        val total = present + absent + leave
        val txt = buildString {
            appendLine("MARKIT STUDENT ATTENDANCE CARD")
            appendLine("-----------------------------------")
            appendLine("Name     : ${user.name}")
            if (!user.nickname.isNullOrBlank()) appendLine("Nickname : ${user.nickname}")
            appendLine("ID       : ${user.id}")
            appendLine("Class    : ${user.className ?: user.subtitle}")
            appendLine("Rate     : ${if (total > 0) String.format(java.util.Locale.US, "%.1f%% (%dP / %dA / %dL)", rate, present, absent, leave) else "No sessions recorded"}")
            appendLine("-----------------------------------")
        }
        shareCsvFile(
            context = context,
            fileName = "${user.id}_Attendance_Card.txt",
            content = txt,
            chooserTitle = "Share Attendance Card",
            mimeType = "text/plain"
        )
    }

    fun issueAndShareClassExcel(context: Context, className: String) {
        viewModelScope.launch {
            val res = apiClient.bulkIssueExcelCredentials(className, reissueAll = true)
            if (res.isSuccess) {
                val list = res.getOrThrow()
                if (list.isEmpty()) {
                    _ui.update { it.copy(toastMessage = "No students enrolled in $className") }
                    return@launch
                }
                val csv = buildString {
                    append('\uFEFF')
                    appendLine("Student ID,Student Name,Class,Assigned Password,Portal URL")
                    list.forEach { item ->
                        val safeName = item.name.replace("\"", "\"\"")
                        appendLine("${item.id},\"$safeName\",${item.className},${item.password},${_ui.value.serverUrl}/student")
                    }
                }
                shareCsvFile(
                    context = context,
                    fileName = "${className.replace(" ", "_")}_Student_Credentials.csv",
                    content = csv,
                    chooserTitle = "Share $className Credentials Excel Sheet"
                )
                _ui.update { it.copy(toastMessage = "Excel sheet generated for ${list.size} students") }
                refreshWorkspace()
            } else {
                _ui.update { it.copy(toastMessage = "Could not issue credentials sheet") }
            }
        }
    }

    fun exportAttendanceExcel(context: Context) {
        val dateKey = _ui.value.selectedDate
        val csv = buildString {
            append('\uFEFF')
            appendLine("Date,Section,Class,Class Teacher,Status,Student ID,Student Name,Attendance,Leave Reason")
            _ui.value.classes.forEach { cls ->
                cls.students.forEach { stu ->
                    val statusLabel = when (stu.status) {
                        AttendanceStatus.P -> "Present"
                        AttendanceStatus.A -> "Absent"
                        AttendanceStatus.L -> "Leave"
                    }
                    val reason = (stu.leaveReason ?: stu.remark ?: "").replace("\"", "\"\"")
                    val sName = stu.name.replace("\"", "\"\"")
                    appendLine(
                        "$dateKey,${cls.code},${cls.gradeLabel},${cls.teacherName},${cls.status},${stu.id},\"$sName\",$statusLabel,\"$reason\""
                    )
                }
            }
        }
        shareCsvFile(
            context = context,
            fileName = "MarkIt_Attendance_$dateKey.csv",
            content = csv,
            chooserTitle = "Share Attendance Excel Sheet ($dateKey)"
        )
    }

    private fun shareCsvFile(
        context: Context,
        fileName: String,
        content: String,
        chooserTitle: String,
        mimeType: String = "text/csv"
    ) {
        runCatching {
            val exportDir = File(context.cacheDir, "exports").apply { mkdirs() }
            val file = File(exportDir, fileName)
            file.writeText(content, Charsets.UTF_8)
            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                file
            )
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_SUBJECT, fileName)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(
                Intent.createChooser(sendIntent, chooserTitle).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }.onFailure {
            _ui.update { state -> state.copy(toastMessage = "Export error: ${it.message}") }
        }
    }

    fun promoteClass(fromClassName: String) {
        viewModelScope.launch {
            val res = apiClient.promoteClass(fromClassName)
            _ui.update {
                it.copy(
                    toastMessage = res.getOrNull() ?: res.exceptionOrNull()?.message ?: "Promotion failed"
                )
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }

    fun assignTeacherSections(teacherId: String, sectionCodes: List<String>) {
        viewModelScope.launch {
            apiClient.publishRosterChanges(teacherId, sectionCodes)
            _ui.update { it.copy(toastMessage = "Updated teacher class list for $teacherId") }
            refreshWorkspace()
        }
    }

    fun updateLeaveStatus(id: String, status: String) {
        viewModelScope.launch {
            val res = apiClient.updateLeaveStatus(id, status)
            if (res.isSuccess) {
                val msg = if (status == "Approved") "Leave Accepted — Student auto-marked Present!"
                else "Leave $status"
                _ui.update { it.copy(toastMessage = msg) }
                refreshWorkspace()
            } else {
                enqueueOffline(
                    OfflineQueueEntry(
                        id = "q_${System.currentTimeMillis()}",
                        kind = "leaveStatus",
                        leaveId = id,
                        status = status
                    )
                )
                _ui.update { it.copy(toastMessage = "Saved offline. Will sync once online.") }
            }
        }
    }

    fun acknowledgeAudit(id: String) {
        viewModelScope.launch {
            apiClient.acknowledgeAudit(id)
            refreshWorkspace()
        }
    }

    fun markNotificationsRead() {
        viewModelScope.launch {
            apiClient.markNotificationsRead()
            _ui.update { state ->
                state.copy(notifications = state.notifications.map { it.copy(read = true) })
            }
        }
    }

    fun markSingleNotificationRead(notificationId: String) {
        viewModelScope.launch {
            apiClient.markSingleNotificationRead(notificationId)
            _ui.update { state ->
                state.copy(
                    notifications = state.notifications.map {
                        if (it.id == notificationId) it.copy(read = true) else it
                    }
                )
            }
        }
    }

    // Student Actions
    fun submitLeaveRequest(type: String, fromDate: String, toDate: String, days: Int, reason: String) {
        viewModelScope.launch {
            val res = apiClient.submitLeaveRequest(type, fromDate, toDate, days, reason)
            if (res.isSuccess) {
                _ui.update { it.copy(toastMessage = "Leave request sent to Class Teacher & Admin") }
                refreshWorkspace()
            } else {
                val msg = res.exceptionOrNull()?.message ?: "Leave submission failed"
                if (isNetworkCurrentlyAvailable()) {
                    _ui.update { it.copy(toastMessage = msg) }
                } else {
                    enqueueOffline(
                        OfflineQueueEntry(
                            id = "q_${System.currentTimeMillis()}",
                            kind = "submitLeave",
                            leaveType = type,
                            fromDate = fromDate,
                            toDate = toDate,
                            days = days,
                            reason = reason
                        )
                    )
                    _ui.update { it.copy(toastMessage = "Leave saved offline. Will send automatically when online.") }
                }
            }
        }
    }

    fun changePassword(newPassword: String) {
        viewModelScope.launch {
            val res = apiClient.changeOwnPassword(newPassword)
            _ui.update {
                it.copy(
                    toastMessage = if (res.isSuccess) "Password updated. Old password removed."
                    else res.exceptionOrNull()?.message ?: "Failed to update password"
                )
            }
        }
    }

    // SuperAdmin Actions
    fun refreshSuperAdminOverview() {
        viewModelScope.launch {
            val res = apiClient.fetchSuperAdminOverview()
            if (res.isSuccess) {
                _ui.update { it.copy(superAdminOverview = res.getOrThrow()) }
                persistCurrentWorkspaceSnapshot()
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not refresh schools") }
            }
        }
    }

    fun createSchool(
        name: String,
        adminIdOrEmail: String,
        principalName: String,
        adminPhone: String?,
        adminPassword: String?,
        planType: String,
        customDays: Int? = null,
        onSuccess: () -> Unit = {}
    ) {
        viewModelScope.launch {
            val res = apiClient.createSchool(
                name = name,
                adminIdOrEmail = adminIdOrEmail,
                principalName = principalName,
                adminPhone = adminPhone,
                adminPassword = adminPassword,
                planType = planType,
                customDays = customDays
            )
            if (res.isSuccess) {
                _ui.update {
                    it.copy(
                        superAdminOverview = res.getOrThrow(),
                        toastMessage = "School campus \"$name\" created successfully!"
                    )
                }
                persistCurrentWorkspaceSnapshot()
                onSuccess()
            } else {
                _ui.update {
                    it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not create school")
                }
            }
        }
    }

    fun toggleSchoolLock(schoolId: String, locked: Boolean, lockReason: String? = null) {
        viewModelScope.launch {
            val res = apiClient.toggleSchoolLock(schoolId, locked, lockReason)
            if (res.isSuccess) {
                _ui.update {
                    it.copy(
                        superAdminOverview = res.getOrThrow(),
                        toastMessage = if (locked) "School portal locked" else "School portal unlocked"
                    )
                }
                persistCurrentWorkspaceSnapshot()
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Lock toggle failed") }
            }
        }
    }

    fun extendSchoolDays(schoolId: String, extendDays: Int) {
        viewModelScope.launch {
            val res = apiClient.extendSchoolDays(schoolId, extendDays)
            if (res.isSuccess) {
                _ui.update {
                    it.copy(
                        superAdminOverview = res.getOrThrow(),
                        toastMessage = "Extended school plan by +$extendDays days"
                    )
                }
                persistCurrentWorkspaceSnapshot()
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Extend plan failed") }
            }
        }
    }

    fun deleteSchool(schoolId: String) {
        viewModelScope.launch {
            val res = apiClient.deleteSchool(schoolId)
            if (res.isSuccess) {
                _ui.update {
                    it.copy(
                        superAdminOverview = res.getOrThrow(),
                        toastMessage = "School campus deleted completely"
                    )
                }
                persistCurrentWorkspaceSnapshot()
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Delete school failed") }
            }
        }
    }

    fun convertVoiceTranscriptToBullets(
        transcript: String,
        subjectName: String?,
        chapterOrTopic: String?,
        onFormatted: (String) -> Unit
    ) {
        viewModelScope.launch {
            val res = apiClient.convertVoiceTranscriptToBullets(transcript, subjectName, chapterOrTopic)
            if (res.isSuccess) {
                onFormatted(res.getOrThrow())
                _ui.update { it.copy(toastMessage = "Spoken lesson formatted into structured bullets") }
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not format voice transcript") }
            }
        }
    }

    fun createExamPaper(
        title: String,
        className: String,
        subjectName: String,
        examDate: String,
        totalMarks: Int,
        instructions: String?,
        onSuccess: () -> Unit = {}
    ) {
        viewModelScope.launch {
            val res = apiClient.createExamPaper(title, className, subjectName, examDate, totalMarks, instructions)
            if (res.isSuccess) {
                _ui.update { it.copy(toastMessage = "Exam paper saved & synced!") }
                refreshWorkspace()
                onSuccess()
            } else {
                _ui.update { it.copy(toastMessage = res.exceptionOrNull()?.message ?: "Could not save exam paper") }
            }
        }
    }

    fun reviewExamResult(submissionId: String, action: String) {
        viewModelScope.launch {
            val res = apiClient.reviewExamResult(submissionId, action)
            _ui.update {
                it.copy(toastMessage = if (res.isSuccess) "Result submission ${action}d!" else res.exceptionOrNull()?.message ?: "Review failed")
            }
            if (res.isSuccess) refreshWorkspace()
        }
    }
}
