# MASTER PROMPT FOR ANDROID APK (1-TO-1 NATIVE KOTLIN CLONE OF MARKIT / SCHOOL MARKAZ)

> **Copy everything inside the prompt block below and paste it directly into a new Android (Kotlin / Jetpack Compose) project in Google AI Studio to generate the complete `.apk` connected to your live School Markaz / MarkIt backend.**

---

```text
You are an expert Senior Android Engineer specializing in Kotlin, Jetpack Compose, Material 3, OkHttp, Coroutines/StateFlow, Room/DataStore, WorkManager, and production Android APK architecture.

Build a complete, 1-to-1 native Android APK clone of our live web platform **"MarkIt — School Markaz"** (`com.markit.campus`, minSdk 26, targetSdk 35, compileSdk 35).

======================================================================
1. CRITICAL BACKEND, FIREBASE & LINKING SETUP (READ CAREFULLY)
======================================================================
- DO NOT create a new backend, DO NOT scaffold a Node/Express server, DO NOT create a new database, and DO NOT create/provision a new Firebase project.
- You are building the standalone native Android APK companion app that LINKS 100% DIRECTLY to our existing already-live Website & Backend ("MarkIt — School Markaz"). Both the Website and this Android APK MUST share the exact same users, schools, attendance, fees, exams, courses, notifications, and Super Admin controls in real time.

### A. Live Production Backend & WebSocket Linking Keys
- **Production REST API Base URL**: `https://attandance.65912.workers.dev`
- **Production WebSocket URL**: `wss://attandance.65912.workers.dev/ws`
- **Linked Live Web Portal**: `https://attandance.65912.workers.dev`
- **Optional Local Emulator Dev Fallback**: `http://10.0.2.2:3000` / `ws://10.0.2.2:3000/ws`
- **In-App Server URL Override**: Include a subtle "Server Settings" gear icon on the Login screen saving a custom base URL in Android `DataStore` (defaulting to `https://attandance.65912.workers.dev`).

### B. OkHttp & WebSocket Linking Rules (Zero CORS / Zero Auth Errors)
- Use `OkHttpClient` with: `connectTimeout = 20s`, `readTimeout = 30s`, `writeTimeout = 30s`, `pingInterval = 25s`.
- Required HTTP headers on authenticated calls:
  - `Authorization: Bearer <saved_token>`
  - `Content-Type: application/json; charset=utf-8`
- **DO NOT add a custom `Origin` header** on native OkHttp REST or WebSocket requests (the Cloudflare Worker accepts native Android requests without an `Origin` header and enforces strict origin allowlisting if an unknown `Origin` is sent).
- Add `res/xml/network_security_config.xml` enforcing HTTPS (`cleartextTrafficPermitted="false"`) for `attandance.65912.workers.dev` and allowing cleartext ONLY for `10.0.2.2` / `localhost` during local testing.
- Implement WebSocket auto-reconnect with exponential backoff (`2s -> 5s -> 10s -> 30s`), passing `?token=<bearer_token>&dateKey=<YYYY-MM-DD>`. Whenever any mutation is performed from the Website OR from this APK, the backend pushes `workspace:sync` and `pushAlert` frames so both platforms update instantaneously.

### C. Existing Firebase Configuration (Reuse Exact Keys — Do NOT Provision New Firebase)
If integrating Firebase SDK (FCM / Firestore snapshot mirror), reuse ONLY these exact keys from our linked web project (never overwrite or re-create a project or `firestore.rules`):
- `projectId`: `"gen-lang-client-0260195252"`
- `firestoreDatabaseId`: `"ai-studio-fe740588-d941-4f8a-8dcf-9b685892b1c9"`
- `appId`: `"1:1073182585806:web:322279ba9491e74677b19f"`
- `apiKey`: `"AIzaSyDRyVKNyKmz1mNOQrGp0MUrqN3n7bzs5MI"`
- `authDomain`: `"gen-lang-client-0260195252.firebaseapp.com"`
- `storageBucket`: `"gen-lang-client-0260195252.firebasestorage.app"`
- `messagingSenderId`: `"1073182585806"`
- `oAuthClientId`: `"1073182585806-tamsg3ghtcriiniagajcin7t0l4ng0qv.apps.googleusercontent.com"`
- Note: All core auth, attendance, fees, exams, courses, HxAI, and notification polling work 100% directly through our Cloudflare Worker REST + WebSocket APIs above without needing a `google-services.json` build failure if Android Firebase isn't configured yet—only attach Firebase SDK safely (optional/guarded) or rely directly on Worker REST + WSS + `WorkManager` so the `.apk` compiles cleanly on the first build!

