// =====================================================
// PIXORA - COMPLETE SOCIAL MEDIA APP
// Login + Signup + Profile + Posts + Likes + Comments
// =====================================================


// 1. SUPABASE CONNECTION
// =====================================================

const SUPABASE_URL =
  "https://ynjhsuoucziyhdgrqqgj.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_R3guvSXHdMrk6uMtnOaP6A_TAzP9SlW";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

window.pixoraSupabase = supabaseClient;

console.log("Pixora connected!");


// 2. HTML ELEMENTS
// =====================================================

const $ = id => document.getElementById(id);

const body = document.body;

const dialog = $("createDialog");
const authDialog = $("authDialog");
const profileDialog = $("profileDialog");

const signupForm = $("signupForm");
const loginForm = $("loginForm");
const profileForm = $("profileForm");
const postForm = $("postForm");

const authMessage = $("authMessage");
const profileMessage = $("profileMessage");

const authStatus = $("authStatus");
const authOpen = $("authOpen");
const logoutButton = $("logoutButton");

const photoInput = $("photo");
const preview = $("preview");
const captionInput = $("caption");

const postsContainer = $("posts");

let currentUser = null;
let currentProfile = null;

let selectedPhoto = null;
let previewURL = null;

const STORAGE_BUCKET = "posts";
const AVATAR_BUCKET = "avatars";
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;


// 3. HELPER FUNCTIONS
// =====================================================

function formatPostDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;

  return element;
}

function showAuthMessage(message) {
  if (authMessage) authMessage.textContent = message;
}

function showProfileMessage(message) {
  if (profileMessage) profileMessage.textContent = message;
}


// 4. THEME
// =====================================================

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

if ($("themeToggle")) {
  $("themeToggle").onclick = toggleTheme;
}

if ($("mobileTheme")) {
  $("mobileTheme").onclick = toggleTheme;
}


// 5. LOGIN / SIGNUP SCREEN
// =====================================================

function showSignup() {
  if (signupForm) signupForm.hidden = false;
  if (loginForm) loginForm.hidden = true;

  if ($("authHeading")) {
    $("authHeading").textContent = "Create your account";
  }

  showAuthMessage("");
}

function showLogin() {
  if (signupForm) signupForm.hidden = true;
  if (loginForm) loginForm.hidden = false;

  if ($("authHeading")) {
    $("authHeading").textContent = "Welcome back to Pixora";
  }

  showAuthMessage("");
}

if (authOpen) {
  authOpen.onclick = () => {
    if (currentUser) return;

    showSignup();
    authDialog.showModal();
  };
}

if ($("authClose")) {
  $("authClose").onclick = () => authDialog.close();
}

if ($("showLogin")) {
  $("showLogin").onclick = showLogin;
}

if ($("showSignup")) {
  $("showSignup").onclick = showSignup;
}

if ($("mobileAuth")) {
  $("mobileAuth").onclick = () => {
    if (!currentUser) {
      showSignup();
      authDialog.showModal();
    }
  };
}


// 6. AUTH SCREEN UPDATE
// =====================================================

function updateAuthScreen(user) {
  currentUser = user || null;

  if (currentUser) {
    if (authStatus) {
      authStatus.textContent = "Logged in: " + currentUser.email;
    }

    if (authOpen) authOpen.hidden = true;
    if (logoutButton) logoutButton.hidden = false;

    if ($("mobileAuth")) {
      $("mobileAuth").textContent = "Account";
    }

  } else {
    if (authStatus) authStatus.textContent = "Not logged in";

    if (authOpen) authOpen.hidden = false;
    if (logoutButton) logoutButton.hidden = true;

    if ($("mobileAuth")) {
      $("mobileAuth").textContent = "Login";
    }

    currentProfile = null;
  }
}


// 7. USER PROFILE
// =====================================================

async function saveUserProfile(user) {
  const { data: existing, error: readError } =
    await supabaseClient
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

  if (readError) {
    console.error("Profile check:", readError.message);
    return false;
  }

  if (existing) return true;

  const { error } = await supabaseClient
    .from("profiles")
    .insert({
      id: user.id,
      username: user.user_metadata?.username || "",
      full_name: user.user_metadata?.full_name || ""
    });

  if (error) {
    console.error("Profile creation:", error.message);
    return false;
  }

  return true;
}


