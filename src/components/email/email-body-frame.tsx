import { useCallback, useEffect, useRef, useState } from "react";

const documentFor = (html: string) => `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<base target="_blank"><style>body{margin:0;padding:16px;background:#fff;color:#111827;font:14px/1.6 Helvetica,Arial,sans-serif;overflow-wrap:anywhere}img,table{max-width:100%}</style>
</head><body>${html}</body></html>`;

/**
 * Shows the HTML of a received email apart from our page. The warehouse has
 * already cleaned it; the sandbox also keeps scripts from running and its
 * styles from leaking out.
 */
export default function EmailBodyFrame({ html }: { html: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(160);

  const fitHeight = useCallback(() => {
    const body = frameRef.current?.contentDocument?.body;
    if (body) setHeight(body.scrollHeight);
  }, []);

  useEffect(() => {
    window.addEventListener("resize", fitHeight);
    return () => window.removeEventListener("resize", fitHeight);
  }, [fitHeight]);

  return (
    <iframe
      ref={frameRef}
      title="Isi email"
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      srcDoc={documentFor(html)}
      onLoad={fitHeight}
      style={{ height }}
      className="block w-full rounded-lg border border-solid border-gray-200 bg-white"
    />
  );
}
