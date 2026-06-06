// Application Logic
const state = {
    mode: 'dashboard', // dashboard, quiz, study, results
    questions: [],     // randomized
    currentIndex: 0,
    answers: {},       // qId -> selected option obj
    marked: {},        // qId -> boolean
    stats: {
        score: 0,
        streak: 0,
        bestStreak: 0,
        completed: false
    },
    timerMode: false,
    timerSeconds: 0,
    interval: null,
    searchQuery: '',
    studyFilter: 'all'
};

// Utils
function shuffleArray(array) {
    let arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function initData() {
    // Standardize all original questions
    const raw = window.VIROLOGY_QUESTIONS;
    
    // Check localStorage
    const saved = localStorage.getItem('virology_state');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            Object.assign(state, parsed);
            // Re-bind questions just in case format changed, 
            // but we keep answers mapped by original id
        } catch(e) {}
    } else {
        resetQuestions();
    }
}

function resetQuestions() {
    const raw = window.VIROLOGY_QUESTIONS;
    let shuffledQ = shuffleArray(raw);
    
    // Shuffle options for each question
    state.questions = shuffledQ.map(q => {
        let opts = q.options.map((text, idx) => ({ text, isCorrect: idx === q.a, originalIdx: idx }));
        opts = shuffleArray(opts);
        return {
            id: q.id,
            q: q.q,
            options: opts
        };
    });
    
    state.answers = {};
    state.marked = {};
    state.stats = { score: 0, streak: 0, bestStreak: 0, completed: false };
    state.currentIndex = 0;
    saveState();
}

function saveState() {
    localStorage.setItem('virology_state', JSON.stringify(state));
}

function switchMode(newMode) {
    state.mode = newMode;
    saveState();
    render();
}

function toggleTheme() {
    const body = document.body;
    if (body.hasAttribute('data-theme')) {
        body.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
    } else {
        body.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
    }
}

