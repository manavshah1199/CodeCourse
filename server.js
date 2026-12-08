// Node/Express version of codecourse.py so the app runs on Render's Node runtime.
// Render runs `yarn start`, which runs `node server.js`.
const express = require('express');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const ROOT = __dirname;

app.use(express.json());

// Allow cross-origin requests (same as flask_cors CORS(app))
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Simple in-memory storage (resets whenever the server restarts)
const users = {};
const tokens = {};

const DEFAULT_TUTOR_RESPONSES = [
  "I'm not sure about that one. Try asking about Python, Java, HTML, CSS, loops, variables, functions, or if statements.",
];

const KEYWORD_RESPONSES = {
  python: "Start with one line: print('Hello World!'). Run it, then change the text.",
  java: 'In Java, all code lives inside a class. To print, use System.out.println("Hi");',
  html: 'HTML is made of tags. For a big heading, try <h1>Hello</h1>.',
  css: 'CSS changes how a page looks. For example, h1 { color: blue; } turns headings blue.',
  loop: 'A loop runs the same code more than once. Try: for i in range(3): print(i)',
  variable: 'A variable is a name that holds a value. Try: age = 12, then print(age).',
  function: "A function is a block of code you can run by name. Try: def greet(): print('Hi')",
  if: "An if statement only runs its code when something is true. Try: if score > 10: print('Nice')",
};

const hashPassword = (password) =>
  crypto.createHash('sha256').update(password).digest('hex');
const generateToken = () => crypto.randomBytes(32).toString('base64url');

const body = (req) =>
  req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
const str = (value) => (typeof value === 'string' ? value : '');

app.post('/signup', (req, res) => {
  try {
    const data = body(req);
    const name = str(data.name).trim();
    const email = str(data.email).trim().toLowerCase();
    const password = str(data.password);
    const ageGroup = str(data.ageGroup);

    if (!name || name.length < 2)
      return res.status(400).json({ message: 'Name must be at least 2 characters long' });
    if (!email || !email.includes('@'))
      return res.status(400).json({ message: 'Please enter a valid email address' });
    if (password.length < 6)
      return res.status(400).json({ message: 'Password must be at least 6 characters long' });
    if (!ageGroup)
      return res.status(400).json({ message: 'Please select an age group' });
    if (users[email])
      return res.status(409).json({ message: 'An account with this email already exists' });

    users[email] = {
      name,
      email,
      password: hashPassword(password),
      age_group: ageGroup,
      created_at: new Date().toISOString(),
      progress: { python: 0, java: 0, html: 0, css: 0 },
    };

    console.log(`New user registered: ${email}`);
    return res.status(201).json({ message: 'Account created successfully!' });
  } catch (e) {
    console.error('Signup error:', e);
    return res.status(500).json({ message: 'Server error. Please try again.' });
  }
});

app.post('/login', (req, res) => {
  try {
    const data = body(req);
    const email = str(data.email).trim().toLowerCase();
    const password = str(data.password);

    if (!email || !password)
      return res.status(400).json({ message: 'Please provide email and password' });

    const user = users[email];
    if (!user || user.password !== hashPassword(password))
      return res.status(401).json({ message: 'Invalid email or password' });

    const token = generateToken();
    tokens[token] = email;

    console.log(`User logged in: ${email}`);
    return res.status(200).json({
      message: 'Login successful!',
      user: {
        name: user.name,
        email: user.email,
        age_group: user.age_group,
        progress: user.progress,
      },
      token,
    });
  } catch (e) {
    console.error('Login error:', e);
    return res.status(500).json({ message: 'Server error. Please try again.' });
  }
});

app.post('/forgot-password', (req, res) => {
  try {
    const email = str(body(req).email).trim().toLowerCase();
    if (!email || !email.includes('@'))
      return res.status(400).json({ message: 'Please enter a valid email address' });

    if (users[email]) console.log(`Password reset requested for: ${email}`);
    return res
      .status(200)
      .json({ message: 'If an account exists with this email, a reset link has been sent.' });
  } catch (e) {
    console.error('Forgot password error:', e);
    return res.status(500).json({ message: 'Server error. Please try again.' });
  }
});

app.post('/logout', (req, res) => {
  try {
    const token = str(body(req).token);
    if (tokens[token]) {
      delete tokens[token];
      console.log('User logged out');
    }
    return res.status(200).json({ message: 'Logged out successfully' });
  } catch (e) {
    console.error('Logout error:', e);
    return res.status(500).json({ message: 'Server error. Please try again.' });
  }
});

app.post('/ai-tutor', (req, res) => {
  try {
    const userInput = str(body(req).user_input).trim();
    if (!userInput)
      return res.status(400).json({ reply: 'Please enter a message so I can help you! ' });

    const lowered = userInput.toLowerCase();
    const match = Object.keys(KEYWORD_RESPONSES).find((k) => lowered.includes(k));
    const reply = match
      ? KEYWORD_RESPONSES[match]
      : DEFAULT_TUTOR_RESPONSES[Math.floor(Math.random() * DEFAULT_TUTOR_RESPONSES.length)];

    return res.json({ reply });
  } catch (e) {
    console.error('Tutor error:', e);
    return res.status(500).json({ reply: `Sorry! Something went wrong.  Error: ${e.message}` });
  }
});

// Bad JSON in a request body -> 400 instead of a crash page
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed')
    return res.status(400).json({ message: 'Invalid request body' });
  next(err);
});

app.get('/', (req, res) => res.sendFile(path.join(ROOT, 'codecourse.html')));

// Only serve front-end files (never server code, package files, .git, etc.)
const ALLOWED = new Set(['.html', '.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp']);
app.get('/*', (req, res) => {
  const filePath = path.normalize(path.join(ROOT, decodeURIComponent(req.path)));
  const ext = path.extname(filePath).toLowerCase();
  const blocked = filePath === path.join(ROOT, 'server.js') || !filePath.startsWith(ROOT + path.sep);
  if (blocked || !ALLOWED.has(ext) || filePath.includes(`${path.sep}node_modules${path.sep}`))
    return res.status(404).json({ message: 'Not found' });
  res.sendFile(filePath, (err) => {
    if (err && !res.headersSent) res.status(404).json({ message: 'Not found' });
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Code-JS-4U server running on port ${PORT}`);
});