======================================================================
2. BRAND IDENTITY, LOGO & EXACT COLOR SCHEME (PIXEL-FAITHFUL)
======================================================================
- App Name: `MarkIt` (Brand Showcase Name: `School Markaz`, Subtitle: `Smart Campus Management`)
- Application ID: `com.markit.campus`
- Logo Design Specification (EXACT SAME App Launcher Icon + In-App Logo — DO NOT invent a different logo):
  - Reuse the exact official MarkIt logo asset (`markit-logo.jpg` downloadable directly from `https://attandance.65912.workers.dev/assets/markit-logo.jpg` or bundled in `res/drawable/markit_logo.jpg` / `mipmap`): white background (`#FFFFFF`) with navy graduation cap & gold tassel, three student figures rising over an open navy/blue/gold book, sweeping gold bottom arc, and a navy attendance clipboard with 3 emerald green checkmarks + gold clock badge.
  - Display this exact `markit_logo` inside a rounded square container (`border: 1.5.dp #FBBF24/50%` on `#091D4A` dark navy padding where used in headers/cards), and allow a school's custom `schoolLogo` (base64 data URI or URL from API) inside topbars, profile headers, lock screens, and fee invoices, falling back to `markit_logo` when unset.

### Typography
- Headings / Display / Titles: `Plus Jakarta Sans` (Bold / ExtraBold, tight letter-spacing)
- Body / UI Controls: `DM Sans` (Regular / Medium / SemiBold)
- Numeric Badges, Student IDs, Challan Numbers, Roll Ranges, Percentages, Dates: `JetBrains Mono` with `fontFeatureSettings = "tnum"` (tabular numbers)

### Exact Hex Color Tokens (Light Mode & Dark Mode)
Support instant in-app Light / Dark theme toggle persisted in DataStore:

**Brand & Executive Sidebar (`sidebar-navy-gold`)**
- `NavyPrimary`: `#0A2463` (Primary CTA buttons, active states, headings accent)
- `NavyDeep`: `#071947` (Splash gradient top, dark cards, gold-button dark ink `#071947`)
- `NavyHover`: `#13368A` (Pressed/elevated navy surface)
- `SidebarGradientTop`: `#091D4A`
- `SidebarGradientBottom`: `#061333`
- `SidebarHairlineBorder`: `#14FFFFFF` (8% white border)
- `GoldAccent`: `#EAB308` (Primary gold CTA, active highlights, progress bar)
- `GoldBright`: `#FBBF24` (Dark-mode primary gold accent & badges)
- `GoldWarm`: `#F59E0B` (Badges, warning accents, gold gradients)
- `GoldSoft`: `#FEF3C7` (Soft amber pill/card surface in light mode)

**Light Mode Tokens**
- `LightCanvas`: `#FFFFFF` / `#F8FAFC` (`surface-subtle`)
- `LightLandingBg`: `#F8FAFC`
- `LightCard`: `#FFFFFF` with `1.dp` border `#E2E8F0` (`border-hairline`) and subtle shadow
- `LightTopbar`: `#F0FFFFFF` (94% white frosted header) with `1.dp` bottom hairline `#E2E8F0`
- `LightInk`: `#0F172A`
- `LightInkMuted`: `#64748B`
- `LightInputBg`: `#FFFFFF`, `LightInputPlaceholder`: `#94A3B8`

**Dark Mode Tokens**
- `DarkCanvas`: `#070D1B` (Main dark scaffold background)
- `DarkCard`: `#0F172A` (Card surface with `1.dp` border `#1E293B`)
- `DarkSurfaceSubtle`: `#162238` (Elevated inner containers, nested panels)
- `DarkTopbar`: `#F00B1428` (94% `#0B1428` frosted header) with `1.dp` bottom hairline `#1E293B`
- `DarkNavyPrimary`: `#1D4ED8` / `DarkNavyHover`: `#2563EB`
- `DarkInk`: `#F8FAFC`
- `DarkInkMuted`: `#94A3B8`
- `DarkInputBg`: `#0F172A`, `DarkInputPlaceholder`: `#94A3B8`

**Semantic Attendance & Module Status Colors**
- `Present / Approved / Paid / Verified (Emerald)`: Text `#059669` (Dark `#34D399`), Soft BG `#D1FAE5` (Dark `#064E3B`/40%)
- `Absent / Overdue / Locked / Danger (Crimson)`: Text `#DC2626` (Dark `#F87171`), Soft BG `#FEE2E2` (Dark `#7F1D1D`/40%)
- `Leave / Pending / Late (Amber)`: Text `#D97706` (Dark `#FBBF24`), Soft BG `#FEF3C7` (Dark `#78350F`/40%)
- `Info / Exam / Courses (Royal/Indigo)`: `#2563EB` / `#4F46E5`
- `WhatsApp Support CTA`: Emerald `#10B981` background with `#071947` text
- Card radius: `15.dp` (`0.95rem`), Buttons/Inputs radius: `12.dp`, Modals radius: `24.dp` (`3xl`).

======================================================================
3. EXACT ENTRY SCREEN FLOW (SAME ORDER AS WEBSITE)
======================================================================
Follow the EXACT screen navigation order shown on the website, styled cleanly for mobile screens:

