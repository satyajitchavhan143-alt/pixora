
// =============================================
// PIXORA - COMPLETE APP.JS
// Supabase + Login + Signup + Profile System
// =============================================

// SUPABASE CONNECTION
const SUPABASE_URL = "https://ynjhsuoucziyhdgrqqgj.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_R3guvSXHdMrk6uMtnOaP6A_TAzP9SlW";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

window.pixoraSupabase = supabaseClient;

console.log("Pixora Supabase connected successfully!");

// =============================================
// ELEMENTS
// =============================================

const body = document.body;
const dialog = document.getElementById("createDialog");
const authDialog = document.getElementById("authDialog");
const profileDialog = document.getElementById("profileDialog");

const authMessage = document.getElementById("authMessage");
const profileMessage = document.getElementById("profileMessage");

const signupForm = document.getElementById("signupForm");
const loginForm = document.getElementById("loginForm");
const profileForm = document.getElementById("profileForm");

const authStatus = document.getElementById("authStatus");
const authOpen = document.getElementById("authOpen");
const logoutButton = document.getElementById("logoutButton");

let currentUser = null;
let currentProfile = null;
let imageUrl = "";

// =============================================
// THEME SYSTEM
// =============================================

function toggleTheme() {
  body.classList.toggle("light");

  localStorage.setItem(
    "pixora-theme",
    body.classList.contains("light") ? "light" : "dark"
  );
}

if (localStorage.getItem("pixora-theme") === "light") {
  body.classList.add("light");
}

document.getElementById("themeToggle").onclick = toggleTheme;
document.getElementById("mobileTheme").onclick = toggleTheme;

// =============================================
// CREATE POST DIALOG
// =============================================

function openCreateDialog() {
  dialog.showModal();
}

document.getElementById("openCreate").onclick = openCreateDialog;
document.getElementById("topCreate").onclick = openCreateDialog;

document.querySelector("#createDialog .dialog-head button").onclick = () => {
  dialog.close();
};

// =============================================
// LIKE POSTS
// =============================================

document.querySelectorAll(".like").forEach(button => {
  button.onclick = () => {
    const liked = button.textContent === "♡";

    button.textContent = liked ? "♥" : "♡";
    button.style.color = liked ? "#ff648b" : "var(--text)";

    const count = button.closest(".post").querySelector(".count");

    const number = Number(
      count.textContent.replace(/[^0-9]/g, "")
    );

    count.textContent =
      (number + (liked ? 1 : -1)).toLocaleString() + " likes";
  };
});

// =============================================
// SAVE POSTS
// =============================================

document.querySelectorAll(".save").forEach(button => {
  button.onclick = () => {
    button.textContent =
      button.textContent === "♧" ? "▣" : "♧";

    button.style.color = "var(--accent)";
  };
});

// =============================================
// CREATE POST PREVIEW
// =============================================

document.getElementById("photo").onchange = event => {
  const file = event.target.files[0];

  if (!file) return;

  imageUrl = URL.createObjectURL(file);

  const preview = document.getElementById("preview");

  preview.src = imageUrl;
  preview.hidden = false;
};

document.getElementById("postForm").onsubmit = event => {
  event.preventDefault();

  if (!imageUrl) {
    alert("Please choose a photo first.");
    return;
  }

  const caption = document.getElementById("caption").value;
  const username = currentProfile?.username || "your.name";

  const card = document.createElement("article");
  card.className = "post";

  const user = document.createElement("div");
  user.className = "user";

  const avatar = document.createElement("i");
  avatar.textContent = username.charAt(0).toUpperCase();

  const userInfo = document.createElement("div");

  const userName = document.createElement("b");
  userName.textContent = username;

  const time = document.createElement("small");
  time.textContent = "Just now · Pixora";

  userInfo.append(userName, time);
  user.append(avatar, userInfo);

  const image = document.createElement("img");
  image.className = "post-img";
  image.src = imageUrl;
  image.alt = "Your post";

  const actions = document.createElement("div");
  actions.className = "actions";

  const like = document.createElement("button");
  like.className = "like";
  like.textContent = "♡";

  const comment = document.createElement("button");
  comment.textContent = "▢";

  const share = document.createElement("button");
  share.textContent = "➤";

  const save = document.createElement("button");
  save.className = "save";
  save.textContent = "♧";

  actions.append(like, comment, share, save);

  const countLine = document.createElement("p");
  const count = document.createElement("b");
  count.className = "count";
  count.textContent = "0 likes";
  countLine.append(count);

  const captionLine = document.createElement("p");
  const captionUser = document.createElement("b");
  captionUser.textContent = username;

  captionLine.append(
    captionUser,
    document.createTextNode(" " + caption)
  );

  card.append(user, image, actions, countLine, captionLine);

  document.getElementById("posts").prepend(card);

  like.onclick = () => {
    const liked = like.textContent === "♡";

    like.textContent = liked ? "♥" : "♡";
    like.style.color = liked ? "#ff648b" : "var(--text)";
    count.textContent = liked ? "1 like" : "0 likes";
  };

  save.onclick = () => {
    save.textContent = save.textContent === "♧" ? "▣" : "♧";
    save.style.color = "var(--accent)";
  };

  dialog.close();
  event.target.reset();

  document.getElementById("preview").hidden = true;
  imageUrl = "";
};

