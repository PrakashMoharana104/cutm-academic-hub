// CUTM Academic Hub - Cognito Authentication
// AWS Amplify Auth v6

import { Amplify } from "https://esm.sh/aws-amplify@6";

import {
    signUp,
    confirmSignUp,
    resendSignUpCode,
    signIn,
    signOut,
    getCurrentUser,
    fetchAuthSession
} from "https://esm.sh/aws-amplify@6/auth";

// Existing AWS Cognito resources
const COGNITO_CONFIG = {
    userPoolId: "ap-south-1_XToJigYsM",
    userPoolClientId: "370u0djnren8pa28krgb9i16pd",
    region: "ap-south-1"
};

// Configure AWS Amplify
Amplify.configure({
    Auth: {
        Cognito: {
            userPoolId: COGNITO_CONFIG.userPoolId,
            userPoolClientId: COGNITO_CONFIG.userPoolClientId,

            loginWith: {
                email: true
            },

            signUpVerificationMethod: "code",

        }
    }
});

// 1. Register a new student
export async function registerStudent(email, password) {
    const result = await signUp({
        username: email.trim().toLowerCase(),
        password,
        options: {
            userAttributes: {
                email: email.trim().toLowerCase()
            }
        }
    });

    return result;
}

// 2. Verify email using OTP
export async function verifyEmail(email, code) {
    const result = await confirmSignUp({
        username: email.trim().toLowerCase(),
        confirmationCode: code.trim()
    });

    return result;
}

// 3. Resend verification OTP
export async function resendVerificationCode(email) {
    const result = await resendSignUpCode({
        username: email.trim().toLowerCase()
    });

    return result;
}

// 4. Student login
export async function loginStudent(email, password) {
    const result = await signIn({
        username: email.trim().toLowerCase(),
        password
    });

    return result;
}

// 5. Student logout
export async function logoutStudent() {
    await signOut();
}

// 6. Check current login session
export async function getStudentSession() {
    try {
        const user = await getCurrentUser();
        const session = await fetchAuthSession();

        return {
            isLoggedIn: true,
            user,
            tokensAvailable: Boolean(session.tokens)
        };

    } catch (error) {
        return {
            isLoggedIn: false,
            user: null,
            tokensAvailable: false
        };
    }
}

// 7. Get current user's access token for future API requests
export async function getStudentAccessToken() {
    const session = await fetchAuthSession();

    return session.tokens?.accessToken?.toString() ?? null;
}