### Screen 1: Animated Splash & Onboarding Carousel (`SplashScreen`)
1. Opens on first launch (and optionally replayable) with Midnight Navy (`#091D4A` -> `#061333`) + Gold accents (`#EAB308`).
2. Shows scaled-in MarkIt Crest logo (`0.86x -> 1.0x`), pulsing gold ring, and an animated 1.8s Gold progress bar.
3. Below/integrated: 4-slide interactive onboarding carousel (`HorizontalPager`) matching the web slides:
   - Slide 1 (`Welcome to MarkIt`): **Smart School Attendance** — Live Day-Wise Roll Call, Class Incharges & Roster, Yearly Analytics & Attendance Wheel.
   - Slide 2 (`Attendance & Leaves`): **Automated Leave Approval** — Annual Student Quota Limits, Auto-Leave (`L`) on Approval, Instant Absence Alerts.
   - Slide 3 (`Multi-School Isolation`): **Dedicated Campus Portals** — Zero Data Cross-Talk, Time Plans & Whole-School Lock, User Capacity Control.
   - Slide 4 (`Roadmap & Future`): **Milestone Modules Coming Soon** — Courses & Syllabus Tracker, Fee Vouchers & Challans, Exams, Reports & Timetables.
4. Actions: `"Next"` / `"Skip to Portal"` -> navigates to **Screen 2: School Markaz Landing** (or straight to **Main Dashboard** if a valid Bearer session token is already saved in DataStore).

### Screen 2: School Markaz Landing & Onboarding Showcase (`LandingScreen`)
- Sticky frosted topbar: MarkIt Logo + `"School Markaz"`, Light/Dark Theme toggle button, `"Login"` outline button, `"Create Demo Account"` Navy/Gold CTA button.
- Hero section: `"Trusted by 500+ Schools Across Pakistan"`, gradient headline `"Transform Your School with Smart School Management"`, primary `"Portal Login (Principal / Teacher / Student)"` button + `"Create Demo Account"` button + Policy box explaining Principals issue Staff & Student IDs.
- Interactive Sections:
  - Features & Complete End-to-End School Modules showcase (Attendance, Exams & Handwritten OCR, Voice Diary Courses, Bank Fee Challans, Timetables, HxAI Assistant).
  - **Live Subscription Quote Calculator** + Monthly vs Yearly Plan cards (`Get School Portal` / `Buy Now` opens **Subscription Checkout Screen**).
  - Direct **Admin WhatsApp & Email Contact** section (pulls live `publicPricing.rechargePhone`, `contactEmail`, `saasConfig`, and formula from `GET /api/auth/status`).
- **Interactive Demo Modal & Full Demo Sandbox (`DemoMode`)**:
  - Clicking `"Create Demo Account"` opens a modal collecting Email + optional School Name -> `POST /api/public/demo-access` -> unlocks instant 4-role local Demo Sandbox (switch seamlessly between Admin, Teacher, Student without touching live production DB).
- **Subscription Checkout Screen (`SubscribeScreen`)**:
  - Toggle `Monthly` vs `Yearly`, School Name, Principal Name, Email, Phone, Location, `Student Count` + `Teacher Count` -> computes `totalUsers = students + teachers` using the exact SaaS tier formula (`<5000`, `5000–5500`, `5501–10000`, `>10000` + `incrementPerExtra5k`), plus optional **HxAI Smart Add-On** (`+Rs. 1,000/mo` or `+Rs. 10,000/yr`).
  - Displays Platform Bank / EasyPaisa / JazzCash / Raast details, payment method selector (`bank_raast`, `easypaisa`, `jazzcash`, `card`), Pakistani Bank catalog dropdown, Transaction ID input, **Receipt Screenshot Image Picker** (compressed under 180 KB base64 -> `POST /api/public/customer-requests/receipt`), Email Lookup (`GET /api/public/customer-requests/lookup?email=...`), and Submit (`POST /api/public/customer-requests`).

### Screen 3: Login, Multi-School, OTP, Lock & Recovery (`LoginScreen`)
- Clean frosted topbar (`Home` back button + `Light/Dark` toggle + optional `Server Settings` gear button).
- Gradient card with `4.dp` Navy-to-Gold top bar (`#0A2463` -> `#13368A` -> `#EAB308`), MarkIt logo badge, title `"Sign in to School Markaz"`.
- Form fields: `User ID or Email`, `Password` (with show/hide eye icon), `"Remember device alerts"`, `"Sign In"` button, `"Forgot Password?"` link.
- Handles ALL special backend auth states natively:
  1. **HTTP 409 (`requiresSchoolSelection: true`)**: Renders interactive School Campus Picker radio list (`matchingSchools`) so user selects their campus and re-submits `schoolId`.
  2. **HTTP 202 (`requiresOtp: true`)**: Transitions card into **Verify Admin Email & Set Password** screen (shows `maskedEmail`, 6-digit OTP input, New Password + Confirm Password, `"Resend OTP"` button calling `POST /api/auth/resend-admin-otp`, and `"Verify & Enter Portal"` calling `POST /api/auth/verify-admin-otp`).
  3. **HTTP 403 (`schoolLocked: true`)**: Renders **School Portal Locked Notice Card** (with school name, expiry/lock message, Recharge WhatsApp deep link using `rechargePhone`, and for Admins: `"Export Complete School Backup (.json)"` button calling `POST /api/school/export-backup` and saving/sharing JSON file).
  4. **HTTP 403 (`feeLocked: true`)**: Renders **Student Fee Lock Screen** (School logo, Student ID, Total Pending Balance `Rs.`, list of unpaid/overdue Challans with printable **Family Fee Invoice**, School Payment Bank Accounts list, and an unauthenticated **Submit TRX / Receipt Reference** form calling `POST /api/student/fees/:id/submit-proof`).
  5. **Forgot Password Modal**: Enter User ID / Email -> `POST /api/auth/forgot-password` + `"Check Status"` button calling `GET /api/auth/forgot-status?userId=...`.
  6. **First-Login Setup Gate (`currentUser.mustSetupProfile == true`)**: Modal/screen forcing new Student/Teacher on first sign-in to set Nickname / Full Name and custom Password (`POST /api/student/complete-first-login`).

