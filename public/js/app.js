const authSection = document.getElementById("authSection");
const searchSection = document.getElementById("searchSection");
const savedSection = document.getElementById("savedSection");
const completedSection = document.getElementById("completedSection");
const adminSection = document.getElementById("adminSection");
const userInfo = document.getElementById("userInfo");

const nameInput = document.getElementById("name");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const signupBtn = document.getElementById("signupBtn");
const loginBtn = document.getElementById("loginBtn");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const searchResults = document.getElementById("searchResults");
const searchPagination = document.getElementById("searchPagination");

const savedCoursesDiv = document.getElementById("savedCourses");
const savedPagination = document.getElementById("savedPagination");

const completedCoursesDiv = document.getElementById("completedCourses");
const userListDiv = document.getElementById("userList");

const logoutBtn = document.getElementById("logoutBtn");

let currentUser = null;

// Loading animation
window.addEventListener("load", () => {
  const loader = document.getElementById("loader");
  setTimeout(() => { loader.style.display = "none"; }, 1000);
});

// Generic API call
async function api(path, data = null) {
  const opts = { headers: {}, credentials: "include" };
  if (data) {
    opts.method = "POST";
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(data);
  }
  const res = await fetch(path, opts);
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { throw new Error(text.slice(0, 100)); }
  if (!res.ok) throw new Error(json.error || "API error");
  return json;
}

// Check login
async function checkMe() {
  try {
    const res = await api("/api/me");
    if (res.user) {
      currentUser = res.user;
      userInfo.textContent = `Hi, ${res.user.name}`;
      toggleLogout(true);
      authSection.classList.add("hidden");
      searchSection.classList.remove("hidden");
      savedSection.classList.remove("hidden");
      completedSection.classList.remove("hidden");
      if (currentUser.email === "hayeebasil@gmail.com") adminSection.classList.remove("hidden");
      loadSaved(1);
      loadCompleted();
      if (currentUser.email === "hayeebasil@gmail.com") loadAdmin();
    }
  } catch {}
}

// Signup
signupBtn.onclick = async () => {
  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!name || !email || !password) return alert("Fill all fields");
  try {
    await api("/api/signup/start", { name, email, password });
    await api("/api/signup/verify", { code: "1234" }); // skip code
    await checkMe();
  } catch (err) { alert(err.message); }
}

// Login
loginBtn.onclick = async () => {
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) return alert("Fill all fields");
  try {
    await api("/api/login", { email, password });
    await checkMe();
  } catch (err) { alert(err.message); }
}

// Logout
logoutBtn.onclick = async () => {
  await api("/api/logout");
  location.reload();
}

function toggleLogout(show) {
  logoutBtn.classList.toggle("hidden", !show);
}

// Search courses with pagination
let searchData = [], searchPerPage = 10;
async function doSearch(page = 1) {
  if (!currentUser) return alert("Login to search!");
  const q = searchInput.value.trim();
  if (!q) return alert("Enter a topic");
  searchResults.innerHTML = "Searching...";
  try {
    searchData = await api("/api/search?q=" + encodeURIComponent(q));
    renderSearchPage(page);
  } catch (err) {
    searchResults.innerHTML = `<p>${err.message}</p>`;
  }
}

function renderSearchPage(page) {
  const start = (page - 1) * searchPerPage;
  const end = start + searchPerPage;
  const pageData = searchData.slice(start, end);

  searchResults.innerHTML = pageData.map(v => `
    <div class="course">
      <img src="${v.thumbnail}" />
      <div class="courseInfo">
        <h3><a href="${v.url}" target="_blank">${v.title}</a></h3>
        <p>${v.author}</p>
        <p>Views: ${v.views.toLocaleString()}</p>
        <button onclick='saveCourse(${JSON.stringify(v)})'>Save</button>
      </div>
    </div>
  `).join("");

  renderPagination(searchPagination, searchData.length, searchPerPage, page, renderSearchPage);
}

// Save course
async function saveCourse(course) {
  await api("/api/save", { course });
  alert("Saved!");
  loadSaved(1);
}

// Saved courses with pagination
let savedData = [], savedPerPage = 5;
async function loadSaved(page = 1){
  try {
    const saved = await api("/api/saved");
    const pageSize = 5;
    const paginated = saved.slice((page-1)*pageSize, page*pageSize);

    if(saved.length === 0){
      savedCoursesDiv.innerHTML = "<p>No saved courses yet.</p>";
      return;
    }

    // Only render heading once
    savedCoursesDiv.innerHTML =
     
      paginated.map((v, idx)=>`
        <div class="course">
          <img src="${v.thumbnail}" alt="thumb" />
          <h3><a href="${v.url}" target="_blank">${v.title}</a></h3>
          <p>${v.author}</p>
          <button class="completeBtn">Complete</button>
          <button class="removeBtn">Remove</button>
        </div>
      `).join("");

    document.querySelectorAll(".completeBtn").forEach((btn, idx)=>{
      btn.onclick = async () => {
        await api("/api/complete", { course: paginated[idx] });
        await api("/api/removeSaved", { course: paginated[idx] });
        loadSaved(page);
        loadCompleted();
      };
    });

    document.querySelectorAll(".removeBtn").forEach((btn, idx)=>{
      btn.onclick = async () => {
        await api("/api/removeSaved", { course: paginated[idx] });
        loadSaved(page);
      };
    });

  } catch(e){
    savedCoursesDiv.innerHTML = "<p>Could not load saved courses.</p>";
  }
}


// Completed courses
async function loadCompleted() {
  if (!currentUser) return;
  try {
    const data = await api("/api/completed");
    completedCoursesDiv.innerHTML = data.map(v => `
      <div class="course">
        <img src="${v.thumbnail}" />
        <div class="courseInfo">
          <h3><a href="${v.url}" target="_blank">${v.title}</a></h3>
          <p>${v.author}</p>
        </div>
      </div>
    `).join("");
  } catch (err) {
    completedCoursesDiv.innerHTML = "<p>Could not load completed courses.</p>";
  }
}

// Admin panel
async function loadAdmin() {
  try {
    const data = await api("/api/users");
    userListDiv.innerHTML = data.map(u => `<p>${u.name} - ${u.email}</p>`).join("");
  } catch {}
}

searchBtn.onclick = () => doSearch(1);
// Generic pagination function
function renderPagination(container, total, perPage, currentPage, callback){
  container.innerHTML = "";
  const totalPages = Math.ceil(total / perPage);
  for(let i = 1; i <= totalPages; i++){
    const btn = document.createElement("button");
    btn.textContent = i;
    btn.disabled = i === currentPage;
    btn.onclick = () => callback(i);
    container.appendChild(btn);
  }
}


checkMe();
