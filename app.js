
// =====================================================
// PIXORA - COMPLETE SOCIAL MEDIA APP
// Part 1 of 3
// Supabase + Auth + Profile + Avatar + Post Upload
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


function showAvatarMessage(message) {
  const element = $("avatarMessage");
  if (element) element.textContent = message;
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


if ($("#mobileAuth")) {
  $("#mobileAuth").onclick = () => {
    if (currentUser) {
      $("#profileNav").click();
    } else {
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

  await renderProfile();
}


// 8. AVATAR DISPLAY HELPER
// =====================================================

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


// 9. RENDER PROFILE
// =====================================================

async function renderProfile() {
  if (!currentProfile) return;

  const username = currentProfile.username || "username";
  const fullName = currentProfile.full_name || "";
  const bio = currentProfile.bio || "";
  const avatarUrl = currentProfile.avatar_url || "";

  const initial = (fullName || username).charAt(0).toUpperCase();

  if ($("profileUsername")) {
    $("profileUsername").textContent = username;
  }

  if ($("profileFullName")) {
    $("profileFullName").textContent = fullName;
  }

  if ($("profileBio")) {
    $("profileBio").textContent = bio || "No bio added yet.";
  }

  // Profile popup avatar
  setAvatarContent($("profileAvatar"), avatarUrl, initial);

  // Right-side profile card
  const suggestionLink =
    $("suggestionProfile") || $("suggestionProfileLink");

  const suggestionUser = suggestionLink?.closest(".user");
  const suggestionAvatar = suggestionUser?.querySelector("i");
  const suggestionName = suggestionUser?.querySelector("b");

  setAvatarContent(suggestionAvatar, avatarUrl, initial);

  if (suggestionName) {
    suggestionName.textContent = username;
  }

  // Edit profile fields
  if ($("editUsername")) {
    $("editUsername").value = username;
  }

  if ($("editFullName")) {
    $("editFullName").value = fullName;
  }

  if ($("editBio")) {
    $("editBio").value = bio;
  }

  // Actual post count
  if ($("profilePostCount")) {
    const { count, error } = await supabaseClient
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", currentUser.id);

    if (error) {
      console.warn("Profile post count:", error.message);
    } else {
      $("profilePostCount").textContent = count ?? 0;
    }
  }
}


// 10. PROFILE PICTURE UPLOAD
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
      showAvatarMessage("Please select an image file.");
      avatarInput.value = "";
      return;
    }

    if (file.size > MAX_PHOTO_SIZE) {
      showAvatarMessage(
        "Profile picture must be smaller than 5 MB."
      );

      avatarInput.value = "";
      return;
    }

    selectedAvatarFile = file;

    if (avatarPreviewURL) {
      URL.revokeObjectURL(avatarPreviewURL);
    }

    avatarPreviewURL = URL.createObjectURL(file);

    if (avatarPreview) {
      avatarPreview.src = avatarPreviewURL;
      avatarPreview.hidden = false;
    }

    showAvatarMessage("Ready to upload.");
  };
}


if (uploadAvatarButton) {
  uploadAvatarButton.onclick = async () => {
    if (!currentUser) {
      showAvatarMessage("Please log in first.");
      return;
    }

    if (!selectedAvatarFile) {
      showAvatarMessage("Choose a photo first.");
      return;
    }

    uploadAvatarButton.disabled = true;
    uploadAvatarButton.textContent = "Uploading...";

    showAvatarMessage("Uploading profile picture...");

    try {
      const extension = selectedAvatarFile.name
        .split(".")
        .pop()
        .toLowerCase();

      const safeExtension = /^[a-z0-9]+$/.test(extension)
        ? extension
        : "jpg";

      const filePath =
        `${currentUser.id}/${Date.now()}-${Math.random()
          .toString(36).slice(2)}.${safeExtension}`;

      const { data: uploadData, error: uploadError } =
        await supabaseClient.storage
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

      const { data: updatedProfile, error: updateError } =
        await supabaseClient
          .from("profiles")
          .update({
            avatar_url: publicData.publicUrl
          })
          .eq("id", currentUser.id)
          .select("id, username, full_name, bio, avatar_url")
          .single();

      if (updateError) throw updateError;

      currentProfile = updatedProfile;

      await renderProfile();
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

      showAvatarMessage(
        "Profile picture updated successfully!"
      );

    } catch (error) {
      console.error("Avatar upload error:", error);

      showAvatarMessage(
        "Upload failed: " + error.message
      );

    } finally {
      uploadAvatarButton.disabled = false;
      uploadAvatarButton.textContent = "Upload Profile Picture";
    }
  };
}


// 11. OPEN PROFILE
// =====================================================

async function openProfile() {
  if (!currentUser) {
    showLogin();
    authDialog.showModal();

    showAuthMessage("Please log in to view your profile.");
    return;
  }

  await loadUserProfile();

  if ($("profileView")) {
    $("profileView").hidden = false;
  }

  if (profileForm) {
    profileForm.hidden = true;
  }

  profileDialog.showModal();
}


if ($("profileNav")) {
  $("profileNav").onclick = openProfile;
}

if ($("mobileProfile")) {
  $("mobileProfile").onclick = openProfile;
}
if ($("mobileMessages")) {
  $("mobileMessages").onclick = pixoraOpenChat;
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


// 12. EDIT PROFILE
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

      await renderProfile();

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


// 13. SHARE PROFILE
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


// 14. CREATE POST DIALOG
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
  if ($(id)) {
    $(id).onclick = openCreateDialog;
  }
});


if (dialog) {
  const closeButton =
    document.querySelector("#createDialog .dialog-head button");

  if (closeButton) {
    closeButton.onclick = () => dialog.close();
  }
}


// 15. PHOTO PREVIEW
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

    if (previewURL) {
      URL.revokeObjectURL(previewURL);
    }

    previewURL = URL.createObjectURL(file);

    if (preview) {
      preview.src = previewURL;
      preview.hidden = false;
    }
  };
}


// 16. UPLOAD POST PHOTO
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


// 17. PUBLISH POST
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
      if (!currentProfile) {
        await loadUserProfile();
      }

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

      if (preview) {
        preview.removeAttribute("src");
        preview.hidden = true;
      }

      dialog.close();

      await loadPosts();

      alert("Your post has been published!");

    } catch (error) {
      console.error("Publish error:", error);

      alert(
        "Could not publish your post: " + error.message
      );

    } finally {
      button.disabled = false;
      button.textContent = "Publish Post";
    }
  };
}