======================================================================
4. REAL-TIME SYNC & POST-LOGOUT NOTIFICATIONS (MANDATORY)
======================================================================
1. **Persistent Device ID**: Generate once and store `deviceId` (e.g., `"android-<UUID>"`) in DataStore.
2. **Real-Time WebSocket**: Connect to `wss://attandance.65912.workers.dev/ws?token=<token>&dateKey=<YYYY-MM-DD>`.
   - Handle frames: `workspace:sync` (refresh UI immediately), `fee:locked` (force fee lock screen), `school:locked` (force school lock screen), `account:reset` (sign out with reason), and `pushAlert` (immediately show high-priority Android Notification + sound chime if role/user matches).
   - Send `{ type: "set-date", dateKey: "YYYY-MM-DD" }` when user changes the active date.
3. **CRITICAL POST-LOGOUT NOTIFICATION RULE (MUST IMPLEMENT EXACTLY)**:
   - When a Student, Teacher, or Admin signs in on this phone, call `POST /api/device/register` with `{ deviceId }`, save `active_notification_user_id = user.id` locally in DataStore, and (if FCM token available) register push token.
   - **WHEN THE USER CLICKS SIGN OUT (`POST /api/auth/logout`)**:
     - Clear ONLY the Bearer `authToken` and return to `LoginScreen`.
     - **DO NOT** delete `active_notification_user_id`!
     - **DO NOT** call `/api/device/unregister`!
     - **DO NOT** unsubscribe/stop notifications!
   - **EVEN WHILE LOGGED OUT (on the Login or Landing screen, or when app is in background/closed)**:
     - Keep polling `GET /api/device/notifications?deviceId=<deviceId>&userId=<active_notification_user_id>` every 20s while app is open AND every 15 minutes via **Android `WorkManager` (`PeriodicWorkRequest`)** + notification channels!
     - Deduplicate using `shown_notification_ids` stored in DataStore so already-shown alerts don't repeat, while any NEW school notice, absent alert, fee voucher, or exam alert for that previously logged-in user pops up immediately on the phone!
   - **WHEN A DIFFERENT USER LOGS IN (OR SUPER ADMIN LOGS IN)**:
     - If `newUser.role == "superadmin"`, clear `active_notification_user_id` + cancel old notifications; `POST /api/auth/login` & `POST /api/device/register` clear the backend device binding so the previous school user's notifications STOP immediately.
     - If a different school user logs in (`newUser.id != active_notification_user_id`), clear `shown_notification_ids`, dismiss old user's status-bar notifications, overwrite `active_notification_user_id = newUser.id`, and register the new user.
4. **Notification Drawer Inside App**:
   - Bell icon in topbar with red/amber unread badge count.
   - Opens sheet/drawer showing `"Notifications (X unread)"`, `"Mark All Read"` (`POST /api/notifications/read`), per-item `"Mark Read"` (`POST /api/notifications/:id/read`), `"Enable Push Alerts"` (requests `POST_NOTIFICATIONS` on Android 13+), `"Test Push"` (`POST /api/push/test` + local notification fallback), and caption explaining post-logout device persistence.

======================================================================
5. MOBILE NAVIGATION SHELL & COMPLETE ROLE MODULES
======================================================================
Adapt the web portal's layout into crisp mobile-native Material 3 UI (`Scaffold` with frosted `TopAppBar`, `NavigationBar` bottom bar for top 4–5 tabs, and `ModalNavigationDrawer` styled with `.sidebar-navy-gold` `#091D4A -> #061333` for ALL tabs, date picker, year selector, theme toggle, offline sync pill, and Sign Out). Ensure ALL modules work identically on mobile:

