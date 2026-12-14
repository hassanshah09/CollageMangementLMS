package com.markit.campus.data

import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.reflect.TypeToken
import com.markit.campus.BuildConfig
import com.markit.campus.model.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import java.net.URLEncoder
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.concurrent.TimeUnit

sealed class LoginOutcome {
    data class Authenticated(val token: String, val user: UserProfile) : LoginOutcome()
    data class OtpRequired(val challenge: AdminOtpChallenge) : LoginOutcome()
}

sealed class WsEvent {
    data class Sync(
        val kind: String,
        val message: String,
        val dateKey: String?,
        val pushAlert: PushAlertPayload?
    ) : WsEvent()

    data class ConnectionChanged(val connected: Boolean) : WsEvent()
}

class MarkItApiClient(
    private val baseUrl: String = BuildConfig.MARKIT_BASE_URL.trimEnd('/')
) {
    private val gson = Gson()
    private val jsonMedia = "application/json; charset=utf-8".toMediaType()
    private val client = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .pingInterval(25, TimeUnit.SECONDS)
        .build()

    @Volatile
    var authToken: String? = null

    private var webSocket: WebSocket? = null

    private fun authedBuilder(path: String): Request.Builder {
        val b = Request.Builder().url("$baseUrl$path")
        authToken?.let { b.addHeader("Authorization", "Bearer $it") }
        return b
    }

    private fun currentLocalTimeString(): String =
        LocalTime.now().format(DateTimeFormatter.ofPattern("hh:mm a", Locale.US))

    private fun extractError(text: String, fallback: String): String {
        return runCatching {
            val obj = gson.fromJson(text, JsonObject::class.java)
            obj.get("error")?.asString ?: fallback
        }.getOrDefault(fallback)
    }

    suspend fun checkAuthStatus(): Boolean = withContext(Dispatchers.IO) {
        val req = Request.Builder().url("$baseUrl/api/auth/status").get().build()
        client.newCall(req).execute().use { resp ->
            val obj = gson.fromJson(resp.body?.string() ?: "{}", JsonObject::class.java)
            obj.get("adminSetupRequired")?.asBoolean ?: false
        }
    }

    suspend fun login(
        userId: String,
        password: String,
        deviceId: String? = null
    ): Result<LoginOutcome> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf("userId" to userId, "password" to password)
            if (!deviceId.isNullOrBlank()) payload["deviceId"] = deviceId
            val body = gson.toJson(payload).toRequestBody(jsonMedia)
            val req = Request.Builder().url("$baseUrl/api/auth/login").post(body).build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                val obj = gson.fromJson(text, JsonObject::class.java)
                if (resp.code == 202 || obj.get("requiresOtp")?.asBoolean == true) {
                    val challenge = AdminOtpChallenge(
                        email = obj.get("email")?.asString ?: userId,
                        schoolId = obj.get("schoolId")?.asString ?: "",
                        schoolName = obj.get("schoolName")?.asString ?: "School Portal",
                        maskedEmail = obj.get("maskedEmail")?.asString ?: userId,
                        deliveredLive = obj.get("deliveredLive")?.asBoolean ?: false
                    )
                    return@use LoginOutcome.OtpRequired(challenge)
                }
                if (!resp.isSuccessful) {
                    throw IllegalStateException(obj.get("error")?.asString ?: "Invalid credentials")
                }
                val token = obj.get("token").asString
                val user = gson.fromJson(obj.get("user"), UserProfile::class.java)
                authToken = token
                LoginOutcome.Authenticated(token, user)
            }
        }
    }

    suspend fun verifyAdminOtp(
        email: String,
        schoolId: String,
        otp: String,
        newPassword: String,
        confirmPassword: String,
        deviceId: String? = null
    ): Result<Pair<String, UserProfile>> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf(
                "email" to email,
                "schoolId" to schoolId,
                "otp" to otp,
                "newPassword" to newPassword,
                "confirmPassword" to confirmPassword
            )
            if (!deviceId.isNullOrBlank()) payload["deviceId"] = deviceId
            val body = gson.toJson(payload).toRequestBody(jsonMedia)
            val req = Request.Builder().url("$baseUrl/api/auth/verify-admin-otp").post(body).build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                val obj = gson.fromJson(text, JsonObject::class.java)
                if (!resp.isSuccessful) {
                    throw IllegalStateException(obj.get("error")?.asString ?: "OTP verification failed")
                }
                val token = obj.get("token").asString
                val user = gson.fromJson(obj.get("user"), UserProfile::class.java)
                authToken = token
                token to user
            }
        }
    }

    suspend fun resendAdminOtp(email: String, schoolId: String): Result<String> =
        withContext(Dispatchers.IO) {
            runCatching {
                val payload = mapOf("email" to email, "schoolId" to schoolId)
                val req = Request.Builder()
                    .url("$baseUrl/api/auth/resend-admin-otp")
                    .post(gson.toJson(payload).toRequestBody(jsonMedia))
                    .build()
                client.newCall(req).execute().use { resp ->
                    val text = resp.body?.string() ?: "{}"
                    val obj = gson.fromJson(text, JsonObject::class.java)
                    if (!resp.isSuccessful) {
                        throw IllegalStateException(obj.get("error")?.asString ?: "Could not resend OTP")
                    }
                    "OTP dispatched to ${obj.get("maskedEmail")?.asString ?: email}"
                }
            }
        }

    suspend fun completeStudentFirstLogin(
        nickname: String,
        newPassword: String,
        confirmPassword: String
    ): Result<UserProfile> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mapOf(
                "nickname" to nickname,
                "newPassword" to newPassword,
                "confirmPassword" to confirmPassword
            )
            val req = authedBuilder("/api/student/complete-first-login")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not complete setup"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                gson.fromJson(obj.get("user"), UserProfile::class.java)
            }
        }
    }

    suspend fun createAnnouncement(
        title: String,
        message: String,
        imageUrl: String?,
        targetAudience: String,
        showAsPopup: Boolean
    ): Result<SchoolAnnouncement> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "title" to title,
                "message" to message,
                "targetAudience" to targetAudience,
                "showAsPopup" to showAsPopup
            )
            if (!imageUrl.isNullOrBlank()) payload["imageUrl"] = imageUrl
            val req = authedBuilder("/api/admin/announcements")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not publish announcement"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                gson.fromJson(obj.get("announcement"), SchoolAnnouncement::class.java)
            }
        }
    }

    suspend fun acknowledgeAnnouncement(id: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val req = authedBuilder("/api/announcements/$id/ack")
                .post("{}".toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) throw IllegalStateException("Could not acknowledge")
            }
        }
    }

    suspend fun deleteAnnouncement(id: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val req = authedBuilder("/api/admin/announcements/$id").delete().build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) throw IllegalStateException("Could not delete announcement")
            }
        }
    }

    suspend fun logout(deviceId: String? = null) = withContext(Dispatchers.IO) {
        runCatching {
            val payload = if (deviceId.isNullOrBlank()) emptyMap() else mapOf("deviceId" to deviceId)
            val req = authedBuilder("/api/auth/logout")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().close()
        }
    }

    suspend fun registerDevice(deviceId: String) = withContext(Dispatchers.IO) {
        runCatching {
            val req = authedBuilder("/api/device/register")
                .post(gson.toJson(mapOf("deviceId" to deviceId)).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().close()
        }
    }

    suspend fun unregisterDevice(deviceId: String) = withContext(Dispatchers.IO) {
        runCatching {
            val req = Request.Builder()
                .url("$baseUrl/api/device/unregister")
                .post(gson.toJson(mapOf("deviceId" to deviceId)).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().close()
        }
    }

    suspend fun fetchWorkspace(dateKey: String, year: Int? = null): Result<WorkspacePayload> =
        withContext(Dispatchers.IO) {
            runCatching {
                val yearPart = if (year != null) "&year=$year" else ""
                val req = authedBuilder("/api/workspace?dateKey=$dateKey$yearPart").get().build()
                client.newCall(req).execute().use { resp ->
                    val text = resp.body?.string() ?: "{}"
                    val root = gson.fromJson(text, JsonObject::class.java)
                    if (!resp.isSuccessful) {
                        throw IllegalStateException(root.get("error")?.asString ?: "Failed to load workspace")
                    }
                    val userObj = root.getAsJsonObject("user")
                    val wsObj = root.getAsJsonObject("workspace") ?: root
                    val basePayload = gson.fromJson(wsObj, WorkspacePayload::class.java)
                    val resolvedUser =
                        if (userObj != null) gson.fromJson(userObj, UserProfile::class.java)
                        else basePayload.user
                    basePayload.copy(user = resolvedUser)
                }
            }
        }

    suspend fun updateProfile(
        name: String? = null,
        nickname: String? = null,
        bio: String? = null,
        subjectDetails: String? = null,
        newPassword: String? = null
    ): Result<UserProfile> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, String>()
            if (name != null) payload["name"] = name
            if (nickname != null) payload["nickname"] = nickname
            if (bio != null) payload["bio"] = bio
            if (subjectDetails != null) payload["subjectDetails"] = subjectDetails
            if (!newPassword.isNullOrBlank()) payload["newPassword"] = newPassword
            val req = authedBuilder("/api/auth/update-profile")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Profile update failed"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                gson.fromJson(obj.get("user"), UserProfile::class.java)
            }
        }
    }

    suspend fun submitForgotPassword(
        userId: String,
        source: String,
        reason: String? = null
    ): Result<PasswordResetRequest> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf("userId" to userId, "source" to source)
            if (!reason.isNullOrBlank()) payload["reason"] = reason
            val req = Request.Builder()
                .url("$baseUrl/api/auth/forgot-password")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Request failed"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                gson.fromJson(obj.get("request"), PasswordResetRequest::class.java)
            }
        }
    }

    suspend fun checkForgotStatus(userId: String): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val enc = URLEncoder.encode(userId, "UTF-8")
            val req = Request.Builder().url("$baseUrl/api/auth/forgot-status?userId=$enc").get().build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                val obj = gson.fromJson(text, JsonObject::class.java)
                if (obj.get("found")?.asBoolean != true) {
                    "No password reset request found for $userId."
                } else {
                    val status = obj.get("status")?.asString ?: "Pending"
                    val hint = obj.get("hint")?.asString ?: ""
                    "$status — $hint"
                }
            }
        }
    }

    suspend fun resolvePasswordReset(
        requestId: String,
        action: String,
        newPassword: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf("action" to action)
            if (!newPassword.isNullOrBlank()) payload["newPassword"] = newPassword
            val req = authedBuilder("/api/admin/password-resets/$requestId/resolve")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Resolve failed"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                val pwd = obj.get("issuedPassword")?.asString
                if (action == "approve" && !pwd.isNullOrBlank()) {
                    "Approved! New password: $pwd"
                } else {
                    "Password reset request $action"
                }
            }
        }
    }

    suspend fun assignClassIncharge(gradeCode: String, teacherId: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                val payload = mapOf("gradeCode" to gradeCode, "teacherId" to teacherId)
                val req = authedBuilder("/api/admin/incharge")
                    .post(gson.toJson(payload).toRequestBody(jsonMedia))
                    .build()
                client.newCall(req).execute().use { resp ->
                    val text = resp.body?.string() ?: "{}"
                    if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not save class teacher"))
                }
            }
        }

    suspend fun createSubjectClass(
        className: String,
        subjectName: String,
        teacherId: String,
        schedule: String? = null,
        room: String? = null,
        targetStudentIds: List<String>? = null
    ): Result<SubjectClass> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "className" to className,
                "subjectName" to subjectName,
                "teacherId" to teacherId
            )
            if (!schedule.isNullOrBlank()) payload["schedule"] = schedule
            if (!room.isNullOrBlank()) payload["room"] = room
            if (targetStudentIds != null) payload["targetStudentIds"] = targetStudentIds
            val req = authedBuilder("/api/admin/subjects")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not add subject"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                gson.fromJson(obj.get("item"), SubjectClass::class.java)
            }
        }
    }

    suspend fun deleteSubjectClass(subjectId: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val req = authedBuilder("/api/admin/subjects/$subjectId").delete().build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not remove subject"))
            }
        }
    }

    suspend fun setAnnualLeaveLimit(limit: Int): Result<Int> = withContext(Dispatchers.IO) {
        runCatching {
            val req = authedBuilder("/api/admin/leave-policy")
                .post(gson.toJson(mapOf("annualLeaveLimit" to limit)).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not update leave limit"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                obj.get("annualLeaveLimit")?.asInt ?: limit
            }
        }
    }

    suspend fun setTeacherAnnualLeaveLimit(limit: Int): Result<Int> = withContext(Dispatchers.IO) {
        runCatching {
            val req = authedBuilder("/api/admin/teacher-leave-policy")
                .post(gson.toJson(mapOf("teacherAnnualLeaveLimit" to limit)).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not update teacher leave limit"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                obj.get("teacherAnnualLeaveLimit")?.asInt ?: limit
            }
        }
    }

    suspend fun toggleTeacherFreePool(teacherId: String, isFree: Boolean): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                val payload = mapOf("teacherId" to teacherId, "isFree" to isFree)
                val req = authedBuilder("/api/admin/teachers/free-pool")
                    .post(gson.toJson(payload).toRequestBody(jsonMedia))
                    .build()
                client.newCall(req).execute().use { resp ->
                    val text = resp.body?.string() ?: "{}"
                    if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not update Free Pool"))
                }
            }
        }

    suspend fun autoAssignFaculty(): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val req = authedBuilder("/api/admin/auto-assign-faculty")
                .post("{}".toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Auto-assign failed"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                val incharges = obj.get("assignedInchargesCount")?.asInt ?: 0
                val periods = obj.get("assignedPeriodSlotsCount")?.asInt ?: 0
                val maxLec = obj.get("maxLecturesPerTeacher")?.asInt ?: 0
                val totalP = obj.get("totalTeachingPeriods")?.asInt ?: 0
                "Assigned $incharges class teachers & $periods periods (max $maxLec/$totalP lectures per teacher)"
            }
        }
    }

    suspend fun toggleClassSection(gradeCode: String, sectionLetter: String, active: Boolean): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                val payload = mapOf("gradeCode" to gradeCode, "sectionLetter" to sectionLetter, "active" to active)
                val req = authedBuilder("/api/admin/sections")
                    .post(gson.toJson(payload).toRequestBody(jsonMedia))
                    .build()
                client.newCall(req).execute().use { resp ->
                    val text = resp.body?.string() ?: "{}"
                    if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not update section"))
                }
            }
        }

    suspend fun uploadCourseMaterial(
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
        uploadDateKey: String? = null,
        targetStudentIds: List<String>? = null
    ): Result<CourseMaterial> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "subjectClassId" to subjectClassId,
                "title" to title,
                "materialType" to materialType,
                "pdfAccessMode" to pdfAccessMode
            )
            if (!uploadDateKey.isNullOrBlank()) payload["uploadDateKey"] = uploadDateKey
            if (!chapterOrTopic.isNullOrBlank()) payload["chapterOrTopic"] = chapterOrTopic
            if (!description.isNullOrBlank()) payload["description"] = description
            if (!externalUrl.isNullOrBlank()) payload["externalUrl"] = externalUrl
            if (!pdfDataUrl.isNullOrBlank()) payload["pdfDataUrl"] = pdfDataUrl
            if (!pdfFileName.isNullOrBlank()) payload["pdfFileName"] = pdfFileName
            if (pdfSizeBytes != null && pdfSizeBytes > 0L) payload["pdfSizeBytes"] = pdfSizeBytes
            if (targetStudentIds != null) payload["targetStudentIds"] = targetStudentIds
            val req = authedBuilder("/api/courses")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Course upload failed"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                gson.fromJson(obj.get("item"), CourseMaterial::class.java)
            }
        }
    }

    suspend fun deleteCourseMaterial(materialId: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val enc = URLEncoder.encode(materialId, "UTF-8")
            val req = authedBuilder("/api/courses/$enc").delete().build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not delete course material"))
            }
        }
    }

    suspend fun downloadCoursePdfBytes(materialId: String, download: Boolean): Result<ByteArray> =
        withContext(Dispatchers.IO) {
            runCatching {
                val enc = URLEncoder.encode(materialId, "UTF-8")
                val q = if (download) "?download=1" else ""
                val req = authedBuilder("/api/courses/$enc/file$q").get().build()
                client.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        val errTxt = resp.body?.string() ?: ""
                        throw IllegalStateException(extractError(errTxt, "Unable to fetch PDF (${resp.code})"))
                    }
                    resp.body?.bytes() ?: throw IllegalStateException("Empty PDF response")
                }
            }
        }

    suspend fun upsertTimetableSlot(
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
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "className" to className,
                "periodNumber" to periodNumber,
                "isBreak" to isBreak,
                "subjectName" to subjectName,
                "startTime" to startTime,
                "endTime" to endTime
            )
            if (!id.isNullOrBlank()) payload["id"] = id
            if (!sectionCode.isNullOrBlank()) payload["sectionCode"] = sectionCode
            if (!teacherId.isNullOrBlank()) payload["teacherId"] = teacherId
            if (!room.isNullOrBlank()) payload["room"] = room
            val req = authedBuilder("/api/admin/timetable")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not save timetable slot"))
            }
        }
    }

    suspend fun deleteTimetableSlot(slotId: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val enc = URLEncoder.encode(slotId, "UTF-8")
            val req = authedBuilder("/api/admin/timetable/$enc").delete().build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not delete timetable slot"))
            }
        }
    }

    suspend fun upsertBankAccount(
        provider: String,
        bankName: String,
        accountTitle: String,
        accountNumber: String,
        iban: String? = null,
        branchCode: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "provider" to provider,
                "bankName" to bankName,
                "accountTitle" to accountTitle,
                "accountNumber" to accountNumber,
                "isActive" to true
            )
            if (!iban.isNullOrBlank()) payload["iban"] = iban
            if (!branchCode.isNullOrBlank()) payload["branchCode"] = branchCode
            val req = authedBuilder("/api/admin/banks")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not save bank account"))
            }
        }
    }

    suspend fun deleteBankAccount(bankId: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val enc = URLEncoder.encode(bankId, "UTF-8")
            val req = authedBuilder("/api/admin/banks/$enc").delete().build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not remove bank account"))
            }
        }
    }

    suspend fun launchFees(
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
    ): Result<Int> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "scope" to scope,
                "title" to title,
                "monthLabel" to monthLabel,
                "issueDate" to issueDate,
                "dueDate" to dueDate,
                "tuitionFee" to tuitionFee,
                "examFee" to examFee,
                "otherFee" to otherFee,
                "lateFine" to lateFine,
                "dailyFineRate" to dailyFineRate,
                "graceDays" to graceDays,
                "autoLockOnOverdue" to autoLockOnOverdue
            )
            if (!className.isNullOrBlank()) payload["className"] = className
            if (!studentId.isNullOrBlank()) payload["studentId"] = studentId
            val req = authedBuilder("/api/admin/fees/launch")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not launch fee challans"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                obj.get("createdCount")?.asInt ?: 0
            }
        }
    }

    suspend fun updateFeeChallan(
        challanId: String,
        scholarshipPercent: Double? = null,
        scholarshipReason: String? = null,
        status: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>()
            if (scholarshipPercent != null) payload["scholarshipPercent"] = scholarshipPercent
            if (scholarshipReason != null) payload["scholarshipReason"] = scholarshipReason
            if (!status.isNullOrBlank()) payload["status"] = status
            val enc = URLEncoder.encode(challanId, "UTF-8")
            val req = authedBuilder("/api/admin/fees/$enc")
                .patch(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not update fee challan"))
            }
        }
    }

    suspend fun verifyFeeProof(
        challanId: String,
        action: String,
        rejectionReason: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>("action" to action)
            if (!rejectionReason.isNullOrBlank()) payload["rejectionReason"] = rejectionReason
            val enc = URLEncoder.encode(challanId, "UTF-8")
            val req = authedBuilder("/api/admin/fees/$enc/verify-proof")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not process TRX proof"))
            }
        }
    }

    suspend fun setClassFeeLock(className: String, locked: Boolean, reason: String? = null): Result<Int> =
        withContext(Dispatchers.IO) {
            runCatching {
                val payload = mutableMapOf<String, Any?>("className" to className, "locked" to locked)
                if (!reason.isNullOrBlank()) payload["reason"] = reason
                val req = authedBuilder("/api/admin/fees/class-lock")
                    .post(gson.toJson(payload).toRequestBody(jsonMedia))
                    .build()
                client.newCall(req).execute().use { resp ->
                    val text = resp.body?.string() ?: "{}"
                    if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not update class lock"))
                    val obj = gson.fromJson(text, JsonObject::class.java)
                    obj.get("affectedCount")?.asInt ?: 0
                }
            }
        }

    suspend fun submitStudentFeeProof(
        challanId: String,
        bankProvider: String,
        paymentReference: String,
        paidAmount: Double? = null,
        paymentDate: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "bankProvider" to bankProvider,
                "paymentReference" to paymentReference
            )
            if (paidAmount != null && paidAmount > 0.0) payload["paidAmount"] = paidAmount
            if (!paymentDate.isNullOrBlank()) payload["paymentDate"] = paymentDate
            val enc = URLEncoder.encode(challanId, "UTF-8")
            val req = authedBuilder("/api/student/fees/$enc/submit-proof")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not submit payment proof"))
            }
        }
    }

    suspend fun markTeacherSelfAttendance(
        status: String,
        dateKey: String,
        note: String? = null
    ): Result<Int> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "status" to status,
                "dateKey" to dateKey,
                "clientLocalTime" to currentLocalTimeString()
            )
            if (!note.isNullOrBlank()) payload["note"] = note
            val req = authedBuilder("/api/teacher/self-attendance")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Teacher attendance failed"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                val ended = obj.getAsJsonArray("endedSubstitutions")
                ended?.size() ?: 0
            }
        }
    }

    suspend fun adminMarkTeacherAttendance(
        teacherId: String,
        status: String,
        dateKey: String,
        note: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "teacherId" to teacherId,
                "status" to status,
                "dateKey" to dateKey,
                "clientLocalTime" to currentLocalTimeString()
            )
            if (!note.isNullOrBlank()) payload["note"] = note
            val req = authedBuilder("/api/admin/teacher-attendance")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not mark teacher attendance"))
            }
        }
    }

    suspend fun sendTeacherLateAlert(
        teacherId: String,
        dateKey: String,
        note: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>("teacherId" to teacherId, "dateKey" to dateKey)
            if (!note.isNullOrBlank()) payload["note"] = note
            val req = authedBuilder("/api/admin/teacher-late-alert")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not send late alert"))
            }
        }
    }

    suspend fun createTeacherSubstitution(
        permanentTeacherId: String? = null,
        substituteTeacherId: String,
        startDate: String,
        durationDays: Int,
        reason: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "substituteTeacherId" to substituteTeacherId,
                "startDate" to startDate,
                "durationDays" to durationDays
            )
            if (!permanentTeacherId.isNullOrBlank()) payload["permanentTeacherId"] = permanentTeacherId
            if (!reason.isNullOrBlank()) payload["reason"] = reason
            val req = authedBuilder("/api/teacher/substitutions")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not assign substitute"))
            }
        }
    }

    suspend fun endTeacherSubstitution(subId: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val enc = URLEncoder.encode(subId, "UTF-8")
            val req = authedBuilder("/api/teacher/substitutions/$enc/end")
                .post("{}".toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not end substitution"))
            }
        }
    }

    suspend fun submitTeacherLeave(
        type: String,
        fromDate: String,
        toDate: String,
        days: Int,
        reason: String,
        coverTeacherId: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "type" to type,
                "fromDate" to fromDate,
                "toDate" to toDate,
                "days" to days,
                "reason" to reason
            )
            if (!coverTeacherId.isNullOrBlank()) payload["coverTeacherId"] = coverTeacherId
            val req = authedBuilder("/api/teacher/leaves")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not apply for teacher leave"))
            }
        }
    }

    suspend fun updateStudentStatus(
        classId: String,
        studentId: String,
        status: AttendanceStatus,
        dateKey: String,
        remark: String? = null,
        leaveReason: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mapOf(
                "classId" to classId,
                "studentId" to studentId,
                "status" to status.name,
                "dateKey" to dateKey,
                "remark" to remark,
                "leaveReason" to leaveReason,
                "clientLocalTime" to currentLocalTimeString()
            )
            val req = authedBuilder("/api/teacher/attendance/student")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Mark failed (${resp.code})"))
            }
        }
    }

    suspend fun batchMarkClass(classId: String, status: AttendanceStatus, dateKey: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                val payload = mapOf(
                    "classId" to classId,
                    "status" to status.name,
                    "dateKey" to dateKey,
                    "clientLocalTime" to currentLocalTimeString()
                )
                val req = authedBuilder("/api/teacher/attendance/batch")
                    .post(gson.toJson(payload).toRequestBody(jsonMedia))
                    .build()
                client.newCall(req).execute().use { resp ->
                    val text = resp.body?.string() ?: "{}"
                    if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Batch mark failed (${resp.code})"))
                }
            }
        }

    suspend fun submitClassAttendance(classId: String, dateKey: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                val payload = mapOf(
                    "classId" to classId,
                    "dateKey" to dateKey,
                    "clientLocalTime" to currentLocalTimeString()
                )
                val req = authedBuilder("/api/teacher/attendance/submit")
                    .post(gson.toJson(payload).toRequestBody(jsonMedia))
                    .build()
                client.newCall(req).execute().use { resp ->
                    val text = resp.body?.string() ?: "{}"
                    if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Submit failed (${resp.code})"))
                }
            }
        }

    suspend fun nudgeTeacher(classId: String, dateKey: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                val body = gson.toJson(mapOf("dateKey" to dateKey)).toRequestBody(jsonMedia)
                val req = authedBuilder("/api/admin/nudge/$classId").post(body).build()
                client.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) throw IllegalStateException("Reminder failed")
                }
            }
        }

    suspend fun broadcastReminder(dateKey: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val body = gson.toJson(mapOf("dateKey" to dateKey)).toRequestBody(jsonMedia)
            val req = authedBuilder("/api/admin/broadcast").post(body).build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) throw IllegalStateException("Broadcast failed")
            }
        }
    }

    suspend fun provisionUser(
        id: String,
        role: UserRole,
        name: String,
        className: String,
        password: String?,
        subject: String?,
        guardianName: String?,
        guardianContact: String?
    ): Result<IssuedCredential> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mapOf(
                "id" to id,
                "role" to role.name,
                "name" to name,
                "className" to className,
                "password" to password,
                "subject" to subject,
                "guardianName" to guardianName,
                "guardianContact" to guardianContact
            )
            val req = authedBuilder("/api/admin/users")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                val obj = gson.fromJson(text, JsonObject::class.java)
                if (!resp.isSuccessful) {
                    throw IllegalStateException(obj.get("error")?.asString ?: "Could not create ID")
                }
                val userObj = obj.getAsJsonObject("user")
                IssuedCredential(
                    id = userObj.get("id").asString,
                    name = userObj.get("name").asString,
                    className = userObj.get("className").asString,
                    password = obj.get("issuedPassword").asString,
                    role = role
                )
            }
        }
    }

    suspend fun bulkIssueExcelCredentials(
        className: String,
        reissueAll: Boolean = true
    ): Result<List<IssuedCredential>> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mapOf("className" to className, "reissueAll" to reissueAll)
            val req = authedBuilder("/api/admin/bulk-activate")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                val obj = gson.fromJson(text, JsonObject::class.java)
                if (!resp.isSuccessful) throw IllegalStateException("Bulk issue failed")
                val listType = object : TypeToken<List<IssuedCredential>>() {}.type
                gson.fromJson(obj.get("issued"), listType)
            }
        }
    }

    suspend fun promoteClass(fromClassName: String): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mapOf("fromClassName" to fromClassName)
            val req = authedBuilder("/api/admin/promote-class")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                val obj = gson.fromJson(text, JsonObject::class.java)
                if (!resp.isSuccessful) throw IllegalStateException(obj.get("error")?.asString ?: "Promotion failed")
                val count = obj.get("promotedCount")?.asInt ?: 0
                val to = obj.get("toClassName")?.asString ?: ""
                "Promoted $count students from $fromClassName to $to"
            }
        }
    }

    suspend fun publishRosterChanges(teacherId: String, sectionCodes: List<String>) =
        withContext(Dispatchers.IO) {
            val payload = mapOf("teacherId" to teacherId, "sectionCodes" to sectionCodes, "publish" to true)
            val req = authedBuilder("/api/admin/allocations")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().close()
        }

    suspend fun resetUserPassword(userId: String, customPassword: String? = null): Result<IssuedCredential> =
        withContext(Dispatchers.IO) {
            runCatching {
                val payload = if (customPassword.isNullOrBlank()) emptyMap<String, String>()
                else mapOf("password" to customPassword)
                val req = authedBuilder("/api/admin/users/$userId/reset-password")
                    .post(gson.toJson(payload).toRequestBody(jsonMedia))
                    .build()
                client.newCall(req).execute().use { resp ->
                    val text = resp.body?.string() ?: "{}"
                    val obj = gson.fromJson(text, JsonObject::class.java)
                    if (!resp.isSuccessful) {
                        throw IllegalStateException(obj.get("error")?.asString ?: "Reset failed")
                    }
                    val uObj = obj.getAsJsonObject("user")
                    IssuedCredential(
                        id = uObj.get("id").asString,
                        name = uObj.get("name").asString,
                        className = uObj.get("className").asString,
                        password = obj.get("issuedPassword").asString
                    )
                }
            }
        }

    suspend fun notifyWatchlistGuardian(studentId: String) = withContext(Dispatchers.IO) {
        val req = authedBuilder("/api/admin/watchlist/$studentId/notify")
            .post("{}".toRequestBody(jsonMedia))
            .build()
        client.newCall(req).execute().close()
    }

    suspend fun submitLeaveRequest(
        type: String,
        fromDate: String,
        toDate: String,
        days: Int,
        reason: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mapOf(
                "type" to type,
                "fromDate" to fromDate,
                "toDate" to toDate,
                "days" to days,
                "reason" to reason
            )
            val req = authedBuilder("/api/student/leaves")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) {
                    throw IllegalStateException(extractError(text, "Could not send leave request"))
                }
            }
        }
    }

    suspend fun updateLeaveStatus(id: String, status: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val req = authedBuilder("/api/leaves/$id/status")
                .post(gson.toJson(mapOf("status" to status)).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Failed to update leave"))
            }
        }
    }

    suspend fun acknowledgeAudit(id: String) = withContext(Dispatchers.IO) {
        val req = authedBuilder("/api/admin/audits/$id/ack")
            .post("{}".toRequestBody(jsonMedia))
            .build()
        client.newCall(req).execute().close()
    }

    suspend fun markNotificationsRead() = withContext(Dispatchers.IO) {
        val req = authedBuilder("/api/notifications/read")
            .post("{}".toRequestBody(jsonMedia))
            .build()
        client.newCall(req).execute().close()
    }

    suspend fun markSingleNotificationRead(notificationId: String) = withContext(Dispatchers.IO) {
        val req = authedBuilder("/api/notifications/$notificationId/read")
            .post("{}".toRequestBody(jsonMedia))
            .build()
        client.newCall(req).execute().close()
    }

    suspend fun changeOwnPassword(newPassword: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val req = authedBuilder("/api/auth/change-password")
                .post(gson.toJson(mapOf("newPassword" to newPassword)).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Password update failed"))
            }
        }
    }

    suspend fun fetchSuperAdminOverview(): Result<SuperAdminOverview> = withContext(Dispatchers.IO) {
        runCatching {
            val req = authedBuilder("/api/superadmin/overview").get().build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not load schools"))
                gson.fromJson(text, SuperAdminOverview::class.java)
            }
        }
    }

    suspend fun createSchool(
        name: String,
        adminIdOrEmail: String,
        principalName: String,
        adminPhone: String?,
        adminPassword: String?,
        planType: String,
        customDays: Int? = null
    ): Result<SuperAdminOverview> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanLogin = adminIdOrEmail.trim()
            val payload = mutableMapOf<String, Any?>(
                "name" to name.trim(),
                "principalName" to principalName.trim(),
                "adminId" to cleanLogin,
                "planType" to planType
            )
            if (cleanLogin.contains("@")) {
                payload["adminEmail"] = cleanLogin.lowercase()
            }
            if (!adminPhone.isNullOrBlank()) payload["adminPhone"] = adminPhone.trim()
            if (!adminPassword.isNullOrBlank()) payload["adminPassword"] = adminPassword.trim()
            if (planType == "custom" && customDays != null && customDays > 0) {
                payload["customDays"] = customDays
            }
            val req = authedBuilder("/api/superadmin/schools")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not create school"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                val overviewElem = obj.get("overview")
                if (overviewElem != null && overviewElem.isJsonObject) {
                    gson.fromJson(overviewElem, SuperAdminOverview::class.java)
                } else {
                    fetchSuperAdminOverview().getOrThrow()
                }
            }
        }
    }

    suspend fun toggleSchoolLock(
        schoolId: String,
        locked: Boolean,
        lockReason: String? = null
    ): Result<SuperAdminOverview> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>("isLocked" to locked)
            if (!lockReason.isNullOrBlank()) payload["lockReason"] = lockReason.trim()
            val encId = URLEncoder.encode(schoolId, "UTF-8")
            val req = authedBuilder("/api/superadmin/schools/$encId")
                .patch(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not update school lock"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                val overviewElem = obj.get("overview")
                if (overviewElem != null && overviewElem.isJsonObject) {
                    gson.fromJson(overviewElem, SuperAdminOverview::class.java)
                } else {
                    fetchSuperAdminOverview().getOrThrow()
                }
            }
        }
    }

    suspend fun extendSchoolDays(
        schoolId: String,
        extendDays: Int
    ): Result<SuperAdminOverview> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mapOf("extendDays" to extendDays)
            val encId = URLEncoder.encode(schoolId, "UTF-8")
            val req = authedBuilder("/api/superadmin/schools/$encId")
                .patch(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not extend school plan"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                val overviewElem = obj.get("overview")
                if (overviewElem != null && overviewElem.isJsonObject) {
                    gson.fromJson(overviewElem, SuperAdminOverview::class.java)
                } else {
                    fetchSuperAdminOverview().getOrThrow()
                }
            }
        }
    }

    suspend fun deleteSchool(schoolId: String): Result<SuperAdminOverview> = withContext(Dispatchers.IO) {
        runCatching {
            val encId = URLEncoder.encode(schoolId, "UTF-8")
            val req = authedBuilder("/api/superadmin/schools/$encId").delete().build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not delete school"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                val overviewElem = obj.get("overview")
                if (overviewElem != null && overviewElem.isJsonObject) {
                    gson.fromJson(overviewElem, SuperAdminOverview::class.java)
                } else {
                    fetchSuperAdminOverview().getOrThrow()
                }
            }
        }
    }

    fun connectWebSocket(token: String, dateKey: String, onEvent: (WsEvent) -> Unit) {
        webSocket?.cancel()
        val wsUrl = baseUrl
            .replaceFirst("https://", "wss://")
            .replaceFirst("http://", "ws://") + "/ws?token=$token&dateKey=$dateKey"
        val req = Request.Builder().url(wsUrl).build()
        webSocket = client.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                onEvent(WsEvent.ConnectionChanged(true))
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                runCatching {
                    val obj = gson.fromJson(text, JsonObject::class.java)
                    if (obj.get("type")?.asString == "workspace:sync") {
                        val evtObj = if (obj.has("event") && obj.get("event").isJsonObject) {
                            obj.getAsJsonObject("event")
                        } else null
                        val kind = evtObj?.get("kind")?.asString ?: obj.get("kind")?.asString ?: ""
                        val message = evtObj?.get("message")?.asString ?: obj.get("message")?.asString ?: ""
                        val dKey = obj.get("dateKey")?.asString
                        val alertElem = obj.get("pushAlert")
                        val alert = if (alertElem != null && !alertElem.isJsonNull) {
                            gson.fromJson(alertElem, PushAlertPayload::class.java)
                        } else null
                        onEvent(WsEvent.Sync(kind, message, dKey, alert))
                    }
                }
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                onEvent(WsEvent.ConnectionChanged(false))
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                onEvent(WsEvent.ConnectionChanged(false))
            }
        })
    }

    fun sendWsDateUpdate(dateKey: String) {
        webSocket?.send(gson.toJson(mapOf("type" to "set-date", "dateKey" to dateKey)))
    }

    suspend fun convertVoiceTranscriptToBullets(
        transcript: String,
        subjectName: String? = null,
        chapterOrTopic: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>("transcript" to transcript)
            if (!subjectName.isNullOrBlank()) payload["subjectName"] = subjectName
            if (!chapterOrTopic.isNullOrBlank()) payload["chapterOrTopic"] = chapterOrTopic
            val req = authedBuilder("/api/teacher/voice-bullets")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not format voice transcript"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                obj.get("formattedBullets")?.asString ?: transcript
            }
        }
    }

    suspend fun createExamPaper(
        title: String,
        className: String,
        subjectName: String,
        examDate: String,
        totalMarks: Int,
        instructions: String?
    ): Result<ExamPaper> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mutableMapOf<String, Any?>(
                "title" to title,
                "className" to className,
                "subjectName" to subjectName,
                "examDate" to examDate,
                "totalMarks" to totalMarks
            )
            if (!instructions.isNullOrBlank()) payload["instructions"] = instructions
            val req = authedBuilder("/api/exams/papers")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not create exam paper"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                gson.fromJson(obj.get("paper"), ExamPaper::class.java)
            }
        }
    }

    suspend fun scanMarksOcr(
        imageDataUrl: String,
        className: String,
        subjectName: String,
        totalMarks: Int
    ): Result<List<ExamResultRow>> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mapOf(
                "imageDataUrl" to imageDataUrl,
                "className" to className,
                "subjectName" to subjectName,
                "totalMarks" to totalMarks
            )
            val req = authedBuilder("/api/exams/results/ocr")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "OCR scan failed"))
                val obj = gson.fromJson(text, JsonObject::class.java)
                val listType = object : TypeToken<List<ExamResultRow>>() {}.type
                gson.fromJson(obj.get("rows"), listType)
            }
        }
    }

    suspend fun submitExamResults(
        examTitle: String,
        className: String,
        subjectName: String,
        rows: List<ExamResultRow>
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = mapOf(
                "examTitle" to examTitle,
                "className" to className,
                "subjectName" to subjectName,
                "rows" to rows
            )
            val req = authedBuilder("/api/exams/results")
                .post(gson.toJson(payload).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not submit exam results"))
            }
        }
    }

    suspend fun reviewExamResult(submissionId: String, action: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val enc = URLEncoder.encode(submissionId, "UTF-8")
            val req = authedBuilder("/api/exams/results/$enc/review")
                .post(gson.toJson(mapOf("action" to action)).toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                if (!resp.isSuccessful) throw IllegalStateException(extractError(text, "Could not review result"))
            }
        }
    }

    fun disconnectWebSocket() {
        webSocket?.cancel()
        webSocket = null
    }
}
