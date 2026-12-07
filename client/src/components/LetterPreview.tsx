import { useEffect, useRef, useState } from "react";

interface LetterPreviewProps {
  sourceKey: string;
  filename: string;
  mimeType?: string | null;
  fileSize?: number | null;
  load: () => Promise<Blob>;
}

const LetterPreview = ({
  sourceKey,
  filename,
  mimeType,
  fileSize,
  load,
}: LetterPreviewProps) => {
  const loadRef = useRef(load);
  loadRef.current = load;

  const [url, setUrl] = useState("");
  const [type, setType] = useState(mimeType ?? "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let objectUrl = "";

    setLoading(true);
    setError("");
    setUrl("");

    void loadRef
      .current()
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setType(blob.type || mimeType || "application/octet-stream");
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setError("Unable to open the letter of request.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [sourceKey, mimeType]);

  const download = () => {
    if (!url) return;
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
  };

  const print = () => {
    if (!url) return;
    const popup = window.open(url);
    popup?.addEventListener("load", () => popup.print());
  };

  return (
    <div className="space-y-3">
      <p className="break-all text-sm font-semibold text-[#112138]">{filename}</p>
      {fileSize != null && (
        <p className="text-xs text-[#5B6678]">
          {(fileSize / 1024).toFixed(1)} KB
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={download}
          disabled={!url}
          className="rounded-xl border border-[#C9D6EE] px-3 py-2 text-sm font-semibold text-[#112138] disabled:opacity-40"
        >
          Download
        </button>
        <button
          type="button"
          onClick={print}
          disabled={!url}
          className="rounded-xl border border-[#C9D6EE] px-3 py-2 text-sm font-semibold text-[#112138] disabled:opacity-40"
        >
          Print
        </button>
      </div>
      {loading && (
        <p className="text-xs text-[#5B6678]">Opening the letter...</p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {url &&
        (type.startsWith("image/") ? (
          <img
            src={url}
            alt="Letter of request"
            className="max-h-96 w-full rounded-lg border border-[#E5E8EF] object-contain"
          />
        ) : (
          <iframe
            title="Letter of request"
            src={url}
            className="h-96 w-full rounded-lg border border-[#E5E8EF] bg-white"
          />
        ))}
    </div>
  );
};

export default LetterPreview;
