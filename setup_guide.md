# School Markaz / MarkIt Management System — Complete Setup & Scaling Guide (Roman Urdu)

## 1. System Overview (System ka Taaruf)
**School Markaz (MarkIt)** aik multi-tenant Web + Android School Management platform hai jis mein **HxAI** (AI Assistant), **Pakistani Bank/Wallet Checkout & Receipt Verification**, **Teacher Voice Diary & Smart Photos**, **Exam Scheduler + Mixed-Class Seating + OCR Marks Scanner**, aur **Attendance Lock & Leave Sync** shamil hain.

---

## 2. Subscription Checkout, Pakistani Banks & Receipt Upload
1. **Simple Checkout (No Gateway Lock):** Jab koi school subscription buy karta hai, toh woh school info, student strength, **Monthly / Yearly** billing, aur optional **HxAI (+Rs. 1,000/mo ya +Rs. 10,000/yr)** select kar sakta hai.
2. **Pakistani Banks & Wallets:** EasyPaisa, JazzCash, Meezan Bank, HBL, UBL, Alfalah, MCB aur Saddapay/NayaPay waghera Super Admin ke configured details ke mutabiq show hote hain.
3. **Solid Receipt & Duplicate Email Recovery:** Customer payment screenshot (Max 2 MB photo) upload kar sakta hai. Agar user same email se dubara portal kholta hai ya request submit karta hai toh system us ki existing request detect kar ke direct **Upload Solid Receipt** aur **Contact With Admin (WhatsApp)** ka option dikhata hai.
4. **Super Admin Controls:** Super Admin SaaS Settings se apna **WhatsApp Number, Email, aur Bank Details** live update kar sakta hai, receipts preview kar sakta hai, aur school ko approve/extend/lock kar sakta hai.

---

## 3. 1,000 se 10,000+ Students Wale Schools ka Firebase Backend Setup
Har school ko alag aur mehfooz Firebase database dene ke liye:
1. **Isolated Per-School Firebase:** Har naye school ke liye un ki school Gmail par `console.firebase.google.com` par alag Firebase project banayein (`Firestore Database` + `Authentication` enable karein) aur Super Admin -> Edit School (ya School Admin -> Settings) mein us school ka **Firebase Config (Project ID, API Key, App ID)** laga dein. Is se aik school ka 10,000 students ka load doosre school ya aap ke central portal par nahi aata.
2. **Free (Spark) Tier vs Blaze (Pay-As-You-Go) Tier:**
   - **Firebase Spark (Free Tier):** Rozana **50,000 Firestore reads**, **20,000 writes**, aur **1 GiB storage** free milti hai. Kyunkay MarkIt roll call ko class-wise batch kar ke save karta hai (har class ke liye aik batched write) aur photos ko optimize kar ke save karta hai, **1,000 se ~3,000 students** wale schools Spark Free Tier par asaani se chal sakte hain.
   - **5,000 se 10,000+ Students Wale Schools:** Barray schools jahan rozana hazaron students, teachers aur parents login karte hain, un ke liye **Firebase Blaze Plan** enable karna zaroori hai (is mein rozana Free Tier quota pehle free milta hai, us ke baad sirf extra usage ka mamooli bill aata hai — $5–$15 monthly budget alert set kar dein).

---

## 4. Attendance Rules (Real Clock + Past-Day & Accepted Leave Lock)
- **Real Device Time:** Teacher aur Student attendance mark karte waqt user ki device ka asal local time (`clientLocalTime`) server aur audit logs mein save hota hai.
- **Previous-Day Lock:** Teacher pichli dates (`date < today`) ki attendance change nahi kar sakta — pichli dates read-only lock rehti hain.
- **Multi-Day Accepted Leave Lock:** Jab student ya teacher ki chutti (`Approved`) manzoor ho jaye (chahe 1 din ki ho ya multiple days ki), toh un tamam approved dates par us ki attendance automatic **Present / Leave Lock** (`acceptedLeaveLocked`) ho jati hai taake ghalti se Absent na lage.

---

## 5. Teacher Voice Diary & Assignments (No PDFs)
- **Syllabus / Course Diary:** Teacher **Voice Mic (English / Urdu)** bol kar lesson record kar sakta hai — `"point number 1..."` ya `"پوائنٹ نمبر ۱"` bolne par automatic clean bullet points ban jate hain, upload date change ho sakti hai, aur optional **Photo (Max 2 MB)** attach hoti hai.
- **PDF & Quiz Removed:** Teachers aur Students ke liye PDF uploads aur quizzes band hain; sirf crisp photos (download par full original quality restore hoti hai) aur voice/text diary notes use hote hain.

---

## 6. Exam Scheduler, Mixed Seating, Invigilator Duty & OCR Marks
1. **Rooms & Halls:** Admin classrooms (rows × seats per row) ya baray halls (custom capacity) configure karta hai.
2. **AI / Manual Date Sheet & Mixed Seating:** Admin date range aur time slot deta hai; system smart date sheet aur **mixed-class seating plan** (Row A: Class 1, Row B: Class 2, etc.) tayar karta hai.
3. **Invigilator Privacy:** Teachers ko sirf apni duty date, time aur room nazar aata hai; **Students ko invigilator ka naam kabhi show nahi hota**.
4. **Exam Papers & Handwritten OCR Results:** Teachers Exam Paper add kar sakte hain aur handwritten ya printed marks sheet ki photo scan kar ke computerized marks table bana sakte hain, jo Admin approval ke baad Student portal par publish hota hai.
