import { emailErrorBody, emailErrorText } from "@api/email";
import { useEmailMailboxes } from "@hooks/email";
import { Button, List, Result, Typography } from "antd";

/** Not having a mailbox is an answer, not a failure: these codes explain what the admin has to do. */
const SETUP_HINTS: Record<string, string> = {
  EMAIL_NOT_REGISTERED: "Alamat email akun kamu harus sama persis dengan email user kamu di aplikasi Warehouse.",
  EMAIL_FORBIDDEN: "User kamu di aplikasi Warehouse belum punya izin Read Email.",
};
const NO_ACCOUNT_HINT = "Belum ada mailbox yang disambungkan ke user kamu. Minta admin Warehouse menyambungkannya di menu Kelola Email.";

type Props = { error: unknown; isSuperAdmin: boolean; onRetry: () => void; retrying: boolean };

export default function EmailNoAccess({ error, isSuperAdmin, onRetry, retrying }: Props) {
  const mailboxes = useEmailMailboxes(isSuperAdmin).data;
  const hint = error ? SETUP_HINTS[emailErrorBody(error).code ?? ""] : NO_ACCOUNT_HINT;

  return (
    <Result
      status={hint ? "info" : "error"}
      title={hint ? "Email belum tersambung" : "Email tidak bisa dimuat"}
      subTitle={hint ?? emailErrorText(error)}
      extra={<Button loading={retrying} onClick={onRetry}>Coba lagi</Button>}
    >
      {mailboxes && (
        <List
          size="small"
          header={<Typography.Text strong>Mailbox yang terdaftar di Warehouse</Typography.Text>}
          dataSource={mailboxes}
          renderItem={({ email, name }) => <List.Item>{email}<Typography.Text type="secondary">{name}</Typography.Text></List.Item>}
        />
      )}
    </Result>
  );
}