async function loadUserProfile() {
  if (!currentUser) return;

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, username, full_name, bio, avatar_url")
    .eq("id", currentUser.id)
    .maybeSingle();

  if (error) {
    console.error("Profile loading:", error.message);
    return;
  }

  if (!data) {
    const saved = await saveUserProfile(currentUser);
    if (!saved) return;

    const { data: newData, error: retryError } =
      await supabaseClient
        .from("profiles")
        .select("id, username, full_name, bio, avatar_url")
        .eq("id", currentUser.id)
        .maybeSingle();

    if (retryError) {
      console.error("Profile reload:", retryError.message);
      return;
    }

    currentProfile = newData;
  } else {
    currentProfile = data;
  }

  renderProfile();
}


function setAvatarContent(container, imageUrl, fallbackText) {
  if (!container) return;

  container.replaceChildren();

  if (imageUrl) {
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = "Profile picture";
    image.loading = "lazy";
    image.style.width = "100%";
    image.style.height = "100%";
    image.style.objectFit = "cover";
    image.style.borderRadius = "50%";
    container.appendChild(image);
  } else {
    container.textContent = fallbackText || "P";
  }
}

function renderProfile() {
  if (!currentProfile) return;

  const username = currentProfile.username || "username";
  const fullName = currentProfile.full_name || "";
  const bio = currentProfile.bio || "";
  const avatarUrl = currentProfile.avatar_url || "";
  const initial = (fullName || username).charAt(0).toUpperCase();

  if ($("profileUsername")) $("profileUsername").textContent = username;
  if ($("profileFullName")) $("profileFullName").textContent = fullName;
  if ($("profileBio")) $("profileBio").textContent = bio || "No bio added yet.";

  // Profile popup avatar.
  setAvatarContent($("profileAvatar"), avatarUrl, initial);

  // Right-side Your Profile card avatar and username.
  const suggestionLink = $("suggestionProfile") || $("suggestionProfileLink");
  const suggestionUser = suggestionLink?.closest(".user");
  const suggestionAvatar = suggestionUser?.querySelector("i");
  const suggestionName = suggestionUser?.querySelector("b");
  setAvatarContent(suggestionAvatar, avatarUrl, initial);
  if (suggestionName) suggestionName.textContent = username;

  if ($("editUsername")) $("editUsername").value = username;
  if ($("editFullName")) $("editFullName").value = fullName;
  if ($("editBio")) $("editBio").value = bio;
}


// 7A. PROFILE PICTURE UPLOAD
// =====================================================

const avatarInput = $("avatarInput");
const avatarPreview = $("avatarPreview");
const uploadAvatarButton = $("uploadAvatarButton");
const avatarMessage = $("avatarMessage");
let selectedAvatarFile = null;
let avatarPreviewURL = null;

if (avatarInput) {
  avatarInput.onchange = () => {
    const file = avatarInput.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      if (avatarMessage) avatarMessage.textContent = "Please select an image file.";
      avatarInput.value = "";
      return;
    }

    if (file.size > MAX_PHOTO_SIZE) {
      if (avatarMessage) avatarMessage.textContent = "Profile picture must be smaller than 5 MB.";
      avatarInput.value = "";
      return;
    }

    selectedAvatarFile = file;
    if (avatarPreviewURL) URL.revokeObjectURL(avatarPreviewURL);
    avatarPreviewURL = URL.createObjectURL(file);

    if (avatarPreview) {
      avatarPreview.src = avatarPreviewURL;
      avatarPreview.hidden = false;
    }
    if (avatarMessage) avatarMessage.textContent = "Ready to upload.";
  };
}

