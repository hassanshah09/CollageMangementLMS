# School Markaz / MarkIt — Complete Multi-School Setup, Cloudflare Scaling, Separate DB, Custom Domains & Pricing Guide (Roman Urdu)

---

## 1. System Overview & Current Cloudflare Deployment
Aap ka system abhi **Cloudflare Workers + Durable Objects (`MARKIT_DO` SQLite)** par deployed hai (`wrangler.toml` & `worker.ts`).
- Har school jab add hota hai, toh us ka data alag `schoolId` namespace (`store_<schoolId>`) mein **100% isolated** store hota hai.
- Aik school ka Student, Teacher, Fee Challan, Attendance ya Exam data **kabhi kisi doosre school ko nazar nahi aata**.
- **Billing Calculation:** Ab billing mein **Total Users = Students + Teachers & Staff** dono count hote hain (Checkout form aur Server Quote dono par).

---

## 2. Agle Schools Ko Access Kaise Dein? (Step-by-Step Onboarding)
Jab koi naya school aap se subscribe kare:
1. **Customer Request Review:** Customer `/subscribe` par apna school form, Student + Teacher count, Pakistani Bank/Wallet payment receipt screenshot aur TID submit karta hai.
2. **Super Admin -> Customers Tab:** Yahan aap ko **Verified Paid (Green)** request, compressed receipt photo aur computerized scanned TID nazar aayegi. Receipt check karne ke baad **"+ Create School Account"** par click karein (ya **Add School** tab use karein).
3. **School Setup & Access Grant:**
   - **School Name & Unique Code** set karein (e.g. `ALMADINA`).
   - **Principal Admin Login ID & Password** generate karein (e.g. `ADM-ALMADINA`).
   - **Max Students & Max Teachers Quota** set karein (e.g. `5000` ya `20000`, ya `0` for Unlimited).
   - **Expiry Date** (Monthly / Yearly / Custom) aur **HxAI Unlock** toggle set karein.
4. **Principal Ko Handover:** Principal ko sirf un ka **Portal Link + School Code + Admin ID & Password** WhatsApp kar dein. Principal khud apne **Directory** se apne Teachers aur Students ke IDs/Passwords banayega.

---

## 3. Separate Database (DB) Kaise Rakhein Taake 5,000 – 20,000 Users Par Load Na Aaye & Cost Kam Rahe?
Jab schools ki tadaad barhe ya kisi school ke **5,000 se 20,000 users (Students + Teachers)** hon, toh aap ke paas **2 best aur saste tareeqay** hain:

### Option A (Best & Cheapest for 5k – 20k Users): Per-School Dedicated Google Firebase DB
Har baray school ke liye un ki apni school Gmail (ya aap ki managed Gmail) par aik **alag Firebase Project** banayein (`console.firebase.google.com` -> Firestore Database enable karein):
1. **Super Admin -> Schools -> Edit School** (ya School Admin -> Settings) mein ja kar us school ka **Firebase Config (`Project ID`, `Web API Key`, `App ID`)** paste kar ke save karein.
2. **Kyun sasta aur fast hai?**
   - **Spark (Free Tier):** Rozana **50,000 Reads + 20,000 Writes + 1 GB Storage** bilkul FREE milta hai. Kyunkay MarkIt attendance ko class-wise batch kar ke save karta hai aur photos ko ~150 KB par compress karta hai, **1,000 se 3,500 users** wale schools **Rs. 0 (Bilkul Free)** par chalte hain!
   - **Blaze (Pay-As-You-Go) for 5,000 – 20,000 Users:** Free daily quota (50k reads/20k writes) is mein bhi pehle free milta hai! Sirf us ke oopar ki usage par mamooli charge aata hai:
     - **5,000 – 10,000 Users:** Taqreeban **$2 – $6 / month** (Rs. 600 – 1,700/mo).
     - **15,000 – 20,000 Users:** Taqreeban **$6 – $14 / month** (Rs. 1,700 – 4,000/mo).
   - **Tip:** Firebase Billing mein **$15 monthly budget alert** zaroor lagayein aur har school ka **Backup (.json)** haftay mein aik baar export ya auto-sync karwa lein.

### Option B (Cloudflare Workers + Durable Objects Scaling — Lowest Fixed Cost)
Abhi aap ka Cloudflare Worker aik central `MARKIT_DO` (`markit-campus-main`) use kar raha hai:
- **Cloudflare Workers Free Plan:** 100,000 requests/day free — shuru ke **1–3 chote schools** ke liye kaafi hai.
- **Cloudflare Workers Paid ($5 / month flat ~ Rs. 1,400/mo):** Is mein **10 Million requests/month** aur Durable Object SQLite storage shamil hoti hai — matlab **$5/mo mein aap 10–15 schools** asaani se host kar sakte hain!
- **Important Scaling Tip (15k–20k+ Users ke liye):** Agar aik hi `MARKIT_DO` par 5–10 baray 20k-user schools aa jayein, toh sub-domain / hostname ke mutabiq **per-school Durable Object ID** (`env.MARKIT_DO.idFromName(schoolSlug)`) ya **Option A (Separate Firebase per school)** use karne se har school ka DB 100% alag SQLite/Firestore instance mein chalta hai — zero slowdown!

