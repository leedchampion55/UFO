import { RecoveryForm } from "@/components/MemberAuthForms";
export default function ForgotPasswordPage() { return <main className="member-auth-page"><section className="auth-panel"><p className="eyebrow">Account recovery</p><h1>Reset your password</h1><p>Enter your email and, if the account exists, we’ll send a private link that expires after a short time.</p><RecoveryForm /></section></main>; }
