import { 
    auth, loginWithGoogle, loginWithFacebook, loginWithApple, 
    loginAsGuest, logoutUser, saveScoreToCloud, getTopScores 
} from './firebase-config.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// ==========================================
// 1. إعدادات الكانفاس ومتغيرات اللعبة
// ==========================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let animationId;
let gameActive = false;
let score = 0;
let sessionCoins = 0;
let gameSpeed = 4;
let frameCount = 0;

const lanes = [50, 160, 270];
let player = { lane: 1, y: 320, character: '👦', isJumping: false, jumpTimer: 0, hasShield: false };
let entities = []; 
let currentBgColor = '#87CEEB';

// ==========================================
// 2. إدارة بيانات اللاعب (الاقتصاد والتحديات)
// ==========================================
const defaultUserData = {
    wallet: 0,
    unlockedChars: ['👦'],
    unlockedLevels: ['city'],
    lastLoginDate: '',
    dailyChallenge: { type: 'none', progress: 0, target: 0, completed: false, claimed: false }
};

let userData = JSON.parse(localStorage.getItem('endlessRunnerData')) || defaultUserData;
let selectedChar = '👦';

const shopItems = {
    chars: [
        { id: '👦', price: 0, name: 'سريع' },
        { id: '🥷', price: 500, name: 'نينجا' },
        { id: '🤖', price: 1000, name: 'روبوت' }
    ],
    levels: [
        { id: 'city', price: 0, name: 'المدينة 🏙️', bg: '#87CEEB', speed: 4 },
        { id: 'desert', price: 1500, name: 'الصحراء 🏜️', bg: '#e1b12c', speed: 5 },
        { id: 'neon', price: 3000, name: 'النيون 🌌', bg: '#1e272e', speed: 6 }
    ]
};

function saveUserData() {
    localStorage.setItem('endlessRunnerData', JSON.stringify(userData));
    updateUI();
}

function checkDailyChallenge() {
    const today = new Date().toISOString().split('T')[0];
    if (userData.lastLoginDate !== today) {
        userData.lastLoginDate = today;
        const challenges = [
            { type: 'collect_coins', target: 30, text: 'اجمع 30 عملة 🪙' },
            { type: 'play_games', target: 3, text: 'العب 3 مباريات 🎮' },
            { type: 'reach_score', target: 50, text: 'صل لـ 50 نقطة بمحاولة واحدة 🏆' }
        ];
        const randomChallenge = challenges[Math.floor(Math.random() * challenges.length)];
        userData.dailyChallenge = {
            type: randomChallenge.type, target: randomChallenge.target, text: randomChallenge.text,
            progress: 0, completed: false, claimed: false
        };
        saveUserData();
    }
}

function updateUI() {
    document.getElementById('wallet-display').innerText = userData.wallet;
    
    // تحديث اختيار الشخصيات
    const charContainer = document.getElementById('char-selection-container');
    charContainer.innerHTML = '';
    userData.unlockedChars.forEach(char => {
        const btn = document.createElement('button');
        btn.innerText = char;
        btn.onclick = () => { selectedChar = char; alert(`تم اختيار: ${char}`); };
        charContainer.appendChild(btn);
    });

    // تحديث اختيار المستويات
    const levelSelect = document.getElementById('level-select');
    levelSelect.innerHTML = '';
    userData.unlockedLevels.forEach(levelId => {
        const lvlData = shopItems.levels.find(l => l.id === levelId);
        levelSelect.innerHTML += `<option value="${levelId}">${lvlData.name}</option>`;
    });
}

// ==========================================
// 3. إدارة نظام تسجيل الدخول (Firebase Auth)
// ==========================================
const loginPanel = document.getElementById('login-panel');
const gameMenu = document.getElementById('game-menu');
const topBar = document.getElementById('top-bar');
const authStatus = document.getElementById('auth-status');

onAuthStateChanged(auth, (user) => {
    if (user) {
        loginPanel.style.display = 'none';
        gameMenu.style.display = 'block';
        topBar.style.display = 'flex';
        document.getElementById('player-display-name').innerText = user.isAnonymous ? "زائر" : (user.displayName || "لاعب");
        checkDailyChallenge();
        updateUI();
    } else {
        loginPanel.style.display = 'block';
        gameMenu.style.display = 'none';
        topBar.style.display = 'none';
    }
});

document.getElementById('btn-google').addEventListener('click', () => loginWithGoogle().catch(e => authStatus.innerText = "خطأ في Google"));
document.getElementById('btn-facebook').addEventListener('click', () => loginWithFacebook().catch(e => authStatus.innerText = "خطأ في Facebook"));
document.getElementById('btn-apple').addEventListener('click', () => loginWithApple().catch(e => authStatus.innerText = "خطأ في Apple"));
document.getElementById('btn-guest').addEventListener('click', () => loginAsGuest().catch(e => authStatus.innerText = "خطأ دخول الزائر"));
document.getElementById('btn-logout').addEventListener('click', logoutUser);