if (uploadAvatarButton) {
  uploadAvatarButton.onclick = async () => {
    if (!currentUser) {
      if (avatarMessage) avatarMessage.textContent = "Please log in first.";
      return;
    }

    if (!selectedAvatarFile) {
      if (avatarMessage) avatarMessage.textContent = "Choose a photo first.";
      return;
    }

    uploadAvatarButton.disabled = true;
    uploadAvatarButton.textContent = "Uploading...";
    if (avatarMessage) avatarMessage.textContent = "Uploading profile picture...";

    try {
      const extension = selectedAvatarFile.name.split(".").pop().toLowerCase();
      const safeExtension = /^[a-z0-9]+$/.test(extension) ? extension : "jpg";
      const filePath = `${currentUser.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${safeExtension}`;

      const { data: uploadData, error: uploadError } = await supabaseClient.storage
        .from(AVATAR_BUCKET)
        .upload(filePath, selectedAvatarFile, {
          cacheControl: "3600",
          upsert: false,
          contentType: selectedAvatarFile.type
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabaseClient.storage
        .from(AVATAR_BUCKET)
        .getPublicUrl(uploadData.path);

      const { data: updatedProfile, error: updateError } = await supabaseClient
        .from("profiles")
        .update({ avatar_url: publicData.publicUrl })
        .eq("id", currentUser.id)
        .select("id, username, full_name, bio, avatar_url")
        .single();

      if (updateError) throw updateError;

      currentProfile = updatedProfile;
      renderProfile();
      await loadPosts();

      selectedAvatarFile = null;
      avatarInput.value = "";
      if (avatarPreview) {
        avatarPreview.removeAttribute("src");
        avatarPreview.hidden = true;
      }
      if (avatarPreviewURL) {
        URL.revokeObjectURL(avatarPreviewURL);
        avatarPreviewURL = null;
      }
      if (avatarMessage) avatarMessage.textContent = "Profile picture updated successfully!";

    } catch (error) {
      console.error("Avatar upload error:", error);
      if (avatarMessage) avatarMessage.textContent = "Upload failed: " + error.message;

    } finally {
      uploadAvatarButton.disabled = false;
      uploadAvatarButton.textContent = "Upload Profile Picture";
    }
  };
}
// 8. OPEN PROFILE
// =====================================================

async function openProfile() {
  if (!currentUser) {
    showLogin();
    authDialog.showModal();
    showAuthMessage("Please log in to view your profile.");
    return;
  }

  await loadUserProfile();

  if ($("profileView")) $("profileView").hidden = false;
  if (profileForm) profileForm.hidden = true;

  profileDialog.showModal();
}

if ($("profileNav")) {
  $("profileNav").onclick = openProfile;
}

if ($("mobileProfile")) {
  $("mobileProfile").onclick = openProfile;
}

if ($("suggestionProfileLink")) {
  $("suggestionProfileLink").onclick = event => {
    event.preventDefault();
    openProfile();
  };
}

if ($("suggestionProfile")) {
  $("suggestionProfile").onclick = event => {
    event.preventDefault();
    openProfile();
  };
}

if ($("profileClose")) {
  $("profileClose").onclick = () => profileDialog.close();
}


// 9. EDIT PROFILE
// =====================================================

if ($("editProfileButton")) {
  $("editProfileButton").onclick = () => {
    if (!currentProfile) return;

    $("profileView").hidden = true;
    profileForm.hidden = false;

    showProfileMessage("");
  };
}

if ($("cancelEdit")) {
  $("cancelEdit").onclick = () => {
    profileForm.hidden = true;
    $("profileView").hidden = false;

    renderProfile();
  };
}

if (profileForm) {
  profileForm.onsubmit = async event => {
    event.preventDefault();

    if (!currentUser) return;

    const username = $("editUsername").value.trim();
    const fullName = $("editFullName").value.trim();
    const bio = $("editBio").value.trim();

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      showProfileMessage(
        "Username must be 3-30 characters: letters, numbers or underscores."
      );
      return;
    }

    const button = profileForm.querySelector(
      "button[type='submit']"
    );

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
      $("profileView").hidden = false;

      showProfileMessage("Profile updated successfully!");

    } catch (error) {
      showProfileMessage(error.message);

    } finally {
      button.disabled = false;
      button.textContent = "Save Changes";
    }
  };
}


// 10. SHARE PROFILE
// =====================================================

if ($("shareProfileButton")) {
  $("shareProfileButton").onclick = async () => {
    if (!currentProfile) return;

    const link =
      window.location.origin +
      window.location.pathname +
      "?profile=" +
      encodeURIComponent(currentProfile.username);

    try {
      if (navigator.share) {
        await navigator.share({
          title: "My Pixora Profile",
          url: link
        });
      } else {
        await navigator.clipboard.writeText(link);
        alert("Profile link copied!");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error(error);
      }
    }
  };
}


// 11. CREATE POST DIALOG
// =====================================================

function openCreateDialog() {
  if (!currentUser) {
    showLogin();
    authDialog.showModal();

    showAuthMessage("Please log in to create a post.");
    return;
  }

  dialog.showModal();
}

["openCreate", "topCreate", "mobileCreate"].forEach(id => {
  if ($(id)) $(id).onclick = openCreateDialog;
});

