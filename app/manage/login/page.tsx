import { ownerControlsConfigured } from "@/lib/auth";
import { signIn } from "../actions";

export const metadata = { title: "Owner sign-in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <div className="shell" style={{ maxWidth: "28rem" }}>
    <h1 style={{ marginTop: "2rem" }}>Owner sign-in</h1>
    {!ownerControlsConfigured() ? <p className="notice">Owner sign-in is temporarily unavailable. Contact the application administrator to restore access.</p> : <form action={signIn}>
      {error ? <p className="error" role="alert">Sign-in was unsuccessful. Check your name and password, then try again.</p> : null}
      <label htmlFor="name">Your name</label><input id="name" name="name" type="text" required autoComplete="name" />
      <label htmlFor="password">Owner password</label><input id="password" name="password" type="password" required autoComplete="current-password" />
      <p><button className="button" type="submit">Sign in</button></p>
    </form>}
  </div>;
}
