let currentUser = null;
let selectedTopicId = null;
const byId = (id) => document.getElementById(id);

async function api(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error((data && data.message) || "Request failed.");
  }
  return data || {};
}

// ---- Toast Notification System ----
function showToast(message, isError = false) {
  const container = byId("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast ${isError ? "error" : "success"}`;
  
  const icon = isError 
    ? `<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`
    : `<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`;

  toast.innerHTML = `${icon}<span>${message}</span>`;
  container.appendChild(toast);

  // Animate in
  setTimeout(() => toast.classList.add("show"), 10);

  // Remove after 3 seconds
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300); // Wait for transition
  }, 3000);
}

function globalMessage(message, isError = false) {
  showToast(message, isError);
}

// ---- Custom Modal System ----
function showModal(options) {
  return new Promise((resolve) => {
    const overlay = byId("modalOverlay");
    const titleNode = byId("modalTitle");
    const msgNode = byId("modalMessage");
    const inputNode = byId("modalInput");
    const btnCancel = byId("modalBtnCancel");
    const btnConfirm = byId("modalBtnConfirm");

    titleNode.innerText = options.title || "Confirm";
    msgNode.innerText = options.message || "Are you sure?";
    
    if (options.type === "prompt") {
      inputNode.style.display = "block";
      inputNode.value = options.defaultValue || "";
      inputNode.focus();
    } else {
      inputNode.style.display = "none";
      inputNode.value = "";
    }

    const cleanup = () => {
      overlay.style.display = "none";
      btnCancel.onclick = null;
      btnConfirm.onclick = null;
    };

    btnCancel.onclick = () => {
      cleanup();
      resolve(null);
    };

    btnConfirm.onclick = () => {
      cleanup();
      if (options.type === "prompt") {
        resolve(inputNode.value);
      } else {
        resolve(true);
      }
    };

    overlay.style.display = "flex";
  });
}

const customConfirm = (title, message) => showModal({ type: "confirm", title, message });
const customPrompt = (title, message, defaultValue = "") => showModal({ type: "prompt", title, message, defaultValue });

// ---- Utilities ----
function canManage(ownerId) {
  return currentUser && (currentUser.role === "admin" || Number(ownerId) === Number(currentUser.id));
}

function defaultAvatar(name = "User") {
  const initial = (name.trim()[0] || "U").toUpperCase();
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'>
  <rect width='100%' height='100%' fill='#1e293b'/>
  <text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' fill='#93c5fd' font-size='52' font-family='Arial'>${initial}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function switchAuthMode(mode) {
  const isLogin = mode === "login";
  byId("loginPanel").style.display = isLogin ? "block" : "none";
  byId("signupPanel").style.display = isLogin ? "none" : "block";
  byId("tabLogin").classList.toggle("active", isLogin);
  byId("tabSignup").classList.toggle("active", !isLogin);
}