if (dialog) {
  const closeButton =
    document.querySelector("#createDialog .dialog-head button");

  if (closeButton) {
    closeButton.onclick = () => dialog.close();
  }
}


// 12. PHOTO PREVIEW
// =====================================================

if (photoInput) {
  photoInput.onchange = event => {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image.");
      photoInput.value = "";
      return;
    }

    if (file.size > MAX_PHOTO_SIZE) {
      alert("Photo must be smaller than 5 MB.");
      photoInput.value = "";
      return;
    }

    selectedPhoto = file;

    if (previewURL) URL.revokeObjectURL(previewURL);

    previewURL = URL.createObjectURL(file);

    preview.src = previewURL;
    preview.hidden = false;
  };
}


// 13. UPLOAD PHOTO
// =====================================================

async function uploadPostPhoto(file) {
  const extension = file.name.split(".").pop().toLowerCase();

  const safeExtension = /^[a-z0-9]+$/.test(extension)
    ? extension
    : "jpg";

  const fileName =
    currentUser.id +
    "/" +
    Date.now() +
    "-" +
    Math.random().toString(36).slice(2) +
    "." +
    safeExtension;

  const { data, error } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .upload(fileName, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

  if (error) throw error;

  const { data: publicData } = supabaseClient.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(data.path);

  return publicData.publicUrl;
}


// 14. PUBLISH POST
// =====================================================

if (postForm) {
  postForm.onsubmit = async event => {
    event.preventDefault();

    if (!currentUser) {
      alert("Please log in first.");
      return;
    }

    if (!selectedPhoto) {
      alert("Please choose a photo.");
      return;
    }

    const button = postForm.querySelector(
      "button[type='submit']"
    );

    button.disabled = true;
    button.textContent = "Publishing...";

    try {
      if (!currentProfile) await loadUserProfile();

      const publicImageUrl =
        await uploadPostPhoto(selectedPhoto);

      const { error } = await supabaseClient
        .from("posts")
        .insert({
          user_id: currentUser.id,
          image_url: publicImageUrl,
          caption: captionInput.value.trim()
        });

      if (error) throw error;

      postForm.reset();
      selectedPhoto = null;

      if (previewURL) {
        URL.revokeObjectURL(previewURL);
        previewURL = null;
      }

      preview.removeAttribute("src");
      preview.hidden = true;

      dialog.close();

      await loadPosts();

      alert("Your post has been published!");

    } catch (error) {
      console.error("Publish error:", error);
      alert("Could not publish your post: " + error.message);

    } finally {
      button.disabled = false;
      button.textContent = "Publish Post";
    }
  };
}


// 15. COMMENT STYLES
// =====================================================

const commentStyles = document.createElement("style");

commentStyles.textContent = `
  .pixora-comments {
    padding: 12px 14px 16px;
    border-top: 1px solid var(--border, #333);
  }

  .pixora-comments-title {
    font-weight: 700;
    margin-bottom: 10px;
  }

  .pixora-comment-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 14px;
  }

  .pixora-comment {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    font-size: 13px;
  }

  .pixora-comment-content {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .pixora-comment-content small {
    display: block;
    opacity: .6;
    margin-top: 3px;
  }

  .pixora-comment-delete {
    border: 0;
    background: transparent;
    color: #ef6686;
    cursor: pointer;
    padding: 4px;
  }

  .pixora-comment-form {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .pixora-comment-input {
    flex: 1;
    min-width: 0;
    padding: 11px;
    border: 1px solid var(--border, #555);
    border-radius: 10px;
    background: var(--panel, #17151f);
    color: var(--text, white);
    font: inherit;
  }

  .pixora-comment-submit {
    padding: 10px 14px;
    border: 0;
    border-radius: 10px;
    background: var(--accent, #a56af0);
    color: white;
    font-weight: 700;
    cursor: pointer;
  }

  .pixora-comment-submit:disabled {
    opacity: .5;
    cursor: wait;
  }

  .pixora-comment-login {
    opacity: .7;
    font-size: 13px;
    margin-top: 8px;
  }
`;

document.head.appendChild(commentStyles);


// 16. LOAD COMMENTS FOR A POST
// =====================================================

async function loadComments(postId, listElement) {
  listElement.replaceChildren();

  const loading = createElement("small", "", "Loading comments...");
  listElement.appendChild(loading);

  const { data: comments, error } = await supabaseClient
    .from("post_comments")
    .select("id, post_id, user_id, content, created_at")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Comments loading error:", error.message);
    listElement.replaceChildren(
      createElement("small", "", "Could not load comments.")
    );
    return;
  }

  listElement.replaceChildren();

  if (!comments || comments.length === 0) {
    listElement.appendChild(
      createElement("small", "", "No comments yet. Be the first!")
    );
    return;
  }

  const userIds = [...new Set(comments.map(item => item.user_id))];

  const { data: profiles, error: profileError } =
    await supabaseClient
      .from("profiles")
      .select("id, username")
      .in("id", userIds);

  if (profileError) {
    console.warn("Comment profiles:", profileError.message);
  }

  const profileMap = new Map(
    (profiles || []).map(profile => [
      profile.id,
      profile.username || "pixora_user"
    ])
  );

  comments.forEach(comment => {
    const row = createElement("div", "pixora-comment");
    const content = createElement("div", "pixora-comment-content");

    const username = profileMap.get(comment.user_id) || "pixora_user";

    const name = createElement("b", "", username + " ");
    const message = document.createTextNode(comment.content);

    const date = createElement(
      "small",
      "",
      formatPostDate(comment.created_at)
    );

    content.append(name, message, date);
    row.appendChild(content);

    if (currentUser && comment.user_id === currentUser.id) {
      const deleteButton = createElement(
        "button",
        "pixora-comment-delete",
        "Delete"
      );

      deleteButton.type = "button";

      deleteButton.onclick = async () => {
        if (!confirm("Delete this comment?")) return;

        deleteButton.disabled = true;

        const { error: deleteError } = await supabaseClient
          .from("post_comments")
          .delete()
          .eq("id", comment.id)
          .eq("user_id", currentUser.id);

        if (deleteError) {
          alert("Could not delete comment: " + deleteError.message);
          deleteButton.disabled = false;
          return;
        }

        await loadComments(postId, listElement);
      };

      row.appendChild(deleteButton);
    }

    listElement.appendChild(row);
  });
}


