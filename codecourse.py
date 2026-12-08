from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import datetime
import hashlib
import random
import secrets

app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)

# Simple in-memory storage for users (in production, use a database)
users = {}
tokens = {}  # Store active tokens

DEFAULT_TUTOR_RESPONSES = [
    "I'm not sure about that one. Try asking about Python, Java, HTML, CSS, loops, variables, functions, or if statements."
]

KEYWORD_RESPONSES = {
    "python": "Start with one line: print('Hello World!'). Run it, then change the text.",
    "java": "In Java, all code lives inside a class. To print, use System.out.println(\"Hi\");",
    "html": "HTML is made of tags. For a big heading, try <h1>Hello</h1>.",
    "css": "CSS changes how a page looks. For example, h1 { color: blue; } turns headings blue.",
    "loop": "A loop runs the same code more than once. Try: for i in range(3): print(i)",
    "variable": "A variable is a name that holds a value. Try: age = 12, then print(age).",
    "function": "A function is a block of code you can run by name. Try: def greet(): print('Hi')",
    "if": "An if statement only runs its code when something is true. Try: if score > 10: print('Nice')",
}

# Authentication helper functions
def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

def generate_token():
    return secrets.token_urlsafe(32)

def verify_token(token):
    if token in tokens:
        user_email = tokens[token]
        if user_email in users:
            return user_email
    return None

# Authentication endpoints
@app.route('/signup', methods=['POST'])
def signup():
    try:
        data = request.get_json(silent=True) or {}
        if not isinstance(data, dict):
            data = {}
        name = data.get('name', '').strip()
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')
        age_group = data.get('ageGroup', '')
        
        # Validation
        if not name or len(name) < 2:
            return jsonify({'message': 'Name must be at least 2 characters long'}), 400
        
        if not email or '@' not in email:
            return jsonify({'message': 'Please enter a valid email address'}), 400
        
        if len(password) < 6:
            return jsonify({'message': 'Password must be at least 6 characters long'}), 400
        
        if not age_group:
            return jsonify({'message': 'Please select an age group'}), 400
        
        # Check if user already exists
        if email in users:
            return jsonify({'message': 'An account with this email already exists'}), 409
        
        # Create user
        hashed_password = hash_password(password)
        users[email] = {
            'name': name,
            'email': email,
            'password': hashed_password,
            'age_group': age_group,
            'created_at': datetime.datetime.now().isoformat(),
            'progress': {
                'python': 0,
                'java': 0,
                'html': 0,
                'css': 0
            }
        }
        
        print(f"New user registered: {email}")
        return jsonify({'message': 'Account created successfully!'}), 201
        
    except Exception as e:
        print(f"Signup error: {e}")
        return jsonify({'message': 'Server error. Please try again.'}), 500

@app.route('/login', methods=['POST'])
def login():
    try:
        data = request.get_json(silent=True) or {}
        if not isinstance(data, dict):
            data = {}
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')
        
        # Validation
        if not email or not password:
            return jsonify({'message': 'Please provide email and password'}), 400
        
        # Check if user exists
        if email not in users:
            return jsonify({'message': 'Invalid email or password'}), 401
        
        # Verify password
        hashed_password = hash_password(password)
        if users[email]['password'] != hashed_password:
            return jsonify({'message': 'Invalid email or password'}), 401
        
        # Generate token
        token = generate_token()
        tokens[token] = email
        
        # Return user data (without password)
        user_data = {
            'name': users[email]['name'],
            'email': users[email]['email'],
            'age_group': users[email]['age_group'],
            'progress': users[email]['progress']
        }
        
        print(f"User logged in: {email}")
        return jsonify({
            'message': 'Login successful!',
            'user': user_data,
            'token': token
        }), 200
        
    except Exception as e:
        print(f"Login error: {e}")
        return jsonify({'message': 'Server error. Please try again.'}), 500

@app.route('/forgot-password', methods=['POST'])
def forgot_password():
    try:
        data = request.get_json(silent=True) or {}
        if not isinstance(data, dict):
            data = {}
        email = data.get('email', '').strip().lower()
        
        if not email or '@' not in email:
            return jsonify({'message': 'Please enter a valid email address'}), 400
        
        if email not in users:
            # Don't reveal if email exists or not for security
            return jsonify({'message': 'If an account exists with this email, a reset link has been sent.'}), 200
        
        # In a real application, you would send an email here
        # For demo purposes, we'll just return success
        print(f"Password reset requested for: {email}")
        return jsonify({'message': 'If an account exists with this email, a reset link has been sent.'}), 200
        
    except Exception as e:
        print(f"Forgot password error: {e}")
        return jsonify({'message': 'Server error. Please try again.'}), 500

@app.route('/logout', methods=['POST'])
def logout():
    try:
        data = request.get_json(silent=True) or {}
        if not isinstance(data, dict):
            data = {}
        token = data.get('token', '')
        
        if token in tokens:
            del tokens[token]
            print("User logged out")
        
        return jsonify({'message': 'Logged out successfully'}), 200
        
    except Exception as e:
        print(f"Logout error: {e}")
        return jsonify({'message': 'Server error. Please try again.'}), 500

@app.route('/ai-tutor', methods=['POST'])
def handle_ai_tutor():
    try:
        data = request.get_json(silent=True) or {}
        if not isinstance(data, dict):
            data = {}
        user_input = data.get('user_input', '').strip()

        if not user_input:
            return jsonify({'reply': 'Please enter a message so I can help you! '}), 400

        print(f"Processing tutor input: {user_input}")

        lowered = user_input.lower()
        reply = None
        for keyword, response in KEYWORD_RESPONSES.items():
            if keyword in lowered:
                reply = response
                break

        if reply is None:
            reply = random.choice(DEFAULT_TUTOR_RESPONSES)

        print(f"Tutor response: {reply}")
        return jsonify({'reply': reply})

    except Exception as e:
        print(f"Tutor error: {e}")
        return jsonify({'reply': f'Sorry! Something went wrong.  Error: {str(e)}'}), 500

@app.route('/')
def home():
    return send_from_directory(app.static_folder, 'codecourse.html')

@app.route('/<path:filename>')
def serve_page(filename):
    if filename.endswith(('.html', '.css', '.js')):
        return send_from_directory(app.static_folder, filename)
    return jsonify({'message': 'Not found'}), 404

if __name__ == '__main__':
    print("Starting Code-JS-4U server...")
    app.run(host='0.0.0.0', port=5000, debug=True)