// ==========================================
// 4. دوال الواجهات (المتجر والتحديات)
// ==========================================
window.openShop = () => {
    document.getElementById('game-menu').style.display = 'none';
    document.getElementById('shop-panel').style.display = 'block';
    
    const shopList = document.getElementById('shop-items');
    shopList.innerHTML = '<h3 style="color:#1e90ff;">شخصيات</h3>';
    
    shopItems.chars.forEach(item => {
        const isUnlocked = userData.unlockedChars.includes(item.id);
        shopList.innerHTML += `
            <div style="display: flex; justify-content: space-between; margin-bottom: 10px; align-items: center;">
                <span>${item.id} ${item.name}</span>
                ${isUnlocked ? '<span style="color:#2ed573; font-weight:bold;">مملوك</span>' : `<button onclick="window.buyItem('char', '${item.id}', ${item.price})" style="padding: 5px 10px; background: #f39c12; border:none; border-radius:5px; color:white; cursor:pointer;">شراء (${item.price})</button>`}
            </div>
        `;
    });

    shopList.innerHTML += '<h3 style="color:#1e90ff;">مستويات</h3>';
    shopItems.levels.forEach(item => {
        const isUnlocked = userData.unlockedLevels.includes(item.id);
        shopList.innerHTML += `
            <div style="display: flex; justify-content: space-between; margin-bottom: 10px; align-items: center;">
                <span>${item.name}</span>
                ${isUnlocked ? '<span style="color:#2ed573; font-weight:bold;">مملوك</span>' : `<button onclick="window.buyItem('level', '${item.id}', ${item.price})" style="padding: 5px 10px; background: #f39c12; border:none; border-radius:5px; color:white; cursor:pointer;">شراء (${item.price})</button>`}
            </div>
        `;
    });
};

window.buyItem = (type, id, price) => {
    if (userData.wallet >= price) {
        userData.wallet -= price;
        if (type === 'char') userData.unlockedChars.push(id);
        if (type === 'level') userData.unlockedLevels.push(id);
        saveUserData();
        window.openShop();
    } else {
        alert("رصيدك غير كافٍ! العب لجمع المزيد من العملات. 🪙");
    }
};

window.openChallenges = () => {
    document.getElementById('game-menu').style.display = 'none';
    document.getElementById('challenges-panel').style.display = 'block';
    document.getElementById('daily-mission-text').innerText = userData.dailyChallenge.text;
    document.getElementById('daily-progress').innerText = userData.dailyChallenge.progress;
    document.getElementById('daily-target').innerText = userData.dailyChallenge.target;
    
    const claimBtn = document.getElementById('claim-reward-btn');
    claimBtn.style.display = (userData.dailyChallenge.completed && !userData.dailyChallenge.claimed) ? 'block' : 'none';
};

window.claimDailyReward = () => {
    userData.wallet += 500;
    userData.dailyChallenge.claimed = true;
    saveUserData();
    window.closeModals();
    alert("تمت إضافة 500 عملة لمحفظتك! 🎉");
};

window.showLeaderboard = async () => {
    document.getElementById('game-menu').style.display = 'none';
    document.getElementById('leaderboard-panel').style.display = 'block';
    const list = document.getElementById('leaderboard-list');
    list.innerHTML = '<li>جاري تحميل البيانات... ⏳</li>';
    
    const scores = await getTopScores();
    list.innerHTML = '';
    if (scores.length === 0) {
        list.innerHTML = '<li>لا توجد نتائج بعد!</li>';
    } else {
        scores.forEach((s, i) => {
            let medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '🏅';
            list.innerHTML += `<li><span>${medal} ${s.name}</span> <span>${s.score}</span></li>`;
        });
    }
};

window.closeModals = () => {
    document.getElementById('shop-panel').style.display = 'none';
    document.getElementById('challenges-panel').style.display = 'none';
    document.getElementById('leaderboard-panel').style.display = 'none';
    document.getElementById('game-menu').style.display = 'block';
};

// ==========================================
// 5. حلقة اللعبة الرئيسية (Game Loop & Logic)
// ==========================================
window.startGame = () => {
    const selectedLevelId = document.getElementById('level-select').value;
    const levelConfig = shopItems.levels.find(l => l.id === selectedLevelId);
    
    currentBgColor = levelConfig.bg;
    gameSpeed = levelConfig.speed;
    player.character = selectedChar;
    player.lane = 1;
    player.hasShield = false;
    entities = [];
    score = 0;
    sessionCoins = 0;
    frameCount = 0;
    gameActive = true;
    
    // تحديث تحدي "لعب المباريات"
    if (userData.dailyChallenge.type === 'play_games' && !userData.dailyChallenge.completed) {
        userData.dailyChallenge.progress++;
        if (userData.dailyChallenge.progress >= userData.dailyChallenge.target) userData.dailyChallenge.completed = true;
        saveUserData();
    }
    
    document.getElementById('game-menu').style.display = 'none';
    document.getElementById('top-bar').style.display = 'none';
    document.getElementById('game-container').style.display = 'block';
    document.getElementById('powerup-status').innerText = '';
    
    update();
};

