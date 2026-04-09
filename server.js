const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const path = require('path');

const app = express();

// ---------------- MIDDLEWARE ----------------
app.use(express.static('public'));
app.use(bodyParser.json());

app.use(session({
    secret: 'secret123',
    resave: false,
    saveUninitialized: true
}));


// ---------------- TEMP DATABASE ----------------
let data = {
    users: [],
    events: []
};


// ---------------- SIGNUP ----------------
app.post('/signup', (req, res) => {
    const { username, password, role } = req.body;

    // check if user already exists
    const existingUser = data.users.find(u => u.username === username);
    if (existingUser) {
        return res.send({ message: "User already exists" });
    }

    data.users.push({
        username: username,
        password: password,
        role: role
    });

    res.send({ message: "User registered" });
});


// ---------------- LOGIN ----------------
app.post('/login', (req, res) => {
    const { username, password } = req.body;

    const user = data.users.find(u =>
        u.username === username && u.password === password
    );

    if (user) {
        req.session.user = {
            username: user.username,
            role: user.role
        };

        res.send({ message: "Login successful" });
    } else {
        res.send({ message: "Invalid credentials" });
    }
});


// ---------------- GET CURRENT USER ----------------
app.get('/user', (req, res) => {
    res.send(req.session.user || {});
});


// ---------------- PROTECTED DASHBOARD ----------------
app.get('/dashboard', (req, res) => {
    if (req.session.user) {
        res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
    } else {
        res.redirect('/login.html');
    }
});


// ---------------- LOGOUT ----------------
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});


// ---------------- ADD EVENT (ADMIN ONLY) ----------------
app.post('/add-event', (req, res) => {

    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.send({ message: "Access denied" });
    }

    const { title } = req.body;

    data.events.push({ title });

    res.send({ message: "Event added" });
});


// ---------------- GET EVENTS ----------------
app.get('/events', (req, res) => {
    res.send(data.events);
});


// ---------------- START SERVER ----------------
app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});