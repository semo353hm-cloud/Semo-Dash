// استيراد وظائف Firebase الأساسية من روابط CDN الرسمية (الإصدار 10)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { 
    getAuth, 
    signInWithPopup, 
    GoogleAuthProvider, 
    FacebookAuthProvider, 
    OAuthProvider, 
    signInAnonymously,
    signOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// ⚠️ استبدل هذه القيم ببيانات مشروعك من إعدادات Firebase
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_ID.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// تهيئة تطبيقات Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// تهيئة مزودي خدمة تسجيل الدخول
const googleProvider = new GoogleAuthProvider();
const facebookProvider = new FacebookAuthProvider();
const appleProvider = new OAuthProvider('apple.com');

// ------------------------------------------
// دوال المصادقة وتسجيل الدخول
// ------------------------------------------
export const loginWithGoogle = () => signInWithPopup(auth, googleProvider);
export const loginWithFacebook = () => signInWithPopup(auth, facebookProvider);
export const loginWithApple = () => signInWithPopup(auth, appleProvider);
export const loginAsGuest = () => signInAnonymously(auth);
export const logoutUser = () => signOut(auth);

// ------------------------------------------
// دوال قاعدة البيانات (Firestore)
// ------------------------------------------

// دالة لحفظ النتيجة في السحابة (تعمل فقط إذا لم يكن المستخدم زائراً)
export async function saveScoreToCloud(score) {
    const user = auth.currentUser;
    
    // منع حفظ نتائج الزوار (Guest) في لوحة الصدارة العالمية
    if (!user || user.isAnonymous) {
        console.log("الزوار غير مؤهلين للحفظ السحابي.");
        return false; 
    }

    try {
        await addDoc(collection(db, "leaderboard"), {
            name: user.displayName || "لاعب غامض",
            uid: user.uid,
            score: score,
            timestamp: new Date()
        });
        return true;
    } catch (e) {
        console.error("خطأ في حفظ النتيجة: ", e);
        return false;
    }
}

// دالة لجلب أفضل 5 نتائج لترتيب لوحة الصدارة العالمية
export async function getTopScores() {
    try {
        const q = query(collection(db, "leaderboard"), orderBy("score", "desc"), limit(5));
        const querySnapshot = await getDocs(q);
        let scores = [];
        querySnapshot.forEach((doc) => {
            scores.push(doc.data());
        });
        return scores;
    } catch (e) {
        console.error("خطأ في جلب النتائج: ", e);
        return [];
    }
}