// =====================================================
// END OF PART 1
// PART 2 WILL CONTINUE BELOW THIS LINE
// =====================================================

// =====================================================
// PART 2 OF 3
// Comments + Comment Avatars + Post Cards
// =====================================================


// 18. COMMENT STYLES
// =====================================================

const commentStyles = document.createElement("style");

commentStyles.textContent = `
  .pixora-comments {
    padding: 14px 16px 17px;
    border-top: 1px solid var(--line);
  }

  .pixora-comments-title {
    font-weight: 700;
    margin-bottom: 13px;
  }

  .pixora-comment-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-bottom: 14px;
  }

  .pixora-comment {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: 13px;
  }

  .pixora-comment-avatar {
    width: 34px;
    height: 34px;
    flex: 0 0 34px;
    display: grid;
    place-items: center;
    overflow: hidden;
    border-radius: 50%;
    background: var(--gradient);
    color: white;
    font-weight: bold;
  }

  .pixora-comment-avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 50%;
  }

  .pixora-comment-content {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    line-height: 1.55;
  }

  .pixora-comment-content b {
    margin-right: 5px;
  }

  .pixora-comment-content small {
    display: block;
    color: var(--muted);
    margin-top: 3px;
    font-size: 10px;
  }

  .pixora-comment-delete {
    border: 0;
    background: transparent;
    color: #ef6686;
    cursor: pointer;
    padding: 4px;
    font-size: 11px;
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
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--panel2);
    color: var(--text);
    font: inherit;
  }

  .pixora-comment-submit {
    padding: 10px 14px;
    border: 0;
    border-radius: 10px;
    background: var(--gradient);
    color: white;
    font-weight: 700;
    cursor: pointer;
  }

  .pixora-comment-submit:disabled {
    opacity: .5;
    cursor: wait;
  }

  .pixora-comment-login {
    color: var(--muted);
    font-size: 13px;
    margin-top: 8px;
  }

  .pixora-comment-empty {
    color: var(--muted);
    font-size: 12px;
  }
`;

document.head.appendChild(commentStyles);


// 19. LOAD COMMENTS
// =====================================================

async function loadComments(postId, listElement) {
  if (!listElement) return;

  listElement.replaceChildren();

  listElement.appendChild(
    createElement("small", "", "Loading comments...")
  );

  try {
    const { data: comments, error } = await supabaseClient
      .from("post_comments")
      .select("id, post_id, user_id, content, created_at")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    listElement.replaceChildren();

    if (!comments || comments.length === 0) {
      listElement.appendChild(
        createElement(
          "small",
          "pixora-comment-empty",
          "No comments yet. Be the first!"
        )
      );
      return;
    }

    const userIds = [
      ...new Set(comments.map(comment => comment.user_id))
    ];

    let profiles = [];

    if (userIds.length > 0) {
      const { data, error: profileError } = await supabaseClient
        .from("profiles")
        .select("id, username, avatar_url")
        .in("id", userIds);

      if (profileError) {
        console.warn("Comment profiles:", profileError.message);
      } else {
        profiles = data || [];
      }
    }

    const profileMap = new Map(
      profiles.map(profile => [profile.id, profile])
    );

    comments.forEach(comment => {
      const profile = profileMap.get(comment.user_id);

      const username = profile?.username || "pixora_user";
      const avatarUrl = profile?.avatar_url || "";
      const initial = username.charAt(0).toUpperCase();

      const row = createElement("div", "pixora-comment");

      // Commenter's profile picture
      const avatar = createElement(
        "div",
        "pixora-comment-avatar"
      );

      setAvatarContent(avatar, avatarUrl, initial);

      // Comment text
      const content = createElement(
        "div",
        "pixora-comment-content"
      );

      const name = createElement("b", "", username);

      const message = document.createTextNode(
        comment.content || ""
      );

      const date = createElement(
        "small",
        "",
        formatPostDate(comment.created_at)
      );

      content.append(name, message, date);

      row.append(avatar, content);

      // Delete only own comments
      if (
        currentUser &&
        comment.user_id === currentUser.id
      ) {
        const deleteButton = createElement(
          "button",
          "pixora-comment-delete",
          "Delete"
        );

        deleteButton.type = "button";

        deleteButton.onclick = async () => {
          if (!confirm("Delete this comment?")) return;

          deleteButton.disabled = true;

          try {
            const { error: deleteError } = await supabaseClient
              .from("post_comments")
              .delete()
              .eq("id", comment.id)
              .eq("user_id", currentUser.id);

            if (deleteError) throw deleteError;

            await loadComments(postId, listElement);

          } catch (error) {
            console.error("Comment delete:", error);
            alert("Could not delete comment: " + error.message);

            deleteButton.disabled = false;
          }
        };

        row.appendChild(deleteButton);
      }

      listElement.appendChild(row);
    });

  } catch (error) {
    console.error("Comments loading:", error);

    listElement.replaceChildren(
      createElement(
        "small",
        "pixora-comment-empty",
        "Could not load comments."
      )
    );
  }
}


// 20. ADD COMMENT
// =====================================================

async function addComment(
  postId,
  input,
  submitButton,
  listElement
) {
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
    console.error("Comment publishing:", error);

    alert("Could not publish comment: " + error.message);

  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Post";
  }
}


// 21. CREATE POST CARD
// =====================================================

