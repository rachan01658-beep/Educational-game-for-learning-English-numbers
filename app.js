/**
 * AI English Numbers - Full Stack Logic
 * Architecture: Modular Classes for Camera, Audio, GameEngine, and App Controller.
 */

// ==========================================
// 1. DATA MODULE
// ==========================================
const NUMBERS_DATA = [
    { num: 1, eng: "One", thai: "วัน" }, { num: 2, eng: "Two", thai: "ทู" },
    { num: 3, eng: "Three", thai: "ทรี" }, { num: 4, eng: "Four", thai: "โฟร์" },
    { num: 5, eng: "Five", thai: "ไฟว์" }, { num: 6, eng: "Six", thai: "ซิกซ์" },
    { num: 7, eng: "Seven", thai: "เซเว่น" }, { num: 8, eng: "Eight", thai: "เอท" },
    { num: 9, eng: "Nine", thai: "ไนน์" }, { num: 10, eng: "Ten", thai: "เท็น" },
    { num: 11, eng: "Eleven", thai: "อิเลฟเว่น" }, { num: 12, eng: "Twelve", thai: "ทเวลฟ์" },
    { num: 13, eng: "Thirteen", thai: "เธอร์ทีน" }, { num: 14, eng: "Fourteen", thai: "โฟร์ทีน" },
    { num: 15, eng: "Fifteen", thai: "ฟิฟทีน" }, { num: 16, eng: "Sixteen", thai: "ซิกซ์ทีน" },
    { num: 17, eng: "Seventeen", thai: "เซเว่นทีน" }, { num: 18, eng: "Eighteen", thai: "เอทีน" },
    { num: 19, eng: "Nineteen", thai: "ไนน์ทีน" }, { num: 20, eng: "Twenty", thai: "ทเวนที" }
];

const ACHIEVEMENTS = [
    { id: 'beginner', name: 'Beginner', desc: 'เล่นครั้งแรก', icon: 'fa-seedling' },
    { id: 'master', name: 'Number Master', desc: 'ตอบถูก 50 ข้อ', icon: 'fa-crown' },
    { id: 'perfect', name: 'Perfect Listener', desc: 'ฟังถูกติดกัน 10 ข้อ', icon: 'fa-headphones' },
    { id: 'hand', name: 'Hand Master', desc: 'จับตัวเลขได้ 20 ตัว', icon: 'fa-hand-sparkles' }
];

// ==========================================
// 2. AUDIO & SPEECH MODULE (Web Audio API & Speech API)
// ==========================================
class AudioManager {
    constructor() {
        this.synth = window.speechSynthesis;
        this.AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new this.AudioContext();
        this.sfxEnabled = true;
        this.bgmEnabled = false;
        this.recognition = null;
        
        this.initSpeechRecognition();
    }

    initSpeechRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            this.recognition = new SpeechRecognition();
            this.recognition.lang = 'en-US';
            this.recognition.interimResults = false;
            this.recognition.maxAlternatives = 1;
        } else {
            console.warn("Speech Recognition API not supported in this browser.");
        }
    }

    speak(text, onEnd = null) {
        if (this.synth.speaking) this.synth.cancel();
        const utterThis = new SpeechSynthesisUtterance(text);
        utterThis.lang = 'en-US';
        utterThis.rate = 0.9;
        utterThis.pitch = 1.1;
        if (onEnd) utterThis.onend = onEnd;
        this.synth.speak(utterThis);
    }

    listen(callback) {
        if (!this.recognition) return callback(null, "Not supported");
        this.recognition.onresult = (event) => {
            const word = event.results[0][0].transcript;
            callback(word.toLowerCase());
        };
        this.recognition.onerror = (e) => callback(null, e.error);
        this.recognition.start();
    }

    playSFX(type) {
        if (!this.sfxEnabled) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        const now = this.ctx.currentTime;
        
        if (type === 'correct') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.exponentialRampToValueAtTime(800, now + 0.1);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
            osc.start(now); osc.stop(now + 0.3);
        } else if (type === 'wrong') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(100, now + 0.2);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
            osc.start(now); osc.stop(now + 0.2);
        } else if (type === 'pop') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(800, now);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            osc.start(now); osc.stop(now + 0.1);
        }
    }
}

