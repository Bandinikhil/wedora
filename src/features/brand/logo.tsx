import Image from "next/image";
import mark from "@/app/icon.svg";

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-2 font-display font-semibold leading-none tracking-tight text-primary-hover">
      <Image src={mark} alt="" unoptimized width={36} height={36} className={small ? "size-8" : "size-9"} />
      <span className={small ? "text-2xl" : "text-[1.75rem] md:text-[2rem]"}>Vivahly</span>
    </span>
  );
}
