# MarkIt & HxAI Management System — Setup Guide (Roman Urdu)

## 1. System Overview (System ka Taaruf)
MarkIt ek professional School & College Management System hai jo **HxAI** (AI Assistant) ke sath fully integrated hai. Is system mein aap multiple schools ko manage kar sakte hain, har school ka apna alag Gmail Firebase database laga sakte hain (taake aap ke server par load na paray), attendance, fees, teacher quiz builder, aur institutional document exports (PDF, Word, Excel, PNG) handle kar sakte hain.

---

## 2. Naye School ko System Kaise Dein (Deployment & Onboarding)
1. **App Link Share Karein:** Apni app ka main live link school ke Principal ya Admin ko de dein. Sabhi schools isi aik link ko use karenge.
2. **School Create Karein:** 
   - **Super Admin** account se login karein.
   - **Manage Schools** mein ja kar **Add School** par click karein.
   - School ka naam, Principal ka naam, aur Admin ka Login ID aur Password set kar ke save kar dein.
3. **School Login:** School Admin ushi link par ja kar aap ke diye gaye ID aur Password se login karega. Pehli bar login hotay hi unhein apni profile complete karni hogi.

---

## 3. School ko Lock aur Unlock Karna (Access Control)
- **Manage School Modal:** Super Admin panel mein kisi bhi school ke samne Edit/Manage button par click kareین.
- **Lock Notice:** Agar kisi school ki fees pending hon ya subscription khatam ho jaye, toh wahan **Lock Notice** mein reason likh kar school ko lock ya trial expire kar dein.
- **Instant Lock:** Lock hote hi wo school apnay portal par login nahi kar sake ga aur screen par aap ka diya hua reason show hoga. Dobara enable karne se school foran unlock ho jata hai.

---

## 4. School ka Apna Gmail Firebase Database (Zero Server Load)
Barray schools ke heavy data se bachne ke liye har school apna alag database laga sakta hai:
1. School Admin apni school ki Gmail se `console.firebase.google.com` par jaye aur naya project banaye.
2. **Firestore Database** aur **Authentication (Google Sign-In)** enable karein.
3. Web App ban a kar Project ID, API Key, aur App ID copy karein.
4. MarkIt ke Admin Cloud Database tab mein yeh details paste kar dein aur Firestore Rules update kar dein. Is se sara data usi school ke apne Firebase par sync hoga!

---

## 5. HxAI Intelligent Assistant aur Feature Control
- **Coming Soon Mode:** By default HxAI locked rehta hai aur "Upcoming Features" mein show hota hai.
- **Super Admin Permission:** Super Admin jab chahe global level par ya kisi specific school ke liye HxAI ko enable ya disable kar sakta hai.
- **Teacher Tools:** Authorized teachers quizzes, assignments check, aur reports ko PDF, Word, Excel, ya PNG mein download kar sakte hain, aur Admin har teacher ki HxTools usage history track kar sakta hai.
