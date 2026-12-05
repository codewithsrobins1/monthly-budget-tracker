"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { GoogleAuthProvider, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from "firebase/auth";
import { connectFirebase } from "../lib/firebase";
import { googleSignInNotice } from "../lib/auth-notice";
import { Workspace } from "./finance/workspace";
import { usePreferences } from "./finance/preferences";

type Firebase = NonNullable<ReturnType<typeof connectFirebase>>;
const Home = () => {
  const preferences = usePreferences();
  const [firebase, setFirebase] = useState<Firebase | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [today, setToday] = useState<Date | null>(null);
  const [notice, setNotice] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setToday(new Date());
      setOnline(navigator.onLine);
    };
    refresh();
    const timer = window.setInterval(refresh, 15_000);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    try {
      const services = connectFirebase();
      setFirebase(services);
      if (!services) {
        setReady(true);
        return;
      }
      if (services.authDomain === window.location.host) {
        void getRedirectResult(services.auth).catch((error: unknown) => {
          setNotice(googleSignInNotice(error));
        });
      }
      return onAuthStateChanged(services.auth, (account) => {
        setUser(account);
        setReady(true);
      }, () => {
        setNotice("Couldn’t connect to Firebase Authentication. Refresh to try again.");
        setReady(true);
      });
    } catch {
      setNotice("Couldn’t initialize Firebase. Check the web app configuration and refresh.");
    }
  }, []);

  const googleSignIn = async () => {
    if (!firebase || !navigator.onLine) return;
    setNotice("");
    setSigningIn(true);
    try {
      const provider = new GoogleAuthProvider();
      if (firebase.authDomain === window.location.host) await signInWithRedirect(firebase.auth, provider);
      else await signInWithPopup(firebase.auth, provider);
    } catch (error) {
      setNotice(googleSignInNotice(error));
    } finally {
      setSigningIn(false);
    }
  }

  if (!ready || !today || (firebase && !user)) {
    return (
      <main className="auth-shell">
        <section className="sign-in" aria-labelledby="sign-in-title">
          <Image className="sign-in-mark" src="/icon.png" width={120} height={120} alt="" unoptimized priority />
          <h1 id="sign-in-title">Budget Tracker</h1>
          <p>See your balances, bills, and spending in one place.</p>
          {ready && firebase && <button className="button google-button" disabled={!online || signingIn} onClick={googleSignIn}>
            <Image src="/google-g.png" width={20} height={20} alt="" unoptimized />
            {signingIn ? "Connecting…" : "Continue with Google"}
          </button>}
          {!ready && !notice && <p className="auth-status" role="status">Loading…</p>}
          {!online && <p className="banner" role="status">You’re offline. Reconnect to sign in.</p>}
          {notice && <p className="banner" role="alert">{notice}</p>}
        </section>
      </main>
    );
  }

  return <Workspace key={user?.uid ?? "preview"} connection={firebase && user ? { db: firebase.db, uid: user.uid } : null}
    now={today} online={!firebase || online} preferences={preferences} notice={notice}
    signOut={firebase ? () => {
      setNotice("");
      void signOut(firebase.auth).catch(() => setNotice("Couldn’t sign out. Try again."));
    } : undefined} />;
};

export default Home;
