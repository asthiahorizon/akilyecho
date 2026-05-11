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
      fgColor="#0A0A0B"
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
    // Build SVG string with embedded logo manually
    const logoUri = logoDataUri();
    const moduleSize = size;
    // Use QRCodeSVG via a hidden render: we'll use the element from ref
    const svgEl = ref.current?.querySelector("svg");
    if (!svgEl) return;
    const cloned = svgEl.cloneNode(true);
    cloned.setAttribute("width", String(moduleSize));
    cloned.setAttribute("height", String(moduleSize));
    const xml = new XMLSerializer().serializeToString(cloned);
    const blob = new Blob([xml], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    await new Promise((res) => { img.onload = res; });
    const canvas = document.createElement("canvas");
    canvas.width = moduleSize;
    canvas.height = moduleSize;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, moduleSize, moduleSize);
    ctx.drawImage(img, 0, 0, moduleSize, moduleSize);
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
