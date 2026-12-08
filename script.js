const API_BASE = window.location.origin.startsWith('http')
  ? window.location.origin
  : 'http://localhost:5000';

// Authentication functions
function checkAuthStatus() {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    
    if (token && user) {
        try {
            const userData = JSON.parse(user);
            document.getElementById('user-name').textContent = userData.name || 'Learner';
            document.getElementById('user-avatar').textContent = (userData.name || 'U').charAt(0).toUpperCase();
            document.getElementById('user-info').style.display = 'flex';
            document.getElementById('login-link').style.display = 'none';
        } catch {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            checkAuthStatus();
        }
    } else {
        // User is not logged in
        document.getElementById('user-info').style.display = 'none';
        document.getElementById('login-link').style.display = 'inline';
    }
}

function logout() {
    const token = localStorage.getItem('token');
    
    // Call logout endpoint
    if (token) {
        fetch(`${API_BASE}/logout`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ token })
        }).catch(error => {
            console.error('Logout error:', error);
        });
    }
    
    // Clear local storage
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    
    // Update UI
    checkAuthStatus();
    
    // Redirect to login page
    window.location.href = 'login.html';
}

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
  checkAuthStatus(); // Check authentication status
  setupCourseInteractions();
  setupChatFunctionality();
  setupMenu();
});

function setupMenu() {
  const toggle = document.getElementById('menu-toggle');
  const menu = document.getElementById('nav-menu');
  if (!toggle || !menu) return;

  toggle.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  menu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      menu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

// Setup course interactions
function setupCourseInteractions() {
  const courses = document.querySelectorAll('.course');
  courses.forEach(course => {
    course.addEventListener('click', function() {
      const courseId = this.id;
      startCourse(courseId);
    });
  });
}

// Start learning function
function startLearning() {
  document.getElementById('courses').scrollIntoView({ behavior: 'smooth' });
}

// Start specific course
function startCourse(courseId) {
  const coursePages = {
    python: 'python-course.html',
    java: 'java-course.html',
    scratch: 'scratch-course.html',
    html: 'html-course.html'
  };
  if (coursePages[courseId]) window.location.href = coursePages[courseId];
}

// Setup chat functionality
function setupChatFunctionality() {
  const userInput = document.getElementById('user-input');
  const sendButton = document.querySelector('#ai-tutor button');
  
  if (userInput) {
    userInput.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') {
        sendMessage();
      }
    });
  }
  
  if (sendButton) {
    sendButton.addEventListener('click', sendMessage);
  }
}

// Send message to AI tutor (uses real backend)
function sendMessage() {
  const userInput = document.getElementById('user-input');
  const chatLog = document.getElementById('chat-log');
  
  if (!userInput || !chatLog) return;
  
  const message = userInput.value.trim();
  if (!message) return;
  
  addMessageToChat('user', message);
  userInput.value = '';

  // Ask the tutor endpoint on the server
  fetch(`${API_BASE}/ai-tutor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_input: message })
  })
    .then(res => res.json())
    .then(data => {
      addMessageToChat('ai', data.reply);
    })
    .catch(err => {
      console.error(err);
      addMessageToChat('ai', "Couldn't reach the tutor. Try again in a minute.");
    });
}

// Add message to chat
function addMessageToChat(sender, message) {
  const chatLog = document.getElementById('chat-log');
  if (!chatLog) return;
  
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${sender}-message`;
  const content = document.createElement('div');
  content.className = 'message-content';
  const label = document.createElement('strong');
  label.textContent = sender === 'user' ? 'You' : 'Tutor';
  const text = document.createElement('p');
  text.textContent = message;
  content.append(label, text);
  messageDiv.appendChild(content);
  
  chatLog.appendChild(messageDiv);
  chatLog.scrollTop = chatLog.scrollHeight;
}

// Add some CSS for the chat messages
const style = document.createElement('style');
style.textContent = `
  .message {
    margin: 10px 0;
    padding: 10px;
    border-radius: 10px;
  }
  
  .user-message {
    background: #667eea;
    color: white;
    margin-left: 20%;
  }
  
  .ai-message {
    background: #f0f0f0;
    color: #333;
    margin-right: 20%;
  }
`;
document.head.appendChild(style);
