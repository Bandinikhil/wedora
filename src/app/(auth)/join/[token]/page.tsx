import { SessionSync } from "@/features/auth/session-sync";
import { Invitation } from "@/features/invitations/invitation";
import { privatePage } from "@/server/common/pages";
import { review } from "@/server/modules/invitations/service";

export default async function Page({ params, searchParams }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const { user, profile } = await privatePage("/join/" + token);
  return (
    <>
      <SessionSync unavailable={false} />
      <Invitation
        profile={profile}
        token={token}
        result={await review(user, token)}
        verificationError={!!(await searchParams).error}
      />
    </>
  );
}
