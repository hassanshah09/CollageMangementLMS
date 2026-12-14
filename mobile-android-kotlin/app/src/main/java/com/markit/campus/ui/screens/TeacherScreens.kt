package com.markit.campus.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.markit.campus.model.*
import com.markit.campus.ui.components.LockedModulesGrid
import com.markit.campus.ui.components.ProfileEditorTab
import com.markit.campus.ui.components.SchoolAnnouncementCard
import com.markit.campus.ui.theme.*
import com.markit.campus.viewmodel.MarkItUiState
import com.markit.campus.viewmodel.MarkItViewModel
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TeacherPortalScreen(
    ui: MarkItUiState,
    vm: MarkItViewModel,
    selectedTab: Int = 0,
    onTabChange: (Int) -> Unit = {},
    showBottomBar: Boolean = true
) {
    val activeClass = ui.classes.find { it.id == ui.activeTeacherClassId }

    if (activeClass != null) {
        TeacherRollCallFlow(
            cls = activeClass,
            selectedDate = ui.selectedDate,
            isReviewStage = ui.teacherReviewStage,
            onMarkStudent = { stuId, status, remark, reason ->
                vm.markStudent(activeClass.id, stuId, status, remark = remark, leaveReason = reason)
            },
            onBatchStatus = { st -> vm.batchMark(activeClass.id, st) },
            onProceedReview = { vm.setTeacherReviewStage(true) },
            onBackToMark = { vm.setTeacherReviewStage(false) },
            onSubmit = { vm.submitClassAttendance(activeClass.id) },
            onExit = { vm.closeTeacherRollCall() }
        )
        return
    }

    val context = LocalContext.current
    val pendingLeaves = ui.leaveRequests.count { it.status == "Pending" }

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
                        icon = { Icon(Icons.Rounded.Schedule, contentDescription = "Roll Call") },
                        label = { Text("Roll Call", maxLines = 1) },
                        colors = navColors
                    )
                    NavigationBarItem(
                        selected = selectedTab == 1,
                        onClick = { onTabChange(1) },
                        icon = { Icon(Icons.Rounded.EventNote, contentDescription = "Leaves") },
                        label = { Text(if (pendingLeaves > 0) "Leaves ($pendingLeaves)" else "Leaves", maxLines = 1) },
                        colors = navColors
                    )
                    NavigationBarItem(
                        selected = selectedTab == 2,
                        onClick = { onTabChange(2) },
                        icon = { Icon(Icons.Rounded.MenuBook, contentDescription = "Subjects") },
                        label = { Text("Subjects", maxLines = 1) },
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
        Column(modifier = Modifier.fillMaxSize().padding(padding)) {
            if (selectedTab == 0) {
                DateSelectorBar(
                    selectedDate = ui.selectedDate,
                    availableDates = ui.availableDates,
                    onSelectDate = { vm.selectDate(it) }
                )
            }

            when (selectedTab) {
                0 -> {
                    val myClasses = ui.classes.filter {
                        it.teacherId.equals(ui.currentUser.id, ignoreCase = true)
                    }
                    val teacherAnnouncements = ui.announcements.filter { ann ->
                        val aud = ann.targetAudience.lowercase(Locale.US)
                        aud == "all" || aud == "teachers"
                    }
                    LazyColumn(
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        if (teacherAnnouncements.isNotEmpty()) {
                            item {
                                Text(
                                    "School Announcements (${teacherAnnouncements.size})",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                            items(teacherAnnouncements, key = { it.id }) { ann ->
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
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(
                                        "My Class Attendance (${myClasses.size})",
                                        style = MaterialTheme.typography.titleLarge,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        "Day-wise attendance only for classes where you are Class Teacher.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                OutlinedButton(onClick = { vm.exportAttendanceExcel(context) }) {
                                    Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("Excel")
                                }
                            }
                        }
                        if (myClasses.isEmpty()) {
                            item {
                                Card(shape = RoundedCornerShape(16.dp)) {
                                    Text(
                                        "You are not assigned as Class Teacher for any class yet. Ask Admin under Class Teachers.",
                                        modifier = Modifier.padding(16.dp)
                                    )
                                }
                            }
                        } else {
                            items(myClasses, key = { it.id }) { cls ->
                                Card(
                                    shape = RoundedCornerShape(18.dp),
                                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                    border = CardDefaults.outlinedCardBorder()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(16.dp),
                                        verticalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text("${cls.gradeLabel} · Daily Roll Call", fontWeight = FontWeight.Bold)
                                            AssistChip(
                                                onClick = {},
                                                label = {
                                                    Text(if (cls.status == "marked") "Submitted" else "Pending")
                                                }
                                            )
                                        }
                                        Text(
                                            "${cls.room} · ${cls.totalStudents} active students",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                        Button(
                                            onClick = { vm.openTeacherRollCall(cls.id) },
                                            modifier = Modifier.fillMaxWidth(),
                                            shape = RoundedCornerShape(12.dp)
                                        ) {
                                            Text(if (cls.status == "marked") "Edit Today's Attendance" else "Mark Attendance")
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                1 -> TeacherLeavesTab(ui, vm)

                2 -> LazyColumn(
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item {
                        Column {
                            Text("Subjects I Teach", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                            Text(
                                "All active students of the class are automatically enrolled. Subjects do not use separate attendance.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    if (ui.subjectClasses.isEmpty()) {
                        item {
                            Card(shape = RoundedCornerShape(14.dp)) {
                                Text(
                                    "No subjects assigned to you yet.",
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
                                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text("${sub.className} — ${sub.subjectName}", fontWeight = FontWeight.Bold)
                                        AssistChip(onClick = {}, label = { Text("${sub.enrolledCount} Students") })
                                    }
                                    Text(
                                        "${sub.schedule} · ${sub.room}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }
                }

                3 -> TeacherExamsAndDutiesTab(ui, vm)

                else -> LazyColumn(contentPadding = PaddingValues(0.dp)) {
                    item { ProfileEditorTab(ui, vm) }
                }
            }
        }
    }
}

@Composable
private fun TeacherLeavesTab(ui: MarkItUiState, vm: MarkItViewModel) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Column {
                Text("Student Leave Requests", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text(
                    "When you Accept a leave, the student is automatically marked Present for those dates.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        if (ui.leaveRequests.isEmpty()) {
            item {
                Card(shape = RoundedCornerShape(14.dp)) {
                    Text("No student leave requests right now.", modifier = Modifier.padding(16.dp))
                }
            }
        } else {
            items(ui.leaveRequests, key = { it.id }) { req ->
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
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("${req.studentName} (${req.studentId}) · ${req.gradeSection}", fontWeight = FontWeight.Bold)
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
                        Text("${req.type} Leave · ${req.fromDate} → ${req.toDate} (${req.days}d): ${req.reason}", style = MaterialTheme.typography.bodySmall)
                        if (req.annualUsedAfter != null && req.annualLimit != null) {
                            Text(
                                "Yearly Quota Used: ${req.annualUsedAfter} / ${req.annualLimit} days",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        if (req.status == "Pending") {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = { vm.updateLeaveStatus(req.id, "Approved") },
                                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldSuccess),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text("Accept")
                                }
                                OutlinedButton(
                                    onClick = { vm.updateLeaveStatus(req.id, "Rejected") },
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = CrimsonAlert),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text("Reject")
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TeacherRollCallFlow(
    cls: ClassSection,
    selectedDate: String,
    isReviewStage: Boolean,
    onMarkStudent: (String, AttendanceStatus, String?, String?) -> Unit,
    onBatchStatus: (AttendanceStatus) -> Unit,
    onProceedReview: () -> Unit,
    onBackToMark: () -> Unit,
    onSubmit: () -> Unit,
    onExit: () -> Unit
) {
    var leaveSheetStudent by remember { mutableStateOf<StudentRosterItem?>(null) }
    var search by remember { mutableStateOf("") }
    var noteInput by remember { mutableStateOf("") }

    val filteredStudents = cls.students.filter {
        search.isBlank() ||
            it.name.contains(search, ignoreCase = true) ||
            it.id.contains(search, ignoreCase = true)
    }

    val isPastLocked = selectedDate < todayDateKey()

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("${cls.gradeLabel} · Daily Roll Call", style = MaterialTheme.typography.titleMedium)
                        Text(
                            if (isPastLocked) "Date: $selectedDate (Locked)" else "Date: $selectedDate",
                            style = MaterialTheme.typography.labelSmall,
                            color = if (isPastLocked) AmberWarning else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                navigationIcon = {
                    IconButton(onClick = if (isReviewStage) onBackToMark else onExit) {
                        Icon(Icons.Rounded.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    if (!isReviewStage && !isPastLocked) {
                        TextButton(onClick = { onBatchStatus(AttendanceStatus.P) }) { Text("All P") }
                        TextButton(onClick = { onBatchStatus(AttendanceStatus.A) }) { Text("All A") }
                    }
                }
            )
        },
        bottomBar = {
            Surface(tonalElevation = 3.dp) {
                Box(modifier = Modifier.fillMaxWidth().padding(16.dp)) {
                    if (isPastLocked) {
                        OutlinedButton(
                            onClick = onExit,
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Icon(Icons.Rounded.Lock, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Previous-Day Attendance Locked")
                        }
                    } else if (!isReviewStage) {
                        Button(
                            onClick = onProceedReview,
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Text("Review & Submit Attendance")
                        }
                    } else {
                        Button(
                            onClick = onSubmit,
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Icon(Icons.Rounded.Send, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Submit & Notify Admin")
                        }
                    }
                }
            }
        }
    ) { padding ->
        if (!isReviewStage) {
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                item {
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it },
                        placeholder = { Text("Search student name or ID...") },
                        leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp)
                    )
                }
                if (isPastLocked) {
                    item {
                        Card(
                            shape = RoundedCornerShape(12.dp),
                            colors = CardDefaults.cardColors(containerColor = AmberSoft)
                        ) {
                            Text(
                                "Past date ($selectedDate) attendance is read-only locked for teachers.",
                                modifier = Modifier.padding(12.dp),
                                color = AmberWarning,
                                fontWeight = FontWeight.SemiBold,
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                    }
                }
                items(filteredStudents, key = { it.id }) { stu ->
                    val stuLocked = isPastLocked || stu.acceptedLeaveLocked == true
                    Card(
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = CardDefaults.outlinedCardBorder()
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("${stu.name} (${stu.id})", fontWeight = FontWeight.Bold)
                                    Text(
                                        "${stu.rollCode} · ${stu.guardianName}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    if (stu.acceptedLeaveLocked == true) {
                                        Text(
                                            "Accepted Leave Locked (${stu.leaveReason ?: "Approved Leave"})",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = EmeraldSuccess,
                                            fontWeight = FontWeight.Bold
                                        )
                                    } else if (stu.status == AttendanceStatus.L && !stu.leaveReason.isNullOrBlank()) {
                                        Text(
                                            "Leave: ${stu.leaveReason}${if (!stu.remark.isNullOrBlank()) " (${stu.remark})" else ""}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = AmberWarning
                                        )
                                    } else if (!stu.remark.isNullOrBlank()) {
                                        Text(
                                            stu.remark,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = EmeraldSuccess
                                        )
                                    }
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    AttendanceStatus.entries.forEach { st ->
                                        val selected = stu.status == st
                                        FilterChip(
                                            selected = selected,
                                            enabled = !stuLocked,
                                            onClick = {
                                                if (st == AttendanceStatus.L) {
                                                    noteInput = stu.remark ?: ""
                                                    leaveSheetStudent = stu
                                                } else {
                                                    onMarkStudent(stu.id, st, null, null)
                                                }
                                            },
                                            label = { Text(st.name, fontWeight = FontWeight.Bold) }
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else {
            val present = cls.students.count { it.status == AttendanceStatus.P }
            val absent = cls.students.count { it.status == AttendanceStatus.A }
            val leave = cls.students.count { it.status == AttendanceStatus.L }
            val flagged = cls.students.filter { it.status != AttendanceStatus.P }
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                item { Text("Summary Before Saving", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold) }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        StatSummaryBox("Present", "$present", EmeraldSuccess, Modifier.weight(1f))
                        StatSummaryBox("Absent", "$absent", CrimsonAlert, Modifier.weight(1f))
                        StatSummaryBox("Leave", "$leave", AmberWarning, Modifier.weight(1f))
                    }
                }
                if (flagged.isNotEmpty()) {
                    item { Text("Absent / Leave Students (${flagged.size})", style = MaterialTheme.typography.titleMedium) }
                    items(flagged, key = { it.id }) { stu ->
                        Card(
                            shape = RoundedCornerShape(12.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("${stu.name} (${stu.id})", fontWeight = FontWeight.SemiBold)
                                Text(
                                    if (stu.status == AttendanceStatus.A) "Absent"
                                    else "Leave: ${stu.leaveReason ?: "Excused"}",
                                    color = if (stu.status == AttendanceStatus.A) CrimsonAlert else AmberWarning,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    leaveSheetStudent?.let { stu ->
        ModalBottomSheet(onDismissRequest = { leaveSheetStudent = null }) {
            Column(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("Select Leave Reason — ${stu.name}", style = MaterialTheme.typography.titleMedium)
                OutlinedTextField(
                    value = noteInput,
                    onValueChange = { noteInput = it },
                    label = { Text("Optional Note") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                LEAVE_ISSUE_REASONS.forEach { reason ->
                    OutlinedButton(
                        onClick = {
                            onMarkStudent(stu.id, AttendanceStatus.L, noteInput.ifBlank { null }, reason)
                            leaveSheetStudent = null
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text(reason)
                    }
                }
                Spacer(Modifier.height(16.dp))
            }
        }
    }
}

@Composable
private fun StatSummaryBox(
    label: String,
    value: String,
    color: androidx.compose.ui.graphics.Color,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = CardDefaults.outlinedCardBorder()
    ) {
        Column(modifier = Modifier.padding(14.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(value, style = MaterialTheme.typography.headlineMedium, color = color, fontWeight = FontWeight.Bold)
            Text(label, style = MaterialTheme.typography.labelSmall)
        }
    }
}

@Composable
private fun TeacherExamsAndDutiesTab(ui: MarkItUiState, vm: MarkItViewModel) {
    var paperTitle by remember { mutableStateOf("") }
    var paperClass by remember { mutableStateOf(ui.subjectClasses.firstOrNull()?.className ?: "Class 8") }
    var paperSubject by remember { mutableStateOf(ui.subjectClasses.firstOrNull()?.subjectName ?: "Mathematics") }
    var paperDate by remember { mutableStateOf(todayDateKey()) }
    var paperMarks by remember { mutableStateOf("100") }
    var paperInstructions by remember { mutableStateOf("") }

    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Text("My Invigilation Duties (${ui.teacherDuties.size})", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        }
        if (ui.teacherDuties.isEmpty()) {
            item {
                Card(shape = RoundedCornerShape(14.dp)) {
                    Text("No exam invigilation duties assigned yet.", modifier = Modifier.padding(14.dp), style = MaterialTheme.typography.bodySmall)
                }
            }
        } else {
            items(ui.teacherDuties, key = { it.entryId }) { duty ->
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = CardDefaults.outlinedCardBorder()
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("${duty.examTitle} · ${duty.dateKey}", fontWeight = FontWeight.Bold)
                        Text("${duty.startTime} – ${duty.endTime} · Room: ${duty.roomName}", style = MaterialTheme.typography.bodySmall, color = NavyPrimary)
                        Text("${duty.className} — ${duty.subjectName}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = CardDefaults.outlinedCardBorder()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Add Exam Paper", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    OutlinedTextField(value = paperTitle, onValueChange = { paperTitle = it }, label = { Text("Paper Title") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = paperClass, onValueChange = { paperClass = it }, label = { Text("Class") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = paperSubject, onValueChange = { paperSubject = it }, label = { Text("Subject") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = paperDate, onValueChange = { paperDate = it }, label = { Text("Date") }, singleLine = true, modifier = Modifier.weight(1f))
                        OutlinedTextField(value = paperMarks, onValueChange = { paperMarks = it.filter { c -> c.isDigit() } }, label = { Text("Total Marks") }, singleLine = true, modifier = Modifier.weight(1f))
                    }
                    OutlinedTextField(value = paperInstructions, onValueChange = { paperInstructions = it }, label = { Text("Questions / Instructions") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                    Button(
                        enabled = paperTitle.trim().length >= 2 && paperClass.isNotBlank() && paperSubject.isNotBlank(),
                        onClick = {
                            vm.createExamPaper(
                                title = paperTitle.trim(),
                                className = paperClass.trim(),
                                subjectName = paperSubject.trim(),
                                examDate = paperDate.trim(),
                                totalMarks = paperMarks.toIntOrNull() ?: 100,
                                instructions = paperInstructions.trim().ifBlank { null },
                                onSuccess = {
                                    paperTitle = ""
                                    paperInstructions = ""
                                }
                            )
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Save Exam Paper") }
                }
            }
        }

        if (ui.examPapers.isNotEmpty()) {
            item { Text("Saved Exam Papers (${ui.examPapers.size})", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold) }
            items(ui.examPapers, key = { it.id }) { p ->
                Card(shape = RoundedCornerShape(14.dp), border = CardDefaults.outlinedCardBorder()) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("${p.title} · ${p.className} (${p.subjectName})", fontWeight = FontWeight.Bold)
                        Text("Date: ${p.examDate} · Total Marks: ${p.totalMarks}", style = MaterialTheme.typography.bodySmall)
                        if (!p.instructions.isNullOrBlank()) {
                            Text(p.instructions, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
        }
    }
}