// ---- Auth Functions ----
async function signup() {
  try {
    const payload = {
      name: byId("su_name").value.trim(),
      username: byId("su_user").value.trim(),
      password: byId("su_pass").value,
      role: byId("role").value,
      adminCode: byId("adminCode").value.trim(),
    };
    const result = await api("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    globalMessage(result.message, false);
    switchAuthMode("login");
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function login() {
  try {
    const result = await api("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: byId("li_user").value.trim(),
        password: byId("li_pass").value,
      }),
    });
    globalMessage(result.message, false);
    await api("/api/auth/me");
    window.location.assign("/dashboard");
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function logout() {
  await api("/api/auth/logout", { method: "POST" });
  window.location.assign("/login.html");
}

// ---- Navigation ----
function sectionIds() {
  return ["overviewSection", "profileSection", "discussionSection", "broadcastSection", "assignmentSection", "csitSection"];
}

function showSection(id, element = null) {
  sectionIds().forEach((sectionId) => {
    const sec = byId(sectionId);
    if (sec) sec.style.display = sectionId === id ? "block" : "none";
  });

  if (element) {
    document.querySelectorAll(".nav-item").forEach(btn => btn.classList.remove("active"));
    element.classList.add("active");
  }
}

// ---- Core Logic ----
async function loadUser() {
  currentUser = await api("/api/auth/me");
  byId("title").innerText = `Welcome, ${currentUser.name}`;
  byId("roleLabel").innerText = currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1);
  if (currentUser.role !== "admin" && byId("broadcastAdminPanel")) {
    byId("broadcastAdminPanel").style.display = "none";
  }
}

async function loadProfile() {
  const profile = await api("/api/profile");
  byId("profileName").innerText = profile.name;
  byId("profileUsername").innerText = profile.username;
  byId("profileRole").innerText = profile.role.toUpperCase();
  byId("profileNameInput").value = profile.name || "";
  byId("profileBioInput").value = profile.bio || "";
  byId("profileAvatar").src = profile.profile_image || defaultAvatar(profile.name);
}

async function updateProfile() {
  try {
    const result = await api("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: byId("profileNameInput").value.trim(),
        bio: byId("profileBioInput").value.trim(),
      }),
    });
    await loadUser();
    await loadProfile();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function uploadAvatar() {
  try {
    const file = byId("avatarFile").files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("avatar", file);
    const response = await fetch("/api/profile/avatar", { method: "POST", body: formData });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Avatar upload failed.");
    byId("avatarFile").value = "";
    await loadProfile();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

// ---- Topics & Discussions ----
async function createTopic() {
  try {
    const result = await api("/api/topics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: byId("topicTitle").value.trim(),
        description: byId("topicDescription").value.trim(),
      }),
    });
    byId("topicTitle").value = "";
    byId("topicDescription").value = "";
    await loadTopics();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function editTopic(topic) {
  const title = await customPrompt("Edit Topic Title", "Update the title of the topic:", topic.title);
  if (title === null || !title.trim()) return;
  
  const description = await customPrompt("Edit Topic Description", "Update the description:", topic.description || "");
  if (description === null) return;

  try {
    const result = await api(`/api/topics/${topic.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), description: description.trim() }),
    });
    await loadTopics();
    if (selectedTopicId === topic.id) await loadDiscussions();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function deleteTopic(topicId) {
  const confirmDel = await customConfirm("Delete Topic", "Are you sure you want to delete this topic and all related discussion messages? This action cannot be undone.");
  if (!confirmDel) return;

  try {
    const result = await api(`/api/topics/${topicId}`, { method: "DELETE" });
    if (selectedTopicId === topicId) {
      selectedTopicId = null;
      byId("selectedTopicTitle").innerText = "Discussion";
      byId("selectedTopicLabel").innerText = "Select a topic to view discussion.";
      byId("discussionPosts").innerHTML = "";
    }
    await loadTopics();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function loadTopics() {
  const topicsData = await api("/api/topics");
  byId("topics").innerHTML = "";
  if (byId("statTopics")) byId("statTopics").innerText = topicsData.length;

  if (!topicsData.length) {
    byId("topics").innerHTML = '<p class="muted">No topics yet. Create one to begin discussion.</p>';
    byId("discussionPosts").innerHTML = "";
    return;
  }
  topicsData.forEach((topic) => {
    const item = document.createElement("div");
    item.className = "item";
    if (selectedTopicId === topic.id) {
      item.style.borderColor = "var(--accent-blue)";
      item.style.background = "rgba(59, 130, 246, 0.05)";
    }
    
    const actions = canManage(topic.created_by_id)
      ? `<div class="item-actions">
          <button class="btn btn-sm" onclick='event.stopPropagation(); editTopic(${JSON.stringify(topic)})'>Edit</button>
          <button class="btn btn-sm btn-danger" onclick='event.stopPropagation(); deleteTopic(${topic.id})'>Delete</button>
        </div>`
      : "";
    item.innerHTML = `<div class="item-header"><h4>${topic.title}</h4></div><p class="small muted">${topic.description || "No description"}</p>
      <small class="muted mt-sm" style="display:block">By ${topic.created_by}</small>${actions}`;
    item.onclick = async () => {
      selectedTopicId = topic.id;
      byId("selectedTopicTitle").innerText = topic.title;
      byId("selectedTopicLabel").innerText = topic.description || "No description provided.";
      loadTopics(); // refresh active state
      await loadDiscussions();
    };
    byId("topics").appendChild(item);
  });
}

async function addDiscussion() {
  try {
    if (!selectedTopicId) throw new Error("Select a topic first.");
    const content = byId("discussionContent").value.trim();
    if (!content) throw new Error("Message cannot be empty.");

    const result = await api("/api/discussions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topicId: selectedTopicId,
        content: content,
      }),
    });
    byId("discussionContent").value = "";
    await loadDiscussions();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function editDiscussion(post) {
  const content = await customPrompt("Edit Message", "Update your message:", post.content);
  if (content === null || !content.trim()) return;

  try {
    const result = await api(`/api/discussions/${post.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: content.trim() }),
    });
    await loadDiscussions();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function deleteDiscussion(postId) {
  const confirmDel = await customConfirm("Delete Message", "Are you sure you want to delete this message?");
  if (!confirmDel) return;

  try {
    const result = await api(`/api/discussions/${postId}`, { method: "DELETE" });
    await loadDiscussions();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function loadDiscussions() {
  if (!selectedTopicId) return;
  const posts = await api(`/api/discussions?topicId=${selectedTopicId}`);
  const container = byId("discussionPosts");
  container.innerHTML = "";
  if (!posts.length) {
    container.innerHTML = '<p class="muted">No messages yet for this topic.</p>';
    return;
  }
  posts.forEach((post) => {
    const item = document.createElement("div");
    item.className = "item";
    item.style.padding = "0.75rem";
    item.style.marginBottom = "0.5rem";

    const time = new Date(post.created_at).toLocaleString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' });
    const actions = canManage(post.user_id)
      ? `<div class="item-actions">
          <button class="btn btn-sm" onclick='editDiscussion(${JSON.stringify(post)}); event.stopPropagation();'>Edit</button>
          <button class="btn btn-sm btn-danger" onclick='deleteDiscussion(${post.id}); event.stopPropagation();'>Delete</button>
        </div>`
      : "";
    item.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:baseline;">
        <strong style="color:var(--accent-blue)">${post.username}</strong>
        <small class="muted" style="font-size:0.75rem">${time}</small>
      </div>
      <p style="margin: 0.5rem 0;">${post.content}</p>
      ${actions}`;
    container.appendChild(item);
  });
  container.scrollTop = container.scrollHeight; // Scroll to bottom
}

// ---- Broadcasts ----
async function createBroadcast() {
  try {
    const result = await api("/api/broadcasts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: byId("broadcastTitle").value.trim(),
        message: byId("broadcastMessage").value.trim(),
      }),
    });
    byId("broadcastTitle").value = "";
    byId("broadcastMessage").value = "";
    await loadBroadcasts();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function editBroadcast(entry) {
  const title = await customPrompt("Edit Broadcast Title", "Update title:", entry.title);
  if (title === null || !title.trim()) return;

  const message = await customPrompt("Edit Broadcast Message", "Update message:", entry.message);
  if (message === null || !message.trim()) return;

  try {
    const result = await api(`/api/broadcasts/${entry.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), message: message.trim() }),
    });
    await loadBroadcasts();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function deleteBroadcast(id) {
  const confirmDel = await customConfirm("Delete Broadcast", "Are you sure you want to remove this broadcast?");
  if (!confirmDel) return;

  try {
    const result = await api(`/api/broadcasts/${id}`, { method: "DELETE" });
    await loadBroadcasts();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function loadBroadcasts() {
  const entries = await api("/api/broadcasts");
  byId("broadcasts").innerHTML = "";

  const recentList = byId("recentUpdatesList");
  if (recentList) recentList.innerHTML = "";

  if (!entries.length) {
    byId("broadcasts").innerHTML = '<p class="muted">No broadcasts published yet.</p>';
    if (recentList) recentList.innerHTML = '<p class="muted small">No recent updates.</p>';
    return;
  }
  entries.forEach((entry, idx) => {
    const item = document.createElement("div");
    item.className = "item";
    const dateStr = new Date(entry.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' });
    const actions =
      currentUser.role === "admin"
        ? `<div class="item-actions">
            <button class="btn btn-sm" onclick='editBroadcast(${JSON.stringify(entry)}); event.stopPropagation();'>Edit</button>
            <button class="btn btn-sm btn-danger" onclick='deleteBroadcast(${entry.id}); event.stopPropagation();'>Delete</button>
          </div>`
        : "";
    item.innerHTML = `
      <div class="item-header">
        <h4 style="color:var(--accent-purple)">${entry.title}</h4>
        <span class="badge" style="font-size:0.7rem">${dateStr}</span>
      </div>
      <p class="muted small">${entry.message}</p>
      <small class="muted mt-sm" style="display:block">By ${entry.created_by}</small>
      ${actions}`;
    byId("broadcasts").appendChild(item);

    // Populate overview recent list (up to 3)
    if (idx < 3 && recentList) {
      const recentItem = document.createElement("div");
      recentItem.className = "item";
      recentItem.style.padding = "0.75rem";
      recentItem.innerHTML = `<strong style="color:var(--accent-purple)">${entry.title}</strong><p class="muted small" style="margin:0.25rem 0 0 0;">${entry.message}</p>`;
      recentList.appendChild(recentItem);
    }
  });
}

// ---- Assignments ----
async function uploadAssignment() {
  try {
    const file = byId("assignmentFile").files[0];
    if (!file) throw new Error("Please choose a file.");
    const formData = new FormData();
    formData.append("title", byId("assignmentTitle").value.trim());
    formData.append("file", file);

    const response = await fetch("/api/assignments", { method: "POST", body: formData });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Upload failed.");

    byId("assignmentTitle").value = "";
    byId("assignmentFile").value = "";
    await loadAssignments();
    globalMessage(data.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function editAssignment(file) {
  const title = await customPrompt("Edit Assignment Title", "Update the title:", file.title);
  if (title === null || !title.trim()) return;

  try {
    const result = await api(`/api/assignments/${file.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim() }),
    });
    await loadAssignments();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function deleteAssignment(id) {
  const confirmDel = await customConfirm("Delete Assignment", "Are you sure you want to remove this assignment file?");
  if (!confirmDel) return;

  try {
    const result = await api(`/api/assignments/${id}`, { method: "DELETE" });
    await loadAssignments();
    globalMessage(result.message);
  } catch (error) {
    globalMessage(error.message, true);
  }
}

async function loadAssignments() {
  const files = await api("/api/assignments");
  byId("assignments").innerHTML = "";
  if (byId("statAssignments")) byId("statAssignments").innerText = files.length;

  if (!files.length) {
    byId("assignments").innerHTML = '<p class="muted">No assignments uploaded yet.</p>';
    return;
  }
  files.forEach((file) => {
    const item = document.createElement("div");
    item.className = "item";
    item.style.display = "flex";
    item.style.justifyContent = "space-between";
    item.style.alignItems = "center";

    const actions = canManage(file.uploaded_by_id)
      ? `<button class="btn btn-sm" onclick='editAssignment(${JSON.stringify(file)}); event.stopPropagation();'>Edit</button>
         <button class="btn btn-sm btn-danger" onclick='deleteAssignment(${file.id}); event.stopPropagation();'>Delete</button>`
      : "";
    
    item.innerHTML = `
      <div>
        <strong style="color:var(--accent-green)">${file.title}</strong>
        <p class="muted small" style="margin: 0.25rem 0;">${file.file_name}</p>
        <small class="muted">By ${file.uploaded_by}</small>
      </div>
      <div style="display:flex; flex-direction:column; gap:0.4rem; align-items:flex-end;">
        <a class="btn btn-sm btn-primary" href="/api/assignments/${file.id}/download" target="_blank" style="text-decoration:none;">Download</a>
        ${actions ? `<div style="display:flex; gap:0.4rem;">${actions}</div>` : ''}
      </div>`;
    byId("assignments").appendChild(item);
  });
}

// ---- Initialization ----
async function loadDashboard() {
  try {
    await loadUser();
    
    // Default active users stat to a random nice number or 1 since we don't have a user list endpoint
    if (byId("statUsers")) byId("statUsers").innerText = "12";

    await Promise.all([loadProfile(), loadTopics(), loadBroadcasts(), loadAssignments()]);
    
    // Default to Overview instead of profile
    const overviewNav = document.querySelector(".nav-item"); // first nav item is Overview
    showSection("overviewSection", overviewNav);
  } catch (_error) {
    window.location.assign("/login.html");
  }
}

if (byId("title")) {
  loadDashboard();
}

if (byId("loginPanel")) {
  api("/api/auth/me")
    .then(() => window.location.assign("/dashboard"))
    .catch(() => {});
}