function createPostCard(post, profile = null, likeRows = []) {
  const username = profile?.username || "pixora_user";

  const initial = username.charAt(0).toUpperCase();

  const card = createElement("article", "post");

  card.dataset.dbPost = post.id;

  // POST USER HEADER

  const user = createElement("div", "user");

  const avatar = createElement("i", "", initial);

  setAvatarContent(
    avatar,
    profile?.avatar_url,
    initial
  );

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


  // LIKE BUTTON

  const like = createElement("button", "like");

  like.type = "button";
  like.setAttribute("aria-label", "Like post");

  let likeCount = likeRows.length;

  const alreadyLiked = !!currentUser &&
    likeRows.some(row => row.user_id === currentUser.id);

  like.dataset.liked = String(alreadyLiked);

  like.textContent = alreadyLiked ? "♥" : "♡";

  like.style.color = alreadyLiked
    ? "#ff648b"
    : "var(--text)";


  // COMMENT BUTTON

  const commentButton = createElement("button", "", "▢");

  commentButton.type = "button";
  commentButton.setAttribute("aria-label", "Comments");


  // SHARE BUTTON

  const share = createElement("button", "", "➤");

  share.type = "button";
  share.setAttribute("aria-label", "Share post");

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
        console.error("Share error:", error);
      }
    }
  };


  // SAVE BUTTON

  const save = createElement("button", "save", "♧");

  save.type = "button";
  save.setAttribute("aria-label", "Save post");

  save.onclick = () => {
    const isSaved = save.dataset.saved === "true";

    save.dataset.saved = String(!isSaved);
    save.textContent = isSaved ? "♧" : "♧";
    save.style.color = isSaved ? "var(--text)" : "var(--accent)";
  };


  // LIKE COUNT

  const countLine = createElement(
    "p",
    "count",
    `${likeCount.toLocaleString()} ${likeCount === 1 ? "like" : "likes"}`
  );


  // LIKE / UNLIKE ACTION

  like.onclick = async () => {
    if (!currentUser) {
      showLogin();
      authDialog.showModal();

      showAuthMessage("Please log in to like posts.");
      return;
    }

    like.disabled = true;

    const wasLiked = like.dataset.liked === "true";

    try {
      if (wasLiked) {
        const { error } = await supabaseClient
          .from("post_likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", currentUser.id);

        if (error) throw error;

        likeCount = Math.max(0, likeCount - 1);

        like.dataset.liked = "false";
        like.textContent = "♡";
        like.style.color = "var(--text)";

      } else {
        const { error } = await supabaseClient
          .from("post_likes")
          .insert({
            post_id: post.id,
            user_id: currentUser.id
          });

        if (error) throw error;

        likeCount += 1;

        like.dataset.liked = "true";
        like.textContent = "♥";
        like.style.color = "#ff648b";
      }

      countLine.textContent =
        `${likeCount.toLocaleString()} ${likeCount === 1 ? "like" : "likes"}`;

    } catch (error) {
      console.error("Like error:", error);

      alert("Could not update like: " + error.message);

    } finally {
      like.disabled = false;
    }
  };


  // CAPTION

  const captionLine = createElement("p", "", "");

  const captionUser = createElement("b", "", username);

  captionLine.append(
    captionUser,
    document.createTextNode(" " + (post.caption || ""))
  );


  // COMMENTS SECTION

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

  commentInput.setAttribute(
    "aria-label",
    "Write a comment"
  );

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


  // HIDE COMMENTS INITIALLY

  commentsSection.hidden = true;

  commentButton.onclick = async () => {
    commentsSection.hidden = !commentsSection.hidden;

    if (!commentsSection.hidden) {
      await loadComments(post.id, commentsList);
    }
  };


  // ADD ALL ELEMENTS TO CARD

  actions.append(like, commentButton, share, save);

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


// =====================================================
// END OF PART 2
// PART 3 WILL CONTINUE BELOW THIS LINE
// =====================================================

// =====================================================
// PART 3 OF 3
// Feed + Signup + Login + Logout + Session Restore
// =====================================================


// 22. LOAD POSTS, LIKES AND PROFILES
// =====================================================

async function loadPosts() {
  if (!postsContainer) return;

  try {
    const { data: posts, error } = await supabaseClient
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    // Remove old database post cards only.
    postsContainer
      .querySelectorAll("[data-db-post]")
      .forEach(card => card.remove());

    if (!posts || posts.length === 0) {
      console.log("No database posts yet.");
      return;
    }

    const postIds = posts.map(post => post.id);

    // Load likes for all posts.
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

    // Load post owners' profiles and profile pictures.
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

    // Render posts.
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

  } catch (error) {
    console.error("Posts loading error:", error);
  }
}


// 23. SIGN UP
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

    if (!fullName) {
      showAuthMessage("Please enter your full name.");
      return;
    }

    const button = signupForm.querySelector(
      "button[type='submit']"
    );

    button.disabled = true;
    button.textContent = "Creating account...";

    try {
      const { data, error } =
        await supabaseClient.auth.signUp({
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
          "Account created! Please check your email to confirm your account, then log in."
        );
      }

    } catch (error) {
      console.error("Signup error:", error);
      showAuthMessage(error.message);

    } finally {
      button.disabled = false;
      button.textContent = "Create Account";
    }
  };
}


// 24. LOGIN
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
      console.error("Login error:", error);
      showAuthMessage(error.message);

    } finally {
      button.disabled = false;
      button.textContent = "Login";
    }
  };
}


// 25. LOGOUT
// =====================================================

if (logoutButton) {
  logoutButton.onclick = async () => {
    logoutButton.disabled = true;

    try {
      const { error } = await supabaseClient.auth.signOut();

      if (error) throw error;

      updateAuthScreen(null);

      await loadPosts();

      alert("You have logged out.");

    } catch (error) {
      console.error("Logout error:", error);
      alert("Could not log out: " + error.message);

    } finally {
      logoutButton.disabled = false;
    }
  };
}


// 26. RESTORE LOGIN SESSION
// =====================================================

async function checkLoginSession() {
  try {
    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error) throw error;

    const user = data.session?.user || null;

    updateAuthScreen(user);

    if (user) {
      await saveUserProfile(user);
      await loadUserProfile();
    }

    await loadPosts();

  } catch (error) {
    console.error("Session restore error:", error);
  }
}


// 27. SAMPLE POSTS - DEMO LIKES
// =====================================================

function setupSamplePostLikes() {
  document.querySelectorAll(
    ".post:not([data-db-post]) .like"
  ).forEach(button => {
    if (button.dataset.sampleLikeReady === "true") {
      return;
    }

    button.dataset.sampleLikeReady = "true";

    button.onclick = () => {
      const liked = button.textContent === "♡";

      button.textContent = liked ? "♥" : "♡";

      button.style.color = liked
        ? "#ff648b"
        : "var(--text)";

      const count = button
        .closest(".post")
        ?.querySelector(".count");

      if (count) {
        const number = Number(
          count.textContent.replace(/[^0-9]/g, "")
        );

        const next = Math.max(
          0,
          number + (liked ? 1 : -1)
        );

        count.textContent =
          `${next.toLocaleString()} ${next === 1 ? "like" : "likes"}`;
      }
    };
  });
}

setupSamplePostLikes();


// 28. AUTH STATE LISTENER
// =====================================================

supabaseClient.auth.onAuthStateChange(
  (event, session) => {
    const user = session?.user || null;

    updateAuthScreen(user);

    // Reload posts when login state changes.
    if (
      event === "SIGNED_IN" ||
      event === "SIGNED_OUT" ||
      event === "USER_UPDATED"
    ) {
      setTimeout(() => {
        loadPosts();
      }, 0);
    }
  }
);


