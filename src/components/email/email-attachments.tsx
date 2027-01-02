import { emailErrorText, getEmailAttachment } from "@api/email";
import { EmailAttachment } from "@myTypes/email";
import { Button, Modal, Typography, message } from "antd";
import { Download, Eye, Paperclip } from "lucide-react";
import { useEffect, useState } from "react";
import { formatBytes } from "./email-format";

type Preview = { url: string; file: EmailAttachment };

/** An error to a file request arrives as a blob too, so its message has to be unpacked first. */
async function attachmentError(error: any): Promise<string> {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text()).message;
    } catch {
      return "Lampiran tidak bisa diambil.";
    }
  }
  return emailErrorText(error, "Lampiran tidak bisa diambil.");
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function EmailAttachments({ messageId, files }: { messageId: number; files: EmailAttachment[] }) {
  const [loading, setLoading] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  if (!files.length) return null;

  const open = async (file: EmailAttachment, index: number, asPreview: boolean) => {
    setLoading(`${index}-${asPreview}`);
    try {
      const blob = await getEmailAttachment(messageId, index, asPreview);
      if (asPreview) setPreview({ url: URL.createObjectURL(blob), file });
      else saveBlob(blob, file.name);
    } catch (error) {
      message.error(await attachmentError(error));
    } finally {
      setLoading(null);
    }
  };

  return (
    <section aria-label="Lampiran" className="flex flex-col gap-2">
      <Typography.Text strong>Lampiran ({files.length})</Typography.Text>
      {files.map((file, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <Paperclip size={14} className="shrink-0" />
          <span className="min-w-0 break-all">{file.name}</span>
          <Typography.Text type="secondary">{formatBytes(file.size)}</Typography.Text>
          {file.blocked ? (
            <Typography.Text type="danger">{file.blocked}</Typography.Text>
          ) : (
            <>
              {file.preview && (
                <Button
                  size="small"
                  icon={<Eye size={14} />}
                  loading={loading === `${index}-true`}
                  onClick={() => open(file, index, true)}
                >
                  Lihat
                </Button>
              )}
              <Button
                size="small"
                icon={<Download size={14} />}
                loading={loading === `${index}-false`}
                onClick={() => open(file, index, false)}
              >
                Unduh
              </Button>
            </>
          )}
        </div>
      ))}
      <Modal open={Boolean(preview)} onCancel={() => setPreview(null)} footer={null} width={900} title={preview?.file.name}>
        {preview && (preview.file.preview === "application/pdf" ? (
          <iframe src={preview.url} title={preview.file.name} className="h-[70vh] w-full border-0" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview.url} alt={preview.file.name} className="mx-auto block max-h-[70vh] max-w-full" />
        ))}
      </Modal>
    </section>
  );
}
