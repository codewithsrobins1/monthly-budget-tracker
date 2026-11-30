export function googleSignInNotice(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? error.code : undefined;

  switch (code) {
    case "auth/unauthorized-domain":
      return "Google sign-in isn’t available at this web address. Open the app from its usual link and try again.";
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in window. Allow pop-ups for this site and try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "The sign-in window closed. Select Continue with Google to try again.";
    case "auth/network-request-failed":
      return "We couldn’t reach Google sign-in. Check your internet connection and try again.";
    case "auth/operation-not-supported-in-this-environment":
    case "auth/web-storage-unsupported":
      return "Google sign-in couldn’t open here. Open Budget Tracker in Safari or another browser and try again.";
    default:
      return "Google sign-in didn’t finish. Select Continue with Google to try again.";
  }
}