window.moveLeft = () => { if (player.lane > 0 && gameActive) player.lane--; };
window.moveRight = () => { if (player.lane < 2 && gameActive) player.lane++; };
window.jump = () => { if (!player.isJumping && gameActive) { player.isJumping = true; player.jumpTimer = 25; }};

window.resetToMenu = () => {
    document.getElementById('game-over').style.display = 'none';
    document.getElementById('top-bar').style.display = 'flex';
    document.getElementById('game-menu').style.display = 'block';
};

function spawnEntities() {
    if (frameCount % 60 === 0 && Math.random() > 0.3) entities.push({ lane: Math.floor(Math.random() * 3), y: -50, type: 'obstacle', icon: '🚧' });
    if (frameCount % 80 === 0) entities.push({ lane: Math.floor(Math.random() * 3), y: -50, type: 'coin', icon: '🪙' });
    if (frameCount % 600 === 0) entities.push({ lane: Math.floor(Math.random() * 3), y: -50, type: 'shield', icon: '🛡️' });
}

function update() {
    if (!gameActive) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    frameCount++;

    // رسم الخلفية والطريق
    ctx.fillStyle = currentBgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)'; // رسم مسار شفاف قليلًا ليناسب أي لون خلفية
    ctx.fillRect(106, 0, 108, canvas.height);

    // تحريك العناصر والاصطدامات
    for (let i = 0; i < entities.length; i++) {
        let ent = entities[i];
        ent.y += gameSpeed;
        ctx.font = "30px Arial";
        ctx.fillText(ent.icon, lanes[ent.lane] - 15, ent.y);

        if (Math.abs(ent.y - player.y) < 30 && ent.lane === player.lane && !player.isJumping) {
            if (ent.type === 'coin') {
                score++;
                sessionCoins++;
                userData.wallet++;
                
                // تحديث تحدي جمع العملات
                if (userData.dailyChallenge.type === 'collect_coins' && !userData.dailyChallenge.completed) {
                    userData.dailyChallenge.progress++;
                    if (userData.dailyChallenge.progress >= userData.dailyChallenge.target) userData.dailyChallenge.completed = true;
                }
                saveUserData();
                entities.splice(i, 1); i--;
            } else if (ent.type === 'shield') {
                player.hasShield = true;
                document.getElementById('powerup-status').innerText = '🛡️ نشط';
                entities.splice(i, 1); i--;
            } else if (ent.type === 'obstacle') {
                if (player.hasShield) {
                    player.hasShield = false;
                    document.getElementById('powerup-status').innerText = '';
                    entities.splice(i, 1); i--;
                } else {
                    handleGameOver();
                    return;
                }
            }
        } else if (ent.y > canvas.height) {
            if (ent.type === 'obstacle') score++;
            entities.splice(i, 1); i--;
        }
    }

    // رسم اللاعب
    ctx.font = player.isJumping ? "45px Arial" : "35px Arial";
    let yPos = player.isJumping ? player.y - 40 : player.y;
    
    if(player.hasShield) {
        ctx.beginPath();
        ctx.arc(lanes[player.lane], yPos - 10, 25, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(116, 185, 255, 0.5)";
        ctx.fill();
    }
    
    ctx.fillText(player.character, lanes[player.lane] - 18, yPos);
    
    if (player.isJumping) {
        player.jumpTimer--;
        if (player.jumpTimer <= 0) player.isJumping = false;
    }

    spawnEntities();
    document.getElementById('score-display').innerText = score;
    if (frameCount % 300 === 0) gameSpeed += 0.15; // زيادة تدريجية في الصعوبة

    animationId = requestAnimationFrame(update);
}

async function handleGameOver() {
    gameActive = false;
    cancelAnimationFrame(animationId);
    
    // فحص تحدي النقاط
    if (userData.dailyChallenge.type === 'reach_score' && score >= userData.dailyChallenge.target && !userData.dailyChallenge.completed) {
        userData.dailyChallenge.completed = true;
        userData.dailyChallenge.progress = score; // للوصول للهدف
        saveUserData();
    }

    document.getElementById('game-container').style.display = 'none';
    document.getElementById('game-over').style.display = 'block';
    document.getElementById('final-score').innerText = score;
    document.getElementById('final-coins').innerText = sessionCoins;
    
    const statusText = document.getElementById('save-status');
    const user = auth.currentUser;

    if (score > 0) {
        if (user && !user.isAnonymous) {
            statusText.innerText = "جاري حفظ النتيجة سحابياً... ☁️";
            statusText.style.color = "#ffffff";
            const saved = await saveScoreToCloud(score);
            if (saved) {
                statusText.innerText = "تم حفظ النتيجة في لوحة الصدارة! 🌍";
                statusText.style.color = "#7bed9f";
            } else {
                statusText.innerText = "حدث خطأ في الحفظ السحابي.";
                statusText.style.color = "#ff4757";
            }
        } else {
            statusText.innerText = "تم حفظ الرصيد محلياً (الزوار لا يدخلون لوحة الصدارة).";
            statusText.style.color = "#ffa502";
        }
    }
}

// التحكم عبر لوحة المفاتيح
document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'ش') window.moveLeft();
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'ي') window.moveRight();
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ' || e.key === 'ص') window.jump();
});