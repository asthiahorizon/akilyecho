import React, { useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { logoDataUri } from "./Logo";

// QR code with embedded Akily Echo logo. Downloadable as PNG.
export function QRImage({ value, size = 220, downloadName = "akily-echo-qr" }) {
  return (
    <QRCodeSVG
      value={value}
      size={size}
      bgColor="#FFFFFF"
      fgColor="#17172A"
      level="H"
      includeMargin={false}
      imageSettings={{
        src: logoDataUri(),
        x: undefined,
        y: undefined,
        height: Math.round(size * 0.22),
        width: Math.round(size * 0.22),
        excavate: true,
      }}
      data-testid="share-qr-image"
    />
  );
}

// Download QR as PNG by rendering SVG to canvas
export function DownloadQRButton({ value, name = "akily-echo-qr", size = 720, className, children }) {
  const ref = useRef(null);
  const onDownload = async () => {
    const svgEl = ref.current?.querySelector("svg");
    if (!svgEl) return;
    const cloned = svgEl.cloneNode(true);
    cloned.setAttribute("width", String(size));
    cloned.setAttribute("height", String(size));
    const xml = new XMLSerializer().serializeToString(cloned);
    const blob = new Blob([xml], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    await new Promise((res) => { img.onload = res; });
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    URL.revokeObjectURL(url);
    canvas.toBlob((b) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = `${name}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }, "image/png");
  };
  return (
    <>
      <div ref={ref} style={{ position: "absolute", left: -99999, top: -99999 }}>
        <QRImage value={value} size={size} />
      </div>
      <button onClick={onDownload} className={className}>{children}</button>
    </>
  );
}

// Download QR as SVG (vector, infinite resolution)
export function DownloadQRSVGButton({ value, name = "akily-echo-qr", size = 720, className, children }) {
  const ref = useRef(null);
  const onDownload = () => {
    const svgEl = ref.current?.querySelector("svg");
    if (!svgEl) return;
    const cloned = svgEl.cloneNode(true);
    cloned.setAttribute("width", String(size));
    cloned.setAttribute("height", String(size));
    cloned.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(cloned)}`;
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <div ref={ref} style={{ position: "absolute", left: -99999, top: -99999 }}>
        <QRImage value={value} size={size} />
      </div>
      <button onClick={onDownload} className={className}>{children}</button>
    </>
  );
}
