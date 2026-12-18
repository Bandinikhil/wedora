import { SessionSync } from "@/features/auth/session-sync";

export const metadata = { robots: { index: false, follow: false } };
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SessionSync unavailable={false} />
      {children}
    </>
  );
}
