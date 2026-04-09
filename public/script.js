// ---------------- SIGNUP ----------------
function signup() {
    fetch('/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            username: document.getElementById('su_user').value,
            password: document.getElementById('su_pass').value,
            role: document.getElementById('role').value
        })
    })
    .then(res => res.json())
    .then(data => {
        alert(data.message);
    });
}


// ---------------- LOGIN ----------------
function login() {
    fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            username: document.getElementById('li_user').value,
            password: document.getElementById('li_pass').value
        })
    })
    .then(res => res.json())
    .then(data => {
        alert(data.message);

        if (data.message === "Login successful") {
            window.location.href = "/dashboard";
        }
    });
}


// ---------------- LOGOUT ----------------
function logout() {
    window.location.href = "/logout";
}


// ---------------- ADD EVENT ----------------
function addEvent() {
    const title = document.getElementById('event').value;

    fetch('/add-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title })
    })
    .then(res => res.json())
    .then(data => {
        alert(data.message);
        loadEvents();
    });
}


// ---------------- LOAD EVENTS ----------------
function loadEvents() {
    fetch('/events')
    .then(res => res.json())
    .then(data => {
        let list = document.getElementById('list');

        if (!list) return;

        list.innerHTML = "";

        data.forEach(e => {
            let li = document.createElement('li');
            li.innerText = e.title;
            list.appendChild(li);
        });
    });
}


// ---------------- CHECK USER ROLE ----------------
function checkUserRole() {
    fetch('/user')
    .then(res => res.json())
    .then(user => {

        // If not logged in → redirect
        if (!user || !user.username) {
            window.location.href = "/login.html";
            return;
        }

        // Hide admin panel if not admin
        if (user.role !== 'admin') {
            let panel = document.getElementById('adminPanel');
            if (panel) {
                panel.style.display = 'none';
            }
        }

        // Show welcome message (optional)
        let title = document.getElementById('title');
        if (title) {
            title.innerText = "Welcome, " + user.username;
        }
    });
}


// ---------------- AUTO LOAD ----------------

// Run only on dashboard page
if (document.getElementById('list')) {
    checkUserRole();
    loadEvents();
}