---

## 4. Different Different Domains Kaise Manage Karein? (Custom Domains & Subdomains)
Aap ko har school ke liye alag server ya code deploy karne ki **zaroorat nahi hai**. Aik hi Cloudflare Worker par aap sab schools ke different domains manage kar sakte hain:

### Tareeqa 1: Branded Subdomains (Bilkul Free & Instant)
Apna aik main domain Cloudflare par add karein (e.g. `schoolmarkaz.com`):
1. Cloudflare DNS mein Wildcard CNAME add karein:
   - Type: `CNAME` | Name: `*` | Target: `attandance.<your-subdomain>.workers.dev` (Proxied ON ☁️)
2. Worker Routes mein add karein: `*.schoolmarkaz.com/*` -> Worker `attandance`.
3. Ab har school ko un ka apna branded URL mil jayega:
   - `almadina.schoolmarkaz.com`
   - `beacon.schoolmarkaz.com`
   - `alfalah.schoolmarkaz.com`

### Tareeqa 2: School Ka Apna Personal Domain (e.g. `portal.almadina.edu.pk`)
Agar koi bara school (5k–20k users) apna khud ka domain chahta hai:
1. **Cloudflare for SaaS (Custom Hostnames):** Cloudflare Dashboard -> aap ki site -> **SSL/TLS -> Custom Hostnames** par jayein (**First 100 Custom Hostnames bilkul FREE hain!**).
2. Wahan school ka domain (`portal.almadina.edu.pk`) add karein.
3. School ke domain panel mein sirf **1 DNS CNAME record** lagwayein:
   - `portal` -> `saas.schoolmarkaz.com`
4. Cloudflare automatic un ko **Free SSL (HTTPS)** aur direct Worker routing de dega!
5. **Agar koi Enterprise school 100% alag hosting chahe:** Toh bas `wrangler.toml` ki copy mein `name = "school-almadina"` badal kar `npx wrangler deploy` chala dein — 30 seconds mein un ka bilkul alag Cloudflare Worker + alag SQLite DB + un ka apna custom domain ready ho jayega!

---

## 5. Each School Se Kitne Charges Lein? (PKR Pricing & Profit Guide)
Billing mein **Total Users = Students + Teachers & Staff** dono count kar ke aap yeh realistic Pakistani market rates charge karein:

| Campus Tier (Students + Teachers) | Monthly Charge (PKR) | Yearly Charge (PKR - 2 Months Free) | Aap ki Estimated Server/DB Cost | Aap ka Net Profit |
| :--- | :--- | :--- | :--- | :--- |
| **Starter Campus (< 2,000 Users)** | Rs. 3,000 / mo | Rs. 30,000 / yr | Rs. 0 – 300 / mo | ~95% Profit |
| **Standard Campus (2,000 – 4,999 Users)** | Rs. 4,500 – 5,000 / mo | Rs. 45,000 – 50,000 / yr | Rs. 300 – 800 / mo | ~85–90% Profit |
| **Mid-Large Campus (5,000 – 5,500 Users)** | Rs. 6,500 – 8,000 / mo | Rs. 65,000 – 80,000 / yr | Rs. 800 – 1,500 / mo | ~80–85% Profit |
| **Mega Campus (5,501 – 10,000 Users)** | Rs. 10,000 – 12,000 / mo | Rs. 100,000 – 120,000 / yr | Rs. 1,500 – 2,500 / mo | ~80% Profit |
| **Enterprise / Network (10,001 – 20,000 Users)** | Rs. 15,000 – 22,000 / mo | Rs. 150,000 – 220,000 / yr | Rs. 2,500 – 4,500 / mo | ~75–80% Profit |

### Extra Paid Add-Ons (Mazeed Earning):
- **HxAI Smart Assistant (AI Quiz / Voice Diary / Analytics):** `+Rs. 1,000 / month` ya `+Rs. 10,000 / year`
- **Custom Personal Domain Setup (`portal.school.edu.pk`):** `Rs. 5,000 – 10,000` one-time setup fee (Yearly plan mein free offer kar dein to conversion barhti hai).
- **Isolated Dedicated Firebase / Worker Setup:** `+Rs. 2,500 – 3,000 / month` (ya school khud apna Blaze card attach kare).

---

## 6. Daily Operations & Security Checklist
1. **Receipts Cleanup:** Super Admin -> **Customers** mein jab payment verify kar lein aur school activate ho jaye, purani compressed receipts delete kar sakte hain taake DB clean rahe.
2. **Weekly Backups:** Super Admin header se **Export Backup** par click kar ke poori multi-school registry ki JSON copy apni drive mein save rakhein.
3. **Locked / Expired Schools:** Expiry date poori hone par portal khud lock ho jata hai aur staff/students ko aap ka **WhatsApp & Renewal Notice** show hota hai — payment milte hi aap 1 click mein extend kar sakte hain.
