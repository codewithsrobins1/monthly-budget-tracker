# Budget Tracker

A Next.js PWA for tracking manually entered account balances, recurring bills, discretionary spending, and fun money. Google sign-in and Firestore sync financial records across devices. An internet connection is required to make changes to signed-in data.

- Home summarizes balances and current-month spending.
- Expenses combines estimated or fixed monthly income, recurring bills, and discretionary spending. New months start with unpaid bills.
- Expenses and Fun Money share one budget for each month. Choose a manual amount or use the funds left after planned fixed costs and other discretionary spending. Fun Money purchases count toward the discretionary total and reduce the remaining Fun Money balance.
- Fun Money uses the existing monthly budget and daily entries.
- Appearance offers six themes, System/Light/Dark mode, and a toggle for decorative icons. Appearance preferences are saved on the device.

## Preview locally

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:3000. With the Firebase settings missing or set to placeholders, the app opens in preview mode. Choose Explore sample data to try it with fictional records, or complete setup with your own synthetic entries. Preview records clear when you refresh.

## Set up Firebase

1. In [Firebase Console](https://console.firebase.google.com/), create a project for Budget Tracker.
2. Under **Build → Firestore Database**, create the default **Standard** database in **Production mode**. In its **Rules** tab paste the contents of [firestore.rules](firestore.rules) and click **Publish**. The rules restrict access to each signed-in user's own records. The app creates the collections as you save entries.
3. Under **Build → Authentication → Get started → Sign-in method**, enable **Google**, choose your project support email, and save. In **Authentication → Settings → Authorized domains**, add `localhost` for local testing if needed.
4. In **Project settings → General → Your apps**, register a **Web** app using **</>** and copy the Firebase web config values from its SDK setup. Copy [.env.example](.env.example) to `.env.local` and replace the four placeholders with `apiKey`, `authDomain`, `projectId`, and `appId`. Restart the dev server after editing.
5. Sign in locally with Google, complete setup, add an account, and save a Fun Money entry. Refresh and confirm both records are still present.

## Deploy to Vercel

Publish the updated Firestore rules before rolling out the redesigned client. The updated rules support the remaining-funds budget mode and monthly fixed-cost revisions. Existing manual budgets and day entries remain compatible.

1. Import the GitHub repository into Vercel. Keep the **Next.js** preset and add the four Firebase variables from `.env.local` to the Production environment before deploying. Next.js includes these public Firebase settings at build time.
2. In Firebase Authentication, open **Settings → Authorized domains** and add the stable Vercel production hostname, without a scheme or path. Keep the Firebase web app's default `authDomain` value.
3. Open the production URL and verify Google sign-in and a Firestore save before installing the app.

## Install on iPhone

Open the deployed HTTPS URL in Safari, tap **Share → Add to Home Screen**, enable **Open as Web App** if shown, and tap **Add**. Open the installed app and sign in with Google. See [Apple's installation instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios).