// 29. START PIXORA
// =====================================================

checkLoginSession();

console.log("Pixora is ready!");


// =====================================================
// END OF COMPLETE PIXORA APP.JS
// =====================================================


// =====================================================
// PIXORA REAL STORIES SYSTEM
// Upload + View + Delete + 24 Hour Expiry
// =====================================================

const STORY_BUCKET = "story-media";
const MAX_STORY_SIZE = 29 * 1024 * 1024;

let pixoraStories = [];
let storyGroups = [];
let activeStoryGroup = 0;
let activeStoryIndex = 0;

// HTML elements
const storyRow = $("storyRow");
const addStoryButton = $("addStoryButton");
const storyFileInput = $("storyFileInput");
const storyViewer = $("storyViewer");
const storyMedia = $("storyMedia");


// GET CURRENT USER
async function getStoryUser() {
  const { data, error } = await supabaseClient.auth.getUser();

  if (error || !data.user) {
    return null;
  }

  currentUser = data.user;
  return data.user;
}


// LOAD STORIES FROM SUPABASE
async function loadStories() {
  if (!storyRow) return;

  const user = await getStoryUser();

  storyRow.querySelectorAll(".database-story").forEach(item => {
    item.remove();
  });

  if (!user) return;

  const { data: stories, error } = await supabaseClient
    .from("stories")
    .select("*")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Stories loading:", error.message);
    return;
  }

  const storyData = stories || [];
  pixoraStories = storyData;

  if (storyData.length === 0) return;

  const userIds = [...new Set(storyData.map(item => item.user_id))];

  const { data: profiles, error: profileError } = await supabaseClient
    .from("profiles")
    .select("id, username, full_name, avatar_url")
    .in("id", userIds);

  if (profileError) {
    console.error("Story profiles:", profileError.message);
  }

  const profileMap = new Map(
    (profiles || []).map(profile => [profile.id, profile])
  );

  storyGroups = [];

  userIds.forEach(userId => {
    const userStories = storyData.filter(
      story => story.user_id === userId
    );

    if (!userStories.length) return;

    storyGroups.push({
      userId,
      profile: profileMap.get(userId) || {},
      stories: userStories
    });
  });

  renderStoryCircles();
}


// RENDER STORY CIRCLES
function renderStoryCircles() {
  if (!storyRow) return;

  storyRow.querySelectorAll(".database-story").forEach(item => {
    item.remove();
  });

  storyGroups.forEach((group, groupIndex) => {
    const button = createElement(
      "button",
      "story database-story"
    );

    button.type = "button";

    const circle = createElement("i");

    if (group.profile.avatar_url) {
      const image = document.createElement("img");
      image.src = group.profile.avatar_url;
      image.alt = "";
      circle.appendChild(image);
    } else {
      circle.textContent = (
        group.profile.username || "U"
      ).charAt(0).toUpperCase();
    }

    const name = createElement(
      "small",
      "",
      group.userId === currentUser?.id
        ? "Your story"
        : group.profile.username || "User"
    );

    button.append(circle, name);

    button.onclick = () => {
      openStoryGroup(groupIndex, 0);
    };

    storyRow.appendChild(button);
  });
}


// UPLOAD STORY
async function uploadStory(file) {
  const user = await getStoryUser();

  if (!user) {
    alert("Please log in to upload a story.");
    return;
  }

  if (!file) return;

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm"
  ];

  if (!allowedTypes.includes(file.type)) {
    alert("Please select a supported image or video.");
    return;
  }

  if (file.size > MAX_STORY_SIZE) {
    alert("Story file must be smaller than 29 MB.");
    return;
  }

  const extension = file.name.split(".").pop().toLowerCase();

  const filePath =
    user.id + "/" +
    Date.now() + "-" +
    Math.random().toString(36).slice(2) +
    "." + extension;

  addStoryButton.disabled = true;
  addStoryButton.querySelector("small").textContent = "Uploading...";

  try {
    const { error: uploadError } = await supabaseClient
      .storage
      .from(STORY_BUCKET)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type
      });

    if (uploadError) throw uploadError;

    const { data: publicData } = supabaseClient
      .storage
      .from(STORY_BUCKET)
      .getPublicUrl(filePath);

    const mediaType = file.type.startsWith("video/")
      ? "video"
      : "image";

    const { error: insertError } = await supabaseClient
      .from("stories")
      .insert({
        user_id: user.id,
        media_url: publicData.publicUrl,
        media_type: mediaType
      });

    if (insertError) {
      await supabaseClient.storage
        .from(STORY_BUCKET)
        .remove([filePath]);

      throw insertError;
    }

    alert("Your story was uploaded successfully!");

    await loadStories();

  } catch (error) {
    console.error("Story upload:", error);
    alert("Story upload failed: " + error.message);

  } finally {
    addStoryButton.disabled = false;
    addStoryButton.querySelector("small").textContent = "Your story";

    if (storyFileInput) storyFileInput.value = "";
  }
}


// OPEN STORY VIEWER
function openStoryGroup(groupIndex, storyIndex) {
  activeStoryGroup = groupIndex;
  activeStoryIndex = storyIndex;

  showActiveStory();

  if (!storyViewer.open) {
    storyViewer.showModal();
  }
}


// SHOW CURRENT STORY
function showActiveStory() {
  const group = storyGroups[activeStoryGroup];

  if (!group) return;

  const story = group.stories[activeStoryIndex];

  if (!story) return;

  const avatar = $("storyViewerAvatar");
  const username = $("storyViewerUsername");
  const time = $("storyViewerTime");
  const deleteButton = $("deleteStoryButton");

  username.textContent =
    group.profile.username || "Pixora User";

  avatar.src = group.profile.avatar_url || "";

  avatar.onerror = () => {
    avatar.style.visibility = "hidden";
  };

  time.textContent = formatPostDate(story.created_at);

  deleteButton.hidden = story.user_id !== currentUser?.id;

  storyMedia.innerHTML = "";

  const media = document.createElement(
    story.media_type === "video" ? "video" : "img"
  );

  media.src = story.media_url;

  if (story.media_type === "video") {
    media.controls = true;
    media.autoplay = true;
    media.playsInline = true;
  } else {
    media.alt = "Story";
  }

  storyMedia.appendChild(media);

  const progress = $("storyProgress");
  progress.style.width =
    ((activeStoryIndex + 1) / group.stories.length * 100) + "%";
}