### ROLE A: ADMIN / PRINCIPAL (8 Tabs)
1. **Dashboard (`overview`)**:
   - Live School Attendance Wheel / Donut chart (Present / Absent / Leave %), KPI cards (Total Students, Present Today, Absent, On Leave, Pending Classes, Teachers Present).
   - 7-day Daily Trend bar/line chart.
   - Pending Classes list with 1-tap **"Nudge Teacher"** (`POST /api/admin/nudge/:classId`).
   - **Quick School Broadcast** card (`POST /api/admin/broadcast`) + **Announcements Manager** (title, message, compressed image attachment picker, audience `all | teachers | students`, show-as-popup toggle -> `POST /api/admin/announcements`, `DELETE /api/admin/announcements/:id`).
   - **Consecutive Absence Watchlist** with **"Notify Guardian"** button (`POST /api/admin/watchlist/:id/notify`).
   - **Today's Teacher Attendance Panel**: Mark Present/Absent/Late per teacher (`POST /api/admin/teacher-attendance`) and send Late Alert (`POST /api/admin/teacher-late-alert`).
   - **School Logo Uploader** (`POST /api/admin/school-logo`).
2. **Daily Attendance (`registry`)**:
   - Class-by-class attendance cards for `selectedDate` + Search classes/students, Inspect any class student list, Annual Analytics sub-view (`GET /api/admin/analytics/year?year=...` showing Overall Rate, Monthly Catalog, Class Year Summary, and per-student annual breakdown + CSV/Excel Export via Android Share Sheet).
   - **Audit Log** timeline (leave/edit/roster/promotion) with Acknowledge action (`POST /api/admin/audit/:id/acknowledge`).
3. **Exams & Results (`exams`)**:
   - Rooms Manager (`POST /api/exams/rooms`, `DELETE /api/exams/rooms/:id`).
   - Auto Datesheet & Seating Generator (`POST /api/exams/schedule/generate` with mode `auto_with_seating | datesheet_only | manual`) + Manual Cycle CRUD (`POST /api/exams/cycles`, `DELETE /api/exams/cycles/:id`).
   - Legacy/Quick Exam Alerts (`POST /api/admin/exams`, `POST /api/admin/exams/:id/notify`, `DELETE /api/admin/exams/:id`).
   - Exam Papers Viewer & **Submitted Marks Approval Queue** (Approve or Reject with reason -> `POST /api/exams/results/:id/approve`).
4. **Courses & Subjects (`courses`)**:
   - Subjects CRUD (`POST /api/admin/subjects`, `DELETE /api/admin/subjects/:id`).
   - Browse all teacher-uploaded course outlines, notes, voice-diary bullets, assignments, and PDFs (`POST /api/courses`, `GET /api/courses/:id/file`, `DELETE /api/courses/:id`) + Grade student assignment submissions (`POST /api/courses/:id/grade`).
5. **Fees & Challans (`fees`)**:
   - School Bank / EasyPaisa / JazzCash Accounts manager (`POST /api/admin/banks`, `DELETE /api/admin/banks/:id`).
   - **Launch Monthly/Term Fee Challans** (`POST /api/admin/fees/launch` with Tuition/Exam/Other/Fixed Late Fine/Daily Fine Rate/Grace Days/Auto-Lock toggle, for single student, whole class, or entire school).
   - Search & filter Challans, Edit Fee / Fine (`PATCH /api/admin/fees/:id`), Apply Scholarship % (`scholarshipPercent`, `scholarshipReason`), **Class Fee Auto-Lock/Unlock** (`POST /api/admin/fees/class-lock`), **Verify/Reject Student TRX Payment Proofs** (`POST /api/admin/fees/:id/verify-proof`), **Lock/Unlock Individual Student** (`POST /api/admin/students/:id/fee-lock`), and **Printable / Shareable A4 Family Fee Invoice PDF**!
6. **Teachers & Timetable (`incharges`)**:
   - Class Sections Config (`A`, `B`, `C`, capacity -> `POST /api/admin/sections`), Assign Student Section (`POST /api/admin/students/assign-section`).
   - Class Incharges assignment & Swap (`POST /api/admin/incharge`, `POST /api/admin/incharge/swap`), Free Pool Teachers toggle (`POST /api/admin/teachers/free-pool`), **1-Click Auto-Assign Faculty** (`POST /api/admin/auto-assign-faculty`), Teacher Roster Allocations (`POST /api/admin/allocations`).
   - Period-by-period Timetable Builder (`POST /api/admin/timetable`, `DELETE /api/admin/timetable/:id`).
7. **Users & Passwords (`directory`)**:
   - Directory of Students & Teachers with search & class filter, Add Single User (`POST /api/admin/users`), **Bulk CSV/Paste Import** (`POST /api/admin/users/bulk`), View/Reset Individual Password (`POST /api/admin/users/:id/reset-password`), **Bulk Password Generator / Bulk Activate** (`POST /api/admin/passwords/bulk`, `POST /api/admin/bulk-activate`), **Class Promotion Wizard** (`POST /api/admin/promote-class`), **Forgot-Password Queue Resolver** (`POST /api/admin/password-resets/:id/resolve`), Reset Student/Teacher Account (`POST /api/admin/users/:id/reset-account`), Purge Class (`POST /api/admin/classes/purge`), Toggle Active (`POST /api/admin/users/:id/toggle-active`), Delete User (`DELETE /api/admin/users/:id`).
