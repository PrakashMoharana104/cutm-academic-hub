// CUTM Academic Hub - Authentication Interface

import {
    registerStudent,
    verifyEmail,
    resendVerificationCode,
    loginStudent,
    logoutStudent,
    getStudentSession,
    getStudentAccessToken
} from "./auth.js";

// Make Cognito access token available to app.js
window.getCognitoAccessToken = getStudentAccessToken;

const app = document.querySelector(".app-shell");

// Hide dashboard until authentication is checked
app.style.display = "none";

// Create authentication interface
const root = document.createElement("div");
root.id = "authScreen";
document.body.prepend(root);

// Authentication styles
const style = document.createElement("style");

style.textContent = `
#authScreen {
    min-height: 100vh;
    display: grid;
    place-items: center;
    background: #f3f6fc;
    padding: 20px;
    font-family: "DM Sans", sans-serif;
}

.auth-box {
    width: 100%;
    max-width: 420px;
    background: white;
    padding: 35px;
    border-radius: 16px;
    box-shadow: 0 15px 50px rgba(20,40,80,.10);
}

.auth-box h1 {
    font-family: Manrope, sans-serif;
    font-size: 25px;
    margin-bottom: 8px;
    color: #17233e;
}

.auth-subtitle {
    color: #8994a8;
    font-size: 13px;
    margin-bottom: 25px;
}

.auth-box label {
    display: block;
    font-size: 12px;
    font-weight: 700;
    margin: 15px 0;
    color: #526078;
}

.auth-box input {
    display: block;
    width: 100%;
    margin-top: 7px;
    padding: 12px;
    border: 1px solid #e1e6ef;
    border-radius: 7px;
    outline: none;
    font-size: 13px;
}

.auth-box input:focus {
    border-color: #526ff0;
}

.auth-btn {
    width: 100%;
    padding: 13px;
    border: 0;
    border-radius: 8px;
    background: #526ff0;
    color: white;
    font-weight: 700;
    cursor: pointer;
    margin-top: 12px;
}

.auth-btn:disabled {
    opacity: .6;
    cursor: wait;
}

.auth-switch {
    text-align: center;
    font-size: 12px;
    margin-top: 20px;
    color: #8994a8;
}

.auth-switch button {
    border: 0;
    background: none;
    color: #526ff0;
    font-weight: 700;
    cursor: pointer;
}

.auth-message {
    font-size: 12px;
    margin-top: 15px;
    line-height: 1.5;
}

.auth-brand {
    color: #526ff0;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 1px;
    margin-bottom: 15px;
}
`;

document.head.appendChild(style);

let pendingEmail = "";

// Display login screen
function showLogin() {
    root.innerHTML = `
        <div class="auth-box">
            <div class="auth-brand">CUTM ACADEMIC HUB</div>
            <h1>Welcome back</h1>
            <p class="auth-subtitle">
                Sign in to access your academic resources.
            </p>

            <form id="loginForm">
                <label>Email address
                    <input type="email" name="email"
                        placeholder="you@example.com" required>
                </label>

                <label>Password
                    <input type="password" name="password"
                        placeholder="Enter your password" required>
                </label>

                <button class="auth-btn" type="submit">
                    Sign in
                </button>
            </form>

            <div id="authMessage" class="auth-message"></div>

            <div class="auth-switch">
                Don't have an account?
                <button id="registerLink">Create account</button>
            </div>
        </div>
    `;

    document.getElementById("registerLink").onclick = showRegister;

    document.getElementById("loginForm").onsubmit = async (e) => {
        e.preventDefault();

        const form = e.target;
        const email = form.email.value.trim();
        const password = form.password.value;
        const button = form.querySelector("button");

        button.disabled = true;
        button.textContent = "Signing in...";

        try {
            const result = await loginStudent(email, password);

            if (result.isSignedIn) {
                await openDashboard(email);
            } else {
                showMessage(
                    "Additional authentication is required: " +
                    (result.nextStep?.signInStep || "Please contact support."),
                    true
                );
                button.disabled = false;
                button.textContent = "Sign in";
            }

        } catch (error) {
            showMessage(error.message, true);
            button.disabled = false;
            button.textContent = "Sign in";
        }
    };
}