function showToast(title, icon) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<ion-icon name="${icon}" style="color:var(--primary); font-size:1.5rem;"></ion-icon> <strong>${title}</strong>`;
    container.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3000);
}

// Rendering
function render() {
    const app = document.getElementById('app');
    
    let html = `
        <div id="toast-container" class="toast-container"></div>
        <header class="header">
            <h1><ion-icon name="medkit-outline"></ion-icon> Virology Master</h1>
            <div class="controls">
                <button onclick="toggleTheme()" aria-label="Toggle Theme"><ion-icon name="moon-outline"></ion-icon></button>
                <button onclick="switchMode('dashboard')"><ion-icon name="home-outline"></ion-icon> Dashboard</button>
            </div>
        </header>
        <main id="main-content"></main>
    `;
    app.innerHTML = html;

    const main = document.getElementById('main-content');
    
    if (state.mode === 'dashboard') main.innerHTML = renderDashboard();
    else if (state.mode === 'quiz') main.innerHTML = renderQuiz();
    else if (state.mode === 'study') main.innerHTML = renderStudy();
    else if (state.mode === 'results') main.innerHTML = renderResults();
    
    if (state.mode === 'quiz') attachQuizListeners();
    if (state.mode === 'study') attachStudyListeners();
}

function renderDashboard() {
    const total = state.questions.length;
    const answered = Object.keys(state.answers).length;
    let correct = 0;
    Object.values(state.answers).forEach(ans => { if(ans.isCorrect) correct++; });
    const acc = answered === 0 ? 0 : Math.round((correct / answered) * 100);
    const pct = Math.round((answered / total) * 100);

    return `
        <div class="results-header">
            <h2>Welcome Back, Scholar.</h2>
            <p style="color: var(--text-muted)">Your interactive virology exam preparation dashboard.</p>
        </div>
        <div class="dashboard-grid">
            <div class="card">
                <ion-icon name="library-outline" class="icon"></ion-icon>
                <h3>Progress</h3>
                <div class="value">${answered} / ${total}</div>
                <div style="font-size:0.85rem; color:var(--text-muted); margin-top:0.5rem">${pct}% Completed</div>
            </div>
            <div class="card">
                <ion-icon name="checkmark-circle-outline" class="icon" style="color:var(--success)"></ion-icon>
                <h3>Accuracy</h3>
                <div class="value" style="color:var(--success)">${acc}%</div>
                <div style="font-size:0.85rem; color:var(--text-muted); margin-top:0.5rem">${correct} Correct Answers</div>
            </div>
            <div class="card">
                <ion-icon name="flame-outline" class="icon" style="color:var(--warning)"></ion-icon>
                <h3>Current Streak</h3>
                <div class="value" style="color:var(--warning)">${state.stats.streak}</div>
                <div style="font-size:0.85rem; color:var(--text-muted); margin-top:0.5rem">Best: ${state.stats.bestStreak}</div>
            </div>
        </div>
        <div class="actions-row">
            <button class="primary" onclick="switchMode('quiz')"><ion-icon name="play-outline"></ion-icon> Resume Quiz Mode</button>
            <button onclick="switchMode('study')"><ion-icon name="book-outline"></ion-icon> Study Mode</button>
            <button onclick="if(confirm('Are you sure you want to reset all progress?')) { resetQuestions(); switchMode('dashboard'); }"><ion-icon name="refresh-outline"></ion-icon> Reset Progress</button>
        </div>
    `;
}

function renderQuiz() {
    const qData = state.questions[state.currentIndex];
    const answeredTotal = Object.keys(state.answers).length;
    const progressPct = (answeredTotal / state.questions.length) * 100;
    
    // Check if user already answered this specific question
    const storedAns = state.answers[qData.id];

    let optionsHtml = qData.options.map((opt, i) => {
        const letter = String.fromCharCode(65 + i);
        let classes = 'option';
        
        // Show correctness immediately if answered
        if (storedAns) {
            if (storedAns.originalIdx === opt.originalIdx) {
                classes += opt.isCorrect ? ' correct selected' : ' incorrect selected';
            } else if (opt.isCorrect) {
                // strict feedback: always show correct 
                classes += ' correct';
            }
        }
        
        return `<div class="${classes}" data-idx="${i}" ${storedAns ? 'style="pointer-events:none;"' : ''}>
            <div class="option-letter">${letter}</div>
            <div class="option-text">${opt.text}</div>
        </div>`;
    }).join('');

    let navDots = state.questions.map((q, i) => {
        let cls = 'nav-dot';
        if (i === state.currentIndex) cls += ' active';
        else if (state.answers[q.id]) {
            cls += state.answers[q.id].isCorrect ? ' correct' : ' incorrect';
        }
        else if (state.marked[q.id]) cls += ' marked';
        return `<div class="${cls}" onclick="goToQuestion(${i})">${i+1}</div>`;
    }).join('');

    return `
        <div class="progress-container">
            <div class="progress-bar" style="width: ${progressPct}%"></div>
        </div>
        <div class="quiz-header">
            <span class="badge">Question ${state.currentIndex + 1} of ${state.questions.length}</span>
            <div>
                <button onclick="toggleMark()" style="background:transparent; border:none; color: ${state.marked[qData.id] ? 'var(--warning)' : 'var(--text-muted)'}">
                    <ion-icon name="${state.marked[qData.id] ? 'bookmark' : 'bookmark-outline'}"></ion-icon> Review
                </button>
            </div>
        </div>
        <div class="question-box">
            <div class="question-text">${qData.q}</div>
            <div class="options-grid" id="options-container">
                ${optionsHtml}
            </div>
        </div>
        <div class="quiz-footer">
            <button onclick="prevQuestion()" ${state.currentIndex === 0 ? 'disabled' : ''}><ion-icon name="arrow-back-outline"></ion-icon> Previous</button>
            <button onclick="switchMode('results')" style="border-color:var(--danger); color:var(--danger)">End Quiz</button>
            <button class="primary" onclick="nextQuestion()">${state.currentIndex === state.questions.length - 1 ? 'Finish' : 'Next'} <ion-icon name="arrow-forward-outline"></ion-icon></button>
        </div>
        <div class="question-nav">
            ${navDots}
        </div>
    `;
}

function handleOptionClick(idx) {
    const qData = state.questions[state.currentIndex];
    if (state.answers[qData.id]) return; // already answered
    
    const selectedOpt = qData.options[idx];
    state.answers[qData.id] = selectedOpt;
    
    if (selectedOpt.isCorrect) {
        state.stats.streak++;
        if (state.stats.streak > state.stats.bestStreak) state.stats.bestStreak = state.stats.streak;
        
        if (state.stats.streak === 3) showToast('On Fire! 3 in a row!', 'flame');
        if (state.stats.streak === 10) showToast('Unstoppable! 10 in a row!', 'trophy');
    } else {
        state.stats.streak = 0;
    }
    
    saveState();
    render();
}

function nextQuestion() {
    if (state.currentIndex < state.questions.length - 1) {
        state.currentIndex++;
        render();
    } else {
        switchMode('results');
    }
}

function prevQuestion() {
    if (state.currentIndex > 0) {
        state.currentIndex--;
        render();
    }
}

function goToQuestion(idx) {
    state.currentIndex = idx;
    render();
}

function toggleMark() {
    const id = state.questions[state.currentIndex].id;
    state.marked[id] = !state.marked[id];
    saveState();
    render();
}

function attachQuizListeners() {
    const opts = document.querySelectorAll('#options-container .option');
    opts.forEach(opt => {
        if (!opt.hasAttribute('style')) {
            opt.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.getAttribute('data-idx'));
                handleOptionClick(idx);
            });
        }
    });

    document.addEventListener('keydown', handleKeyboard);
}

function handleKeyboard(e) {
    if (state.mode !== 'quiz') return;
    const key = e.key.toUpperCase();
    if (['A','B','C','D'].includes(key)) {
        const idx = key.charCodeAt(0) - 65;
        const opts = document.querySelectorAll('#options-container .option');
        if (opts[idx] && !opts[idx].hasAttribute('style')) {
            handleOptionClick(idx);
        }
    } else if (e.key === 'ArrowRight') {
        nextQuestion();
    } else if (e.key === 'ArrowLeft') {
        prevQuestion();
    }
}

// Ensure cleanup of event listeners
const oldRender = render;
render = function() {
    document.removeEventListener('keydown', handleKeyboard);
    oldRender();
};

function renderStudy() {
    let filtered = state.questions;
    
    if (state.studyFilter === 'answered') {
        filtered = state.questions.filter(q => state.answers[q.id]);
    } else if (state.studyFilter === 'unanswered') {
        filtered = state.questions.filter(q => !state.answers[q.id]);
    } else if (state.studyFilter === 'marked') {
        filtered = state.questions.filter(q => state.marked[q.id]);
    }
    
    if (state.searchQuery) {
        const query = state.searchQuery.toLowerCase();
        filtered = filtered.filter(q => q.q.toLowerCase().includes(query) || q.options.some(o => o.text.toLowerCase().includes(query)));
    }

    let listHtml = filtered.map(q => {
        // Highlighting logic for Q text
        let qText = q.q;
        if(state.searchQuery) {
            const regex = new RegExp(`(${state.searchQuery})`, 'gi');
            qText = qText.replace(regex, '<mark style="background:var(--warning); color:#000">$1</mark>');
        }

        let opts = q.options.map(opt => {
            let cls = 'option';
            if (opt.isCorrect) cls += ' correct';
            
            // show user answer if it exists
            const saved = state.answers[q.id];
            if (saved && saved.originalIdx === opt.originalIdx && !opt.isCorrect) {
                cls += ' incorrect';
            }
            return `<div class="${cls}" style="padding: 0.5rem 1rem; border-width: 1px;">${opt.text} ${opt.isCorrect ? '<ion-icon name="checkmark-circle"></ion-icon>':''}</div>`;
        }).join('');

        return `<div class="question-box" style="margin-bottom: 1rem; padding: 1.5rem;">
            <div style="display:flex; justify-content:space-between; margin-bottom: 1rem;">
                <span class="badge">Q${q.id}</span>
                ${state.marked[q.id] ? '<ion-icon name="bookmark" style="color:var(--warning)"></ion-icon>' : ''}
            </div>
            <div class="question-text" style="font-size: 1.1rem">${qText}</div>
            <div class="options-grid" style="gap: 0.5rem">
                ${opts}
            </div>
        </div>`;
    }).join('');

    if (filtered.length === 0) listHtml = `<div style="text-align:center; padding: 3rem; color: var(--text-muted);">No questions match your filter.</div>`;

    return `
        <div class="results-header" style="margin-bottom: 1rem;">
            <h2>Study Mode</h2>
            <p>Review the entire bank, explore correct answers immediately.</p>
        </div>
        <div class="filter-bar">
            <input type="text" id="searchInput" class="search-input" placeholder="Search keywords..." value="${state.searchQuery}">
            <select id="filterSelect" class="search-input" style="flex: 0 0 200px">
                <option value="all" ${state.studyFilter === 'all'?'selected':''}>All Questions</option>
                <option value="answered" ${state.studyFilter === 'answered'?'selected':''}>Answered</option>
                <option value="unanswered" ${state.studyFilter === 'unanswered'?'selected':''}>Unanswered</option>
                <option value="marked" ${state.studyFilter === 'marked'?'selected':''}>Marked for Review</option>
            </select>
        </div>
        <div class="study-list">
            ${listHtml}
        </div>
    `;
}

function attachStudyListeners() {
    const search = document.getElementById('searchInput');
    const filter = document.getElementById('filterSelect');
    
    // Simple debounce
    let timeout = null;
    search.addEventListener('input', (e) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
            state.searchQuery = e.target.value;
            render();
        }, 300);
    });

    filter.addEventListener('change', (e) => {
        state.studyFilter = e.target.value;
        render();
    });
}

function renderResults() {
    const total = state.questions.length;
    const answered = Object.keys(state.answers).length;
    let correct = 0;
    Object.values(state.answers).forEach(ans => { if(ans.isCorrect) correct++; });
    
    const acc = answered === 0 ? 0 : Math.round((correct / answered) * 100);
    let grade = 'F';
    if (acc >= 90) grade = 'A+';
    else if (acc >= 80) grade = 'A';
    else if (acc >= 70) grade = 'B';
    else if (acc >= 60) grade = 'C';
    else if (acc >= 50) grade = 'D';

    return `
        <div class="results-header">
            <h2>Exam Complete</h2>
            <p style="color: var(--text-muted)">Here is your comprehensive performance summary.</p>
        </div>
        <div style="background: var(--card-bg); padding: 3rem; text-align: center; border-radius: var(--radius); border: 1px solid var(--border); box-shadow: var(--shadow-lg); max-width: 600px; margin: 0 auto; margin-bottom: 2rem;">
            <div style="font-size: 5rem; font-weight: 800; color: ${acc>=70 ? 'var(--success)' : 'var(--danger)'}; line-height: 1">${grade}</div>
            <div style="font-size: 1.5rem; font-weight: 600; margin-top: 1rem">${acc}% Accuracy</div>
            <p style="color: var(--text-muted); margin-top: 0.5rem">${correct} out of ${answered} questions answered correctly.</p>
            ${answered < total ? `<p style="color: var(--warning); margin-top: 0.5rem; font-size:0.9rem">Note: ${total - answered} questions were left blank.</p>` : ''}
        </div>

        <div class="actions-row">
            <button class="primary" onclick="switchMode('study')"><ion-icon name="search-outline"></ion-icon> Detailed Review</button>
            <button onclick="if(confirm('Start a new exam? All progress will be reset and randomized.')) { resetQuestions(); switchMode('quiz'); }"><ion-icon name="refresh-outline"></ion-icon> Retake Test</button>
        </div>
    `;
}

// Boot
window.onload = () => {
    if (localStorage.getItem('theme') === 'dark') document.body.setAttribute('data-theme', 'dark');
    initData();
    render();
};
