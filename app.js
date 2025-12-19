document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const taskInput = document.getElementById('task-input');
    const taskDue = document.getElementById('task-due');
    const taskPriority = document.getElementById('task-priority');
    const addBtn = document.getElementById('add-btn');
    const voiceInputBtn = document.getElementById('voice-input-btn');
    const taskList = document.getElementById('task-list');
    const emptyState = document.querySelector('.empty-state');
    const filterBtns = document.querySelectorAll('.filter-btn');
    const taskSearch = document.getElementById('task-search');
    const demoBtn = document.getElementById('demo-btn');
    const weatherWidget = document.getElementById('weather-widget');
    const weatherTemp = document.getElementById('weather-temp');
    const motivationalText = document.getElementById('motivational-text');
    const quoteAuthor = document.getElementById('quote-author');
    const productivityBar = document.getElementById('productivity-bar');
    const productivityText = document.getElementById('productivity-text');
    const notificationSound = document.getElementById('notification-sound');
    const currentDate = document.getElementById('current-date');
    const currentTime = document.getElementById('current-time');
    const totalTasksSpan = document.getElementById('total-tasks');
    const completedTasksSpan = document.getElementById('completed-tasks');
    const pendingTasksSpan = document.getElementById('pending-tasks');
    const overdueTasksSpan = document.getElementById('overdue-tasks');

    // Initialize tasks array from localStorage or empty array
    let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
    let currentFilter = 'all';
    let recognition;

    // Initialize the app
    function init() {
        updateDateTime();
        setInterval(updateDateTime, 1000);
        renderTasks();
        setupEventListeners();
        checkDueTasks();
        setInterval(checkDueTasks, 60000); // Check every minute
        fetchWeather();
        setInterval(fetchWeather, 3600000); // Update every hour
        loadMotivationalQuote();
        setupVoiceRecognition();
    }

    // Update current date and time
    function updateDateTime() {
        const now = new Date();
        currentDate.textContent = now.toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
        currentTime.textContent = now.toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit',
            second: '2-digit'
        });
        
        // Set minimum datetime for due date input
        const nowISO = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        taskDue.min = nowISO;
    }

    // Set up event listeners
    function setupEventListeners() {
        addBtn.addEventListener('click', addTask);
        taskInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') addTask();
        });

        filterBtns.forEach(btn => {
            btn.addEventListener('click', function() {
                filterBtns.forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                currentFilter = this.dataset.filter;
                renderTasks();
            });
        });

        taskSearch.addEventListener('input', function() {
            renderTasks();
        });

        demoBtn.addEventListener('click', loadDemoTasks);
        weatherWidget.addEventListener('click', fetchWeather);
    }

    // Setup voice recognition
    function setupVoiceRecognition() {
        if ('webkitSpeechRecognition' in window) {
            recognition = new webkitSpeechRecognition();
            recognition.continuous = false;
            recognition.interimResults = false;
            
            recognition.onstart = function() {
                voiceInputBtn.innerHTML = '<i class="fas fa-microphone-slash"></i>';
                voiceInputBtn.style.color = 'var(--danger-color)';
                showNotification('Listening... Speak now!', 'info');
            };
            
            recognition.onresult = function(event) {
                const transcript = event.results[0][0].transcript;
                taskInput.value = transcript;
                voiceInputBtn.innerHTML = '<i class="fas fa-microphone"></i>';
                voiceInputBtn.style.color = 'var(--primary-color)';
                showNotification('Voice input captured!', 'success');
            };
            
            recognition.onerror = function(event) {
                voiceInputBtn.innerHTML = '<i class="fas fa-microphone"></i>';
                voiceInputBtn.style.color = 'var(--primary-color)';
                showNotification('Voice input failed. Please try again.', 'danger');
            };
            
            voiceInputBtn.addEventListener('click', function() {
                if (voiceInputBtn.innerHTML.includes('fa-microphone')) {
                    recognition.start();
                } else {
                    recognition.stop();
                    voiceInputBtn.innerHTML = '<i class="fas fa-microphone"></i>';
                    voiceInputBtn.style.color = 'var(--primary-color)';
                }
            });
        } else {
            voiceInputBtn.style.display = 'none';
        }
    }

    // Add a new task
    function addTask() {
        const text = taskInput.value.trim();
        const due = taskDue.value;
        const priority = taskPriority.value;
        
        if (text) {
            const newTask = {
                id: Date.now(),
                text,
                completed: false,
                due: due || null,
                priority,
                createdAt: new Date().toISOString(),
                notified: false
            };
            
            tasks.push(newTask);
            saveTasks();
            renderTasks();
            taskInput.value = '';
            taskDue.value = '';
            taskPriority.value = 'normal';
            
            // Show notification if due date is set
            if (due) {
                showNotification(`Task "${truncateText(text, 20)}" added with due date!`, 'info');
            } else {
                showNotification(`Task "${truncateText(text, 20)}" added!`, 'success');
            }
            
            // Focus back on input
            taskInput.focus();
        }
    }

    // Render tasks based on current filter and search
    function renderTasks() {
        taskList.innerHTML = '';
        
        const searchTerm = taskSearch.value.toLowerCase();
        
        const filteredTasks = tasks.filter(task => {
            // Filter by search term
            if (searchTerm && !task.text.toLowerCase().includes(searchTerm)) {
                return false;
            }
            
            // Filter by status
            if (currentFilter === 'completed') return task.completed;
            if (currentFilter === 'pending') return !task.completed;
            if (currentFilter === 'overdue') {
                if (task.completed) return false;
                const now = new Date();
                const dueDate = task.due ? new Date(task.due) : null;
                return dueDate && dueDate < now;
            }
            return true;
        });
        
        if (filteredTasks.length === 0) {
            emptyState.style.display = 'block';
        } else {
            emptyState.style.display = 'none';
            filteredTasks.forEach(task => {
                const taskItem = createTaskElement(task);
                taskList.appendChild(taskItem);
            });
        }
        
        updateTaskStats();
        updateProductivity();
    }

    // Create task element
    function createTaskElement(task) {
        const taskItem = document.createElement('li');
        taskItem.className = `task-item ${task.completed ? 'completed' : 'pending'} ${task.priority === 'urgent' ? 'urgent' : ''}`;
        taskItem.dataset.id = task.id;
        
        // Check if task is overdue
        const now = new Date();
        const dueDate = task.due ? new Date(task.due) : null;
        const isOverdue = dueDate && !task.completed && dueDate < now;
        
        if (isOverdue) {
            taskItem.classList.add('overdue');
        }
        
        // Priority class
        const priorityClass = `priority-${task.priority}`;
        
        taskItem.innerHTML = `
            <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''}>
            <span class="task-text ${task.completed ? 'completed' : ''}">${task.text}</span>
            <div class="task-meta">
                ${task.due ? `
                    <span class="task-due ${isOverdue ? 'overdue' : ''}">
                        <i class="far fa-clock"></i> ${formatDueDate(task.due)}
                    </span>
                ` : '<span></span>'}
                <span class="task-priority ${priorityClass}">${task.priority}</span>
            </div>
            <div class="task-actions">
                <button class="edit-btn" title="Edit"><i class="fas fa-edit"></i></button>
                <button class="delete-btn" title="Delete"><i class="fas fa-trash"></i></button>
            </div>
        `;
        
        // Add event listeners to the new elements
        const checkbox = taskItem.querySelector('.task-checkbox');
        const editBtn = taskItem.querySelector('.edit-btn');
        const deleteBtn = taskItem.querySelector('.delete-btn');
        
        checkbox.addEventListener('change', () => toggleTaskCompletion(task.id));
        editBtn.addEventListener('click', () => editTask(task.id));
        deleteBtn.addEventListener('click', () => deleteTask(task.id));
        
        return taskItem;
    }

    // Toggle task completion status
    function toggleTaskCompletion(id) {
        tasks = tasks.map(task => {
            if (task.id === id) {
                const wasCompleted = task.completed;
                task.completed = !task.completed;
                
                // Show notification if task was marked as completed
                if (!wasCompleted && task.completed) {
                    showNotification(`Task "${truncateText(task.text, 20)}" completed!`, 'success');
                    triggerConfetti();
                }
            }
            return task;
        });
        
        saveTasks();
        renderTasks();
    }

    // Edit task
    function editTask(id) {
        const task = tasks.find(task => task.id === id);
        if (!task) return;
        
        const newText = prompt('Edit your task:', task.text);
        if (newText !== null && newText.trim() !== '') {
            task.text = newText.trim();
            
            const newDue = prompt('Edit due date/time (leave empty to remove):', task.due || '');
            if (newDue !== null) {
                task.due = newDue.trim() || null;
            }
            
            const newPriority = prompt('Edit priority (normal/high/urgent):', task.priority);
            if (newPriority !== null && ['normal', 'high', 'urgent'].includes(newPriority.toLowerCase())) {
                task.priority = newPriority.toLowerCase();
            }
            
            saveTasks();
            renderTasks();
            showNotification('Task updated successfully!', 'info');
        }
    }

    // Delete task
    function deleteTask(id) {
        if (confirm('Are you sure you want to delete this task?')) {
            tasks = tasks.filter(task => task.id !== id);
            saveTasks();
            renderTasks();
            showNotification('Task deleted!', 'warning');
        }
    }

    // Save tasks to localStorage
    function saveTasks() {
        localStorage.setItem('tasks', JSON.stringify(tasks));
    }

    // Update task statistics
    function updateTaskStats() {
        const total = tasks.length;
        const completed = tasks.filter(task => task.completed).length;
        const pending = total - completed;
        
        const now = new Date();
        const overdue = tasks.filter(task => {
            if (task.completed) return false;
            const dueDate = task.due ? new Date(task.due) : null;
            return dueDate && dueDate < now;
        }).length;
        
        totalTasksSpan.textContent = total;
        completedTasksSpan.textContent = completed;
        pendingTasksSpan.textContent = pending;
        overdueTasksSpan.textContent = overdue;
    }

    // Update productivity progress
    function updateProductivity() {
        const total = tasks.length;
        const completed = tasks.filter(task => task.completed).length;
        
        let productivity = 0;
        if (total > 0) {
            productivity = Math.round((completed / total) * 100);
        }
        
        productivityBar.style.setProperty('--progress-width', `${productivity}%`);
        productivityText.textContent = `${productivity}% Productivity`;
        
        // Change color based on productivity
        if (productivity >= 75) {
            productivityBar.style.background = 'linear-gradient(90deg, var(--success-color) 0%, var(--secondary-color) 100%)';
        } else if (productivity >= 50) {
            productivityBar.style.background = 'linear-gradient(90deg, var(--warning-color) 0%, #fdcb6e 100%)';
        } else {
            productivityBar.style.background = 'linear-gradient(90deg, var(--danger-color) 0%, #ff7675 100%)';
        }
    }

    // Format due date for display
    function formatDueDate(dueString) {
        const dueDate = new Date(dueString);
        const now = new Date();
        
        // If due date is today, show time only
        if (dueDate.toDateString() === now.toDateString()) {
            return `Today ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        }
        
        // If due date is tomorrow, show "Tomorrow"
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        if (dueDate.toDateString() === tomorrow.toDateString()) {
            return `Tomorrow ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        }
        
        // If due date is within 7 days, show day name
        const nextWeek = new Date(now);
        nextWeek.setDate(nextWeek.getDate() + 7);
        if (dueDate < nextWeek) {
            return `${dueDate.toLocaleDateString([], { weekday: 'short' })} ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        }
        
        // Otherwise show date and time
        return dueDate.toLocaleString([], { 
            month: 'short', 
            day: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    }

    // Show notification
    function showNotification(message, type = 'info') {
        // Play notification sound
        if (notificationSound) {
            notificationSound.play().catch(e => console.log('Audio play failed:', e));
        }
        
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        
        let icon = '';
        switch(type) {
            case 'success': icon = '<i class="fas fa-check-circle"></i>'; break;
            case 'warning': icon = '<i class="fas fa-exclamation-triangle"></i>'; break;
            case 'danger': icon = '<i class="fas fa-times-circle"></i>'; break;
            default: icon = '<i class="fas fa-info-circle"></i>';
        }
        
        notification.innerHTML = `${icon} ${message}`;
        
        document.body.appendChild(notification);
        
        // Remove notification after 3 seconds
        setTimeout(() => {
            notification.classList.add('fade-out');
            setTimeout(() => notification.remove(), 500);
        }, 3000);
    }

    // Check for due tasks and show notifications
    function checkDueTasks() {
        const now = new Date();
        
        tasks.forEach(task => {
            if (!task.due || task.completed) return;
            
            const dueDate = new Date(task.due);
            const timeDiff = dueDate - now;
            const minutesDiff = Math.floor(timeDiff / (1000 * 60));
            
            // Notify if task is due within 15 minutes
            if (minutesDiff > 0 && minutesDiff <= 15 && !task.notified) {
                showNotification(`Task "${truncateText(task.text, 20)}" is due in ${minutesDiff} minutes!`, 'warning');
                task.notified = true;
                saveTasks();
            }
            
            // Notify if task is overdue
            if (timeDiff < 0 && !task.notified) {
                showNotification(`Task "${truncateText(task.text, 20)}" is overdue!`, 'danger');
                task.notified = true;
                saveTasks();
            }
        });
    }

    // Fetch weather data
    function fetchWeather() {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                async position => {
                    const { latitude, longitude } = position.coords;
                    try {
                        // In a real app, you would call a weather API here
                        // This is a mock implementation for demonstration
                        weatherWidget.innerHTML = '<i class="fas fa-sync-alt fa-spin"></i>';
                        
                        // Simulate API call delay
                        await new Promise(resolve => setTimeout(resolve, 1000));
                        
                        // Mock weather data
                        const temp = Math.floor(Math.random() * 15) + 15; // Random temp between 15-30°C
                        weatherTemp.textContent = `${temp}°C`;
                        weatherWidget.innerHTML = `<i class="fas fa-cloud-sun"></i> ${temp}°C`;
                        
                        showNotification('Weather updated!', 'success');
                    } catch (error) {
                        console.error('Weather fetch error:', error);
                        weatherWidget.innerHTML = '<i class="fas fa-cloud-sun"></i> --°C';
                        showNotification('Failed to fetch weather', 'danger');
                    }
                },
                error => {
                    console.error('Geolocation error:', error);
                    weatherWidget.innerHTML = '<i class="fas fa-cloud-sun"></i> --°C';
                }
            );
        } else {
            weatherWidget.style.display = 'none';
        }
    }

    // Load motivational quote
    function loadMotivationalQuote() {
        const quotes = [
            { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
            { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
            { text: "Productivity is never an accident. It is always the result of a commitment to excellence, intelligent planning, and focused effort.", author: "Paul J. Meyer" },
            { text: "The key is not to prioritize what's on your schedule, but to schedule your priorities.", author: "Stephen Covey" },
            { text: "Small daily improvements are the key to staggering long-term results.", author: "Unknown" },
            { text: "Focus on being productive instead of busy.", author: "Tim Ferriss" }
        ];
        
        const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
        motivationalText.textContent = `"${randomQuote.text}"`;
        quoteAuthor.textContent = `- ${randomQuote.author}`;
    }

    // Load demo tasks
    function loadDemoTasks() {
        if (tasks.length > 0 && !confirm('This will replace your current tasks with demo tasks. Continue?')) {
            return;
        }
        
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const nextWeek = new Date(now);
        nextWeek.setDate(nextWeek.getDate() + 7);
        
        tasks = [
            {
                id: 1,
                text: "Complete project presentation",
                completed: false,
                due: tomorrow.toISOString().slice(0, 16),
                priority: "high",
                createdAt: new Date().toISOString(),
                notified: false
            },
            {
                id: 2,
                text: "Buy groceries",
                completed: true,
                due: null,
                priority: "normal",
                createdAt: new Date().toISOString(),
                notified: false
            },
            {
                id: 3,
                text: "Call client for feedback",
                completed: false,
                due: nextWeek.toISOString().slice(0, 16),
                priority: "normal",
                createdAt: new Date().toISOString(),
                notified: false
            },
            {
                id: 4,
                text: "Fix critical bug in code",
                completed: false,
                due: now.toISOString().slice(0, 16),
                priority: "urgent",
                createdAt: new Date().toISOString(),
                notified: false
            },
            {
                id: 5,
                text: "Schedule team meeting",
                completed: false,
                due: null,
                priority: "normal",
                createdAt: new Date().toISOString(),
                notified: false
            }
        ];
        
        saveTasks();
        renderTasks();
        showNotification('Demo tasks loaded!', 'success');
    }

    // Trigger confetti effect
    function triggerConfetti() {
        const canvas = document.getElementById('confetti-canvas');
        if (!canvas) return;
        
        canvas.confetti = canvas.confetti || confetti.create(canvas, { resize: true });
        
        canvas.confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 }
        });
    }

    // Confetti library
    const confetti = {
        create: function(canvas, opts) {
            const ctx = canvas.getContext('2d');
            let particles = [];
            let width = canvas.width = window.innerWidth;
            let height = canvas.height = window.innerHeight;
            let lastTime = 0;
            
            // Handle resize
            window.addEventListener('resize', function() {
                width = canvas.width = window.innerWidth;
                height = canvas.height = window.innerHeight;
            });
            
            // Particle constructor
            function Particle(x, y, color) {
                this.x = x;
                this.y = y;
                this.color = color;
                this.velocity = {
                    x: (Math.random() - 0.5) * 8,
                    y: (Math.random() - 0.5) * 8
                };
                this.radius = Math.random() * 4 + 1;
                this.life = 100;
                this.decay = Math.random() * 0.1 + 0.01;
                this.angle = Math.random() * Math.PI * 2;
                this.spin = (Math.random() - 0.5) * 0.2;
            }
            
            // Update particle
            Particle.prototype.update = function() {
                this.velocity.y += 0.05;
                this.x += this.velocity.x;
                this.y += this.velocity.y;
                this.angle += this.spin;
                this.life -= this.decay;
            };
            
            // Draw particle
            Particle.prototype.draw = function() {
                ctx.save();
                ctx.translate(this.x, this.y);
                ctx.rotate(this.angle);
                ctx.fillStyle = this.color;
                ctx.fillRect(-this.radius, -this.radius, this.radius * 2, this.radius * 2);
                ctx.restore();
            };
            
            // Animation loop
            function animate(currentTime) {
                if (!lastTime) lastTime = currentTime;
                const deltaTime = currentTime - lastTime;
                lastTime = currentTime;
                
                ctx.clearRect(0, 0, width, height);
                
                for (let i = particles.length - 1; i >= 0; i--) {
                    particles[i].update();
                    particles[i].draw();
                    
                    if (particles[i].life <= 0) {
                        particles.splice(i, 1);
                    }
                }
                
                if (particles.length > 0) {
                    requestAnimationFrame(animate);
                }
            }
            
            // Public method to trigger confetti
            return function(options) {
                options = options || {};
                const count = options.particleCount || 50;
                const colors = options.colors || ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'];
                const origin = options.origin || { x: 0.5, y: 0.5 };
                
                for (let i = 0; i < count; i++) {
                    const x = width * origin.x;
                    const y = height * origin.y;
                    const color = colors[Math.floor(Math.random() * colors.length)];
                    particles.push(new Particle(x, y, color));
                }
                
                if (particles.length > 0) {
                    requestAnimationFrame(animate);
                }
            };
        }
    };

    // Helper function to truncate text
    function truncateText(text, maxLength) {
        return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
    }

    // Initialize the app
    init();
});