// 17. ADD A COMMENT
// =====================================================

async function addComment(postId, input, submitButton, listElement) {
  if (!currentUser) {
    showLogin();
    authDialog.showModal();
    showAuthMessage("Please log in to comment.");
    return;
  }

  const content = input.value.trim();

  if (!content) {
    input.focus();
    return;
  }

  if (content.length > 1000) {
    alert("Comment cannot exceed 1000 characters.");
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Posting...";

  try {
    const { error } = await supabaseClient
      .from("post_comments")
      .insert({
        post_id: postId,
        user_id: currentUser.id,
        content
      });

    if (error) throw error;

    input.value = "";
    await loadComments(postId, listElement);

  } catch (error) {
    console.error("Comment publishing error:", error);
    alert("Could not publish comment: " + error.message);

  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Post";
  }
}
// 18. CREATE POST CARD
// =====================================================

function createPostCard(post, profile = null, likeRows = []) {
  const username = profile?.username || "pixora_user";

  const card = createElement("article", "post");
  card.dataset.dbPost = post.id;

  // USER HEADER

  const user = createElement("div", "user");

  const avatar = createElement(
    "i",
    "",
    username.charAt(0).toUpperCase()
  );

  // Show profile picture in feed
  setAvatarContent(avatar, profile?.avatar_url, username.charAt(0).toUpperCase());

  const userInfo = document.createElement("div");

  const userName = createElement("b", "", username);

  const time = createElement(
    "small",
    "",
    formatPostDate(post.created_at)
  );

  userInfo.append(userName, time);
  user.append(avatar, userInfo);


  // POST IMAGE

  const image = document.createElement("img");

  image.className = "post-img";
  image.src = post.image_url;
  image.alt = "Pixora post";
  image.loading = "lazy";


  // ACTIONS

  const actions = createElement("div", "actions");


  // LIKE

  const like = createElement("button", "like");

  like.type = "button";

  let likeCount = likeRows.length;

  const alreadyLiked = !!currentUser &&
    likeRows.some(row => row.user_id === currentUser.id);

  like.dataset.liked = String(alreadyLiked);

  like.textContent = alreadyLiked ? "♥" : "♡";

  like.style.color = alreadyLiked ? "#ff648b" : "var(--text)";


  // COMMENT BUTTON

  const commentButton = createElement("button", "", "▢");

  commentButton.type = "button";
  commentButton.setAttribute("aria-label", "Comments");


  // SHARE

  const share = createElement("button", "", "➤");

  share.type = "button";

  share.onclick = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Pixora Post",
          text: post.caption || "Check this post on Pixora!",
          url: post.image_url
        });
      } else {
        await navigator.clipboard.writeText(post.image_url);
        alert("Post link copied!");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error(error);
      }
    }
  };


  // SAVE BUTTON

  const save = createElement("button", "save", "♧");

  save.type = "button";

  save.onclick = () => {
    save.textContent = save.textContent === "♧" ? "▣" : "♧";
    save.style.color = "var(--accent)";
  };


  actions.append(like, commentButton, share, save);


  // LIKE COUNT

  const countLine = document.createElement("p");

  const count = createElement(
    "b",
    "count",
    `${likeCount.toLocaleString()} ${likeCount === 1 ? "like" : "likes"}`
  );

  countLine.appendChild(count);


  // LIKE / UNLIKE DATABASE ACTION

  like.onclick = async () => {
    if (!currentUser) {
      showLogin();
      authDialog.showModal();

      showAuthMessage("Please log in to like a post.");
      return;
    }

    if (like.disabled) return;

    const wasLiked = like.dataset.liked === "true";

    like.disabled = true;

    try {
      if (wasLiked) {
        const { error } = await supabaseClient
          .from("post_likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", currentUser.id);

        if (error) throw error;

        like.dataset.liked = "false";
        like.textContent = "♡";
        like.style.color = "var(--text)";

        likeCount = Math.max(0, likeCount - 1);

      } else {
        const { error } = await supabaseClient
          .from("post_likes")
          .insert({
            post_id: post.id,
            user_id: currentUser.id
          });

        if (error) throw error;

        like.dataset.liked = "true";
        like.textContent = "♥";
        like.style.color = "#ff648b";

        likeCount += 1;
      }

      count.textContent =
        `${likeCount.toLocaleString()} ${likeCount === 1 ? "like" : "likes"}`;

    } catch (error) {
      console.error("Like error:", error);
      alert("Could not update like: " + error.message);

    } finally {
      like.disabled = false;
    }
  };


  // CAPTION

  const captionLine = document.createElement("p");

  const captionUser = createElement("b", "", username);

  captionLine.append(
    captionUser,
    document.createTextNode(" " + (post.caption || ""))
  );


  // COMMENTS AREA

  const commentsSection = createElement(
    "section",
    "pixora-comments"
  );

  const commentsTitle = createElement(
    "div",
    "pixora-comments-title",
    "Comments"
  );

  const commentsList = createElement(
    "div",
    "pixora-comment-list"
  );

  const commentForm = createElement(
    "form",
    "pixora-comment-form"
  );

  const commentInput = createElement(
    "input",
    "pixora-comment-input"
  );

  commentInput.type = "text";
  commentInput.placeholder = "Write a comment...";
  commentInput.maxLength = 1000;
  commentInput.setAttribute("aria-label", "Write a comment");

  const commentSubmit = createElement(
    "button",
    "pixora-comment-submit",
    "Post"
  );

  commentSubmit.type = "submit";

  commentForm.append(commentInput, commentSubmit);

  commentForm.onsubmit = event => {
    event.preventDefault();

    addComment(
      post.id,
      commentInput,
      commentSubmit,
      commentsList
    );
  };

  if (!currentUser) {
    const loginNote = createElement(
      "div",
      "pixora-comment-login",
      "Log in to write a comment."
    );

    commentsSection.append(
      commentsTitle,
      commentsList,
      loginNote
    );
  } else {
    commentsSection.append(
      commentsTitle,
      commentsList,
      commentForm
    );
  }

  commentsSection.hidden = true;

  commentButton.onclick = async () => {
    commentsSection.hidden = !commentsSection.hidden;

    if (!commentsSection.hidden) {
      await loadComments(post.id, commentsList);
    }
  };

  card.append(
    user,
    image,
    actions,
    countLine,
    captionLine,
    commentsSection
  );

  return card;
}