8. **Leaves & Settings (`reports`)**:
   - Pending/Reviewed Student & Teacher Leave Requests (Approve/Reject with rejection reason -> `PATCH /api/admin/leaves/:id`), Configure Student & Teacher Annual Leave Quota (`POST /api/admin/leave-policy`, `POST /api/admin/teacher-leave-policy`).
   - School JSON Backup Export (`GET /api/admin/db-backup`) & Restore (`POST /api/admin/db-restore`), Custom School Firebase Config & Sync (`POST /api/admin/cloud-db-config`, `POST /api/admin/cloud-db-synced`), **Factory Reset Portal** (`POST /api/admin/factory-reset`).
   - **HxAI Assistant (`hxai`)** (shown when `workspace.hxaiAccess.enabled` is true): Conversational school assistant (`GET /api/hxai/status`, `POST /api/hxai/chat`, `POST /api/hxai/confirm` for pending AI actions with confirmation card).

### ROLE B: TEACHER (8 Tabs)
1. **Daily Attendance (`today`)**:
   - Mark Teacher Self Check-In (`POST /api/teacher/self-attendance`), select assigned class, 1-tap `P / A / L` per student (`POST /api/teacher/attendance/student`) or **Mark All Present / Batch** (`POST /api/teacher/attendance/batch`), Review & **Submit Class Attendance** (`POST /api/teacher/attendance/submit`), plus **Offline Queue support** (stores mutations offline and syncs automatically when network returns!).
2. **Courses & Voice Diary (`courses`)**:
   - Upload Text Diary / PDF Attachment (up to 250 KB) / Assignments (`POST /api/courses`), **Android Speech-to-Text (`RecognizerIntent`) Voice Diary -> Clean Bullets** (`POST /api/teacher/voice-bullets`), view & grade Student Submissions (`POST /api/courses/:id/grade`).
3. **Exams, Duty & OCR (`exams`)**:
   - View **Invigilation Room Duties** (`teacherDuties`), View Exam Schedules & Class Seating, Create/Upload Exam Papers (`POST /api/exams/papers`), **Scan Handwritten Marks Sheet with Camera/Gallery -> HxAI OCR** (`POST /api/exams/ocr-marks`), edit parsed marks, and Submit Results for Principal Approval (`POST /api/exams/results/submit`).
4. **Leave Requests (`leaves`)**:
   - Review assigned class students' leaves (`PATCH /api/admin/leaves/:id`), Apply for **Teacher's Own Leave** (`POST /api/teacher/leaves` with optional Substitute Cover Teacher selection from free pool), Start/End **Substitution Class Coverage** (`POST /api/teacher/substitutions`, `POST /api/teacher/substitutions/:id/end`).
5. **HxAI Tools (`hxai`)** (when enabled): Analyze class/student or uploaded text (`POST /api/hxai/teacher/analyze`), Generate Topic Quiz (`POST /api/hxai/teacher/quiz`), Export log (`POST /api/hxai/teacher/export-log`).
6. **Timetable & Subjects (`subjects`)**: Daily timetable periods, break slots, and assigned subject classes.
7. **Notifications (`alerts`)** & **Upcoming Features (`modules`)** & **My Profile (`profile`)** (update name/nickname/bio/subject/custom fields via `POST /api/auth/update-profile`, change password via `POST /api/auth/change-password`).

### ROLE C: STUDENT (9 Tabs)
1. **My Attendance (`today`)**: Attendance wheel, today's status badge, monthly attendance catalog, recent 30-day calendar log, and active school popup announcements (`POST /api/announcements/:id/ack`).
2. **My Class Courses (`courses`)**: View teacher outlines, voice diaries, download/open PDF materials (`GET /api/courses/:id/file`), and submit homework/assignment files up to 150 KB (`POST /api/courses/:id/submissions`) + view grades & feedback.
3. **Exams & Results (`exams`)**: Upcoming **Exam Seat Plan & Room Number** (`studentExamSeats`), Datesheet, Exam Papers, and **Approved Results Summary** (`studentExamResults`: Overall %, Grade, Course-wise stats, Exam-to-Exam Progress Delta, Printable PDF Marksheet).
4. **Fees & Invoices (`fees`)**: View Challans (Unpaid / Pending Verification / Paid / Overdue), View School Bank Accounts, Open/Print/Share **Family Fee Invoice PDF**, and **Submit Payment TRX Reference** (`POST /api/student/fees/:id/submit-proof`).
5. **Timetable & Subjects (`classes`)**: Weekly/daily class schedule + subject attendance percentages.
6. **HxAI Assistant (`hxai`)** (when enabled): Study assistant over student's own course materials (`POST /api/hxai/chat`).
7. **Apply Leave (`leave`)**: Annual quota meter + submit Sick / Family / Other leave (`POST /api/student/leaves`) + history list.
8. **Upcoming Features (`modules`)** & **My Profile (`profile`)**.

