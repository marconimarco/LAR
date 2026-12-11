import React, { useRef, useState } from 'react';
import { AlertCircle, Check, Copy, Download } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

export interface QRCodeBlockProps {
  value: string;
  size?: number;
  label?: string;
  downloadFileName?: string;
}

const MAX_QR_UTF8_BYTES = 2953;

export const QRCodeBlock: React.FC<QRCodeBlockProps> = ({
  value,
  size = 200,
  label,
  downloadFileName = 'lar-qr-code.png',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const trimmedValue = value.trim();
  const byteLength =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(trimmedValue).length
      : trimmedValue.length;

  const isEmpty = trimmedValue.length === 0;
  const exceedsCapacity = byteLength > MAX_QR_UTF8_BYTES;

  if (isEmpty || exceedsCapacity) {
    return (
      <div
        role="alert"
        style={{ display: 'inline-block', width: size }}
        className="rounded-xl border border-[#b85d3b]/40 bg-[#f9efe9] p-3 text-left text-xs text-[#94482c]"
      >
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {isEmpty
              ? 'Impossibile generare il codice QR: valore vuoto.'
              : `Impossibile generare il codice QR: contenuto troppo lungo (${byteLength} byte, massimo ${MAX_QR_UTF8_BYTES}).`}
          </span>
        </div>
      </div>
    );
  }

  const handleDownloadPng = () => {
    setActionError(null);
    const svgElement = containerRef.current?.querySelector('svg');
    if (!svgElement) {
      setActionError('Elemento SVG del codice QR non disponibile per il download.');
      return;
    }

    try {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svgElement);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const blobUrl = URL.createObjectURL(svgBlob);

      const image = new Image();
      image.onload = () => {
        const exportPadding = 16;
        const canvas = document.createElement('canvas');
        canvas.width = size + exportPadding * 2;
        canvas.height = size + exportPadding * 2;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(blobUrl);
          setActionError('Contesto grafico 2D non disponibile.');
          return;
        }
        ctx.fillStyle = '#faf8f5';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, exportPadding, exportPadding, size, size);
        URL.revokeObjectURL(blobUrl);

        canvas.toBlob((pngBlob) => {
          if (!pngBlob) {
            setActionError('Esportazione PNG non riuscita.');
            return;
          }
          const pngUrl = URL.createObjectURL(pngBlob);
          const link = document.createElement('a');
          link.href = pngUrl;
          link.download = downloadFileName.endsWith('.png')
            ? downloadFileName
            : `${downloadFileName}.png`;
          link.click();
          URL.revokeObjectURL(pngUrl);
        }, 'image/png');
      };
      image.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        setActionError('Errore durante la conversione SVG → PNG.');
      };
      image.src = blobUrl;
    } catch {
      setActionError('Impossibile esportare il QR Code in PNG.');
    }
  };

  const handleCopyText = async () => {
    setActionError(null);
    try {
      await navigator.clipboard.writeText(trimmedValue);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setActionError('Copia negli appunti non consentita dal browser.');
    }
  };

  return (
    <div style={{ display: 'inline-block' }} className="text-center">
      <div
        ref={containerRef}
        style={{ display: 'inline-block', width: size + 16, height: size + 16 }}
        className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-2"
      >
        <QRCodeSVG
          value={trimmedValue}
          size={size}
          bgColor="#faf8f5"
          fgColor="#1f261e"
          level="M"
          title={label ?? `Codice QR: ${trimmedValue}`}
        />
      </div>

      {label && (
        <p className="mt-1.5 font-mono text-[11px] font-medium text-[#596157]">{label}</p>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex items-center gap-1 rounded-md border border-[#e4dfd5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1f261e] transition-colors hover:bg-[#f3efe8]"
        >
          <Download className="h-3 w-3 text-[#2e5a27]" />
          <span>Scarica PNG</span>
        </button>
        <button
          type="button"
          onClick={() => void handleCopyText()}
          className="inline-flex items-center gap-1 rounded-md border border-[#e4dfd5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1f261e] transition-colors hover:bg-[#f3efe8]"
        >
          {copied ? (
            <Check className="h-3 w-3 text-[#2e5a27]" />
          ) : (
            <Copy className="h-3 w-3 text-[#b85d3b]" />
          )}
          <span>{copied ? 'Copiato' : 'Copia testo'}</span>
        </button>
      </div>

      {actionError && (
        <p className="mt-1 text-[11px] text-[#94482c]">{actionError}</p>
      )}
    </div>
  );
};
