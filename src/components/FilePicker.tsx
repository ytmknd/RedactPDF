import { useCallback, useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";

type FilePickerProps = {
  onPickFile: (file: File) => void;
  disabled?: boolean;
  label: string;
  dropHint: string;
  dropActiveLabel: string;
  notPdfMessage: string;
};

function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

export function FilePicker({
  onPickFile,
  disabled = false,
  label,
  dropHint,
  dropActiveLabel,
  notPdfMessage,
}: FilePickerProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [dropError, setDropError] = useState("");
  // dragenter/dragleave also fire for child elements, so track the depth
  // instead of toggling on the first leave.
  const dragDepth = useRef(0);

  // Without this, dropping a PDF anywhere outside the drop zone makes the
  // browser navigate away from the app and open the file instead.
  useEffect(() => {
    const preventDefault = (event: Event) => event.preventDefault();
    window.addEventListener("dragover", preventDefault);
    window.addEventListener("drop", preventDefault);
    return () => {
      window.removeEventListener("dragover", preventDefault);
      window.removeEventListener("drop", preventDefault);
    };
  }, []);

  const resetDragState = useCallback(() => {
    dragDepth.current = 0;
    setIsDragActive(false);
  }, []);

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (disabled) {
      return;
    }
    dragDepth.current += 1;
    setIsDragActive(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) {
      setIsDragActive(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    resetDragState();

    if (disabled) {
      return;
    }

    const files = Array.from(event.dataTransfer?.files ?? []);
    const pdfFile = files.find(isPdfFile);

    if (!pdfFile) {
      setDropError(files.length > 0 ? notPdfMessage : "");
      return;
    }

    setDropError("");
    onPickFile(pdfFile);
  };

  const dropZoneClassName = [
    "file-picker",
    isDragActive ? "is-drag-active" : "",
    disabled ? "is-disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={dropZoneClassName}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="file-picker-row">
        <label className="file-picker-label" htmlFor="pdf-file-input">
          {label}
        </label>
        <input
          id="pdf-file-input"
          type="file"
          accept="application/pdf"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              setDropError("");
              onPickFile(file);
            }
            event.currentTarget.value = "";
          }}
          disabled={disabled}
        />
      </div>
      <p className="file-picker-hint">{isDragActive ? dropActiveLabel : dropHint}</p>
      {dropError && <p className="error">{dropError}</p>}
    </div>
  );
}