### ROLE D: SUPER ADMIN (7 Tabs)
1. **All Schools (`schools`)**: Platform KPIs (`GET /api/superadmin/overview`), Schools cards/list with live student/teacher counts, plan expiry, Lock/Unlock/Extend Plan/Edit Capacity (`PATCH /api/superadmin/schools/:id`), Delete School (`DELETE /api/superadmin/schools/:id`), Full Platform JSON Backup (`GET /api/superadmin/backup`) & Restore (`POST /api/superadmin/restore`), Email Dispatch Logs (`GET /api/superadmin/emails`, `POST /api/superadmin/emails/dispatch`, `DELETE /api/superadmin/emails/:id`).
2. **Customers (`customers`)**: Incoming School Onboarding & Subscription Requests list, unread badge, preview uploaded payment receipt screenshot, Mark Seen (`POST /api/superadmin/customer-requests/seen`), Approve/Reject & Auto-Provision School (`POST /api/superadmin/customer-requests/status`), Delete (`DELETE /api/superadmin/customer-requests/:id`).
3. **Firebase DBs (`firebase`)**: Inspect per-school snapshot (`GET /api/superadmin/schools/:id/firebase-snapshot`), Configure custom school Firebase (`POST /api/superadmin/schools/:id/firebase-config`), Mark synced (`POST /api/superadmin/schools/:id/firebase-synced`).
4. **Add School (`create`)**: Provision new school tenant (`POST /api/superadmin/schools` with name, code, principal, admin email/phone, plan type, `maxStudents`, `maxTeachers`).
5. **SaaS (`saas`)**: Configure Public Landing copy, Platform Bank Details, Pricing Formula (`monthlyUnder5kPrice`, `monthlyAround5kPrice`, `monthlyAbove5kPrice`, `monthlyAbove10kPrice`, `yearly*`, `incrementPerExtra5k`, `pricingMode`), `requirePaymentVerification` (`POST /api/superadmin/saas`), and Recharge WhatsApp Phone & Notice (`POST /api/superadmin/recharge-contact`).
6. **HxAI Control (`hxai`)**: Configure global HxAI engine mode (`auto | builtin_only | gemini_required`), role permissions, and per-school HxAI overrides (`GET /api/superadmin/hxai`, `POST /api/superadmin/hxai`).
7. **Account (`account`)**: Update Super Admin ID/Password (`POST /api/superadmin/credentials`) & Recharge contact (`POST /api/superadmin/recharge-contact`).

======================================================================
6. COMPLETE REST API ENDPOINT CONTRACT (ALL PATHS)
======================================================================
Send `Authorization: Bearer <token>` on all authenticated calls and `Content-Type: application/json`.

**Public & Auth**
- `GET /api/health`
- `GET /api/auth/status` -> `{ adminSetupRequired, multiTenant, publicPricing }`
- `POST /api/public/demo-access` -> `{ email, schoolName? }`
- `GET /api/public/customer-requests/lookup?email=...`
- `POST /api/public/customer-requests/receipt` -> `{ requestId?, email, receiptImageUrl, bankUsed?, paymentReference? }`
- `POST /api/public/customer-requests` -> `{ schoolName, principalName, email, phone, location, studentCount, teacherCount, planType, selectedModules, includeHxAI, notes?, paymentMethod?, bankUsed?, paymentReference?, receiptImageUrl? }`
- `POST /api/auth/login` -> `{ userId, password, schoolId?, dateKey?, deviceId }`
- `POST /api/auth/verify-admin-otp` -> `{ email, schoolId?, otp, newPassword, confirmPassword, dateKey?, deviceId }`
- `POST /api/auth/resend-admin-otp` -> `{ email, schoolId? }`
- `POST /api/school/export-backup` -> `{ userId, password, schoolId? }`
- `POST /api/auth/logout` (preserves device notification binding!)
- `POST /api/auth/forgot-password` / `GET /api/auth/forgot-status?userId=...`
- `POST /api/auth/update-profile` / `POST /api/auth/change-password`
- `POST /api/student/complete-first-login`
- `GET /api/workspace?dateKey=YYYY-MM-DD&year=YYYY` -> `{ user, workspace }`

**Device & Notifications**
- `POST /api/device/register` -> `{ deviceId }`
- `GET /api/device/notifications?deviceId=...&userId=...` -> `{ authorized, activeUserId?, notifications }`
- `POST /api/notifications/read` / `POST /api/notifications/:id/read`
- `GET /api/push/vapid-key` / `POST /api/push/subscribe` / `POST /api/push/test`