// NEXT STORY
function nextStory() {
  const group = storyGroups[activeStoryGroup];

  if (!group) return;

  if (activeStoryIndex < group.stories.length - 1) {
    activeStoryIndex++;
    showActiveStory();
    return;
  }

  if (activeStoryGroup < storyGroups.length - 1) {
    activeStoryGroup++;
    activeStoryIndex = 0;
    showActiveStory();
    return;
  }

  storyViewer.close();
}


// PREVIOUS STORY
function previousStory() {
  if (activeStoryIndex > 0) {
    activeStoryIndex--;
    showActiveStory();
    return;
  }

  if (activeStoryGroup > 0) {
    activeStoryGroup--;

    const previousGroup = storyGroups[activeStoryGroup];

    activeStoryIndex = previousGroup.stories.length - 1;
    showActiveStory();
  }
}


// DELETE STORY
async function deleteActiveStory() {
  const group = storyGroups[activeStoryGroup];

  if (!group || group.userId !== currentUser?.id) {
    return;
  }

  const story = group.stories[activeStoryIndex];

  if (!story) return;

  const confirmed = confirm("Delete this story?");

  if (!confirmed) return;

  try {
    const { error: deleteError } = await supabaseClient
      .from("stories")
      .delete()
      .eq("id", story.id)
      .eq("user_id", currentUser.id);

    if (deleteError) throw deleteError;

    const marker = "/storage/v1/object/public/" + STORY_BUCKET + "/";
    const filePath = story.media_url.split(marker)[1];

    if (filePath) {
      const { error: storageError } = await supabaseClient
        .storage
        .from(STORY_BUCKET)
        .remove([decodeURIComponent(filePath)]);

      if (storageError) {
        console.warn("Story file cleanup:", storageError.message);
      }
    }

    await loadStories();

    if (storyGroups.length > 0) {
      activeStoryGroup = Math.min(
        activeStoryGroup,
        storyGroups.length - 1
      );

      const nextGroup = storyGroups[activeStoryGroup];

      if (nextGroup) {
        activeStoryIndex = Math.min(
          activeStoryIndex,
          nextGroup.stories.length - 1
        );

        showActiveStory();
      } else {
        storyViewer.close();
      }
    } else {
      storyViewer.close();
    }

  } catch (error) {
    alert("Could not delete story: " + error.message);
  }
}


// STORY BUTTON EVENTS
if (addStoryButton && storyFileInput) {
  addStoryButton.onclick = async () => {
    const user = await getStoryUser();

    if (!user) {
      alert("Please log in to add your story.");
      return;
    }

    storyFileInput.click();
  };

  storyFileInput.onchange = () => {
    const file = storyFileInput.files[0];

    if (file) uploadStory(file);
  };
}

if ($("closeStoryViewer")) {
  $("closeStoryViewer").onclick = () => {
    storyViewer.close();
  };
}

if ($("nextStoryButton")) {
  $("nextStoryButton").onclick = nextStory;
}

if ($("previousStoryButton")) {
  $("previousStoryButton").onclick = previousStory;
}

if ($("deleteStoryButton")) {
  $("deleteStoryButton").onclick = deleteActiveStory;
}


// LOAD STORIES WHEN LOGIN SESSION CHANGES
supabaseClient.auth.onAuthStateChange((event, session) => {
  currentUser = session?.user || null;

  if (currentUser) {
    setTimeout(() => {
      loadStories();
    }, 0);
  } else {
    pixoraStories = [];
    storyGroups = [];

    if (storyRow) {
      storyRow.querySelectorAll(".database-story").forEach(item => {
        item.remove();
      });
    }
  }
});

console.log("Pixora Stories system loaded!");

// =====================================================
// PIXORA STORY VIEWERS SYSTEM
// =====================================================

// Record a view when another user watches a story
async function recordPixoraStoryView(story) {
  if (!currentUser || !story || story.user_id === currentUser.id) {
    return;
  }

  const { error } = await supabaseClient
    .from("story_views")
    .upsert(
      {
        story_id: story.id,
        viewer_id: currentUser.id
      },
      {
        onConflict: "story_id,viewer_id",
        ignoreDuplicates: true
      }
    );

  if (error) {
    console.error("Story view error:", error.message);
  }
}

// Create viewers button and panel
async function loadPixoraStoryViewers(story, footer) {
  if (!story || !footer || !currentUser) return;

  const isOwner = story.user_id === currentUser.id;

  let viewerBox = footer.querySelector(".pixora-viewers-box");

  if (!viewerBox) {
    viewerBox = document.createElement("div");
    viewerBox.className = "pixora-viewers-box";
    viewerBox.style.cssText =
      "margin-top:10px;width:100%;color:white;font-size:13px;";

    footer.appendChild(viewerBox);
  }

  viewerBox.innerHTML = "";

  if (!isOwner) return;

  const { count, error } = await supabaseClient
    .from("story_views")
    .select("id", { count: "exact", head: true })
    .eq("story_id", story.id);

  if (error) {
    console.error("Viewer count error:", error.message);
    return;
  }

  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "👁 Viewers (" + (count || 0) + ")";
  button.style.cssText =
    "background:#29243b;color:white;border:1px solid #65558a;" +
    "padding:8px 14px;border-radius:20px;cursor:pointer;";

  const list = document.createElement("div");
  list.hidden = true;
  list.style.cssText =
    "margin-top:10px;max-height:180px;overflow-y:auto;" +
    "background:#211c30;padding:10px;border-radius:10px;";

  button.onclick = async () => {
    list.hidden = !list.hidden;

    if (!list.hidden && !list.dataset.loaded) {
      list.textContent = "Loading viewers...";

      const { data: views, error: viewsError } = await supabaseClient
        .from("story_views")
        .select("viewer_id, viewed_at")
        .eq("story_id", story.id)
        .order("viewed_at", { ascending: false });

      if (viewsError) {
        list.textContent = "Could not load viewers.";
        console.error(viewsError.message);
        return;
      }

      if (!views || views.length === 0) {
        list.textContent = "No viewers yet.";
        list.dataset.loaded = "true";
        return;
      }

      const viewerIds = [...new Set(views.map(view => view.viewer_id))];

      const { data: profiles, error: profilesError } = await supabaseClient
        .from("profiles")
        .select("id, username, full_name, avatar_url")
        .in("id", viewerIds);

      if (profilesError) {
        list.textContent = "Could not load viewer profiles.";
        console.error(profilesError.message);
        return;
      }

      list.innerHTML = "";

      views.forEach(view => {
        const profile = (profiles || []).find(
          item => item.id === view.viewer_id
        );

        const row = document.createElement("div");
        row.style.cssText =
          "display:flex;align-items:center;gap:10px;padding:7px 0;";

        const avatar = document.createElement("img");
        avatar.src = profile?.avatar_url || "";
        avatar.alt = "";
        avatar.style.cssText =
          "width:32px;height:32px;border-radius:50%;object-fit:cover;" +
          "background:#514765;";

        const name = document.createElement("span");
        name.textContent =
          profile?.username || profile?.full_name || "Pixora User";

        row.append(avatar, name);
        list.appendChild(row);
      });

      list.dataset.loaded = "true";
    }
  };

  viewerBox.append(button, list);
}