// 19. LOAD ALL POSTS, LIKES AND COMMENTS
// =====================================================

async function loadPosts() {
  if (!postsContainer) return;

  const { data: posts, error } = await supabaseClient
    .from("posts")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Posts loading:", error.message);
    return;
  }

  postsContainer
    .querySelectorAll("[data-db-post]")
    .forEach(card => card.remove());

  if (!posts || posts.length === 0) {
    console.log("No database posts yet.");
    return;
  }

  const postIds = posts.map(post => post.id);

  let allLikes = [];

  const { data: likeData, error: likeError } =
    await supabaseClient
      .from("post_likes")
      .select("post_id, user_id")
      .in("post_id", postIds);

  if (likeError) {
    console.warn("Likes loading:", likeError.message);
  } else {
    allLikes = likeData || [];
  }

  const userIds = [
    ...new Set(posts.map(post => post.user_id))
  ];

  let profiles = [];

  if (userIds.length > 0) {
    const { data, error: profileError } =
      await supabaseClient
        .from("profiles")
        .select("id, username, full_name, avatar_url")
        .in("id", userIds);

    if (profileError) {
      console.warn("Post profiles:", profileError.message);
    } else {
      profiles = data || [];
    }
  }

  const profileMap = new Map(
    profiles.map(profile => [profile.id, profile])
  );

  posts.forEach(post => {
    const profile = profileMap.get(post.user_id) || null;

    const postLikes = allLikes.filter(
      row => row.post_id === post.id
    );

    const card = createPostCard(
      post,
      profile,
      postLikes
    );

    postsContainer.appendChild(card);
  });
}


