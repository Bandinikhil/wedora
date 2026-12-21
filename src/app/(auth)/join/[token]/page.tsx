import { SessionSync } from "@/features/auth/session-sync";
import { Invitation } from "@/features/invitations/invitation";
import { privatePage } from "@/server/common/pages";
import { review } from "@/server/modules/invitations/service";

export default async function Page({ params, searchParams }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const { user, profile } = await privatePage("/join/" + token);
  const result = await review(user, token);
  return (
    <>
      <SessionSync unavailable={false} />
      <Invitation
        key={user.id + "/" + token + "/" + result.status}
        profile={profile}
        token={token}
        result={result}
        verificationError={!!(await searchParams).error}
      />
    </>
  );
}