**Admin**
- `POST /api/admin/nudge/:classId`, `POST /api/admin/broadcast`, `POST /api/admin/watchlist/:id/notify`
- `POST /api/admin/announcements`, `DELETE /api/admin/announcements/:id`, `POST /api/announcements/:id/ack`
- `POST /api/admin/teacher-attendance`, `POST /api/admin/teacher-late-alert`
- `GET /api/admin/analytics/year?year=YYYY`, `POST /api/admin/audit/:id/acknowledge`
- `POST /api/admin/users`, `POST /api/admin/users/bulk`, `DELETE /api/admin/users/:id`, `POST /api/admin/users/:id/toggle-active`, `POST /api/admin/users/:id/reset-password`, `POST /api/admin/users/:id/reset-account`, `POST /api/admin/classes/purge`, `POST /api/admin/passwords/bulk`, `POST /api/admin/bulk-activate`, `POST /api/admin/promote-class`, `POST /api/admin/password-resets/:id/resolve`
- `POST /api/admin/incharge`, `POST /api/admin/incharge/swap`, `POST /api/admin/teachers/free-pool`, `POST /api/admin/auto-assign-faculty`, `POST /api/admin/allocations`, `POST /api/admin/sections`, `POST /api/admin/students/assign-section`, `POST /api/admin/school-logo`
- `POST /api/admin/timetable`, `DELETE /api/admin/timetable/:id`
- `POST /api/admin/banks`, `DELETE /api/admin/banks/:id`, `POST /api/admin/fees/launch`, `PATCH /api/admin/fees/:id`, `POST /api/admin/fees/class-lock`, `POST /api/admin/fees/:id/verify-proof`, `POST /api/admin/students/:id/fee-lock`
- `POST /api/admin/subjects`, `DELETE /api/admin/subjects/:id`
- `PATCH /api/admin/leaves/:id`, `POST /api/admin/leave-policy`, `POST /api/admin/teacher-leave-policy`
- `GET /api/admin/db-backup`, `POST /api/admin/db-restore`, `POST /api/admin/cloud-db-config`, `POST /api/admin/cloud-db-synced`, `POST /api/admin/factory-reset`

**Teacher & Student & Exams & Courses & HxAI**
- `POST /api/teacher/self-attendance`, `POST /api/teacher/attendance/student`, `POST /api/teacher/attendance/batch`, `POST /api/teacher/attendance/submit`
- `POST /api/teacher/voice-bullets`, `POST /api/teacher/leaves`, `POST /api/teacher/substitutions`, `POST /api/teacher/substitutions/:id/end`
- `POST /api/student/leaves`, `POST /api/student/fees/:id/submit-proof`
- `POST /api/courses`, `GET /api/courses/:id/file`, `DELETE /api/courses/:id`, `POST /api/courses/:id/submissions`, `POST /api/courses/:id/grade`
- `POST /api/exams/rooms`, `DELETE /api/exams/rooms/:id`, `POST /api/exams/schedule/generate`, `POST /api/exams/cycles`, `DELETE /api/exams/cycles/:id`, `POST /api/admin/exams`, `POST /api/admin/exams/:id/notify`, `DELETE /api/admin/exams/:id`, `POST /api/exams/papers`, `POST /api/exams/ocr-marks`, `POST /api/exams/results/submit`, `POST /api/exams/results/:id/approve`
- `GET /api/hxai/status`, `POST /api/hxai/chat`, `POST /api/hxai/confirm`, `POST /api/hxai/teacher/analyze`, `POST /api/hxai/teacher/quiz`, `POST /api/hxai/teacher/export-log`

**Super Admin**
- `GET /api/superadmin/overview`, `POST /api/superadmin/schools`, `PATCH /api/superadmin/schools/:id`, `DELETE /api/superadmin/schools/:id`
- `POST /api/superadmin/customer-requests/seen`, `POST /api/superadmin/customer-requests/status`, `DELETE /api/superadmin/customer-requests/:id`
- `GET /api/superadmin/schools/:id/firebase-snapshot`, `POST /api/superadmin/schools/:id/firebase-config`, `POST /api/superadmin/schools/:id/firebase-synced`
- `POST /api/superadmin/saas`, `POST /api/superadmin/recharge-contact`, `POST /api/superadmin/credentials`
- `GET /api/superadmin/hxai`, `POST /api/superadmin/hxai`
- `GET /api/superadmin/emails`, `POST /api/superadmin/emails/dispatch`, `DELETE /api/superadmin/emails/:id`
- `GET /api/superadmin/backup`, `POST /api/superadmin/restore`

======================================================================
7. ANDROID-NATIVE QUALITY REQUIREMENTS
======================================================================
- Deliver a clean, multi-file Kotlin codebase ready to compile cleanly to a signed/debug `.apk` with zero missing imports or placeholder `"TODO"` screens.
- Use `PrintManager` / Android PDF Generator (`android.graphics.pdf.PdfDocument`) for A4 Family Fee Invoices & Student Exam Result Cards, and `Intent.ACTION_SEND` + `FileProvider` for CSV/Excel and JSON backup sharing.
- Use Android `ActivityResultContracts.GetContent` / `TakePicture` with image compression (JPEG <= 150 KB) for receipt screenshots, school logos, announcement banners, and handwritten marks OCR.
- Include offline resilience: cache the last `/api/workspace` JSON per active user in local files/DataStore so the dashboard still loads offline, and queue offline attendance mutations to auto-flush when connectivity returns.
```
