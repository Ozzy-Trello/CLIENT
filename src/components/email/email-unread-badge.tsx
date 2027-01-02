import { useUnreadEmails } from "@hooks/email";
import { Badge } from "antd";

/** Keeps its own count, so the sidebar does not have to rebuild its menu for every new email. */
export default function EmailUnreadBadge() {
  return <Badge count={useUnreadEmails()} overflowCount={999} title="Email belum dibaca" />;
}
