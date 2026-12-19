# MarkIt Campus LMS — Comprehensive Testing Case Study & Tester Guide (English Edition)

---

## 📄 Cover Page & Document Metadata
* **Application Title**: MarkIt Campus LMS & Multi-School Cloud Platform
* **Version**: 1.0.0 (Production Release)
* **Target Audience**: Institutional Administrators, Principals, Vice Principals, Academic Coordinators, Finance Officers, Teachers, and Students.
* **Scope**: Multi-role campus management, real-time roll call, biometric & voice attendance, smart exam schedulers, fee challans (Meezan, NBP, UBL, JazzCash, EasyPaisa, Raast), HxAI intelligent assistant, institutional document studio, and automated 24-hour escalation workflows.

---

## 📚 Table of Contents
1. Executive Summary & Platform Overview
2. System Introduction (English & Roman Urdu)
3. Test User Accounts & Real Credential Directory (`OT001`-`OT015`, `OS001`-`OS015`, Principal, Vice Principal, Coordinator, Finance)
4. Detailed Testing Scenarios (10 Comprehensive Scenarios with Alternating Teacher & Student Interactions)
   - Scenario 1: Principal Attendance Monitoring & Late Teacher Alerts
   - Scenario 2: Teacher Voice Diary & Bilingual Lesson Logging (`OT001`)
   - Scenario 3: Student Portal Timetable & Noticeboard Access (`OS001`)
   - Scenario 4: Smart Exam Scheduler & Mixed-Class Row Seating
   - Scenario 5: Voice & Typed Marks Entry with Student ID Autocomplete (`OT001`)
   - Scenario 6: Leave Request Submission & Principal Approval (`OS002`)
   - Scenario 7: Fee Challan Collection & Bank Receipt Verification (`F001`)
   - Scenario 8: Staff Delegation & Vice Principal Module Access (`VP001`)
   - Scenario 9: 24-Hour Request Escalation & Coordinator Audit (`C001`)
   - Scenario 10: Institutional Document Studio & QR Photo ID Cards

---

## 1. Executive Summary & Platform Overview
MarkIt Campus is a robust, multi-school cloud learning management system (LMS) built to digitize and streamline institutional workflows. It provides a secure Principal control desk, staff permission delegation (Vice Principal, Coordinators, Finance), real-time attendance tracking, voice-enabled lesson diaries, advanced exam seating schedulers, offline-ready PWA support, and native Android app integration with high-importance custom vibrations.

---

## 2. System Introduction
### English Introduction
MarkIt Campus LMS empowers schools, colleges, and academies to manage day-to-day administration seamlessly. From automated daily roll calls and voice-assisted teacher diaries to secure fee collection, exam result approvals, and AI-powered HxAI campus guidance, MarkIt ensures complete transparency between administration, teachers, students, and parents.

### Roman Urdu Introduction (تعارف)
MarkIt Campus LMS ek mukammal school management system hai jo school admins, principals, teachers, aur students ke liye behtareen platform faraham karta hai. Isme rozana ki hazri (attendance), voice ke zariye teacher ki lesson diaries, fee challans (Meezan, UBL, JazzCash, EasyPaisa), exam datesheets, aur automated 24-hour request escalations shamil hain taake school ka har kaam baghair kisi rukawat ke chal sake.

---

## 3. Test User Accounts & Real Credential Directory
All IDs below match the preconfigured MarkIt Campus database schema:

| Role | User ID / Username | Default Password | Description & Permissions |
| :--- | :--- | :--- | :--- |
| **Principal (Admin)** | `admin` | `admin` | Full school administration, master settings, staff delegation, approval authority. |
| **Vice Principal** | `VP001` | `academy123` | Delegated supervisory access, substitution management, custom form builder. |
| **Finance Officer** | `F001` | `academy123` | Fee challans, daily collection logs, bank payment approvals. |
| **Coordinator** | `C001` | `academy123` | Student/teacher records, request inbox, 24-hour escalation tracker. |
| **Teacher 1** | `OT001` | `academy123` | Mathematics & Science teacher, voice diaries, quick marks entry. |
| **Teacher 2** | `OT002` | `academy123` | English & Arts teacher, exam paper builder, invigilation. |
| **Teacher 3 to 15** | `OT003` - `OT015` | `academy123` | Campus faculty members for various subjects and grade sections. |
| **Student 1** | `OS001` | `academy123` | Grade 9 student (Active enrollment, timetable, fee status). |
| **Student 2** | `OS002` | `academy123` | Grade 9 student (Leave requests, noticeboard, ID card). |
| **Student 3 to 15** | `OS003` - `OS015` | `academy123` | Enrolled students across Grades 9 and 10. |

---

## 4. Detailed Testing Scenarios (1 to 10)