// ==========================================
// 3. AI TRACKING MODULE (MediaPipe integration)
// ==========================================
class AIManager {
    constructor(videoEl, canvasEl) {
        this.video = videoEl;
        this.canvas = canvasEl;
        this.ctx = canvasEl.getContext('2d');
        this.hands = null;
        this.pose = null;
        this.camera = null;
        this.isActive = false;
        
        this.handLandmarks = [];
        this.poseLandmarks = [];
    }

    async init() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());

        this.hands = new Hands({locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`});
        this.hands.setOptions({
            maxNumHands: 2,
            modelComplexity: 1,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.7
        });
        this.hands.onResults(this.onHandsResults.bind(this));

        this.pose = new Pose({locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`});
        this.pose.setOptions({
            modelComplexity: 1,
            smoothLandmarks: true,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.7
        });
        this.pose.onResults(this.onPoseResults.bind(this));

        this.camera = new Camera(this.video, {
            onFrame: async () => {
                if (this.isActive) {
                    await this.hands.send({image: this.video});
                    await this.pose.send({image: this.video});
                }
            },
            width: 1280,
            height: 720
        });
        
        await this.camera.start();
        document.getElementById('loading-screen').style.display = 'none';
        this.isActive = true;
    }

    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    onHandsResults(results) {
        this.handLandmarks = results.multiHandLandmarks || [];
    }

    onPoseResults(results) {
        this.poseLandmarks = results.poseLandmarks || [];
    }

    drawOverlay() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        if (this.handLandmarks) {
            for (const landmarks of this.handLandmarks) {
                drawConnectors(this.ctx, landmarks, HAND_CONNECTIONS, {color: '#00FF00', lineWidth: 2});
                drawLandmarks(this.ctx, landmarks, {color: '#FF0000', lineWidth: 1, radius: 3});
                
                const indexTip = landmarks[8];
                if (indexTip) {
                    this.ctx.beginPath();
                    this.ctx.arc(indexTip.x * this.canvas.width, indexTip.y * this.canvas.height, 15, 0, 2 * Math.PI);
                    this.ctx.fillStyle = 'rgba(255, 255, 0, 0.5)';
                    this.ctx.fill();
                }
            }
        }

        if (this.poseLandmarks && window.App.currentScreen === 'game' && window.App.game.mode === 5) {
            drawConnectors(this.ctx, this.poseLandmarks, POSE_CONNECTIONS, {color: '#00FFFF', lineWidth: 3});
            drawLandmarks(this.ctx, this.poseLandmarks, {color: '#FF00FF', lineWidth: 2, radius: 4});
        }
    }
}

// ==========================================
// 4. GAME ENGINE & LOGIC MODULE
// ==========================================
class GameEngine {
    constructor(ai, audio) {
        this.ai = ai;
        this.audio = audio;
        this.mode = 0; 
        this.loopId = null;
        this.entities = [];
        this.particles = [];
        this.targetNumber = null;
        
        this.gravity = 0.1;
        this.lastTime = 0;
    }

    start(mode) {
        this.stop();
        this.mode = mode;
        this.entities = [];
        this.particles = [];
        window.App.resetStats();
        
        document.getElementById('hud').style.display = 'flex';
        const instEl = document.getElementById('game-instruction');
        
        switch(mode) {
            case 1:
                instEl.innerText = "Catch the falling number!";
                this.spawnObjects();
                break;
            case 5:
                instEl.innerText = "Pose Challenge!";
                this.nextPoseChallenge();
                break;
            case 6:
                instEl.innerText = "Select the correct answer";
                this.startQuiz();
                break;
            case 8:
                instEl.innerText = "Say the number out loud";
                this.startSpeaking();
                break;
        }
        
        this.loopId = requestAnimationFrame(this.gameLoop.bind(this));
    }

    stop() {
        if (this.loopId) cancelAnimationFrame(this.loopId);
        this.mode = 0;
        this.ai.ctx.clearRect(0, 0, this.ai.canvas.width, this.ai.canvas.height);
        document.getElementById('interactive-ui').classList.add('hidden');
        document.getElementById('interactive-ui').innerHTML = '';
    }

