document.addEventListener('DOMContentLoaded', () => {
    // --- Lấy các phần tử DOM ---
    const screens = {
        start: document.getElementById('start-screen'),
        topic: document.getElementById('topic-screen'),
        difficulty: document.getElementById('difficulty-screen'), 
        quiz: document.getElementById('quiz-container'),
        game: document.getElementById('game-view'),
        end: document.getElementById('end-screen')
    };
    const startBtn = document.getElementById('start-btn');
    const topicButtonsContainer = document.getElementById('topic-buttons');
    const topicScreenTitle = document.querySelector('#topic-screen h1');
    const scoreCounterEl = document.getElementById('score-counter');
    const streakCounterEl = document.getElementById('streak-counter');
    const progressBar = document.getElementById('progress-bar');
    const feedbackArea = document.getElementById('feedback-area');
    const answerDisplay = document.getElementById('answer-display');
    const ipaDisplay = document.getElementById('ipa-display');
    const wordsContainer = document.getElementById('words-container');
    const checkBtn = document.getElementById('check-btn');
    const nextBtn = document.getElementById('next-btn');
    const undoBtn = document.getElementById('undo-btn');
    const retryBtn = document.getElementById('retry-btn');
    const hintBtn = document.getElementById('hint-btn');
    const endBtn = document.getElementById('end-btn');
    const speakBtn = document.getElementById('speak-btn');
    const recordBtn = document.getElementById('record-btn');
    const recognitionFeedback = document.getElementById('recognition-feedback');
    const meaningClueEl = document.getElementById('meaning-clue');
    const imageClueContainer = document.getElementById('image-clue-container');
    const extraInfoArea = document.getElementById('extra-info-area');
    const correctSound = document.getElementById('correct-sound');
    const incorrectSound = document.getElementById('incorrect-sound');
    const bgMusic = document.getElementById('bg-music');
    const volumeSlider = document.getElementById('volume-slider');
    const muteBtn = document.getElementById('mute-btn');

    // --- Biến trạng thái game ---
    let currentQuestionIndex = 0;
    let score = 0;
    let streak = 0;
    let hintsUsed = 0;
    let userAnswerLetters = [];
    let selectedLetterButtons = [];
    let shuffledVocabulary = [];
    let currentTopic = '';
    let currentDifficulty = '';
    let isMuted = false;

    const correctMessages = ["Chính xác!", "Tuyệt vời!", "Làm tốt lắm!"];
    const incorrectMessages = ["Chưa đúng rồi!", "Thử lại nào!", "Cố gắng lên!"];
    
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition;
    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
    } else {
        console.log("Trình duyệt không hỗ trợ nhận dạng giọng nói.");
    }

    // --- Các hàm điều khiển luồng game ---

    function showScreen(screenName) {
        Object.values(screens).forEach(screen => screen.style.display = 'none');
        if (screens[screenName]) {
            screens[screenName].style.display = 'block';
        }
    }

    function showTopicScreen() {
        showScreen('topic');
        topicButtonsContainer.innerHTML = ''; 
        topicScreenTitle.textContent = 'Chọn Chủ đề'; 
        
        const topics = Object.keys(gameData);
        topics.forEach(topic => {
            const topicData = gameData[topic];
            const topicCard = document.createElement('div');
            topicCard.className = 'topic-card';
            topicCard.style.backgroundColor = topicData.config.color || '#3498db';
            topicCard.innerHTML = `
                <div class="topic-icon">${topicData.config.icon || '❓'}</div>
                <div class="topic-title">${topic}</div>
            `;
            topicCard.addEventListener('click', () => showDifficultyOptions(topic));
            topicButtonsContainer.appendChild(topicCard);
        });
    }

    function showDifficultyOptions(topic) {
        currentTopic = topic;
        const topicData = gameData[currentTopic];
        
        topicScreenTitle.textContent = `Chủ đề: ${topic}`;
        topicButtonsContainer.innerHTML = '';

        const difficulties = [
            { level: 'easy', text: 'Dễ' },
            { level: 'medium', text: 'Trung bình' },
            { level: 'hard', text: 'Khó' }
        ];

        difficulties.forEach(diff => {
            const level = diff.level;
            const count = topicData[level] ? topicData[level].length : 0;
            
            const difficultyBtn = document.createElement('button');
            difficultyBtn.className = 'choice-btn';
            difficultyBtn.textContent = `${diff.text} (${count})`;
            difficultyBtn.disabled = count === 0;
            
            difficultyBtn.addEventListener('click', () => {
                currentDifficulty = level;
                startQuiz();
            });
            
            topicButtonsContainer.appendChild(difficultyBtn);
        });
        
        const backBtn = document.createElement('button');
        backBtn.textContent = '« Quay lại chọn chủ đề';
        backBtn.className = 'choice-btn';
        backBtn.style.backgroundColor = '#ffc107';
        backBtn.style.color = '#343a40';
        backBtn.style.fontSize = '1em';
        backBtn.addEventListener('click', showTopicScreen);
        topicButtonsContainer.appendChild(backBtn);
    }

    function startQuiz() {
        showScreen('quiz');
        screens.game.style.display = 'block';
        screens.end.style.display = 'none';
        currentQuestionIndex = 0;
        score = 0;
        streak = 0;
        const vocabularyForLevel = gameData[currentTopic][currentDifficulty];
        if (!vocabularyForLevel || vocabularyForLevel.length === 0) {
            alert("Không có dữ liệu cho cấp độ này.");
            showTopicScreen();
            return;
        }
        shuffledVocabulary = [...vocabularyForLevel].sort(() => 0.5 - Math.random());
        updateCounters();
        loadQuestion();
        if(!isMuted) bgMusic.play();
    }
    
    function loadQuestion() {
        answerDisplay.innerHTML = '';
        ipaDisplay.innerHTML = '';
        answerDisplay.classList.remove('correct', 'incorrect');
        wordsContainer.innerHTML = '';
        feedbackArea.innerHTML = '';
        userAnswerLetters = [];
        selectedLetterButtons = [];
        hintsUsed = 0;
        
        document.getElementById('game-actions').style.display = 'flex';
        document.getElementById('post-answer-actions').style.display = 'none';
        
        checkBtn.disabled = false;
        hintBtn.disabled = false;
        recognitionFeedback.innerHTML = '';
        
        extraInfoArea.style.display = 'none';
        imageClueContainer.innerHTML = '';

        const currentQuestion = shuffledVocabulary[currentQuestionIndex];
        
        meaningClueEl.textContent = `Gợi ý: ${currentQuestion.meaning}`;
        
        const img = document.createElement('img');
        let imagePath = '';

        if (currentQuestion.localImage) {
            imagePath = `images/${currentQuestion.localImage}`;
        } else if (currentQuestion.image) {
            imagePath = currentQuestion.image;
        }
        
        if (imagePath) {
            img.src = imagePath;
            img.style.maxWidth = '200px';
            img.style.maxHeight = '150px';
            img.style.borderRadius = '10px';
            img.style.objectFit = 'cover';
            img.onerror = () => { 
                if (currentQuestion.image) img.src = currentQuestion.image;
                else imageClueContainer.innerHTML = '<p>Không tải được ảnh</p>';
            };
            imageClueContainer.appendChild(img);
        }

        const letters = currentQuestion.word.replace(/\s/g, '').split('').sort(() => 0.5 - Math.random());
        letters.forEach(letter => {
            const letterBtn = document.createElement('button');
            letterBtn.textContent = letter.toUpperCase();
            letterBtn.className = 'word-btn';
            letterBtn.addEventListener('click', () => selectLetter(letter, letterBtn));
            wordsContainer.appendChild(letterBtn);
        });
        
        updateCounters();
    }

    function selectLetter(letter, button) {
        button.disabled = true;
        userAnswerLetters.push(letter);
        selectedLetterButtons.push(button);
        updateAnswerDisplay();
    }
    
    function updateAnswerDisplay() {
        answerDisplay.innerHTML = userAnswerLetters.map(l => `<span>${l.toUpperCase()}</span>`).join('');
    }

    function checkAnswer() {
        const userAnswer = userAnswerLetters.join('');
        const correctAnswer = shuffledVocabulary[currentQuestionIndex].word.replace(/\s/g, '');
        if (userAnswer.toLowerCase() === correctAnswer.toLowerCase()) {
            handleCorrectAnswer();
        } else {
            handleIncorrectAnswer();
        }
    }

    function handleCorrectAnswer() {
        correctSound.currentTime = 0;
        if(!isMuted) correctSound.play();
        
        const currentQuestion = shuffledVocabulary[currentQuestionIndex];

        let pointsGained = 10 - (hintsUsed * 3);
        if (pointsGained < 0) pointsGained = 0;

        streak++;
        if (streak >= 2) {
            let bonus = (streak - 1) * 5;
            pointsGained += bonus;
            streakCounterEl.textContent = `🔥 Chuỗi x${streak} (+${bonus})`;
            streakCounterEl.style.display = 'inline-block';
            streakCounterEl.style.transform = 'scale(1.1)';
            setTimeout(() => { streakCounterEl.style.transform = 'scale(1)'; }, 200);
        }
        score += pointsGained;
        
        feedbackArea.textContent = correctMessages[Math.floor(Math.random() * correctMessages.length)];
        feedbackArea.className = 'feedback-correct';
        answerDisplay.classList.add('correct');
        
        if (currentQuestion.ipa) {
            ipaDisplay.textContent = currentQuestion.ipa;
        }

        document.getElementById('game-actions').style.display = 'none';
        document.getElementById('post-answer-actions').style.display = 'flex';

        hintBtn.disabled = true;
        
        if (currentQuestion.example) {
            extraInfoArea.innerHTML = `
                <p style="margin: 0; font-weight: bold;">${currentQuestion.example.en}</p>
                <p style="margin: 0; font-style: italic;">${currentQuestion.example.vi}</p>
            `;
            extraInfoArea.style.display = 'block';
        }
        
        updateCounters();
    }

    function handleIncorrectAnswer() {
        incorrectSound.currentTime = 0;
        if(!isMuted) incorrectSound.play();
        
        streak = 0;
        streakCounterEl.style.display = 'none';
        feedbackArea.textContent = incorrectMessages[Math.floor(Math.random() * incorrectMessages.length)];
        feedbackArea.className = 'feedback-incorrect';
        answerDisplay.classList.add('incorrect');
        setTimeout(() => answerDisplay.classList.remove('incorrect'), 500);
    }

    function nextQuestion() {
        currentQuestionIndex++;
        if (currentQuestionIndex < shuffledVocabulary.length) {
            loadQuestion();
        } else {
            endQuiz();
        }
    }
    
    function endQuiz() {
        bgMusic.pause();
        screens.game.style.display = 'none';
        screens.end.style.display = 'block';
        document.getElementById('final-score').textContent = `Điểm cuối cùng của bạn: ${score}`;
    }

    function updateCounters() {
        scoreCounterEl.textContent = `Điểm: ${score}`;
        const totalQuestions = shuffledVocabulary.length;
        if (totalQuestions > 0) {
            const progress = (currentQuestionIndex / totalQuestions) * 100;
            progressBar.style.width = `${progress}%`;
            progressBar.textContent = `${currentQuestionIndex}/${totalQuestions}`;
        }
    }

    function toggleMute() {
        isMuted = !isMuted;
        bgMusic.muted = isMuted;
        correctSound.muted = isMuted;
        incorrectSound.muted = isMuted;
        muteBtn.textContent = isMuted ? '🔇' : '🔊';
        if (!isMuted && currentTopic) {
            bgMusic.play();
        }
    }

    function undoLastLetter() {
        if (userAnswerLetters.length > 0) {
            userAnswerLetters.pop();
            const lastButton = selectedLetterButtons.pop();
            if (lastButton) {
                lastButton.disabled = false;
            }
            updateAnswerDisplay();
        }
    }

    function retryQuestion() {
        selectedLetterButtons.forEach(button => {
            button.disabled = false;
        });
        userAnswerLetters = [];
        selectedLetterButtons = [];
        updateAnswerDisplay();
        feedbackArea.innerHTML = '';
        answerDisplay.classList.remove('incorrect');
    }

    function giveHint() {
        const correctAnswer = shuffledVocabulary[currentQuestionIndex].word.replace(/\s/g, '');
        const currentAnswer = userAnswerLetters.join('');

        for (let i = 0; i < correctAnswer.length; i++) {
            if (i >= currentAnswer.length || currentAnswer[i].toLowerCase() !== correctAnswer[i].toLowerCase()) {
                const hintLetter = correctAnswer[i];
                
                const availableButton = Array.from(wordsContainer.children).find(
                    btn => btn.textContent.toLowerCase() === hintLetter.toLowerCase() && !btn.disabled
                );

                if (availableButton) {
                    selectLetter(hintLetter, availableButton);
                    hintsUsed++;
                    score -= 3;
                    if (score < 0) score = 0;
                    updateCounters();
                }
                break;
            }
        }

        if (userAnswerLetters.length >= correctAnswer.length - 1) {
            hintBtn.disabled = true;
        }
    }

    function speakTheWord() {
        const wordToSpeak = shuffledVocabulary[currentQuestionIndex].word;
        const utterance = new SpeechSynthesisUtterance(wordToSpeak);
        utterance.lang = 'en-US';
        window.speechSynthesis.speak(utterance);
    }

    function recordPronunciation() {
        recordBtn.classList.add('recording');
        recordBtn.textContent = "Đang nghe... 🎙️";
        recordBtn.disabled = true;
        recognitionFeedback.innerHTML = '';
        recognition.start();
    }
    
    function calculateSimilarity(str1, str2) {
        const longer = str1.length > str2.length ? str1 : str2;
        const shorter = str1.length > str2.length ? str2 : str1;
        const longerLength = longer.length;
        if (longerLength === 0) return 1.0;
        const distance = (longerLength - levenshteinDistance(longer, shorter)) / longerLength;
        return distance * 100;
    }

    function levenshteinDistance(a, b) {
        const matrix = [];
        for (let i = 0; i <= b.length; i++) { matrix[i] = [i]; }
        for (let j = 0; j <= a.length; j++) { matrix[0][j] = j; }
        for (let i = 1; i <= b.length; i++) {
            for (let j = 1; j <= a.length; j++) {
                if (b.charAt(i - 1) === a.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
                }
            }
        }
        return matrix[b.length][a.length];
    }
    
    if (SpeechRecognition) {
        recognition.onresult = (event) => {
            const spokenText = event.results[0][0].transcript.toLowerCase().trim();
            const correctText = shuffledVocabulary[currentQuestionIndex].word.toLowerCase();
            const similarity = calculateSimilarity(spokenText, correctText);
            let feedbackHTML = `Bạn đã đọc: "<strong>${spokenText}</strong>"<br>`;
            if (similarity >= 75) {
                feedbackHTML += `<span class="feedback-good">Nhận xét: Rất tốt! (${similarity.toFixed(0)}%)</span>`;
            } else {
                feedbackHTML += `<span class="feedback-retry">Nhận xét: Cần luyện thêm! (${similarity.toFixed(0)}%)</span>`;
            }
            recognitionFeedback.innerHTML = feedbackHTML;
        };
        recognition.onerror = (event) => {
            recognitionFeedback.innerHTML = `<span class="feedback-incorrect">Lỗi: Không thể nhận dạng giọng nói.</span>`;
            console.error('Speech recognition error:', event.error);
        };
        recognition.onend = () => {
            recordBtn.classList.remove('recording');
            recordBtn.textContent = "Thu âm 🎙️";
            recordBtn.disabled = false;
        };
    }

    // --- Gán sự kiện cho các nút ---
    startBtn.addEventListener('click', showTopicScreen);
    checkBtn.addEventListener('click', checkAnswer);
    nextBtn.addEventListener('click', nextQuestion);
    document.getElementById('restart-btn').addEventListener('click', showTopicScreen);
    muteBtn.addEventListener('click', toggleMute);
    undoBtn.addEventListener('click', undoLastLetter);
    retryBtn.addEventListener('click', retryQuestion);
    hintBtn.addEventListener('click', giveHint);
    endBtn.addEventListener('click', endQuiz);
    speakBtn.addEventListener('click', speakTheWord);
    if (SpeechRecognition) {
        recordBtn.addEventListener('click', recordPronunciation);
    }
    volumeSlider.addEventListener('input', (e) => {
        const volume = e.target.value;
        bgMusic.volume = volume;
        correctSound.volume = volume;
        incorrectSound.volume = volume;
    });
});