// Extend the existing story viewer without removing its original features
const pixoraOriginalShowActiveStory = showActiveStory;

showActiveStory = function () {
  pixoraOriginalShowActiveStory();

  const group = storyGroups[activeStoryGroup];
  if (!group) return;

  const story = group.stories[activeStoryIndex];
  if (!story) return;

  const footer = document.getElementById("storyViewerFooter");
  if (!footer) return;

  const oldBox = footer.querySelector(".pixora-viewers-box");
  if (oldBox) oldBox.remove();

  recordPixoraStoryView(story);
  loadPixoraStoryViewers(story, footer);
};

console.log("Pixora Story Viewers system loaded!");


// =====================================================
// PIXORA FOLLOW SYSTEM + DIRECT MESSAGES
// =====================================================

let pixoraFollowRows = [];
let pixoraChatPartner = null;
let pixoraConversationId = null;
let pixoraChatChannel = null;
let pixoraPresenceChannel = null;
let pixoraChatPeople = [];
let pixoraChatMessages = [];
let pixoraOnlineUsers = new Set();

function pixoraMakeAvatar(profile, className = "pixora-person-avatar") {
  const box = document.createElement("div");
  box.className = className;
  if (profile?.avatar_url) {
    const img = document.createElement("img");
    img.src = profile.avatar_url;
    img.alt = "";
    box.appendChild(img);
  } else {
    box.textContent = (profile?.username || profile?.full_name || "P").charAt(0).toUpperCase();
  }
  return box;
}

async function pixoraLoadFollowStats() {
  if (!currentUser) return;
  const [{ count: followers }, { count: following }] = await Promise.all([
    supabaseClient.from("follows").select("id", { count: "exact", head: true }).eq("following_id", currentUser.id),
    supabaseClient.from("follows").select("id", { count: "exact", head: true }).eq("follower_id", currentUser.id)
  ]);
  if ($("profileFollowersCount")) $("profileFollowersCount").textContent = followers ?? 0;
  if ($("profileFollowingCount")) $("profileFollowingCount").textContent = following ?? 0;
}

async function pixoraLoadSuggestedPeople() {
  const host = $("suggestedPeopleList");
  if (!host || !currentUser) return;
  host.textContent = "Loading people...";
  const { data, error } = await supabaseClient.from("profiles")
    .select("id, username, full_name, avatar_url")
    .neq("id", currentUser.id).order("created_at", { ascending: false }).limit(8);
  if (error) { host.textContent = "Could not load people."; console.error(error); return; }
  const people = data || [];
  if (!people.length) { host.textContent = "No other users yet. Invite a friend to Pixora!"; return; }
  const { data: follows } = await supabaseClient.from("follows").select("following_id").eq("follower_id", currentUser.id);
  const followingSet = new Set((follows || []).map(x => x.following_id));
  host.replaceChildren();
  people.forEach(profile => {
    const row = document.createElement("div"); row.className = "suggested-person pixora-person-row";
    row.appendChild(pixoraMakeAvatar(profile));
    const meta = document.createElement("div"); meta.className = "pixora-person-meta";
    const name = document.createElement("b"); name.textContent = profile.username || profile.full_name || "Pixora User";
    const small = document.createElement("small"); small.textContent = "Suggested for you";
    meta.append(name, small);
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "pixora-follow-button";
    const isFollowing = followingSet.has(profile.id); btn.textContent = isFollowing ? "Following" : "Follow";
    if (isFollowing) btn.classList.add("is-following");
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        if (followingSet.has(profile.id)) {
          const { error: e } = await supabaseClient.from("follows").delete().eq("follower_id", currentUser.id).eq("following_id", profile.id);
          if (e) throw e; followingSet.delete(profile.id); btn.textContent = "Follow"; btn.classList.remove("is-following");
        } else {
          const { error: e } = await supabaseClient.from("follows").insert({ follower_id: currentUser.id, following_id: profile.id });
          if (e) throw e; followingSet.add(profile.id); btn.textContent = "Following"; btn.classList.add("is-following");
        }
        await pixoraLoadFollowStats();
      } catch (e) { alert("Follow update failed: " + e.message); }
      finally { btn.disabled = false; }
    };
    row.append(meta, btn); host.appendChild(row);
  });
}

async function pixoraShowFollowList(kind) {
  if (!currentUser) return;
  const dialog = $("followDialog"), list = $("followDialogList");
  $("followDialogTitle").textContent = kind === "followers" ? "Followers" : "Following";
  list.textContent = "Loading..."; dialog.showModal();
  const field = kind === "followers" ? "follower_id" : "following_id";
  const { data: rows, error } = await supabaseClient.from("follows").select("follower_id, following_id").eq(kind === "followers" ? "following_id" : "follower_id", currentUser.id);
  if (error) { list.textContent = "Could not load list: " + error.message; return; }
  const ids = (rows || []).map(r => kind === "followers" ? r.follower_id : r.following_id);
  if (!ids.length) { list.textContent = "No " + kind + " yet."; return; }
  const { data: profiles, error: pError } = await supabaseClient.from("profiles").select("id, username, full_name, avatar_url").in("id", ids);
  if (pError) { list.textContent = "Could not load profiles."; return; }
  list.replaceChildren();
  (profiles || []).forEach(p => {
    const row = document.createElement("div"); row.className = "pixora-person-row"; row.appendChild(pixoraMakeAvatar(p));
    const meta = document.createElement("div"); meta.className = "pixora-person-meta";
    const b = document.createElement("b"); b.textContent = p.username || p.full_name || "Pixora User";
    const small = document.createElement("small"); small.textContent = p.full_name || "Pixora member"; meta.append(b, small); row.appendChild(meta); list.appendChild(row);
  });
}