    spawnObjects() {
        if (this.mode !== 1) return;
        
        this.targetNumber = NUMBERS_DATA[Math.floor(Math.random() * NUMBERS_DATA.length)];
        this.audio.speak(`Catch Number ${this.targetNumber.eng}`);
        document.getElementById('game-instruction').innerText = `Catch: ${this.targetNumber.eng} (${this.targetNumber.thai})`;

        this.entities = [];
        let choices = [this.targetNumber];
        while(choices.length < 4) {
            let r = NUMBERS_DATA[Math.floor(Math.random() * NUMBERS_DATA.length)];
            if(!choices.includes(r)) choices.push(r);
        }
        choices.sort(() => Math.random() - 0.5);

        const w = this.ai.canvas.width;
        
        let speedBase = 1;
        let speedRand = 2;
        if (window.App && window.App.settings) {
            if (window.App.settings.speedLevel === 1) { speedBase = 0.5; speedRand = 1; }
            else if (window.App.settings.speedLevel === 3) { speedBase = 3; speedRand = 3.5; }
        }

        choices.forEach((item, i) => {
            this.entities.push({
                x: (w / 4) * i + (w / 8),
                y: -50 - Math.random() * 100,
                radius: 40 + Math.random() * 20,
                dy: speedBase + Math.random() * speedRand,
                data: item,
                color: `hsl(${Math.random() * 360}, 70%, 50%)`
            });
        });
    }

    nextPoseChallenge() {
        const poses = [
            { msg: "Raise Right Hand", check: (l) => l[16] && l[16].y < l[12].y }, 
            { msg: "Raise Left Hand", check: (l) => l[15] && l[15].y < l[11].y },
            { msg: "Both Hands Up", check: (l) => l[16] && l[16].y < l[12].y && l[15] && l[15].y < l[11].y },
        ];
        this.currentPose = poses[Math.floor(Math.random() * poses.length)];
        this.targetNumber = NUMBERS_DATA[Math.floor(Math.random() * NUMBERS_DATA.length)];
        
        document.getElementById('game-instruction').innerHTML = `${this.currentPose.msg}<br><span class="text-2xl">Number: ${this.targetNumber.eng}</span>`;
        this.audio.speak(`${this.currentPose.msg} for number ${this.targetNumber.eng}`);
    }

    startQuiz() {
        this.targetNumber = NUMBERS_DATA[Math.floor(Math.random() * NUMBERS_DATA.length)];
        let choices = [this.targetNumber];
        while(choices.length < 4) {
            let r = NUMBERS_DATA[Math.floor(Math.random() * NUMBERS_DATA.length)];
            if(!choices.includes(r)) choices.push(r);
        }
        choices.sort(() => Math.random() - 0.5);

        const ui = document.getElementById('interactive-ui');
        ui.classList.remove('hidden');
        ui.innerHTML = `
            <div class="glass p-8 rounded-3xl text-center">
                <h3 class="text-4xl font-bold mb-6">What is Number <span class="text-yellow-400">${this.targetNumber.num}</span>?</h3>
                <div class="grid grid-cols-2 gap-4">
                    ${choices.map(c => `
                        <button onclick="window.App.checkQuizAnswer(${c.num})" class="neon-btn p-4 rounded-xl text-2xl font-bold">
                            ${c.eng}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
        this.audio.speak(`What is Number ${this.targetNumber.num}`);
    }

    startSpeaking() {
        this.targetNumber = NUMBERS_DATA[Math.floor(Math.random() * NUMBERS_DATA.length)];
        const ui = document.getElementById('interactive-ui');
        ui.classList.remove('hidden');
        ui.innerHTML = `
            <div class="glass p-8 rounded-3xl text-center">
                <div class="text-[8rem] font-bold text-blue-400 leading-none mb-4">${this.targetNumber.num}</div>
                <p class="text-2xl mb-6">Say the number clearly!</p>
                <button onclick="window.App.startListening()" id="mic-btn" class="bg-red-500 text-white rounded-full w-24 h-24 text-4xl shadow-lg hover:bg-red-400 animate-pulse">
                    <i class="fas fa-microphone"></i>
                </button>
                <div id="speech-result" class="mt-4 text-xl h-8"></div>
            </div>
        `;
    }

    gameLoop(timestamp) {
        if (!this.lastTime) this.lastTime = timestamp;
        const dt = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.ai.drawOverlay();

        if (this.mode === 1) this.updateCatchGame(dt);
        if (this.mode === 5) this.updatePoseGame();

        this.updateParticles();

        this.loopId = requestAnimationFrame(this.gameLoop.bind(this));
    }

