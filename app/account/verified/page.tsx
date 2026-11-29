import Link from "next/link";
export default function VerifiedPage() { return <main className="member-auth-page"><section className="auth-panel auth-success"><p className="eyebrow">You’re all set</p><h1>Email verified</h1><p>You can now comment on encounters and join discussions in The Mothership.</p><Link className="button" href="/sign-in">Sign in</Link></section></main>; }