### Scenario 1: Principal Attendance Monitoring & Late Teacher Alerts
* **Actor**: Principal (`admin` / `admin`)
* **Tasks**:
  1. Log in as Principal and open the **Attendance** tab in the Principal dashboard.
  2. Review today's teacher and student attendance summaries (Present, Late, Absent, Leave).
  3. Click **"Send Alert"** on Teacher `OT001` and select **"Late Arrival / Duty Reminder"**.
  4. Verify that the teacher's mobile device triggers an instant high-priority push notification with a distinctive long vibration pattern (`[600, 200, 600, 200, 800, 200, 600]`).

### Scenario 2: Teacher Voice Diary & Bilingual Lesson Logging
* **Actor**: Teacher (`OT001`)
* **Tasks**:
  1. Log in as `OT001` and navigate to **Teacher Courses & Voice Diary**.
  2. Tap the voice dictation microphone or type lesson notes in Roman Urdu (e.g., *"Aaj humne algebraic expressions aur quadratic equations padhay hain"*).
  3. Verify automatic formatting into structured bullet points for student viewing.
  4. Upload a class activity image and save the daily log.

### Scenario 3: Student Portal Timetable & Noticeboard Access
* **Actor**: Student (`OS001`)
* **Tasks**:
  1. Log in as `OS001` (`academy123`).
  2. View the daily bell schedule, active homework assignments, and upcoming exam datesheet.
  3. Open the **Noticeboard / Alerts** tab to review official principal circulars.
  4. Click on any announcement notification to deep-link directly to the corresponding module.

### Scenario 4: Smart Exam Scheduler & Mixed-Class Row Seating
* **Actor**: Principal (`admin`)
* **Tasks**:
  1. Go to **Exams & Results -> DateSheet Scheduler**.
  2. Create a new exam session (e.g., "Mid-Term Examinations") specifying exam rooms and hall capacities.
  3. Generate mixed-class row seating (e.g., alternating Grade 9 and Grade 10 students per row to prevent cheating).
  4. Assign confidential invigilator duties to teachers `OT001` through `OT005` and publish the schedule.

### Scenario 5: Voice & Typed Marks Entry with Student ID Autocomplete
* **Actor**: Teacher (`OT001`)
* **Tasks**:
  1. Open **Exams -> Quick Marks Entry**.
  2. Type student ID search prefixes (e.g., `OS001` or student name) in the input box to trigger live autocomplete suggestions.
  3. Enter student marks using flexible formatting (supports spaces, dashes, colons, or Urdu numerals).
  4. Tap **"Send to Admin"** to route the marks sheet for Principal review and publication.

### Scenario 6: Leave Request Submission & Principal Approval
* **Actor**: Student (`OS002`) & Principal (`admin`)
* **Tasks**:
  1. Log in as Student `OS002`, navigate to **Leave Requests**, and submit a sick leave application with start/end dates and reason.
  2. Log in as Principal (`admin`), open **Leaves & Approvals**, and review the pending request.
  3. Approve the leave and verify that the student's attendance status updates automatically to **Leave (L)** in the daily register.

### Scenario 7: Fee Challan Collection & Bank Receipt Verification
* **Actor**: Finance Officer (`F001`)
* **Tasks**:
  1. Log in as `F001` (`academy123`).
  2. Navigate to **Daily Fee & Challans** to issue monthly fee vouchers (supporting Meezan, NBP, UBL, JazzCash, EasyPaisa, Raast).
  3. Record a cash/bank payment for Student `OS001` and verify instant QR receipt generation.
  4. Check fee lock status and confirm portal clearance.

### Scenario 8: Staff Delegation & Vice Principal Module Access
* **Actor**: Principal (`admin`) & Vice Principal (`VP001`)
* **Tasks**:
  1. Log in as Principal, open the **Staff & Accounts** management section, and create/configure Vice Principal account `VP001`.
  2. Assign specific module grants (Attendance, Timetable, Announcements) to `VP001`.
  3. Log in as `VP001` (`academy123`) and verify that only the delegated supervisory modules are accessible.

### Scenario 9: 24-Hour Request Escalation & Coordinator Audit
* **Actor**: Coordinator (`C001`) & Principal (`admin`)
* **Tasks**:
  1. Log in as Coordinator `C001` to review student support queries and fee payment proofs.
  2. Observe pending tickets and verify that any request unaddressed past **24 hours** automatically flags as **Escalated (>24h)**.
  3. Switch to Principal (`admin`) to review the automated escalation alert and take decisive action.

### Scenario 10: Institutional Document Studio & QR Photo ID Cards
* **Actor**: Principal (`admin`)
* **Tasks**:
  1. Navigate to **Institutional Document Studio**.
  2. Generate printable Student Photo ID Cards with embedded QR verification codes for Class 9 (`OS001` - `OS010`).
  3. Issue official Bonafide Certificates and terminal Result Transcripts.
  4. Export documents directly to A4 PDF format for printing.