    updateCatchGame(dt) {
        const ctx = this.ai.ctx;
        let resetNeeded = false;

        for (let i = this.entities.length - 1; i >= 0; i--) {
            let e = this.entities[i];
            e.y += e.dy;

            ctx.beginPath();
            ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
            ctx.fillStyle = e.color;
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(255,255,255,0.5)';
            ctx.stroke();
            
            ctx.fillStyle = 'white';
            ctx.font = `bold ${e.radius}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.save();
            ctx.translate(e.x, e.y);
            ctx.scale(-1, 1);
            ctx.fillText(e.data.num, 0, 0);
            ctx.restore();

            if (this.ai.handLandmarks) {
                for (const landmarks of this.ai.handLandmarks) {
                    const fx = landmarks[8].x * this.ai.canvas.width;
                    const fy = landmarks[8].y * this.ai.canvas.height;
                    
                    const dist = Math.hypot(e.x - fx, e.y - fy);
                    if (dist < e.radius) {
                        this.createExplosion(e.x, e.y, e.color);
                        if (e.data.num === this.targetNumber.num) {
                            window.App.addScore(10);
                            window.App.showFeedback("Correct! +10", "text-green-400");
                            this.audio.playSFX('correct');
                        } else {
                            window.App.reduceLife();
                            window.App.showFeedback("Wrong! -5", "text-red-400");
                            this.audio.playSFX('wrong');
                        }
                        this.entities.splice(i, 1);
                        resetNeeded = true;
                        break;
                    }
                }
            }

            if (e.y - e.radius > this.ai.canvas.height) {
                this.entities.splice(i, 1);
                if (this.entities.length === 0) resetNeeded = true;
            }
        }

        if (resetNeeded) {
            setTimeout(() => this.spawnObjects(), 1000);
        }
    }

    updatePoseGame() {
        if (this.ai.poseLandmarks && this.ai.poseLandmarks.length > 0) {
            const isPosing = this.currentPose.check(this.ai.poseLandmarks);
            if (isPosing) {
                window.App.addScore(15);
                window.App.showFeedback("Great Pose!", "text-green-400");
                this.audio.playSFX('correct');
                this.createExplosion(this.ai.canvas.width/2, this.ai.canvas.height/2, 'gold');
                this.currentPose.check = () => false; 
                setTimeout(() => this.nextPoseChallenge(), 2000);
            }
        }
    }

    createExplosion(x, y, color) {
        this.audio.playSFX('pop');
        for (let i = 0; i < 20; i++) {
            this.particles.push({
                x: x, y: y,
                vx: (Math.random() - 0.5) * 10,
                vy: (Math.random() - 0.5) * 10,
                life: 1.0,
                color: color
            });
        }
    }

    updateParticles() {
        const ctx = this.ai.ctx;
        for (let i = this.particles.length - 1; i >= 0; i--) {
            let p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.02;
            if (p.life <= 0) {
                this.particles.splice(i, 1);
                continue;
            }
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.life * 5, 0, Math.PI*2);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.life;
            ctx.fill();
            ctx.globalAlpha = 1.0;
        }
    }
}

// ==========================================
// 5. MAIN APPLICATION CONTROLLER
// ==========================================
class AppController {
    constructor() {
        this.audio = new AudioManager();
        this.ai = new AIManager(document.getElementById('webcam'), document.getElementById('game-canvas'));
        this.game = new GameEngine(this.ai, this.audio);
        
        this.currentScreen = 'home';
        this.learnIndex = 0;
        
        this.settings = {
            speedLevel: 2 
        };
        
        this.stats = {
            score: 0,
            lives: 3,
            correctCount: 0,
            totalQuestions: 0,
            playTimeStart: Date.now()
        };

        this.init();
    }

    async init() {
        this.loadSettings();
        await this.ai.init();
        this.updateDashboard();
        this.setupPWA();
    }

    navigate(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(`screen-${screenId}`).classList.add('active');
        this.currentScreen = screenId;
        this.game.stop();
        
        document.getElementById('hud').style.display = (screenId === 'home') ? 'none' : 'flex';
        
        if (screenId === 'learn') this.renderLearn();
        if (screenId === 'dashboard') this.updateDashboard();
    }

    renderLearn() {
        const data = NUMBERS_DATA[this.learnIndex];
        document.getElementById('learn-num').innerText = data.num;
        document.getElementById('learn-eng').innerText = data.eng;
        document.getElementById('learn-thai').innerText = data.thai;
        this.audio.speak(data.eng);
    }
    prevLearn() { if(this.learnIndex > 0) { this.learnIndex--; this.renderLearn(); } }
    nextLearn() { if(this.learnIndex < NUMBERS_DATA.length - 1) { this.learnIndex++; this.renderLearn(); } }
    speakCurrentWord() { this.audio.speak(NUMBERS_DATA[this.learnIndex].eng); }

    startMiniGame(mode) {
        this.navigate('game');
        const modes = {1: 'Catch Number', 5: 'Pose Challenge', 6: 'Quiz', 8: 'Speaking'};
        document.getElementById('hud-mode').innerText = modes[mode];
        this.game.start(mode);
    }

    checkQuizAnswer(selectedNum) {
        this.stats.totalQuestions++;
        if (selectedNum === this.game.targetNumber.num) {
            this.addScore(10);
            this.showFeedback("Correct!", "text-green-400");
            this.audio.playSFX('correct');
            this.stats.correctCount++;
        } else {
            this.reduceLife();
            this.showFeedback(`Wrong! It's ${this.game.targetNumber.eng}`, "text-red-400");
            this.audio.playSFX('wrong');
        }
        setTimeout(() => this.game.startQuiz(), 1500);
    }