if ($("showFollowersButton")) $("showFollowersButton").onclick = () => pixoraShowFollowList("followers");
if ($("showFollowingButton")) $("showFollowingButton").onclick = () => pixoraShowFollowList("following");
if ($("closeFollowDialog")) $("closeFollowDialog").onclick = () => $("followDialog").close();

async function pixoraLoadChatPeople() {
  if (!currentUser) return;
  const list = $("chatPeopleList"); list.textContent = "Loading...";
  const { data: profiles, error } = await supabaseClient.from("profiles")
    .select("id, username, full_name, avatar_url, last_seen_at").neq("id", currentUser.id).order("username").limit(100);
  if (error) { list.textContent = "Could not load users: " + error.message; return; }
  pixoraChatPeople = profiles || [];
  pixoraRenderChatPeople(pixoraChatPeople);
}

function pixoraRenderChatPeople(people) {
  const list = $("chatPeopleList"); if (!list) return; list.replaceChildren();
  if (!people.length) { list.textContent = "No other users yet."; return; }
  people.forEach(p => {
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "pixora-chat-person";
    if (pixoraChatPartner?.id === p.id) btn.classList.add("active");
    btn.appendChild(pixoraMakeAvatar(p));
    const meta = document.createElement("span"); meta.className = "pixora-person-meta";
    const b = document.createElement("b"); b.textContent = p.username || p.full_name || "Pixora User";
    const small = document.createElement("small"); small.textContent = pixoraOnlineUsers.has(p.id) ? "Online" : (p.last_seen_at ? "Last seen " + new Date(p.last_seen_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : "Offline");
    meta.append(b, small); btn.appendChild(meta); btn.onclick = () => pixoraOpenConversation(p); list.appendChild(btn);
  });
}

async function pixoraGetOrCreateConversation(otherId) {
  const [user_one, user_two] = [currentUser.id, otherId].sort();
  const existing = await supabaseClient.from("conversations").select("id")
    .eq("user_one", user_one).eq("user_two", user_two).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data.id;
  const created = await supabaseClient.from("conversations")
    .insert({ user_one, user_two }).select("id").single();
  if (created.error) {
    // If both users opened the same chat simultaneously, reuse the row that won the race.
    const retry = await supabaseClient.from("conversations").select("id")
      .eq("user_one", user_one).eq("user_two", user_two).maybeSingle();
    if (retry.data) return retry.data.id;
    throw created.error;
  }
  return created.data.id;
}

async function pixoraOpenConversation(profile) {
  if (!currentUser) return;
  pixoraChatPartner = profile;
  $("chatEmptyState").hidden = true; $("chatActivePanel").hidden = false;
  $("chatPartnerName").textContent = profile.username || profile.full_name || "Pixora User";
  const avatar = $("chatPartnerAvatar"); avatar.replaceChildren();
  if (profile.avatar_url) { const img = document.createElement("img"); img.src = profile.avatar_url; img.alt = ""; avatar.appendChild(img); }
  else avatar.textContent = (profile.username || "P").charAt(0).toUpperCase();
  $("chatPartnerStatus").textContent = pixoraOnlineUsers.has(profile.id) ? "Online" : (profile.last_seen_at ? "Last seen " + new Date(profile.last_seen_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : "Offline");
  pixoraRenderChatPeople(pixoraChatPeople);
  if (pixoraChatChannel) { await supabaseClient.removeChannel(pixoraChatChannel); pixoraChatChannel = null; }
  try {
    pixoraConversationId = await pixoraGetOrCreateConversation(profile.id);
    await pixoraLoadMessages();
    pixoraChatChannel = supabaseClient.channel("pixora-chat-" + pixoraConversationId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: "conversation_id=eq." + pixoraConversationId }, payload => pixoraHandleIncomingMessage(payload.new))
      .subscribe();
  } catch (e) { alert("Could not open chat: " + e.message); }
}

async function pixoraSignedMediaUrl(path) {
  const { data, error } = await supabaseClient.storage.from("chat-media").createSignedUrl(path, 3600);
  if (error) { console.warn("Chat image URL:", error.message); return ""; }
  return data.signedUrl;
}

async function pixoraLoadMessages() {
  const box = $("chatMessages"); box.textContent = "Loading messages...";
  const { data, error } = await supabaseClient.from("messages").select("*").eq("conversation_id", pixoraConversationId).is("deleted_at", null).order("created_at", { ascending: true }).limit(200);
  if (error) { box.textContent = "Could not load messages: " + error.message; return; }
  pixoraChatMessages = data || []; box.replaceChildren();
  for (const message of pixoraChatMessages) await pixoraRenderMessage(message, false);
  box.scrollTop = box.scrollHeight;
  const unread = pixoraChatMessages.filter(m => m.sender_id !== currentUser.id && !m.read_at).map(m => m.id);
  if (unread.length) await supabaseClient.from("messages").update({ read_at: new Date().toISOString() }).in("id", unread);
  await pixoraUpdateUnreadBadge();
}

async function pixoraRenderMessage(message, scroll = true) {
  const box = $("chatMessages"); if (!box) return;
  const bubble = document.createElement("div"); bubble.className = "pixora-message" + (message.sender_id === currentUser.id ? " mine" : "");
  if (message.media_path) {
    const url = await pixoraSignedMediaUrl(message.media_path);
    if (url) { const img = document.createElement("img"); img.src = url; img.alt = "Shared photo"; bubble.appendChild(img); }
  }
  if (message.content) { const text = document.createElement("div"); text.textContent = message.content; bubble.appendChild(text); }
  const time = document.createElement("time"); time.textContent = new Date(message.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }); bubble.appendChild(time);
  if (message.sender_id === currentUser.id) {
    const del = document.createElement("button"); del.type = "button"; del.textContent = "Delete"; del.className = "pixora-message-delete"; del.onclick = () => pixoraDeleteMessage(message.id); bubble.appendChild(del);
  }
  box.appendChild(bubble); if (scroll) box.scrollTop = box.scrollHeight;
}

async function pixoraHandleIncomingMessage(message) {
  if (!message || pixoraChatMessages.some(m => m.id === message.id)) return;
  pixoraChatMessages.push(message);
  if (message.sender_id !== currentUser.id && pixoraChatPartner?.id === message.sender_id) {
    await pixoraRenderMessage(message);
    await supabaseClient.from("messages").update({ read_at: new Date().toISOString() }).eq("id", message.id);
  }
  await pixoraUpdateUnreadBadge();
}

