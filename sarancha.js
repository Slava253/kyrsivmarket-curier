class SaranchaAssistant {
    constructor() {
        this.name = "соранча";
        this.isListening = false;
        this.isProcessing = false;
        this.permissionGranted = false;
        this.recognition = null;
        this.mediaStream = null;
        
        // DOM элементы
        this.statusDiv = null;
        this.micButton = null;
        this.statusIndicator = null;
        this.pulseRing = null;
        
        this.init();
    }
    
    init() {
        // Ждём загрузки DOM
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.setupDOM());
        } else {
            this.setupDOM();
        }
    }
    
    setupDOM() {
        this.statusDiv = document.getElementById('sarancha-status');
        this.micButton = document.getElementById('enable-microphone');
        this.statusIndicator = document.querySelector('.status-indicator');
        this.pulseRing = document.getElementById('pulse-ring');
        
        if (this.micButton) {
            this.micButton.addEventListener('click', () => this.requestMicrophonePermission());
        }
        
        this.updateStatus('⚡ Нажмите кнопку, чтобы дать доступ к микрофону', 'inactive');
    }
    
    updateStatus(message, type = 'info') {
        const statusText = this.statusDiv?.querySelector('.status-text');
        if (statusText) {
            statusText.textContent = message;
            statusText.className = `status-text ${type}`;
        }
        
        if (this.statusIndicator) {
            if (type === 'active') {
                this.statusIndicator.classList.add('active');
            } else {
                this.statusIndicator.classList.remove('active');
            }
        }
        
        console.log('[Соранча]', message);
    }
    
    async requestMicrophonePermission() {
        if (this.permissionGranted) {
            this.updateStatus('✅ Микрофон уже разрешён. Помощник активен!', 'success');
            return;
        }
        
        this.updateStatus('🎤 Запрос доступа к микрофону...', 'info');
        
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.mediaStream = stream;
            this.permissionGranted = true;
            
            // Останавливаем треки
            stream.getTracks().forEach(track => track.stop());
            
            this.updateStatus('✅ Доступ получен! Скажите "Соранча" для активации', 'success');
            
            // Блокируем кнопку после успеха
            if (this.micButton) {
                this.micButton.disabled = true;
                this.micButton.style.opacity = '0.6';
                this.micButton.innerHTML = '<span class="button-icon">✅</span><span class="button-text">Микрофон разрешён</span>';
            }
            
            this.startListening();
            
        } catch (error) {
            console.error('Permission error:', error);
            let errorMessage = '❌ Ошибка доступа к микрофону. ';
            
            if (error.name === 'NotAllowedError') {
                errorMessage += 'Пожалуйста, разрешите доступ в настройках браузера.';
            } else if (error.name === 'NotFoundError') {
                errorMessage += 'Микрофон не обнаружен.';
            } else {
                errorMessage += 'Попробуйте перезагрузить страницу.';
            }
            
            this.updateStatus(errorMessage, 'error');
        }
    }
    
    startListening() {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            this.updateStatus('❌ Ваш браузер не поддерживает голосовое распознавание', 'error');
            return;
        }
        
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();
        
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = 'ru-RU';
        this.recognition.maxAlternatives = 1;
        
        this.recognition.onstart = () => {
            this.updateStatus('🎤 Помощник слушает... Назовите "Соранча"', 'active');
            if (this.pulseRing) {
                this.pulseRing.classList.add('listening');
            }
        };
        
        this.recognition.onresult = (event) => {
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript.trim().toLowerCase();
                
                if (event.results[i].isFinal) {
                    console.log('Распознано:', transcript);
                    
                    // Проверка на имя
                    if (transcript.includes(this.name)) {
                        this.onWakeWordDetected();
                    } 
                    // Если в режиме обработки команды
                    else if (this.isProcessing) {
                        this.processCommand(transcript);
                        this.isProcessing = false;
                    }
                }
            }
        };
        
        this.recognition.onerror = (event) => {
            console.error('Ошибка:', event.error);
            if (event.error === 'not-allowed') {
                this.updateStatus('❌ Нет доступа к микрофону. Перезагрузите страницу и разрешите доступ.', 'error');
            } else if (event.error === 'network') {
                this.updateStatus('⚠️ Проблема с сетью. Проверьте соединение.', 'error');
                setTimeout(() => this.restartListening(), 3000);
            }
        };
        
        this.recognition.onend = () => {
            console.log('Распознавание остановлено');
            if (this.permissionGranted) {
                // Перезапускаем, если разрешение есть
                setTimeout(() => this.restartListening(), 1000);
            }
            if (this.pulseRing) {
                this.pulseRing.classList.remove('listening');
            }
        };
        
        this.recognition.start();
    }
    
    restartListening() {
        if (this.recognition && this.permissionGranted) {
            try {
                this.recognition.start();
            } catch (e) {
                console.log('Ожидание перезапуска...');
            }
        }
    }
    
    onWakeWordDetected() {
        if (this.isProcessing) return;
        
        this.isProcessing = true;
        this.playBeep();
        this.updateStatus('🦗 Да, я здесь! Говорите команду...', 'active');
        
        setTimeout(() => {
            this.updateStatus('🎤 Слушаю вашу команду...', 'active');
        }, 500);
    }
    
    playBeep() {
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            
            oscillator.frequency.value = 880;
            gainNode.gain.value = 0.15;
            
            oscillator.start();
            gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.3);
            oscillator.stop(audioCtx.currentTime + 0.3);
            
            audioCtx.resume();
        } catch(e) {
            console.log('Beep error:', e);
        }
    }
    
    processCommand(command) {
        console.log('Команда:', command);
        this.updateStatus(`🤖 Обработка: "${command}"`, 'info');
        
        // Умная обработка команд
        if (command.includes('время') || command.includes('сколько времени') || command.includes('часы')) {
            this.answerTime();
        }
        else if (command.includes('погода') || command.includes('на улице') || command.includes('температура')) {
            this.answerWeather();
        }
        else if (command.includes('ютуб') || (command.includes('открой') && command.includes('youtube'))) {
            window.open('https://youtube.com', '_blank');
            this.speak('Открываю YouTube');
        }
        else if (command.includes('калькулятор')) {
            window.open('https://calculator.com', '_blank');
            this.speak('Открываю калькулятор');
        }
        else if (command.includes('шутку') || command.includes('анекдот') || command.includes('рассмеши')) {
            this.tellJoke();
        }
        else if (command.includes('привет') || command.includes('здравствуй')) {
            this.speak('Здравствуйте! Я Соранча, всегда готова помочь.');
        }
        else if (command.includes('кто тебя создал') || command.includes('твой создатель')) {
            this.speak('Меня создал талантливый разработчик. Я - умный голосовой помощник Соранча.');
        }
        else if (command.includes('спасибо') || command.includes('благодарю')) {
            this.speak('Пожалуйста! Всегда рада помочь.');
        }
        else if (command.includes('стоп') || command.includes('замолчи') || command.includes('хватит')) {
            this.speak('До свидания. Скажите "Соранча", когда я понадоблюсь.');
            this.isProcessing = false;
        }
        else {
            this.speak('Команда не распознана. Попробуйте сказать "Соранча, сколько времени?"');
        }
        
        // Возвращаемся в режим ожидания имени
        setTimeout(() => {
            this.isProcessing = false;
            this.updateStatus('🎤 Ожидаю имя "Соранча"...', 'active');
        }, 2000);
    }
    
    answerTime() {
        const now = new Date();
        const hours = now.getHours();
        const minutes = now.getMinutes();
        const timeStr = `${hours} ${minutes === 0 ? 'ровно' : minutes} ${this.getHourWord(hours)}`;
        this.speak(`Текущее время ${timeStr}`);
    }
    
    getHourWord(hours) {
        if (hours % 10 === 1 && hours % 100 !== 11) return 'час';
        if ([2,3,4].includes(hours % 10) && ![12,13,14].includes(hours % 100)) return 'часа';
        return 'часов';
    }
    
    answerWeather() {
        this.speak('Запрашиваю информацию о погоде...');
        
        // Пример реального API (раскомментируйте для использования)
        /*
        fetch('https://api.openweathermap.org/data/2.5/weather?q=Moscow&appid=YOUR_API_KEY&units=metric&lang=ru')
            .then(response => response.json())
            .then(data => {
                const temp = Math.round(data.main.temp);
                this.speak(`Сейчас ${temp} градусов, ${data.weather[0].description}`);
            })
            .catch(() => {
                this.speak('Не удалось получить погоду. Проверьте подключение к интернету.');
            });
        */
        
        // Демо-ответ
        setTimeout(() => {
            this.speak('По данным метеостанции, сегодня солнечно и тепло. Температура около 22 градусов.');
        }, 500);
    }
    
    tellJoke() {
        const jokes = [
            'Почему Соранча никогда не спит? Потому что она всё слышит!',
            'Как Соранча называет своего программиста? Хозяин шуршащих кодов.',
            'Сколько нужно программистов, чтобы поменять лампочку? Ни одного, это аппаратная проблема.',
            'Почему разработчики любят темный режим? Потому что свет привлекает баги.'
        ];
        const randomJoke = jokes[Math.floor(Math.random() * jokes.length)];
        this.speak(randomJoke);
    }
    
    speak(text) {
        if (!window.speechSynthesis) {
            console.log('Speech synthesis not supported');
            return;
        }
        
        window.speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'ru-RU';
        utterance.rate = 0.9;
        utterance.pitch = 1;
        utterance.volume = 1;
        
        utterance.onstart = () => {
            this.updateStatus(`🔊 Соранча: ${text}`, 'info');
        };
        
        utterance.onend = () => {
            console.log('Речь завершена');
        };
        
        window.speechSynthesis.speak(utterance);
    }
}

// Инициализация помощника
const assistant = new SaranchaAssistant();