    startListening() {
        const btn = document.getElementById('mic-btn');
        const res = document.getElementById('speech-result');
        btn.classList.replace('bg-red-500', 'bg-green-500');
        res.innerText = "Listening...";
        
        this.audio.listen((word, err) => {
            btn.classList.replace('bg-green-500', 'bg-red-500');
            if(err) { res.innerText = "Error: " + err; return; }
            
            res.innerText = `You said: "${word}"`;
            this.stats.totalQuestions++;
            
            if(word.includes(this.game.targetNumber.eng.toLowerCase()) || word.includes(this.game.targetNumber.num.toString())) {
                this.addScore(15);
                this.showFeedback("Excellent Pronunciation!", "text-green-400");
                this.audio.playSFX('correct');
                this.stats.correctCount++;
                setTimeout(() => this.game.startSpeaking(), 2000);
            } else {
                this.reduceLife();
                this.showFeedback("Try again!", "text-red-400");
                this.audio.playSFX('wrong');
            }
        });
    }

    addScore(pts) {
        this.stats.score += pts;
        document.getElementById('hud-score').innerText = this.stats.score;
        this.saveData();
    }

    reduceLife() {
        this.stats.lives--;
        document.getElementById('hud-lives').innerText = this.stats.lives;
        if (this.stats.lives <= 0) {
            this.showFeedback("Game Over!", "text-red-600 text-8xl");
            setTimeout(() => this.navigate('dashboard'), 2000);
        }
    }

    resetStats() {
        this.stats.lives = 3;
        document.getElementById('hud-lives').innerText = this.stats.lives;
    }

    showFeedback(text, colorClass) {
        const el = document.getElementById('game-feedback');
        el.className = `text-6xl font-bold mt-4 transition-opacity duration-300 ${colorClass}`;
        el.innerText = text;
        el.style.opacity = 1;
        setTimeout(() => el.style.opacity = 0, 1000);
    }

    saveData() {
        localStorage.setItem('ai_eng_num_score', this.stats.score);
        localStorage.setItem('ai_eng_num_correct', this.stats.correctCount);
        localStorage.setItem('ai_eng_num_total', this.stats.totalQuestions);
    }

    loadSettings() {
        this.stats.score = parseInt(localStorage.getItem('ai_eng_num_score')) || 0;
        this.stats.correctCount = parseInt(localStorage.getItem('ai_eng_num_correct')) || 0;
        this.stats.totalQuestions = parseInt(localStorage.getItem('ai_eng_num_total')) || 0;
        document.getElementById('hud-score').innerText = this.stats.score;
        
        this.settings.speedLevel = parseInt(localStorage.getItem('ai_eng_speed')) || 2;
        const speedSelect = document.getElementById('set-speed');
        if (speedSelect) speedSelect.value = this.settings.speedLevel;
        
        if(localStorage.getItem('ai_eng_theme') === 'light') {
            document.body.classList.add('light-mode');
            document.getElementById('set-theme').checked = true;
        }
    }