// 20. SIGN UP
// =====================================================

if (signupForm) {
  signupForm.onsubmit = async event => {
    event.preventDefault();

    const username = $("signupUsername").value.trim();
    const fullName = $("signupFullName").value.trim();
    const email = $("signupEmail").value.trim();
    const password = $("signupPassword").value;

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      showAuthMessage(
        "Username must be 3-30 characters using letters, numbers or underscores."
      );
      return;
    }

    const button = signupForm.querySelector(
      "button[type='submit']"
    );

    button.disabled = true;
    button.textContent = "Creating account...";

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
        updateAuthScreen(data.user);

        signupForm.reset();
        authDialog.close();

        await loadPosts();

        alert("Welcome to Pixora!");

      } else {
        showAuthMessage(
          "Account created! Check your email to confirm your account, then log in."
        );
      }

    } catch (error) {
      showAuthMessage(error.message);

    } finally {
      button.disabled = false;
      button.textContent = "Create Account";
    }
  };
}


// 21. LOGIN
// =====================================================

if (loginForm) {
  loginForm.onsubmit = async event => {
    event.preventDefault();

    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;

    const button = loginForm.querySelector(
      "button[type='submit']"
    );

    button.disabled = true;
    button.textContent = "Logging in...";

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
      updateAuthScreen(data.user);

      loginForm.reset();
      authDialog.close();

      await loadPosts();

      alert("Welcome back to Pixora!");

    } catch (error) {
      showAuthMessage(error.message);

    } finally {
      button.disabled = false;
      button.textContent = "Login";
    }
  };
}


// 22. LOGOUT
// =====================================================

if (logoutButton) {
  logoutButton.onclick = async () => {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      alert(error.message);
      return;
    }

    updateAuthScreen(null);

    await loadPosts();

    alert("You have logged out.");
  };
}


// 23. SESSION RESTORE
// =====================================================

async function checkLoginSession() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    console.error("Session error:", error.message);
    return;
  }

  const user = data.session?.user || null;

  updateAuthScreen(user);

  if (user) {
    await saveUserProfile(user);
    await loadUserProfile();
  }

  await loadPosts();
}


// 24. SAMPLE POSTS - LOCAL DEMO LIKES
// =====================================================

document.querySelectorAll(
  ".post:not([data-db-post]) .like"
).forEach(button => {
  button.onclick = () => {
    const liked = button.textContent === "♡";

    button.textContent = liked ? "♥" : "♡";

    button.style.color = liked
      ? "#ff648b"
      : "var(--text)";

    const count = button
      .closest(".post")
      .querySelector(".count");

    if (count) {
      const number = Number(
        count.textContent.replace(/[^0-9]/g, "")
      );

      const next = Math.max(
        0,
        number + (liked ? 1 : -1)
      );

      count.textContent = next.toLocaleString() + " likes";
    }
  };
});


// 25. AUTH STATE LISTENER
// =====================================================

supabaseClient.auth.onAuthStateChange((event, session) => {
  const user = session?.user || null;
  updateAuthScreen(user);
});


// 26. START PIXORA
// =====================================================

checkLoginSession();

console.log("Pixora is ready!");