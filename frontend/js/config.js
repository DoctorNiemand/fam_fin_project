/* =========================================================
   Family Finance — application configuration and auth bootstrap
   ========================================================= */

const API_BASE_URL = "http://192.168.2.103:8000";
let CURRENT_USER_ID = null;
let CURRENT_USER = null;

// Names and descriptions are typed by users. Escape them wherever they are
// inserted into an HTML string, including inside attributes.
function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[character]));
}

const IS_LOGIN_PAGE = window.location.pathname.endsWith("/login.html");

// Resolve the session once. Protected page scripts must await AUTH_READY
// before using CURRENT_USER_ID for local logic.
const AUTH_READY = IS_LOGIN_PAGE
    ? Promise.resolve(false)
    : fetch(`${API_BASE_URL}/auth/me`, { credentials: "include" })
        .then(async response => {
            if (!response.ok) {
                window.location.replace("login.html");
                return false;
            }

            CURRENT_USER = await response.json();
            CURRENT_USER_ID = CURRENT_USER.id;
            return true;
        })
        .catch(error => {
            console.error("Authentication check failed:", error);
            window.location.replace("login.html");
            return false;
        });

// Central API wrapper. It waits for session bootstrap BEFORE sending requests.
// The URL normalization is a compatibility safeguard for existing page scripts
// that interpolate CURRENT_USER_ID before AUTH_READY has resolved.
async function apiFetch(url, options = {}) {
    const authenticated = await AUTH_READY;

    if (!IS_LOGIN_PAGE && !authenticated) {
        throw new Error("You are not authenticated.");
    }

    let resolvedUrl = String(url);

    if (authenticated && CURRENT_USER_ID !== null) {
        const id = String(CURRENT_USER_ID);

        resolvedUrl = resolvedUrl
            .replace(/([?&]user_id=)null(?=&|$)/g, `$1${id}`)
            .replaceAll("/users/null", `/users/${id}`)
            .replaceAll("/transactions/user/null", `/transactions/user/${id}`);
    }

    const requestOptions = { ...options };

    // Legacy request bodies may also have been built before authentication
    // finished. Replace only explicit null user_id values; leave other data intact.
    if (
        authenticated &&
        typeof requestOptions.body === "string" &&
        CURRENT_USER_ID !== null
    ) {
        requestOptions.body = requestOptions.body.replace(
            /("user_id"\s*:\s*)null/g,
            `$1${CURRENT_USER_ID}`
        );
    }

    return fetch(resolvedUrl, {
        ...requestOptions,
        credentials: "include",
        headers: {
            ...(requestOptions.headers || {})
        }
    });
}