// =============================================
// SIGNUP AND LOGIN SCREEN
// =============================================

function showSignup() {
  signupForm.hidden = false;
  loginForm.hidden = true;

  document.getElementById("authHeading").textContent =
    "Create your account";

  authMessage.textContent = "";
}

function showLogin() {
  signupForm.hidden = true;
  loginForm.hidden = false;

  document.getElementById("authHeading").textContent =
    "Welcome back to Pixora";

  authMessage.textContent = "";
}

authOpen.onclick = () => {
  if (currentUser) return;

  showSignup();
  authDialog.showModal();
};

document.getElementById("authClose").onclick = () => {
  authDialog.close();
};

document.getElementById("showLogin").onclick = showLogin;
document.getElementById("showSignup").onclick = showSignup;

// =============================================
// PROFILE DATABASE FUNCTIONS
// =============================================

async function saveUserProfile(user) {
  const { data: existingProfile, error: readError } =
    await supabaseClient
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

  if (readError) {
    console.error("Profile check error:", readError.message);
    return false;
  }

  // Existing profile ko overwrite nahi karna.
  if (existingProfile) {
    return true;
  }

  const { error } = await supabaseClient
    .from("profiles")
    .insert({
      id: user.id,
      username: user.user_metadata?.username || "",
      full_name: user.user_metadata?.full_name || ""
    });

  if (error) {
    console.error("Profile creation error:", error.message);
    return false;
  }

  console.log("New Pixora profile saved!");
  return true;
}

// LOAD USER PROFILE
async function loadUserProfile() {
  if (!currentUser) return;

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, username, full_name, bio, avatar_url, created_at")
    .eq("id", currentUser.id)
    .maybeSingle();

  if (error) {
    console.error("Profile loading error:", error.message);
    return;
  }

  if (!data) {
    const saved = await saveUserProfile(currentUser);

    if (!saved) return;

    const { data: newProfile, error: retryError } =
      await supabaseClient
        .from("profiles")
        .select("id, username, full_name, bio, avatar_url, created_at")
        .eq("id", currentUser.id)
        .maybeSingle();

    if (retryError) {
      console.error("Profile reload error:", retryError.message);
      return;
    }

    currentProfile = newProfile;
  } else {
    currentProfile = data;
  }

  renderProfile();
}

// =============================================
// SIGN UP
// =============================================

signupForm.onsubmit = async event => {
  event.preventDefault();

  const username = document.getElementById("signupUsername").value.trim();
  const fullName = document.getElementById("signupFullName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;

  if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
    authMessage.textContent =
      "Username must be 3-30 characters using letters, numbers or underscores.";
    return;
  }

  const button = signupForm.querySelector("button[type='submit']");

  button.disabled = true;
  button.textContent = "Creating account...";
  authMessage.textContent = "Please wait...";

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
          full_name: fullName
        }
      }
    });

    if (error) throw error;

    if (data.session && data.user) {
      currentUser = data.user;

      await saveUserProfile(data.user);
      await loadUserProfile();
      await updateAuthScreen(data.user);

      signupForm.reset();
      authDialog.close();

      alert("Welcome to Pixora!");

    } else {
      authMessage.textContent =
        "Account created! Please check your email and confirm your account. Then log in.";
    }

  } catch (error) {
    authMessage.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Create Account";
  }
};

// =============================================
// LOGIN
// =============================================

