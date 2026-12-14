package com.markit.campus.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.markit.campus.model.todayDateKey
import com.markit.campus.ui.components.AttendanceWheelChart
import com.markit.campus.ui.components.LockedModulesGrid
import com.markit.campus.ui.components.MonthlyCatalogBarChart
import com.markit.campus.ui.components.ProfileEditorTab
import com.markit.campus.ui.components.SchoolAnnouncementCard
import com.markit.campus.ui.theme.*
import com.markit.campus.viewmodel.MarkItUiState
import com.markit.campus.viewmodel.MarkItViewModel
import java.util.Locale

@Composable
fun StudentPortalScreen(
    ui: MarkItUiState,
    vm: MarkItViewModel,
    selectedTab: Int = 0,
    onTabChange: (Int) -> Unit = {},
    showBottomBar: Boolean = true
) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            if (showBottomBar) {
                NavigationBar(
                    containerColor = SidebarDarkBlue,
                    contentColor = SidebarYellowActive
                ) {
                    val navColors = NavigationBarItemDefaults.colors(
                        selectedIconColor = SidebarYellowActive,
                        selectedTextColor = SidebarYellowActive,
                        indicatorColor = SidebarActiveGlass,
                        unselectedIconColor = SidebarTextMuted,
                        unselectedTextColor = SidebarTextMuted
                    )
                    NavigationBarItem(
                        selected = selectedTab == 0,
                        onClick = { onTabChange(0) },
                        icon = { Icon(Icons.Rounded.Home, contentDescription = "Home") },
                        label = { Text("Home", maxLines = 1) },
                        colors = navColors
                    )
                    NavigationBarItem(
                        selected = selectedTab == 1,
                        onClick = { onTabChange(1) },
                        icon = { Icon(Icons.Rounded.MenuBook, contentDescription = "Subjects") },
                        label = { Text("Subjects", maxLines = 1) },
                        colors = navColors
                    )
                    NavigationBarItem(
                        selected = selectedTab == 2,
                        onClick = { onTabChange(2) },
                        icon = { Icon(Icons.Rounded.EventNote, contentDescription = "Leave") },
                        label = { Text("Leave", maxLines = 1) },
                        colors = navColors
                    )
                    NavigationBarItem(
                        selected = selectedTab == 3,
                        onClick = { onTabChange(3) },
                        icon = { Icon(Icons.Rounded.Assignment, contentDescription = "Exams") },
                        label = { Text("Exams", maxLines = 1) },
                        colors = navColors
                    )
                    NavigationBarItem(
                        selected = selectedTab == 4,
                        onClick = { onTabChange(4) },
                        icon = { Icon(Icons.Rounded.Person, contentDescription = "Profile") },
                        label = { Text("Profile", maxLines = 1) },
                        colors = navColors
                    )
                }
            }
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            when (selectedTab) {
                0 -> StudentDashboardTab(ui, vm)
                1 -> StudentSubjectsTab(ui)
                2 -> StudentLeaveTab(ui, vm)
                3 -> StudentExamsTab(ui)
                else -> LazyColumn(contentPadding = PaddingValues(0.dp)) {
                    item { ProfileEditorTab(ui, vm) }
                }
            }
        }
    }
}