    updateDashboard() {
        document.getElementById('dash-score').innerText = this.stats.score;
        
        let acc = this.stats.totalQuestions > 0 ? Math.round((this.stats.correctCount / this.stats.totalQuestions) * 100) : 0;
        document.getElementById('dash-acc').innerText = `${acc}%`;
        
        let mins = Math.floor((Date.now() - this.stats.playTimeStart) / 60000);
        document.getElementById('dash-time').innerText = `${mins}m`;
        
        document.getElementById('dash-xp').innerText = this.stats.score * 5;

        const achEl = document.getElementById('dash-achievements');
        achEl.innerHTML = ACHIEVEMENTS.map(a => `
            <div class="bg-black/30 p-3 rounded-xl text-center flex flex-col items-center ${this.stats.score > 50 ? 'text-yellow-400' : 'text-gray-600 grayscale'}">
                <i class="fas ${a.icon} text-3xl mb-2"></i>
                <div class="text-sm font-bold">${a.name}</div>
            </div>
        `).join('');
    }

    toggleSettings() {
        const el = document.getElementById('settings-modal');
        el.style.display = el.style.display === 'flex' ? 'none' : 'flex';
    }

    saveSettings() {
        this.audio.sfxEnabled = document.getElementById('set-sfx').checked;
        
        const speedSelect = document.getElementById('set-speed');
        if (speedSelect) {
            this.settings.speedLevel = parseInt(speedSelect.value);
            localStorage.setItem('ai_eng_speed', this.settings.speedLevel);
        }
    }

    toggleTheme() {
        const isLight = document.getElementById('set-theme').checked;
        if(isLight) {
            document.body.classList.add('light-mode');
            localStorage.setItem('ai_eng_theme', 'light');
        } else {
            document.body.classList.remove('light-mode');
            localStorage.setItem('ai_eng_theme', 'dark');
        }
    }

    openTeacherMode() {
        document.getElementById('teacher-modal').style.display = 'flex';
        document.getElementById('teacher-pwd').value = '';
        document.getElementById('teacher-panel').classList.add('hidden');
    }

    loginTeacher() {
        if(document.getElementById('teacher-pwd').value === '1234') {
            document.getElementById('teacher-panel').classList.remove('hidden');
        } else {
            alert('รหัสผ่านไม่ถูกต้อง (Password: 1234)');
        }
    }

    exportData() {
        const csv = `Score,Accuracy,Questions\n${this.stats.score},${this.stats.totalQuestions>0?Math.round((this.stats.correctCount/this.stats.totalQuestions)*100):0}%,${this.stats.totalQuestions}`;
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'student_report.csv';
        a.click();
    }

    resetData() {
        if(confirm('ยืนยันการล้างข้อมูลทั้งหมด?')) {
            localStorage.clear();
            this.stats = { score: 0, lives: 3, correctCount: 0, totalQuestions: 0, playTimeStart: Date.now() };
            this.saveData();
            this.updateDashboard();
            alert('ล้างข้อมูลสำเร็จ');
        }
    }

    setupPWA() {
        const manifest = {
            name: "AI English Numbers",
            short_name: "AINumbers",
            description: "AI Hand Tracking Game for Learning English Numbers",
            start_url: ".",
            display: "standalone",
            background_color: "#0f172a",
            theme_color: "#4f46e5",
            icons: [{ src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='50' fill='%234f46e5'/%3E%3Ctext x='50' y='65' font-size='40' text-anchor='middle' fill='white' font-family='Arial'%3EAI%3C/text%3E%3C/svg%3E", sizes: "192x192", type: "image/svg+xml" }]
        };
        const manifestBlob = new Blob([JSON.stringify(manifest)], {type: 'application/json'});
        const manifestURL = URL.createObjectURL(manifestBlob);
        document.head.insertAdjacentHTML('beforeend', `<link rel="manifest" href="${manifestURL}">`);
        
        if ('serviceWorker' in navigator) {
            const swCode = `
                self.addEventListener('install', (e) => self.skipWaiting());
                self.addEventListener('fetch', (e) => {});
            `;
            const swBlob = new Blob([swCode], {type: 'application/javascript'});
            const swUrl = URL.createObjectURL(swBlob);
            navigator.serviceWorker.register(swUrl).then(() => console.log('PWA Service Worker Ready (Virtual)'));
        }
    }
}

// Initialize App Globally
window.onload = () => {
    window.App = new AppController();
};