"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  NAME_LIMIT, cleanName, clearDeviceDrafts, deviceDrafts, onProfileChange, profile, readPlace, setProfile, type Preference,
} from "@/public/profile.js";
import type { UnitId } from "@/lib/unit";
import styles from "./personal.module.css";

// Switching to shared use rebuilds the page so nothing personal stays in memory; the confirmation survives it.
let carried = "";

/** One place to choose personal or shared use, change or forget the name, and see what stays in this browser. */
export function PersonalSettings({ unit }: { unit: UnitId }) {
  const uid = useId();
  const [item, setItem] = useState<Preference | null>(null);
  const [device, setDevice] = useState<"personal" | "shared">("personal");
  const [name, setName] = useState("");
  const [automatic, setAutomatic] = useState(true);
  const [tips, setTips] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [drafts, setDrafts] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    function load() {
      const now = profile(unit);
      setItem(now);
      setDevice(now.mode === "shared" ? "shared" : "personal");
      setName(now.name);
      setAutomatic(now.mode === "personal" ? now.automatic : true);
      setTips(now.mode === "personal" ? now.tips : true);
    }
    load();
    if (carried) { setMessage(carried); carried = ""; requestAnimationFrame(() => heading.current?.focus()); }
    return onProfileChange(load, unit);
  }, [unit]);

  if (!item) return <p className={styles.quiet}>Opening your settings…</p>;
  const blocked = item.mode === "blocked";

  function save(event: FormEvent) {
    event.preventDefault();
    if (device === "shared" && item?.mode !== "shared") {
      setDrafts(deviceDrafts());
      setConfirming(true);
      return;
    }
    const ok = device === "shared" ? setProfile(unit, { mode: "shared" }) : setProfile(unit, { mode: "personal", name, automatic, tips });
    const chosen = cleanName(name);
    setMessage(!ok ? "This browser isn’t keeping preferences right now. You can still use the whole site."
      : device === "shared" ? "This is set up as a shared device." : chosen ? `Saved. We’ll greet you as ${chosen}.` : "Saved. We’ll greet you without a name.");
  }

  function shareNow(clearDrafts: boolean) {
    if (clearDrafts) clearDeviceDrafts();
    carried = "This is now set up as a shared device. Your name and place were cleared.";
    const ok = setProfile(unit, { mode: "shared" });
    if (!ok) carried = "";
    setConfirming(false);
    setMessage(ok ? carried || "This is now set up as a shared device. Your name and place were cleared." : "This browser isn’t keeping preferences right now.");
    heading.current?.focus();
  }

  function forget() {
    const ok = setProfile(unit, { mode: "skip" });
    setName("");
    setMessage(ok ? "Your name and place were cleared from this browser. Your journal, if you have one, stays here." : "This browser isn’t keeping preferences right now.");
  }

  const place = item.mode === "personal" ? readPlace(unit) : null;
  return <div className={styles.page} data-private="">
    <header className={styles.head}>
      <h1 ref={heading} tabIndex={-1}>Your name and privacy</h1>
      <p className={styles.lead}>Choose how this browser treats you. There’s no account and no sign-in: what you choose here stays on this device.</p>
    </header>
    <p className={styles.status} role="status">{message}</p>

    {blocked ? <section className={styles.panel}>
      <h2>This browser isn’t keeping preferences</h2>
      <p>Private browsing or storage settings can prevent it. Everything on the site still works; we just won’t remember a name or where you left off.</p>
    </section> : <form className={styles.compose} onSubmit={save} aria-labelledby={`${uid}-device`}>
      <h2 id={`${uid}-device`}>This device</h2>
      <fieldset className={styles.choices}>
        <legend>Whose device is this?</legend>
        <label className={styles.choice}><input type="radio" name="device" value="personal" checked={device === "personal"} onChange={() => setDevice("personal")} />
          <span><strong>My own device</strong><span>We can greet you by name, remember where you left off and keep your journal here.</span></span></label>
        <label className={styles.choice}><input type="radio" name="device" value="shared" checked={device === "shared"} onChange={() => setDevice("shared")} />
          <span><strong>A shared device</strong><span>Nothing personal is kept. Practice notes last only while the page is open.</span></span></label>
      </fieldset>
      {device === "personal" ? <>
        <label htmlFor={`${uid}-name`}>What should we call you? <span className={styles.optional}>optional</span></label>
        <input id={`${uid}-name`} className={styles.short} type="text" value={name} maxLength={NAME_LIMIT} autoComplete="off" spellCheck={false} dir="auto" onChange={e => setName(e.target.value)} aria-describedby={`${uid}-name-hint`} />
        <p className={styles.hint} id={`${uid}-name-hint`}>A first name or a nickname, up to {NAME_LIMIT} characters.</p>
        <label className={styles.check}><input type="checkbox" checked={automatic} onChange={e => { setAutomatic(e.target.checked); if (!e.target.checked) setTips(false); }} /> Remember where I left off</label>
        <label className={styles.check}><input type="checkbox" checked={tips} disabled={!automatic} onChange={e => setTips(e.target.checked)} /> Offer one suggestion based on where I left off</label>
      </> : null}
      <div className={styles.actions}><button type="submit" className={styles.primary}>Save</button></div>
    </form>}

    {confirming ? <section className={styles.arrival} aria-labelledby={`${uid}-confirm`}>
      <h2 id={`${uid}-confirm`}>Switch to shared use?</h2>
      <p>Your name and where you left off will be cleared, along with practice notes in this tab. Your journal stays in this browser, encrypted, and won’t open while the device is set to shared.</p>
      {drafts.length ? <p>Some tools also kept drafts or progress in this browser without protection ({drafts.length === 1 ? "one item" : `${drafts.length} items`}, such as a goal plan, a structural review or lesson answers). You can clear them too. Download anything you want to keep first.</p> : null}
      <div className={styles.actions}>
        {drafts.length ? <button type="button" className={styles.primary} onClick={() => shareNow(true)}>Switch and clear those drafts</button> : null}
        <button type="button" className={drafts.length ? styles.secondary : styles.primary} onClick={() => shareNow(false)}>{drafts.length ? "Switch and keep the drafts" : "Switch to shared use"}</button>
        <button type="button" className={styles.link} onClick={() => { setConfirming(false); setDevice("personal"); }}>Cancel</button>
      </div>
    </section> : null}

    <section className={styles.panel} aria-labelledby={`${uid}-stays`}>
      <h2 id={`${uid}-stays`}>What stays in this browser</h2>
      <ul className={styles.facts}>
        <li>{item.mode === "personal" ? (item.name ? `Your name, ${item.name}, and ` : "Your choice of a personal device and ") + (place ? `the last page you opened, ${place.title}.` : "the last page you open, if you choose.") : "Nothing personal right now."}</li>
        <li>Your journal, encrypted. It opens for whoever uses this browser on this device, which is why a shared device keeps no journal.</li>
        <li>Nothing is sent to a server, and there’s no account to sign in to.</li>
        <li>Ask reads only the public page you’re on. It never reads your name or your journal. An entry goes to Ask only when you place it there and press Send.</li>
      </ul>
      <p>Your entries live only in this browser on this device. Clearing the browser removes them, and they don’t follow you to another device, so download a copy whenever you want to keep one.</p>
      <p><a className={styles.cta} href="/journal">Open your journal to download a copy</a></p>
    </section>

    {item.mode === "personal" ? <section className={styles.panel} aria-labelledby={`${uid}-forget`}>
      <h2 id={`${uid}-forget`}>Forget me here</h2>
      <p>Clear your name and where you left off from this browser. We won’t ask again; you can come back to this page anytime.</p>
      <div className={styles.actions}><button type="button" className={styles.secondary} onClick={forget}>Forget my name and place</button></div>
    </section> : null}
  </div>;
}