@Composable
private fun StudentDashboardTab(ui: MarkItUiState, vm: MarkItViewModel) {
    val summary = ui.studentYearSummary
    val quota = ui.studentLeaveQuota
    val present = summary?.presentDays ?: ui.studentRecentDays.count { it.status == "Present" }
    val absent = summary?.absentDays ?: ui.studentRecentDays.count { it.status == "Absent" }
    val leave = summary?.leaveDays ?: ui.studentRecentDays.count { it.status == "Leave" || it.status == "Late" }
    val total = present + absent + leave
    val rate = summary?.attendanceRate ?: if (total > 0) (present * 100.0 / total) else 100.0
    val shortage = total > 0 && rate < 75.0
    val greetingName = ui.currentUser.nickname?.takeIf { it.isNotBlank() } ?: ui.currentUser.name
    val studentAnnouncements = ui.announcements.filter { ann ->
        val aud = ann.targetAudience.lowercase(Locale.US)
        aud == "all" || aud == "students"
    }

    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Card(
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = CardDefaults.outlinedCardBorder()
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        "Hello, $greetingName",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        "${ui.currentUser.className ?: ""} · ID: ${ui.currentUser.id} · Class Teacher: ${summary?.classInchargeName ?: "Assigned"}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (quota != null) {
                        HorizontalDivider(modifier = Modifier.padding(vertical = 4.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                "Yearly Leave Allowance (${quota.year})",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                "${quota.usedDays} / ${quota.limit} days used (${quota.remainingDays} left)",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = if (quota.remainingDays == 0) CrimsonAlert else NavyPrimary
                            )
                        }
                        LinearProgressIndicator(
                            progress = {
                                (quota.usedDays.toFloat() / quota.limit.coerceAtLeast(1).toFloat())
                                    .coerceIn(0f, 1f)
                            },
                            modifier = Modifier.fillMaxWidth().height(7.dp).clip(RoundedCornerShape(4.dp)),
                            color = if (quota.remainingDays == 0) CrimsonAlert else NavyPrimary
                        )
                    }
                }
            }
        }

        if (shortage) {
            item {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = CrimsonSoft)
                ) {
                    Text(
                        "Low Attendance Notice: Your attendance is below 75%. Please check with your Class Teacher.",
                        color = CrimsonAlert,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }
        }

        if (studentAnnouncements.isNotEmpty()) {
            item {
                Text(
                    "School Announcements (${studentAnnouncements.size})",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
            }
            items(studentAnnouncements, key = { it.id }) { ann ->
                SchoolAnnouncementCard(
                    announcement = ann,
                    currentUserId = ui.currentUser.id,
                    fallbackSchoolName = ui.currentUser.schoolName,
                    fallbackSchoolLogo = ui.currentUser.schoolLogo,
                    onAcknowledge = { vm.acknowledgeAnnouncement(ann.id) }
                )
            }
        }

        item {
            AttendanceWheelChart(
                title = "Your Attendance Wheel (${summary?.annualLeaveLimit?.let { ui.selectedYear } ?: ui.selectedYear})",
                subtitle = "Day-wise Present, Absent, and Leave share for this year",
                present = present,
                absent = absent,
                leave = leave
            )
        }

        item {
            MonthlyCatalogBarChart(
                title = "Monthly Attendance Catalog",
                subtitle = "Your month-by-month attendance percentage (Jan – Dec)",
                points = summary?.monthlyCatalog ?: emptyList()
            )
        }

        item {
            Text(
                "Daily Attendance History",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
        }
        val recentList = summary?.recentDays ?: ui.studentRecentDays
        if (recentList.isEmpty()) {
            item {
                Card(shape = RoundedCornerShape(14.dp)) {
                    Text(
                        "Daily attendance records will appear here once your Class Teacher marks roll call.",
                        modifier = Modifier.padding(14.dp),
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        } else {
            items(recentList, key = { it.id }) { day ->
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = CardDefaults.outlinedCardBorder()
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${day.dateLabel} · ${day.subject}", fontWeight = FontWeight.Bold)
                            Text(day.teacher, style = MaterialTheme.typography.bodySmall)
                            if (!day.note.isNullOrBlank()) {
                                Text(
                                    day.note,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (day.note.contains("Approved", ignoreCase = true))
                                        EmeraldSuccess else AmberWarning
                                )
                            }
                        }
                        val statusColor = when (day.status) {
                            "Present" -> EmeraldSuccess
                            "Absent" -> CrimsonAlert
                            else -> AmberWarning
                        }
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = statusColor.copy(alpha = 0.14f)
                        ) {
                            Text(
                                text = day.status,
                                color = statusColor,
                                fontWeight = FontWeight.Bold,
                                style = MaterialTheme.typography.labelMedium,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentSubjectsTab(ui: MarkItUiState) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Column {
                Text(
                    "My Class Subjects (${ui.currentUser.className ?: ""})",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    "Subjects arranged by Admin for your class along with each teacher's profile. Attendance is strictly day-wise by your Class Teacher.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        if (ui.subjectClasses.isEmpty()) {
            item {
                Card(shape = RoundedCornerShape(14.dp)) {
                    Text(
                        "No subjects added for your class yet. Ask Admin to add class subjects.",
                        modifier = Modifier.padding(16.dp),
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        } else {
            items(ui.subjectClasses, key = { it.id }) { sub ->
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = CardDefaults.outlinedCardBorder()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(sub.subjectName, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                            AssistChip(onClick = {}, label = { Text("${sub.enrolledCount} Students") })
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .background(NavyPrimary),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    sub.teacherInitials,
                                    color = GoldAccent,
                                    fontWeight = FontWeight.Bold,
                                    style = MaterialTheme.typography.labelMedium
                                )
                            }
                            Column {
                                Text(sub.teacherName, fontWeight = FontWeight.SemiBold)
                                Text(
                                    sub.teacherSubjectDetails ?: sub.subjectName,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        if (!sub.teacherBio.isNullOrBlank()) {
                            Text(
                                sub.teacherBio,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Text(
                            "${sub.schedule} · ${sub.room}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentLeaveTab(ui: MarkItUiState, vm: MarkItViewModel) {
    var leaveType by remember { mutableStateOf("Sick") }
    var fromDate by remember { mutableStateOf(todayDateKey()) }
    var toDate by remember { mutableStateOf(todayDateKey()) }
    var reason by remember { mutableStateOf("") }

    val quota = ui.studentLeaveQuota
    val limitReached = quota != null && quota.remainingDays <= 0
    val myLeaves = ui.leaveRequests.filter { it.studentId.equals(ui.currentUser.id, ignoreCase = true) }

    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = CardDefaults.outlinedCardBorder()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Send Leave Application", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    if (quota != null) {
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = if (limitReached) CrimsonSoft else MaterialTheme.colorScheme.surfaceVariant
                        ) {
                            Text(
                                text = "Yearly Leave Allowance: ${quota.usedDays} / ${quota.limit} days used (${quota.remainingDays} days remaining). If Accepted, your attendance is automatically marked Present!",
                                style = MaterialTheme.typography.bodySmall,
                                color = if (limitReached) CrimsonAlert else MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("Sick", "Family", "Other").forEach { type ->
                            FilterChip(
                                selected = leaveType == type,
                                onClick = { leaveType = type },
                                label = { Text(type) }
                            )
                        }
                    }
                    OutlinedTextField(
                        value = fromDate,
                        onValueChange = { fromDate = it },
                        label = { Text("From Date (YYYY-MM-DD)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = toDate,
                        onValueChange = { toDate = it },
                        label = { Text("To Date (YYYY-MM-DD)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = reason,
                        onValueChange = { reason = it },
                        label = { Text("Reason") },
                        minLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Button(
                        enabled = !limitReached,
                        onClick = {
                            vm.submitLeaveRequest(
                                type = leaveType,
                                fromDate = fromDate.trim(),
                                toDate = toDate.trim(),
                                days = 1,
                                reason = reason.ifBlank { "Leave requested by student" }
                            )
                            reason = ""
                        },
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text(if (limitReached) "Yearly Leave Limit Reached" else "Send Leave Request")
                    }
                }
            }
        }

        item { Text("Your Leave Requests", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold) }
        items(myLeaves, key = { it.id }) { req ->
            val pillColor = when (req.status) {
                "Approved" -> EmeraldSuccess
                "Rejected" -> CrimsonAlert
                else -> AmberWarning
            }
            Card(
                shape = RoundedCornerShape(14.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = CardDefaults.outlinedCardBorder()
            ) {
                Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("${req.type} Leave · ${req.fromDate} → ${req.toDate} (${req.days}d)", fontWeight = FontWeight.Bold)
                        Surface(shape = RoundedCornerShape(8.dp), color = pillColor.copy(alpha = 0.14f)) {
                            Text(
                                text = when (req.status) {
                                    "Approved" -> "Accepted"
                                    "Rejected" -> "Declined"
                                    else -> req.status
                                },
                                color = pillColor,
                                fontWeight = FontWeight.Bold,
                                style = MaterialTheme.typography.labelSmall,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }
                    }
                    Text(req.reason, style = MaterialTheme.typography.bodySmall)
                    if (req.autoMarkedPresent == true || req.status == "Approved") {
                        Text(
                            "Attendance automatically marked Present for approved dates",
                            style = MaterialTheme.typography.labelSmall,
                            color = EmeraldSuccess
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentExamsTab(ui: MarkItUiState) {
    val classSlots = ui.examCycles.flatMap { cycle ->
        cycle.dateSheet.filter {
            ui.currentUser.className.isNullOrBlank() ||
                it.className.equals(ui.currentUser.className, ignoreCase = true)
        }.map { cycle.title to it }
    }
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Text("My Exam Seat & Schedule", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        }
        if (ui.studentExamSeats.isEmpty()) {
            item {
                Card(shape = RoundedCornerShape(14.dp)) {
                    Text("No seating allocation published yet.", modifier = Modifier.padding(14.dp), style = MaterialTheme.typography.bodySmall)
                }
            }
        } else {
            items(ui.studentExamSeats, key = { it.id }) { seat ->
                Card(shape = RoundedCornerShape(14.dp), border = CardDefaults.outlinedCardBorder()) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("${seat.roomName} · ${seat.rowLabel} · Seat #${seat.seatNumber}", fontWeight = FontWeight.Bold, color = NavyPrimary)
                        Text("Class: ${seat.className}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        if (classSlots.isNotEmpty()) {
            item { Text("Exam Date Sheet", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold) }
            items(classSlots, key = { "${it.first}_${it.second.id}" }) { (examTitle, slot) ->
                Card(shape = RoundedCornerShape(14.dp), border = CardDefaults.outlinedCardBorder()) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("$examTitle · ${slot.subjectName}", fontWeight = FontWeight.Bold)
                        Text("${slot.dateKey} · ${slot.startTime} – ${slot.endTime} · Room: ${slot.roomName}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        item { Text("Published Exam Results (${ui.studentExamResults.size})", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold) }
        if (ui.studentExamResults.isEmpty()) {
            item {
                Card(shape = RoundedCornerShape(14.dp)) {
                    Text("Approved exam results will appear here once published by Admin.", modifier = Modifier.padding(14.dp), style = MaterialTheme.typography.bodySmall)
                }
            }
        } else {
            items(ui.studentExamResults, key = { it.id }) { res ->
                Card(shape = RoundedCornerShape(14.dp), border = CardDefaults.outlinedCardBorder()) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("${res.examTitle} — ${res.subjectName}", fontWeight = FontWeight.Bold)
                        res.rows.forEach { r ->
                            Text("Marks: ${r.obtainedMarks} / ${r.totalMarks} · Grade: ${r.grade}", style = MaterialTheme.typography.bodySmall, color = EmeraldSuccess, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }
    }
}