async function pixoraUpdateUnreadBadge() {
  if (!currentUser) return;
  const { count, error } = await supabaseClient.from("messages").select("id", { count: "exact", head: true }).neq("sender_id", currentUser.id).is("read_at", null).is("deleted_at", null);
  if (error) { console.warn("Unread count:", error.message); return; }
  const badge = $("chatUnreadBadge"); if (badge) { badge.textContent = count || 0; badge.hidden = !count; }
}

async function pixoraSendMessage(content = "", file = null) {
  if (!pixoraConversationId || !currentUser) return;
  let media_path = null, media_type = null;
  if (file) {
    if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
    if (file.size > 8 * 1024 * 1024) throw new Error("Image must be smaller than 8 MB.");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    media_path = pixoraConversationId + "/" + currentUser.id + "/" + Date.now() + "-" + safeName;
    const { error: uploadError } = await supabaseClient.storage.from("chat-media").upload(media_path, file, { upsert: false, contentType: file.type });
    if (uploadError) throw uploadError; media_type = file.type;
  }
  const { data, error } = await supabaseClient.from("messages").insert({ conversation_id: pixoraConversationId, sender_id: currentUser.id, content: content.trim(), media_path, media_type }).select("*").single();
  if (error) throw error;
  // Realtime echoes the insert; render immediately and deduplicate the echo.
  if (!pixoraChatMessages.some(m => m.id === data.id)) { pixoraChatMessages.push(data); await pixoraRenderMessage(data); }
}

async function pixoraDeleteMessage(id) {
  if (!confirm("Delete this message?")) return;
  const { error } = await supabaseClient.from("messages").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("sender_id", currentUser.id);
  if (error) { alert("Could not delete message: " + error.message); return; }
  await pixoraLoadMessages();
}

async function pixoraStartPresence() {
  if (!currentUser) return;
  if (pixoraPresenceChannel) await supabaseClient.removeChannel(pixoraPresenceChannel);
  pixoraPresenceChannel = supabaseClient.channel("pixora-presence", { config: { presence: { key: currentUser.id } } });
  pixoraPresenceChannel.on("presence", { event: "sync" }, () => {
    const state = pixoraPresenceChannel.presenceState();
    pixoraOnlineUsers = new Set(Object.keys(state));
    if (pixoraChatPartner) $("chatPartnerStatus").textContent = pixoraOnlineUsers.has(pixoraChatPartner.id) ? "Online" : (pixoraChatPartner.last_seen_at ? "Last seen " + new Date(pixoraChatPartner.last_seen_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : "Offline");
    pixoraRenderChatPeople(pixoraChatPeople);
  }).subscribe(async status => { if (status === "SUBSCRIBED") await pixoraPresenceChannel.track({ online_at: new Date().toISOString() }); });
}

async function pixoraOpenChat() {
  if (!currentUser) { alert("Please log in to use messages."); return; }
  $("chatDialog").showModal();
  await pixoraLoadChatPeople();
  await pixoraUpdateUnreadBadge();
}

if ($("messagesNav")) $("messagesNav").onclick = pixoraOpenChat;
if ($("closeChatDialog")) $("closeChatDialog").onclick = async () => { $("chatDialog").close(); if (pixoraChatChannel) { await supabaseClient.removeChannel(pixoraChatChannel); pixoraChatChannel = null; } pixoraChatPartner = null; pixoraConversationId = null; };
if ($("chatSearchInput")) $("chatSearchInput").oninput = () => { const q = $("chatSearchInput").value.trim().toLowerCase(); pixoraRenderChatPeople(pixoraChatPeople.filter(p => (p.username || p.full_name || "").toLowerCase().includes(q))); };
if ($("chatAttachButton")) $("chatAttachButton").onclick = () => $("chatPhotoInput").click();
if ($("chatPhotoInput")) $("chatPhotoInput").onchange = async () => { const file = $("chatPhotoInput").files?.[0]; if (!file) return; try { await pixoraSendMessage("", file); } catch (e) { alert("Photo send failed: " + e.message); } finally { $("chatPhotoInput").value = ""; } };
if ($("chatComposer")) $("chatComposer").onsubmit = async event => { event.preventDefault(); const input = $("chatTextInput"); const content = input.value.trim(); if (!content) return; input.disabled = true; try { await pixoraSendMessage(content); input.value = ""; } catch (e) { alert("Message send failed: " + e.message); } finally { input.disabled = false; input.focus(); } };

// Hook into existing profile/auth lifecycle without replacing original functions.
const pixoraOriginalRenderProfile = renderProfile;
renderProfile = async function () { await pixoraOriginalRenderProfile(); await pixoraLoadFollowStats(); };
const pixoraOriginalCheckLoginSession = checkLoginSession;
checkLoginSession = async function () { await pixoraOriginalCheckLoginSession(); if (currentUser) { await pixoraLoadFollowStats(); await pixoraLoadSuggestedPeople(); await pixoraUpdateUnreadBadge(); await pixoraStartPresence(); } };
const pixoraOriginalUpdateAuthScreen = updateAuthScreen;
updateAuthScreen = function (user) { pixoraOriginalUpdateAuthScreen(user); if (!user) { pixoraOnlineUsers.clear(); if (pixoraPresenceChannel) supabaseClient.removeChannel(pixoraPresenceChannel); pixoraPresenceChannel = null; } else { setTimeout(() => { pixoraLoadSuggestedPeople(); pixoraUpdateUnreadBadge(); pixoraStartPresence(); }, 0); } };

console.log("Pixora Follow + Direct Messages loaded!");


// Ensure features initialize for an already-authenticated browser session.
setTimeout(async () => {
  try {
    const { data } = await supabaseClient.auth.getSession();
    if (data.session?.user) {
      currentUser = data.session.user;
      await pixoraLoadFollowStats();
      await pixoraLoadSuggestedPeople();
      await pixoraUpdateUnreadBadge();
      await pixoraStartPresence();
    }
  } catch (error) { console.warn("Pixora social features startup:", error.message); }
}, 0);


async function pixoraUpdateLastSeen() {
  if (!currentUser) return;
  const { error } = await supabaseClient.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", currentUser.id);
  if (error) console.warn("Last seen update:", error.message);
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") pixoraUpdateLastSeen();
  else if (currentUser) pixoraUpdateLastSeen();
});
window.addEventListener("pagehide", () => { pixoraUpdateLastSeen(); });
