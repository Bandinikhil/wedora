import { PublicPage } from "@/features/experience/page";
export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page(props: PageProps<"/invitation/[token]">) {
  return <PublicPage token={(await props.params).token} />;
}