loginForm.onsubmit = async event => {
  event.preventDefault();

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  const button = loginForm.querySelector("button[type='submit']");

  button.disabled = true;
  button.textContent = "Logging in...";
  authMessage.textContent = "Please wait...";

  try {
    const { data, error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    currentUser = data.user;

    await saveUserProfile(data.user);
    await loadUserProfile();
    await updateAuthScreen(data.user);

    loginForm.reset();
    authDialog.close();

    alert("Welcome back to Pixora!");

  } catch (error) {
    authMessage.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Login";
  }
};

// =============================================
// UPDATE LOGIN DISPLAY
// =============================================

async function updateAuthScreen(user) {
  currentUser = user || null;

  if (currentUser) {
    authStatus.textContent = "Logged in: " + currentUser.email;

    authOpen.hidden = true;
    logoutButton.hidden = false;

  } else {
    authStatus.textContent = "Not logged in";

    authOpen.hidden = false;
    logoutButton.hidden = true;

    currentProfile = null;
  }
}

// =============================================
// PROFILE PAGE
// =============================================

function renderProfile() {
  if (!currentProfile) return;

  const username = currentProfile.username || "username";
  const fullName = currentProfile.full_name || "";
  const bio = currentProfile.bio || "";

  document.getElementById("profileUsername").textContent = username;
  document.getElementById("profileFullName").textContent = fullName;

  document.getElementById("profileBio").textContent =
    bio || "No bio added yet.";

  document.getElementById("profileAvatar").textContent =
    (fullName || username).charAt(0).toUpperCase();

  document.getElementById("editUsername").value = username;
  document.getElementById("editFullName").value = fullName;
  document.getElementById("editBio").value = bio;

  document.getElementById("suggestionProfile").textContent = username;
}

// OPEN PROFILE
async function openProfile() {
  if (!currentUser) {
    showLogin();
    authDialog.showModal();
    authMessage.textContent = "Please log in to view your profile.";
    return;
  }

  await loadUserProfile();

  document.getElementById("profileView").hidden = false;
  profileForm.hidden = true;

  profileDialog.showModal();
}

document.getElementById("profileNav").onclick = openProfile;
document.getElementById("suggestionProfile").onclick = openProfile;

document.getElementById("profileClose").onclick = () => {
  profileDialog.close();
};

// =============================================
// EDIT PROFILE
// =============================================

document.getElementById("editProfileButton").onclick = () => {
  if (!currentProfile) return;

  document.getElementById("profileView").hidden = true;
  profileForm.hidden = false;

  profileMessage.textContent = "";
};

document.getElementById("cancelEdit").onclick = () => {
  profileForm.hidden = true;
  document.getElementById("profileView").hidden = false;

  renderProfile();
};

// SAVE PROFILE CHANGES
profileForm.onsubmit = async event => {
  event.preventDefault();

  if (!currentUser) return;

  const username = document.getElementById("editUsername").value.trim();
  const fullName = document.getElementById("editFullName").value.trim();
  const bio = document.getElementById("editBio").value.trim();

  if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
    profileMessage.textContent =
      "Username must be 3-30 characters using letters, numbers or underscores.";
    return;
  }

  const button = profileForm.querySelector("button[type='submit']");

  button.disabled = true;
  button.textContent = "Saving...";

  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .update({
        username,
        full_name: fullName,
        bio
      })
      .eq("id", currentUser.id)
      .select()
      .single();

    if (error) throw error;

    currentProfile = data;
    renderProfile();

    profileForm.hidden = true;
    document.getElementById("profileView").hidden = false;

    alert("Your Pixora profile has been updated!");

  } catch (error) {
    profileMessage.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Save Changes";
  }
};

// =============================================
// SHARE PROFILE
// =============================================

document.getElementById("shareProfileButton").onclick = async () => {
  if (!currentProfile) return;

  const shareLink =
    window.location.origin +
    window.location.pathname +
    "?profile=" +
    encodeURIComponent(currentProfile.username);

  try {
    if (navigator.share) {
      await navigator.share({
        title: "My Pixora Profile",
        text: "Find me on Pixora",
        url: shareLink
      });

    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareLink);
      alert("Profile link copied!");

    } else {
      alert(shareLink);
    }

  } catch (error) {
    if (error.name !== "AbortError") {
      console.error("Share error:", error);
    }
  }
};

// =============================================
// LOGOUT
// =============================================

logoutButton.onclick = async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  await updateAuthScreen(null);

  alert("You have logged out of Pixora.");
};

// =============================================
// CHECK EXISTING SESSION
// =============================================

async function checkLoginSession() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    console.error("Session error:", error.message);
    return;
  }

  const user = data.session?.user || null;

  await updateAuthScreen(user);

  if (user) {
    await saveUserProfile(user);
    await loadUserProfile();
  }
}

checkLoginSession();

// AUTH STATE LISTENER
supabaseClient.auth.onAuthStateChange((event, session) => {
  updateAuthScreen(session?.user || null);
});

