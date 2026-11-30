import { redirect } from "next/navigation";

/** The account page is now the Me tab. */
export default function AccountPage(): never {
  redirect("/me");
}