// Display registration screen
function showRegister() {
    root.innerHTML = `
        <div class="auth-box">
            <div class="auth-brand">CUTM ACADEMIC HUB</div>
            <h1>Create account</h1>
            <p class="auth-subtitle">
                Register with your email to join the student community.
            </p>

            <form id="registerForm">
                <label>Email address
                    <input type="email" name="email"
                        placeholder="you@example.com" required>
                </label>

                <label>Password
                    <input type="password" name="password"
                        minlength="8"
                        placeholder="Minimum 8 characters" required>
                </label>

                <button class="auth-btn" type="submit">
                    Create account
                </button>
            </form>

            <div id="authMessage" class="auth-message"></div>

            <div class="auth-switch">
                Already registered?
                <button id="loginLink">Sign in</button>
            </div>
        </div>
    `;

    document.getElementById("loginLink").onclick = showLogin;

    document.getElementById("registerForm").onsubmit = async (e) => {
        e.preventDefault();

        const form = e.target;
        const email = form.email.value.trim().toLowerCase();
        const password = form.password.value;
        const button = form.querySelector("button");

        button.disabled = true;
        button.textContent = "Creating account...";

        try {
            const result = await registerStudent(email, password);

            if (result.nextStep?.signUpStep === "CONFIRM_SIGN_UP") {
                pendingEmail = email;
                showVerify();
            } else {
                showLogin();
                showMessage("Registration completed. Please sign in.");
            }

        } catch (error) {
            showMessage(error.message, true);
            button.disabled = false;
            button.textContent = "Create account";
        }
    };
}

// Display email verification screen
function showVerify() {
    root.innerHTML = `
        <div class="auth-box">
            <div class="auth-brand">CUTM ACADEMIC HUB</div>
            <h1>Verify your email</h1>
            <p class="auth-subtitle">
                Enter the verification code sent to
                <b>${pendingEmail}</b>.
            </p>

            <form id="verifyForm">
                <label>Verification code
                    <input type="text" name="code"
                        placeholder="Enter OTP" required>
                </label>

                <button class="auth-btn" type="submit">
                    Verify email
                </button>
            </form>

            <div id="authMessage" class="auth-message"></div>

            <div class="auth-switch">
                Didn't receive the code?
                <button id="resendLink">Resend code</button>
            </div>
        </div>
    `;

    document.getElementById("verifyForm").onsubmit = async (e) => {
        e.preventDefault();

        const code = e.target.code.value.trim();
        const button = e.target.querySelector("button");

        button.disabled = true;
        button.textContent = "Verifying...";

        try {
            await verifyEmail(pendingEmail, code);

            showLogin();
            showMessage("Email verified successfully. You can now sign in.");

        } catch (error) {
            showMessage(error.message, true);
            button.disabled = false;
            button.textContent = "Verify email";
        }
    };

    document.getElementById("resendLink").onclick = async () => {
        try {
            await resendVerificationCode(pendingEmail);
            showMessage("A new verification code has been sent.");
        } catch (error) {
            showMessage(error.message, true);
        }
    };
}

// Display messages
function showMessage(text, isError = false) {
    const message = document.getElementById("authMessage");

    if (!message) return;

    message.textContent = text;
    message.style.color = isError ? "#c45e6b" : "#31936b";
}

// Open dashboard after successful login
// Check whether the current user belongs to the Admins group
async function checkAdminRole() {
    try {
        const token = await getStudentAccessToken();

        if (!token) return false;

        const payload = token.split(".")[1];

        const base64 = payload
            .replace(/-/g, "+")
            .replace(/_/g, "/");

        const decoded = JSON.parse(
            atob(base64)
        );

        const groups = decoded["cognito:groups"] || [];

        return groups.includes("Admins");

    } catch (error) {
        console.error("Role verification failed:", error);
        return false;
    }
}


// Open dashboard after successful login
async function openDashboard(email) {

    const isAdmin = await checkAdminRole();

    window.isAdmin = isAdmin;

    // Show or hide admin navigation
    const adminNav = document.querySelector(
        '.nav-item[data-view="admin"]'
    );

    const adminLabel = document.querySelector(".admin-label");

    if (adminNav) {
    adminNav.style.display = isAdmin ? "flex" : "none";
}

if (adminLabel) {
    adminLabel.style.display = isAdmin ? "" : "none";
}

    root.style.display = "none";
    app.style.display = "";

    // Load approved academic resources from AWS
if (typeof window.loadResources === "function") {
    await window.loadResources();
}

    const profile = document.querySelector(".profile");

    if (profile) {
        profile.querySelector("b").textContent = email;

        profile.querySelector("small").textContent =
            isAdmin ? "Administrator" : "Authenticated student";
    }

    // Add logout button
    if (!document.getElementById("logoutBtn")) {

        const button = document.createElement("button");

        button.id = "logoutBtn";
        button.className = "btn";
        button.textContent = "Logout";
        button.style.marginLeft = "10px";

        document.querySelector(".top-actions").appendChild(button);

        button.onclick = async () => {

            try {
                await logoutStudent();

                window.isAdmin = false;

                app.style.display = "none";
                root.style.display = "grid";

                showLogin();

            } catch (error) {
                alert(error.message);
            }
        };
    }
}

// Check existing login session
async function initializeAuth() {
    try {
        const session = await getStudentSession();

        if (session.isLoggedIn) {
            await openDashboard(session.user.username);
        } else {
            showLogin();
        }

    } catch (error) {
        console.error("Authentication initialization failed:", error);
        showLogin();
    }
}

initializeAuth();