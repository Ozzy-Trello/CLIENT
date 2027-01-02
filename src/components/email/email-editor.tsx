import dynamic from "next/dynamic";
import "react-quill/dist/quill.snow.css";

const ReactQuill = dynamic(() => import("react-quill"), { ssr: false });

/** No images: the warehouse removes them from outgoing mail, so they have to go as attachments. */
const MODULES = {
  toolbar: [
    [{ header: [1, 2, false] }],
    ["bold", "italic", "underline", "strike", { color: [] }, { background: [] }],
    [{ list: "ordered" }, { list: "bullet" }, "blockquote"],
    ["link", "clean"],
  ],
};
const FORMATS = ["header", "bold", "italic", "underline", "strike", "color", "background", "list", "bullet", "blockquote", "link"];

type Props = { value: string; onChange: (html: string, byUser: boolean) => void; readOnly?: boolean };

export default function EmailEditor({ value, onChange, readOnly }: Props) {
  return (
    <ReactQuill
      theme="snow"
      value={value}
      onChange={(html, _delta, source) => onChange(html, source === "user")}
      readOnly={readOnly}
      modules={MODULES}
      formats={FORMATS}
      placeholder="Tulis pesan..."
      className="[&_.ql-editor]:min-h-48 [&_.ql-editor]:text-sm"
    />
  );
}
