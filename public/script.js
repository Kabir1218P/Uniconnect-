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

function setStatus(id, message, isError = false) {
  const node = byId(id);
  if (!node) return;
  node.textContent = message;
  node.className = `status ${isError ? "error" : "ok"}`;
}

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
    setStatus("signupStatus", result.message, false);
    switchAuthMode("login");
  } catch (error) {
    setStatus("signupStatus", error.message, true);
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
    setStatus("loginStatus", result.message, false);
    await api("/api/auth/me");
    window.location.assign("/dashboard");
  } catch (error) {
    setStatus("loginStatus", error.message, true);
  }
}

async function logout() {
  await api("/api/auth/logout", { method: "POST" });
  window.location.assign("/login.html");
}

function sectionIds() {
  return ["profileSection", "discussionSection", "broadcastSection", "assignmentSection"];
}

function showSection(id) {
  sectionIds().forEach((sectionId) => {
    byId(sectionId).style.display = sectionId === id ? "block" : "none";
  });
}

function globalMessage(message, isError = false) {
  setStatus("globalStatus", message, isError);
}

async function loadUser() {
  currentUser = await api("/api/auth/me");
  byId("title").innerText = `Welcome, ${currentUser.name}`;
  byId("roleLabel").innerText = `Role: ${currentUser.role}`;
  if (currentUser.role !== "admin") {
    byId("broadcastAdminPanel").style.display = "none";
  }
}

async function loadProfile() {
  const profile = await api("/api/profile");
  byId("profileName").innerText = profile.name;
  byId("profileUsername").innerText = profile.username;
  byId("profileRole").innerText = profile.role;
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
    if (!file) throw new Error("Please select an image file.");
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
  const title = prompt("Update topic title", topic.title);
  if (title === null) return;
  const description = prompt("Update topic description", topic.description || "");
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
  if (!confirm("Delete this topic and all related discussion messages?")) return;
  try {
    const result = await api(`/api/topics/${topicId}`, { method: "DELETE" });
    if (selectedTopicId === topicId) {
      selectedTopicId = null;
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
  if (!topicsData.length) {
    byId("topics").innerHTML = '<p class="muted">No topics yet. Create one to begin discussion.</p>';
    byId("discussionPosts").innerHTML = "";
    return;
  }
  topicsData.forEach((topic) => {
    const item = document.createElement("div");
    item.className = "item";
    const actions = canManage(topic.created_by_id)
      ? `<div class="item-actions">
          <button class="btn btn-sm" onclick='event.stopPropagation(); editTopic(${JSON.stringify(topic)})'>Edit</button>
          <button class="btn btn-sm btn-danger" onclick='event.stopPropagation(); deleteTopic(${topic.id})'>Delete</button>
        </div>`
      : "";
    item.innerHTML = `<h4>${topic.title}</h4><p>${topic.description || "No description"}</p>
      <small>By ${topic.created_by}</small>${actions}`;
    item.onclick = async () => {
      selectedTopicId = topic.id;
      byId("selectedTopicLabel").innerText = `Selected topic: ${topic.title}`;
      await loadDiscussions();
    };
    byId("topics").appendChild(item);
  });
}

async function addDiscussion() {
  try {
    if (!selectedTopicId) throw new Error("Select a topic first.");
    const result = await api("/api/discussions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topicId: selectedTopicId,
        content: byId("discussionContent").value.trim(),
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
  const content = prompt("Edit message", post.content);
  if (content === null) return;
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
  if (!confirm("Delete this message?")) return;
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
  byId("discussionPosts").innerHTML = "";
  if (!posts.length) {
    byId("discussionPosts").innerHTML = '<p class="muted">No messages yet for this topic.</p>';
    return;
  }
  posts.forEach((post) => {
    const item = document.createElement("div");
    item.className = "item";
    const time = new Date(post.created_at).toLocaleString();
    const actions = canManage(post.user_id)
      ? `<div class="item-actions">
          <button class="btn btn-sm" onclick='editDiscussion(${JSON.stringify(post)}); event.stopPropagation();'>Edit</button>
          <button class="btn btn-sm btn-danger" onclick='deleteDiscussion(${post.id}); event.stopPropagation();'>Delete</button>
        </div>`
      : "";
    item.innerHTML = `<strong>${post.username}</strong><p>${post.content}</p><small>${time}</small>${actions}`;
    byId("discussionPosts").appendChild(item);
  });
}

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
  const title = prompt("Update broadcast title", entry.title);
  if (title === null) return;
  const message = prompt("Update broadcast message", entry.message);
  if (message === null) return;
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
  if (!confirm("Delete this broadcast?")) return;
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
  if (!entries.length) {
    byId("broadcasts").innerHTML = '<p class="muted">No broadcasts published yet.</p>';
    return;
  }
  entries.forEach((entry) => {
    const item = document.createElement("div");
    item.className = "item";
    const actions =
      currentUser.role === "admin"
        ? `<div class="item-actions">
            <button class="btn btn-sm" onclick='editBroadcast(${JSON.stringify(entry)}); event.stopPropagation();'>Edit</button>
            <button class="btn btn-sm btn-danger" onclick='deleteBroadcast(${entry.id}); event.stopPropagation();'>Delete</button>
          </div>`
        : "";
    item.innerHTML = `<h4>${entry.title}</h4><p>${entry.message}</p><small>${entry.created_by} • ${new Date(entry.created_at).toLocaleString()}</small>${actions}`;
    byId("broadcasts").appendChild(item);
  });
}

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
  const title = prompt("Update assignment title", file.title);
  if (title === null) return;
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
  if (!confirm("Delete this assignment file?")) return;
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
  if (!files.length) {
    byId("assignments").innerHTML = '<p class="muted">No assignments uploaded yet.</p>';
    return;
  }
  files.forEach((file) => {
    const item = document.createElement("div");
    item.className = "item assignment";
    const actions = canManage(file.uploaded_by_id)
      ? `<button class="btn btn-sm" onclick='editAssignment(${JSON.stringify(file)}); event.stopPropagation();'>Edit</button>
         <button class="btn btn-sm btn-danger" onclick='deleteAssignment(${file.id}); event.stopPropagation();'>Delete</button>`
      : "";
    item.innerHTML = `<div><strong>${file.title}</strong><p>${file.file_name}</p><small>Uploaded by ${file.uploaded_by}</small></div>
      <div class="item-actions"><a class="btn btn-sm" href="/api/assignments/${file.id}/download">Download</a>${actions}</div>`;
    byId("assignments").appendChild(item);
  });
}

async function loadDashboard() {
  try {
    await loadUser();
    await Promise.all([loadProfile(), loadTopics(), loadBroadcasts(), loadAssignments()]);
    showSection("profileSection");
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